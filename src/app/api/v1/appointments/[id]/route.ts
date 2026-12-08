import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const patchAppointmentSchema = z.object({
  status: z.enum(["BOOKED", "CONFIRMED", "CHECKED_IN", "WAITING", "IN_CONSULTATION", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(),
  appointmentDate: z.string().optional(),
  slotTime: z.string().optional(),
  cancellationReason: z.string().optional().nullable(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth("appointments", "edit");
    const { id } = await params;
    const body = await req.json();
    const data = patchAppointmentSchema.parse(body);
    const db = await getDb();

    const updated = await db.transaction(async (tx) => {
      const curRes = await tx.query<{
        id: string;
        appointment_no: string;
        patient_id: string;
        doctor_id: string;
        department_id: string;
        token_number: number;
      }>(`SELECT * FROM appointments WHERE id = $1 AND hospital_id = $2`, [id, ctx.hospitalId]);
      const cur = curRes.rows[0];
      if (!cur) throw new Error("Appointment not found");

      const upd = await tx.query(
        `UPDATE appointments
         SET status = COALESCE($1, status),
             appointment_date = COALESCE($2::date, appointment_date),
             slot_time = COALESCE($3, slot_time),
             cancellation_reason = COALESCE($4, cancellation_reason),
             updated_at = NOW()
         WHERE id = $5 AND hospital_id = $6
         RETURNING *`,
        [data.status ?? null, data.appointmentDate ?? null, data.slotTime ?? null, data.cancellationReason ?? null, id, ctx.hospitalId]
      );

      // Auto-create OPD Visit on check-in / waiting if not already present
      if (data.status && ["CHECKED_IN", "WAITING", "IN_CONSULTATION"].includes(data.status)) {
        const existingVisit = await tx.query(`SELECT id FROM visits WHERE appointment_id = $1`, [id]);
        const qStatus = data.status === "IN_CONSULTATION" ? "IN_CONSULTATION" : "WAITING";
        if (existingVisit.rows.length === 0) {
          const vCount = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM visits WHERE hospital_id = $1`, [ctx.hospitalId]);
          const visitNo = `OPD-2026-${String(Number(vCount.rows[0]?.count ?? 0) + 201)}`;
          await tx.query(
            `INSERT INTO visits (hospital_id, branch_id, visit_no, patient_id, appointment_id, doctor_id, department_id, visit_type, token_number, queue_status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,'OPD',$8,$9)`,
            [ctx.hospitalId, ctx.branchId, visitNo, cur.patient_id, id, cur.doctor_id, cur.department_id, cur.token_number || 1, qStatus]
          );
        } else {
          await tx.query(`UPDATE visits SET queue_status = $1, updated_at = NOW() WHERE appointment_id = $2`, [qStatus, id]);
        }
      } else if (data.status === "COMPLETED") {
        await tx.query(`UPDATE visits SET queue_status = 'COMPLETED', completed_at = NOW() WHERE appointment_id = $1`, [id]);
      }

      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "UPDATE",
        module: "appointments",
        entityType: "appointment",
        entityId: id,
        summary: `Updated ${cur.appointment_no} -> ${data.status || "Rescheduled"}`,
      });

      return upd.rows[0];
    });

    return apiSuccess({ appointment: updated });
  } catch (err) {
    return apiError(err);
  }
}
