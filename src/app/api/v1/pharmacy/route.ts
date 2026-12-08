import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const dispenseSchema = z.object({
  action: z.literal("DISPENSE"),
  medicineId: z.string().uuid(),
  quantity: z.coerce.number().int().positive(),
  patientId: z.string().uuid().optional().nullable(),
});

const addBatchSchema = z.object({
  action: z.literal("ADD_BATCH"),
  medicineId: z.string().uuid(),
  batchNumber: z.string().min(2),
  quantity: z.coerce.number().int().positive(),
  purchasePrice: z.coerce.number().positive(),
  sellingPrice: z.coerce.number().positive(),
  expiryDate: z.string().min(10),
});

export async function GET() {
  try {
    const ctx = await requireAuth("pharmacy", "view");
    const db = await getDb();

    const [medicines, batches, txns] = await Promise.all([
      db.query(
        `SELECT m.*, COALESCE(SUM(b.quantity_on_hand) FILTER (WHERE b.expiry_date >= CURRENT_DATE), 0)::int AS available_stock,
                MIN(b.expiry_date) FILTER (WHERE b.quantity_on_hand > 0)::text AS earliest_expiry
         FROM medicines m
         LEFT JOIN medicine_batches b ON b.medicine_id = m.id
         WHERE m.hospital_id = $1
         GROUP BY m.id
         ORDER BY m.name ASC`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT b.*, m.name AS medicine_name, m.generic_name, m.unit, s.name AS supplier_name
         FROM medicine_batches b
         JOIN medicines m ON m.id = b.medicine_id
         LEFT JOIN suppliers s ON s.id = b.supplier_id
         WHERE b.hospital_id = $1
         ORDER BY b.expiry_date ASC`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT pt.*, m.name AS medicine_name, b.batch_number, p.full_name AS patient_name
         FROM pharmacy_transactions pt
         JOIN medicines m ON m.id = pt.medicine_id
         JOIN medicine_batches b ON b.id = pt.batch_id
         LEFT JOIN patients p ON p.id = pt.patient_id
         WHERE pt.hospital_id = $1
         ORDER BY pt.created_at DESC LIMIT 30`,
        [ctx.hospitalId]
      ),
    ]);

    return apiSuccess({ medicines: medicines.rows, batches: batches.rows, transactions: txns.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("pharmacy", "edit");
    const body = await req.json();
    const db = await getDb();

    if (body.action === "ADD_BATCH") {
      const data = addBatchSchema.parse(body);
      const res = await db.query(
        `INSERT INTO medicine_batches (hospital_id, branch_id, medicine_id, batch_number, purchase_price, selling_price, mrp, quantity_on_hand, expiry_date)
         VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8::date) RETURNING *`,
        [ctx.hospitalId, ctx.branchId, data.medicineId, data.batchNumber, data.purchasePrice, data.sellingPrice, data.quantity, data.expiryDate]
      );
      return apiSuccess({ batch: res.rows[0] }, 201);
    }

    // FEFO (First-Expired, First-Out) Dispensing with expired stock protection
    const data = dispenseSchema.parse(body);
    const out = await db.transaction(async (tx) => {
      const batches = await tx.query<{ id: string; quantity_on_hand: number; selling_price: string; batch_number: string }>(
        `SELECT id, quantity_on_hand, selling_price, batch_number
         FROM medicine_batches
         WHERE hospital_id = $1 AND medicine_id = $2 AND quantity_on_hand > 0 AND expiry_date >= CURRENT_DATE
         ORDER BY expiry_date ASC
         FOR UPDATE`,
        [ctx.hospitalId, data.medicineId]
      );

      const totalAvail = batches.rows.reduce((s, b) => s + Number(b.quantity_on_hand), 0);
      if (totalAvail < data.quantity) {
        throw new Error(`Insufficient non-expired stock. Available: ${totalAvail}, Requested: ${data.quantity}`);
      }

      let remaining = data.quantity;
      const usedBatches: string[] = [];
      for (const b of batches.rows) {
        if (remaining <= 0) break;
        const deduct = Math.min(remaining, Number(b.quantity_on_hand));
        await tx.query(`UPDATE medicine_batches SET quantity_on_hand = quantity_on_hand - $1 WHERE id = $2`, [deduct, b.id]);
        await tx.query(
          `INSERT INTO pharmacy_transactions (hospital_id, branch_id, patient_id, medicine_id, batch_id, tx_type, quantity, unit_price, total_amount, performed_by)
           VALUES ($1,$2,$3,$4,$5,'DISPENSE',$6,$7,$8,$9)`,
          [ctx.hospitalId, ctx.branchId, data.patientId || null, data.medicineId, b.id, deduct, b.selling_price, deduct * Number(b.selling_price), ctx.userId]
        );
        usedBatches.push(`${b.batch_number} (${deduct})`);
        remaining -= deduct;
      }

      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "DISPENSE",
        module: "pharmacy",
        entityType: "medicine",
        entityId: data.medicineId,
        summary: `FEFO dispensed ${data.quantity} units from batches: ${usedBatches.join(", ")}`,
      });

      return { dispensed: data.quantity, batches: usedBatches };
    });

    return apiSuccess(out);
  } catch (err) {
    return apiError(err);
  }
}
