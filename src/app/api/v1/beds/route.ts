import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const admitSchema = z.object({
  action: z.literal("ADMIT"),
  patientId: z.string().uuid(),
  doctorId: z.string().uuid(),
  bedId: z.string().uuid(),
  admissionType: z.enum(["ELECTIVE", "URGENT", "EMERGENCY"]).default("ELECTIVE"),
  admissionDiagnosis: z.string().min(2),
  treatmentPlan: z.string().optional().nullable(),
});

const bedStatusSchema = z.object({
  action: z.literal("SET_BED_STATUS"),
  bedId: z.string().uuid(),
  status: z.enum(["AVAILABLE", "RESERVED", "CLEANING", "MAINTENANCE"]),
});

const dischargeSchema = z.object({
  action: z.literal("DISCHARGE"),
  admissionId: z.string().uuid(),
  finalDiagnosis: z.string().min(2),
  hospitalCourse: z.string().optional().nullable(),
  followUpInstructions: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("beds", "view");
    const db = await getDb();

    const [wards, beds, admissions] = await Promise.all([
      db.query(`SELECT * FROM wards WHERE hospital_id = $1 ORDER BY name ASC`, [ctx.hospitalId]),
      db.query(
        `SELECT b.*, w.name AS ward_name, w.ward_type,
                ad.admission_no, p.full_name AS patient_name, p.uhid
         FROM beds b
         JOIN wards w ON w.id = b.ward_id
         LEFT JOIN admissions ad ON ad.id = b.current_admission_id
         LEFT JOIN patients p ON p.id = ad.patient_id
         WHERE b.hospital_id = $1
         ORDER BY w.name ASC, b.bed_number ASC`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT ad.*, p.full_name AS patient_name, p.uhid, p.gender, p.age_years,
                d.full_name AS doctor_name, w.name AS ward_name, b.bed_number, b.daily_rate
         FROM admissions ad
         JOIN patients p ON p.id = ad.patient_id
         JOIN doctors d ON d.id = ad.attending_doctor_id
         JOIN wards w ON w.id = ad.ward_id
         JOIN beds b ON b.id = ad.bed_id
         WHERE ad.hospital_id = $1
         ORDER BY ad.admitted_at DESC LIMIT 50`,
        [ctx.hospitalId]
      ),
    ]);

    return apiSuccess({ wards: wards.rows, beds: beds.rows, admissions: admissions.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("beds", "edit");
    const body = await req.json();
    const db = await getDb();

    if (body.action === "SET_BED_STATUS") {
      const data = bedStatusSchema.parse(body);
      const res = await db.query(
        `UPDATE beds SET status = $1, updated_at = NOW()
         WHERE id = $2 AND hospital_id = $3 AND status <> 'OCCUPIED'
         RETURNING *`,
        [data.status, data.bedId, ctx.hospitalId]
      );
      if (!res.rows[0]) throw new Error("Cannot change status of an occupied bed. Discharge or transfer first.");
      return apiSuccess({ bed: res.rows[0] });
    }

    if (body.action === "DISCHARGE") {
      const data = dischargeSchema.parse(body);
      const out = await db.transaction(async (tx) => {
        const admRes = await tx.query<{ id: string; admission_no: string; patient_id: string; attending_doctor_id: string; bed_id: string }>(
          `SELECT * FROM admissions WHERE id = $1 AND hospital_id = $2 AND status = 'ADMITTED'`,
          [data.admissionId, ctx.hospitalId]
        );
        const adm = admRes.rows[0];
        if (!adm) throw new Error("Active admission not found");

        await tx.query(`UPDATE admissions SET status = 'DISCHARGED', discharged_at = NOW(), updated_at = NOW() WHERE id = $1`, [adm.id]);
        await tx.query(`UPDATE beds SET status = 'CLEANING', current_admission_id = NULL, updated_at = NOW() WHERE id = $1`, [adm.bed_id]);
        await tx.query(`UPDATE bed_allocations SET released_at = NOW() WHERE admission_id = $1 AND released_at IS NULL`, [adm.id]);
        await tx.query(
          `INSERT INTO discharges (hospital_id, admission_id, patient_id, doctor_id, final_diagnosis, hospital_course, follow_up_instructions)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [ctx.hospitalId, adm.id, adm.patient_id, adm.attending_doctor_id, data.finalDiagnosis, data.hospitalCourse || null, data.followUpInstructions || null]
        );
        await writeAuditLog(tx, {
          hospitalId: ctx.hospitalId,
          userId: ctx.userId,
          userName: ctx.fullName,
          action: "DISCHARGE",
          module: "ipd",
          entityType: "admission",
          entityId: adm.id,
          summary: `Discharged ${adm.admission_no}; bed moved to CLEANING`,
        });
        return { discharged: true };
      });
      return apiSuccess(out);
    }

    const data = admitSchema.parse(body);
    const admission = await db.transaction(async (tx) => {
      // Atomic bed check to prevent double allocation
      const bedRes = await tx.query<{ id: string; ward_id: string; status: string; bed_number: string }>(
        `SELECT id, ward_id, status, bed_number FROM beds WHERE id = $1 AND hospital_id = $2 FOR UPDATE`,
        [data.bedId, ctx.hospitalId]
      );
      const bed = bedRes.rows[0];
      if (!bed || bed.status !== "AVAILABLE") {
        throw new Error("Selected bed is not available (already occupied or reserved).");
      }

      const docRes = await tx.query<{ department_id: string }>(`SELECT department_id FROM doctors WHERE id = $1`, [data.doctorId]);
      const deptId = docRes.rows[0]?.department_id;
      if (!deptId) throw new Error("Doctor not found");

      const cnt = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM admissions WHERE hospital_id = $1`, [ctx.hospitalId]);
      const admNo = `IPD-2026-${String(Number(cnt.rows[0]?.count ?? 0) + 1).padStart(4, "0")}`;

      const ins = await tx.query<{ id: string }>(
        `INSERT INTO admissions (hospital_id, branch_id, admission_no, patient_id, attending_doctor_id, department_id, ward_id, bed_id, admission_type, admission_diagnosis, treatment_plan, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'ADMITTED') RETURNING *`,
        [ctx.hospitalId, ctx.branchId, admNo, data.patientId, data.doctorId, deptId, bed.ward_id, bed.id, data.admissionType, data.admissionDiagnosis, data.treatmentPlan || null]
      );

      await tx.query(`UPDATE beds SET status = 'OCCUPIED', current_admission_id = $1, updated_at = NOW() WHERE id = $2`, [ins.rows[0].id, bed.id]);
      await tx.query(`INSERT INTO bed_allocations (hospital_id, admission_id, bed_id, patient_id, allocated_by) VALUES ($1,$2,$3,$4,$5)`, [ctx.hospitalId, ins.rows[0].id, bed.id, data.patientId, ctx.userId]);

      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "ADMIT",
        module: "ipd",
        entityType: "admission",
        entityId: ins.rows[0].id,
        summary: `Admitted ${admNo} to Bed ${bed.bed_number}`,
      });

      return ins.rows[0];
    });

    return apiSuccess({ admission }, 201);
  } catch (err) {
    return apiError(err);
  }
}
