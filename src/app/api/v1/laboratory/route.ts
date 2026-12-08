import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const createOrderSchema = z.object({
  action: z.literal("CREATE_ORDER"),
  patientId: z.string().uuid(),
  doctorId: z.string().uuid().optional().nullable(),
  labTestId: z.string().uuid(),
  priority: z.enum(["ROUTINE", "URGENT", "STAT"]).default("ROUTINE"),
});

const updateResultSchema = z.object({
  action: z.literal("UPDATE_STAGE"),
  orderId: z.string().uuid(),
  status: z.enum(["SAMPLE_COLLECTED", "PROCESSING", "VERIFIED", "RELEASED"]),
  resultValue: z.string().optional().nullable(),
  abnormalFlag: z.enum(["NORMAL", "LOW", "HIGH", "CRITICAL"]).optional(),
  pathologistNotes: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("laboratory", "view");
    const db = await getDb();

    const [tests, orders] = await Promise.all([
      db.query(`SELECT * FROM lab_tests WHERE hospital_id = $1 AND is_active = TRUE ORDER BY category, name`, [ctx.hospitalId]),
      db.query(
        `SELECT lo.*, p.full_name AS patient_name, p.uhid, d.full_name AS doctor_name,
                (SELECT json_agg(json_build_object(
                  'id', lr.id, 'test_name', lt.name, 'test_code', lt.code,
                  'result_value', lr.result_value, 'unit', lr.unit,
                  'reference_range', lr.reference_range, 'abnormal_flag', lr.abnormal_flag, 'status', lr.status
                )) FROM lab_results lr JOIN lab_tests lt ON lt.id = lr.lab_test_id WHERE lr.lab_order_id = lo.id) AS results
         FROM lab_orders lo
         JOIN patients p ON p.id = lo.patient_id
         LEFT JOIN doctors d ON d.id = lo.doctor_id
         WHERE lo.hospital_id = $1
         ORDER BY lo.ordered_at DESC LIMIT 60`,
        [ctx.hospitalId]
      ),
    ]);

    return apiSuccess({ tests: tests.rows, orders: orders.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("laboratory", "edit");
    const body = await req.json();
    const db = await getDb();

    if (body.action === "UPDATE_STAGE") {
      const data = updateResultSchema.parse(body);
      await db.transaction(async (tx) => {
        await tx.query(`UPDATE lab_orders SET status = $1, updated_at = NOW() WHERE id = $2 AND hospital_id = $3`, [data.status, data.orderId, ctx.hospitalId]);
        if (data.status === "SAMPLE_COLLECTED") {
          await tx.query(
            `INSERT INTO lab_samples (hospital_id, lab_order_id, barcode, sample_type, collected_by)
             VALUES ($1,$2,$3,'Blood',$4)`,
            [ctx.hospitalId, data.orderId, `SMP-${Date.now().toString().slice(-6)}`, ctx.userId]
          );
        }
        if (data.resultValue !== undefined || data.status === "VERIFIED" || data.status === "RELEASED") {
          await tx.query(
            `UPDATE lab_results
             SET result_value = COALESCE($1, result_value),
                 abnormal_flag = COALESCE($2, abnormal_flag),
                 pathologist_notes = COALESCE($3, pathologist_notes),
                 status = CASE WHEN $4 IN ('VERIFIED','RELEASED') THEN 'VERIFIED' ELSE 'ENTERED' END,
                 verified_by = CASE WHEN $4 IN ('VERIFIED','RELEASED') THEN $5 ELSE verified_by END,
                 verified_at = CASE WHEN $4 IN ('VERIFIED','RELEASED') THEN NOW() ELSE verified_at END,
                 entered_at = COALESCE(entered_at, NOW())
             WHERE lab_order_id = $6`,
            [data.resultValue || null, data.abnormalFlag || null, data.pathologistNotes || null, data.status, ctx.userId, data.orderId]
          );
        }
        await writeAuditLog(tx, {
          hospitalId: ctx.hospitalId,
          userId: ctx.userId,
          userName: ctx.fullName,
          action: "LAB_STAGE",
          module: "laboratory",
          entityType: "lab_order",
          entityId: data.orderId,
          summary: `Updated lab order status to ${data.status}`,
        });
      });
      return apiSuccess({ updated: true });
    }

    const data = createOrderSchema.parse(body);
    const out = await db.transaction(async (tx) => {
      const tRes = await tx.query<{ unit: string; reference_text: string }>(`SELECT unit, reference_text FROM lab_tests WHERE id = $1`, [data.labTestId]);
      const test = tRes.rows[0];
      if (!test) throw new Error("Lab test not found");

      const cnt = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM lab_orders WHERE hospital_id = $1`, [ctx.hospitalId]);
      const orderNo = `LAB-2026-${String(Number(cnt.rows[0]?.count ?? 0) + 501)}`;

      const lor = await tx.query<{ id: string }>(
        `INSERT INTO lab_orders (hospital_id, branch_id, order_no, patient_id, doctor_id, priority, status)
         VALUES ($1,$2,$3,$4,$5,$6,'ORDERED') RETURNING *`,
        [ctx.hospitalId, ctx.branchId, orderNo, data.patientId, data.doctorId || null, data.priority]
      );
      await tx.query(
        `INSERT INTO lab_results (hospital_id, lab_order_id, lab_test_id, unit, reference_range, status)
         VALUES ($1,$2,$3,$4,$5,'PENDING')`,
        [ctx.hospitalId, lor.rows[0].id, data.labTestId, test.unit, test.reference_text]
      );
      return lor.rows[0];
    });

    return apiSuccess({ order: out }, 201);
  } catch (err) {
    return apiError(err);
  }
}
