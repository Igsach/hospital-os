import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const vitalsSchema = z.object({
  action: z.literal("RECORD_VITALS"),
  visitId: z.string().uuid(),
  patientId: z.string().uuid(),
  bpSystolic: z.coerce.number().int().min(40).max(300),
  bpDiastolic: z.coerce.number().int().min(20).max(200),
  pulse: z.coerce.number().int().min(25).max(250),
  temperatureF: z.coerce.number().min(90).max(110),
  respiratoryRate: z.coerce.number().int().min(6).max(60),
  spo2: z.coerce.number().int().min(50).max(100),
  heightCm: z.coerce.number().min(30).max(250),
  weightKg: z.coerce.number().min(1).max(350),
  notes: z.string().optional().nullable(),
});

const queuePatchSchema = z.object({
  action: z.literal("UPDATE_STATUS"),
  visitId: z.string().uuid(),
  queueStatus: z.enum(["WAITING", "VITALS_DONE", "IN_CONSULTATION", "COMPLETED"]),
});

export async function GET() {
  try {
    const ctx = await requireAuth("opd", "view");
    const db = await getDb();

    const visits = await db.query(
      `SELECT v.*, p.full_name AS patient_name, p.uhid, p.gender, p.age_years, p.mobile, p.allergies_summary,
              d.full_name AS doctor_name, d.specialization, dep.name AS department_name,
              (SELECT row_to_json(vt.*) FROM vitals vt WHERE vt.visit_id = v.id ORDER BY vt.recorded_at DESC LIMIT 1) AS latest_vitals
       FROM visits v
       JOIN patients p ON p.id = v.patient_id
       JOIN doctors d ON d.id = v.doctor_id
       JOIN departments dep ON dep.id = v.department_id
       WHERE v.hospital_id = $1
       ORDER BY v.checked_in_at DESC
       LIMIT 60`,
      [ctx.hospitalId]
    );

    return apiSuccess({ visits: visits.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("opd", "edit");
    const body = await req.json();

    if (body.action === "UPDATE_STATUS") {
      const data = queuePatchSchema.parse(body);
      const db = await getDb();
      const upd = await db.query(
        `UPDATE visits
         SET queue_status = $1,
             consultation_started_at = CASE WHEN $1 = 'IN_CONSULTATION' THEN NOW() ELSE consultation_started_at END,
             completed_at = CASE WHEN $1 = 'COMPLETED' THEN NOW() ELSE completed_at END,
             updated_at = NOW()
         WHERE id = $2 AND hospital_id = $3
         RETURNING *`,
        [data.queueStatus, data.visitId, ctx.hospitalId]
      );
      return apiSuccess({ visit: upd.rows[0] });
    }

    const data = vitalsSchema.parse(body);
    const db = await getDb();
    const hMeters = data.heightCm / 100;
    const bmi = Number((data.weightKg / (hMeters * hMeters)).toFixed(1));

    const vit = await db.transaction(async (tx) => {
      const ins = await tx.query<{ id: string }>(
        `INSERT INTO vitals (hospital_id, visit_id, patient_id, recorded_by, bp_systolic, bp_diastolic, pulse, temperature_f, respiratory_rate, spo2, height_cm, weight_kg, bmi, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
        [
          ctx.hospitalId, data.visitId, data.patientId, ctx.userId,
          data.bpSystolic, data.bpDiastolic, data.pulse, data.temperatureF,
          data.respiratoryRate, data.spo2, data.heightCm, data.weightKg, bmi, data.notes || null,
        ]
      );
      await tx.query(
        `UPDATE visits SET queue_status = CASE WHEN queue_status = 'WAITING' THEN 'VITALS_DONE' ELSE queue_status END WHERE id = $1`,
        [data.visitId]
      );
      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "CREATE",
        module: "opd",
        entityType: "vitals",
        entityId: ins.rows[0].id,
        summary: `Recorded OPD vitals (BP ${data.bpSystolic}/${data.bpDiastolic}, SpO2 ${data.spo2}%, BMI ${bmi})`,
      });
      return ins.rows[0];
    });

    return apiSuccess({ vitals: vit }, 201);
  } catch (err) {
    return apiError(err);
  }
}
