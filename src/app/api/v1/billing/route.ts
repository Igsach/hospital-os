import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const createInvoiceSchema = z.object({
  action: z.literal("CREATE_INVOICE"),
  patientId: z.string().uuid(),
  category: z.enum(["OPD", "IPD", "PHARMACY", "LAB", "RADIOLOGY", "PROCEDURE", "EMERGENCY", "PACKAGE"]),
  discountAmount: z.coerce.number().min(0).default(0),
  items: z.array(
    z.object({
      description: z.string().min(2),
      quantity: z.coerce.number().int().min(1),
      unitPrice: z.coerce.number().min(0),
      taxRuleId: z.string().uuid().optional().nullable(),
    })
  ).min(1),
  initialPaymentAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(["CASH", "UPI", "CARD", "BANK_TRANSFER", "ONLINE"]).default("UPI"),
});

const recordPaymentSchema = z.object({
  action: z.literal("RECORD_PAYMENT"),
  invoiceId: z.string().uuid(),
  amount: z.coerce.number().positive(),
  paymentMethod: z.enum(["CASH", "UPI", "CARD", "BANK_TRANSFER", "ONLINE"]),
  referenceNo: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("billing", "view");
    const db = await getDb();

    const [invoices, payments, taxRules] = await Promise.all([
      db.query(
        `SELECT i.*, p.full_name AS patient_name, p.uhid, p.mobile,
                (SELECT json_agg(ii.*) FROM invoice_items ii WHERE ii.invoice_id = i.id) AS items
         FROM invoices i
         JOIN patients p ON p.id = i.patient_id
         WHERE i.hospital_id = $1
         ORDER BY i.issued_at DESC LIMIT 80`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT pay.*, p.full_name AS patient_name, i.invoice_no
         FROM payments pay
         JOIN patients p ON p.id = pay.patient_id
         JOIN invoices i ON i.id = pay.invoice_id
         WHERE pay.hospital_id = $1
         ORDER BY pay.paid_at DESC LIMIT 50`,
        [ctx.hospitalId]
      ),
      db.query(`SELECT * FROM tax_rules WHERE hospital_id = $1 AND is_active = TRUE ORDER BY rate_percent ASC`, [ctx.hospitalId]),
    ]);

    return apiSuccess({ invoices: invoices.rows, payments: payments.rows, taxRules: taxRules.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("billing", "create");
    const body = await req.json();
    const db = await getDb();

    if (body.action === "RECORD_PAYMENT") {
      const data = recordPaymentSchema.parse(body);
      const out = await db.transaction(async (tx) => {
        const invRes = await tx.query<{ id: string; invoice_no: string; patient_id: string; total_amount: string; paid_amount: string; balance_due: string }>(
          `SELECT * FROM invoices WHERE id = $1 AND hospital_id = $2 FOR UPDATE`,
          [data.invoiceId, ctx.hospitalId]
        );
        const inv = invRes.rows[0];
        if (!inv) throw new Error("Invoice not found");
        const balance = Number(inv.balance_due);
        if (data.amount > balance + 0.01) throw new Error("Payment amount exceeds balance due");

        const newPaid = Number(inv.paid_amount) + data.amount;
        const newDue = Math.max(0, Number(inv.total_amount) - newPaid);
        const newStatus = newDue <= 0.01 ? "PAID" : "PARTIAL";

        await tx.query(
          `UPDATE invoices SET paid_amount = $1, balance_due = $2, status = $3, updated_at = NOW() WHERE id = $4`,
          [newPaid, newDue, newStatus, inv.id]
        );

        const pCnt = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM payments WHERE hospital_id = $1`, [ctx.hospitalId]);
        const rcptNo = `RCPT-2026-${String(Number(pCnt.rows[0]?.count ?? 0) + 2001)}`;

        const pay = await tx.query(
          `INSERT INTO payments (hospital_id, branch_id, receipt_no, invoice_id, patient_id, amount, payment_method, reference_no, received_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
          [ctx.hospitalId, ctx.branchId, rcptNo, inv.id, inv.patient_id, data.amount, data.paymentMethod, data.referenceNo || null, ctx.userId]
        );

        const jCnt = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM ledger_entries WHERE hospital_id = $1`, [ctx.hospitalId]);
        const jNo = `JRN-${3001 + Number(jCnt.rows[0]?.count ?? 0)}`;
        await tx.query(
          `INSERT INTO ledger_entries (hospital_id, branch_id, entry_no, account_code, account_name, debit, credit, reference_type, reference_id, narration, posted_by)
           VALUES ($1,$2,$3,'1010','Cash & Bank Collections',$4,0,'PAYMENT',$5,$6,$7),
                  ($1,$2,$3,'1200','Accounts Receivable',0,$4,'PAYMENT',$5,$6,$7)`,
          [ctx.hospitalId, ctx.branchId, jNo, data.amount, inv.id, `Collection ${rcptNo} against ${inv.invoice_no}`, ctx.userId]
        );

        await writeAuditLog(tx, {
          hospitalId: ctx.hospitalId,
          userId: ctx.userId,
          userName: ctx.fullName,
          action: "PAYMENT",
          module: "billing",
          entityType: "invoice",
          entityId: inv.id,
          summary: `Collected ₹${data.amount} (${data.paymentMethod}) on ${inv.invoice_no}`,
        });
        return pay.rows[0];
      });
      return apiSuccess({ payment: out }, 201);
    }

    const data = createInvoiceSchema.parse(body);
    const out = await db.transaction(async (tx) => {
      const rulesRes = await tx.query<{ id: string; rate_percent: string }>(`SELECT id, rate_percent FROM tax_rules WHERE hospital_id = $1`, [ctx.hospitalId]);
      const ruleRate = new Map(rulesRes.rows.map((r) => [r.id, Number(r.rate_percent)]));

      let subtotal = 0;
      let taxTotal = 0;
      const computedItems = data.items.map((item) => {
        const base = item.quantity * item.unitPrice;
        const rate = item.taxRuleId ? (ruleRate.get(item.taxRuleId) ?? 0) : 0;
        const taxAmt = Number(((base * rate) / 100).toFixed(2));
        subtotal += base;
        taxTotal += taxAmt;
        return { ...item, rate, taxAmt, lineTotal: Number((base + taxAmt).toFixed(2)) };
      });

      const totalAmount = Math.max(0, subtotal - data.discountAmount + taxTotal);
      const paidAmount = Math.min(totalAmount, data.initialPaymentAmount);
      const balanceDue = Math.max(0, totalAmount - paidAmount);
      const status = balanceDue <= 0.01 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";

      const cnt = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM invoices WHERE hospital_id = $1`, [ctx.hospitalId]);
      const invNo = `INV-2026-${String(Number(cnt.rows[0]?.count ?? 0) + 1001)}`;

      const invRes = await tx.query<{ id: string }>(
        `INSERT INTO invoices (hospital_id, branch_id, invoice_no, patient_id, category, subtotal, discount_amount, tax_amount, total_amount, paid_amount, balance_due, status, issued_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
        [ctx.hospitalId, ctx.branchId, invNo, data.patientId, data.category, subtotal, data.discountAmount, taxTotal, totalAmount, paidAmount, balanceDue, status, ctx.userId]
      );

      for (const it of computedItems) {
        await tx.query(
          `INSERT INTO invoice_items (invoice_id, item_type, description, quantity, unit_price, tax_rule_id, tax_rate, tax_amount, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [invRes.rows[0].id, data.category, it.description, it.quantity, it.unitPrice, it.taxRuleId || null, it.rate, it.taxAmt, it.lineTotal]
        );
      }

      if (paidAmount > 0) {
        const pCnt = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM payments WHERE hospital_id = $1`, [ctx.hospitalId]);
        const rcptNo = `RCPT-2026-${String(Number(pCnt.rows[0]?.count ?? 0) + 2001)}`;
        await tx.query(
          `INSERT INTO payments (hospital_id, branch_id, receipt_no, invoice_id, patient_id, amount, payment_method, received_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [ctx.hospitalId, ctx.branchId, rcptNo, invRes.rows[0].id, data.patientId, paidAmount, data.paymentMethod, ctx.userId]
        );
      }

      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "CREATE",
        module: "billing",
        entityType: "invoice",
        entityId: invRes.rows[0].id,
        summary: `Generated ${invNo} for ₹${totalAmount} (${status})`,
      });

      return invRes.rows[0];
    });

    return apiSuccess({ invoice: out }, 201);
  } catch (err) {
    return apiError(err);
  }
}
