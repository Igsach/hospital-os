import { NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth();
    const section = req.nextUrl.searchParams.get("section") || "all";
    const db = await getDb();

    if (section === "crm") {
      const [followups, feedback] = await Promise.all([
        db.query(
          `SELECT f.*, p.full_name AS patient_name, p.uhid, p.mobile, d.full_name AS doctor_name
           FROM followups f JOIN patients p ON p.id = f.patient_id LEFT JOIN doctors d ON d.id = f.doctor_id
           WHERE f.hospital_id = $1 ORDER BY f.scheduled_date ASC`,
          [ctx.hospitalId]
        ),
        db.query(
          `SELECT fb.*, p.full_name AS patient_name, dep.name AS department_name
           FROM feedback fb JOIN patients p ON p.id = fb.patient_id LEFT JOIN departments dep ON dep.id = fb.department_id
           WHERE fb.hospital_id = $1 ORDER BY fb.created_at DESC`,
          [ctx.hospitalId]
        ),
      ]);
      return apiSuccess({ followups: followups.rows, feedback: feedback.rows });
    }

    if (section === "insurance") {
      const claims = await db.query(
        `SELECT ic.*, p.full_name AS patient_name, p.uhid
         FROM insurance_claims ic JOIN patients p ON p.id = ic.patient_id
         WHERE ic.hospital_id = $1 ORDER BY ic.submitted_at DESC`,
        [ctx.hospitalId]
      );
      return apiSuccess({ claims: claims.rows });
    }

    if (section === "hr") {
      const employees = await db.query(
        `SELECT e.*, dep.name AS department_name
         FROM employees e LEFT JOIN departments dep ON dep.id = e.department_id
         WHERE e.hospital_id = $1 ORDER BY e.employee_code ASC`,
        [ctx.hospitalId]
      );
      return apiSuccess({ employees: employees.rows });
    }

    if (section === "finance") {
      const [expenses, ledger] = await Promise.all([
        db.query(`SELECT * FROM expenses WHERE hospital_id = $1 ORDER BY expense_date DESC`, [ctx.hospitalId]),
        db.query(`SELECT * FROM ledger_entries WHERE hospital_id = $1 ORDER BY posted_at DESC LIMIT 40`, [ctx.hospitalId]),
      ]);
      return apiSuccess({ expenses: expenses.rows, ledger: ledger.rows });
    }

    const [radiology, ot, bloodBank, ambulance, suppliers, purchaseOrders] = await Promise.all([
      db.query(
        `SELECT ro.*, p.full_name AS patient_name, p.uhid, d.full_name AS doctor_name
         FROM radiology_orders ro JOIN patients p ON p.id = ro.patient_id LEFT JOIN doctors d ON d.id = ro.doctor_id
         WHERE ro.hospital_id = $1 ORDER BY ro.created_at DESC`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT ot.*, p.full_name AS patient_name, p.uhid, d.full_name AS surgeon_name
         FROM ot_schedules ot JOIN patients p ON p.id = ot.patient_id JOIN doctors d ON d.id = ot.surgeon_id
         WHERE ot.hospital_id = $1 ORDER BY ot.scheduled_at ASC`,
        [ctx.hospitalId]
      ),
      db.query(`SELECT * FROM blood_bank_units WHERE hospital_id = $1 ORDER BY expiry_date ASC`, [ctx.hospitalId]),
      db.query(`SELECT * FROM ambulance_dispatches WHERE hospital_id = $1`, [ctx.hospitalId]),
      db.query(`SELECT * FROM suppliers WHERE hospital_id = $1`, [ctx.hospitalId]),
      db.query(
        `SELECT po.*, s.name AS supplier_name FROM purchase_orders po JOIN suppliers s ON s.id = po.supplier_id
         WHERE po.hospital_id = $1 ORDER BY po.created_at DESC`,
        [ctx.hospitalId]
      ),
    ]);

    return apiSuccess({
      radiology: radiology.rows,
      ot: ot.rows,
      bloodBank: bloodBank.rows,
      ambulance: ambulance.rows,
      suppliers: suppliers.rows,
      purchaseOrders: purchaseOrders.rows,
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth();
    const body = await req.json();
    const db = await getDb();

    if (body.kind === "CREATE_FOLLOWUP") {
      const r = await db.query(
        `INSERT INTO followups (hospital_id, patient_id, doctor_id, scheduled_date, channel, purpose, status)
         VALUES ($1,$2,$3,$4::date,$5,$6,'SCHEDULED') RETURNING *`,
        [ctx.hospitalId, body.patientId, body.doctorId || null, body.scheduledDate, body.channel || "WHATSAPP", body.purpose]
      );
      return apiSuccess({ followup: r.rows[0] }, 201);
    }

    if (body.kind === "CREATE_EXPENSE") {
      const cnt = await db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM expenses WHERE hospital_id = $1`, [ctx.hospitalId]);
      const expNo = `EXP-2026-${String(Number(cnt.rows[0]?.count ?? 0) + 1).padStart(2, "0")}`;
      const r = await db.query(
        `INSERT INTO expenses (hospital_id, branch_id, expense_no, category, vendor_name, amount, payment_method, description, approved_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [ctx.hospitalId, ctx.branchId, expNo, body.category, body.vendorName, Number(body.amount), body.paymentMethod || "BANK_TRANSFER", body.description || "", ctx.userId]
      );
      await writeAuditLog(db, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "CREATE",
        module: "finance",
        entityType: "expense",
        entityId: r.rows[0].id as string,
        summary: `Recorded expense ${expNo} (₹${body.amount})`,
      });
      return apiSuccess({ expense: r.rows[0] }, 201);
    }

    return apiSuccess({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
