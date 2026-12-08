import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const bookAppointmentSchema = z.object({
  patientId: z.string().uuid("Select a valid patient"),
  doctorId: z.string().uuid("Select a valid doctor"),
  departmentId: z.string().uuid("Select a valid department").optional(),
  appointmentDate: z.string().min(10, "Appointment date is required"),
  slotTime: z.string().min(4, "Time slot is required"),
  appointmentType: z.enum(["IN_PERSON", "FOLLOW_UP", "WALK_IN", "TELECONSULT", "EMERGENCY"]).default("IN_PERSON"),
  reason: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("appointments", "view");
    const db = await getDb();
    const sp = req.nextUrl.searchParams;
    const date = sp.get("date") || "";
    const doctorId = sp.get("doctorId") || "";
    const status = sp.get("status") || "";
    const q = (sp.get("q") || "").trim();

    const conds = ["a.hospital_id = $1"];
    const params: unknown[] = [ctx.hospitalId];

    if (date) {
      params.push(date);
      conds.push(`a.appointment_date = $${params.length}::date`);
    }
    if (doctorId) {
      params.push(doctorId);
      conds.push(`a.doctor_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conds.push(`a.status = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conds.push(`(a.appointment_no ILIKE $${params.length} OR p.full_name ILIKE $${params.length} OR p.uhid ILIKE $${params.length} OR d.full_name ILIKE $${params.length})`);
    }

    const res = await db.query(
      `SELECT a.*, a.appointment_date::text AS appointment_date_str,
              p.full_name AS patient_name, p.uhid, p.mobile AS patient_mobile, p.gender, p.age_years,
              d.full_name AS doctor_name, d.specialization,
              dep.name AS department_name
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       JOIN doctors d ON d.id = a.doctor_id
       JOIN departments dep ON dep.id = a.department_id
       WHERE ${conds.join(" AND ")}
       ORDER BY a.appointment_date DESC, a.slot_time ASC
       LIMIT 150`,
      params
    );

    return apiSuccess({ items: res.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("appointments", "create");
    const body = await req.json();
    const data = bookAppointmentSchema.parse(body);
    const db = await getDb();

    const appointment = await db.transaction(async (tx) => {
      // Check slot conflict for same doctor + date + slot
      const conflict = await tx.query(
        `SELECT id FROM appointments
         WHERE hospital_id = $1 AND doctor_id = $2 AND appointment_date = $3::date AND slot_time = $4
           AND status NOT IN ('CANCELLED','NO_SHOW')`,
        [ctx.hospitalId, data.doctorId, data.appointmentDate, data.slotTime]
      );
      if (conflict.rows.length > 0 && data.appointmentType !== "WALK_IN") {
        throw new Error("Selected time slot is already booked for this doctor.");
      }

      const docRes = await tx.query<{ department_id: string; consultation_fee: string; follow_up_fee: string }>(
        `SELECT department_id, consultation_fee, follow_up_fee FROM doctors WHERE id = $1 AND hospital_id = $2`,
        [data.doctorId, ctx.hospitalId]
      );
      const doc = docRes.rows[0];
      if (!doc) throw new Error("Doctor not found");

      const fee = data.appointmentType === "FOLLOW_UP" ? Number(doc.follow_up_fee) : Number(doc.consultation_fee);
      const deptId = data.departmentId || doc.department_id;

      const tokenRes = await tx.query<{ next_token: string }>(
        `SELECT (COALESCE(MAX(token_number), 0) + 1)::text AS next_token
         FROM appointments WHERE hospital_id = $1 AND appointment_date = $2::date`,
        [ctx.hospitalId, data.appointmentDate]
      );
      const tokenNumber = Number(tokenRes.rows[0]?.next_token ?? 1);

      const countRes = await tx.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM appointments WHERE hospital_id = $1`,
        [ctx.hospitalId]
      );
      const apptNo = `APT-2026-${String(Number(countRes.rows[0]?.count ?? 0) + 101)}`;
      const initialStatus = data.appointmentType === "WALK_IN" ? "CHECKED_IN" : "BOOKED";

      const ins = await tx.query<{ id: string }>(
        `INSERT INTO appointments (hospital_id, branch_id, appointment_no, patient_id, doctor_id, department_id, appointment_date, slot_time, appointment_type, token_number, consultation_fee, status, reason, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7::date,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING *`,
        [
          ctx.hospitalId, ctx.branchId, apptNo, data.patientId, data.doctorId, deptId,
          data.appointmentDate, data.slotTime, data.appointmentType, tokenNumber, fee,
          initialStatus, data.reason || null, data.notes || null, ctx.userId,
        ]
      );

      if (data.appointmentType === "WALK_IN") {
        const vCount = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM visits WHERE hospital_id = $1`, [ctx.hospitalId]);
        const visitNo = `OPD-2026-${String(Number(vCount.rows[0]?.count ?? 0) + 201)}`;
        await tx.query(
          `INSERT INTO visits (hospital_id, branch_id, visit_no, patient_id, appointment_id, doctor_id, department_id, visit_type, token_number, queue_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'OPD',$8,'WAITING')`,
          [ctx.hospitalId, ctx.branchId, visitNo, data.patientId, ins.rows[0].id, data.doctorId, deptId, tokenNumber]
        );
      }

      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "CREATE",
        module: "appointments",
        entityType: "appointment",
        entityId: ins.rows[0].id,
        summary: `Booked ${apptNo} (Token #${tokenNumber})`,
      });

      return ins.rows[0];
    });

    return apiSuccess({ appointment }, 201);
  } catch (err) {
    return apiError(err);
  }
}
