import { NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { requireAuth } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth();
    const q = (req.nextUrl.searchParams.get("q") || "").trim();
    if (q.length < 2) {
      return apiSuccess({
        patients: [],
        appointments: [],
        invoices: [],
        doctors: [],
        admissions: [],
        labOrders: [],
      });
    }
    const pattern = `%${q}%`;
    const db = await getDb();

    const [patients, appointments, invoices, doctors, admissions, labOrders] = await Promise.all([
      db.query(
        `SELECT id, uhid, full_name, mobile, gender, age_years FROM patients
         WHERE hospital_id = $1 AND deleted_at IS NULL
           AND (full_name ILIKE $2 OR uhid ILIKE $2 OR mobile ILIKE $2)
         LIMIT 5`,
        [ctx.hospitalId, pattern]
      ),
      db.query(
        `SELECT a.id, a.appointment_no, a.appointment_date::text, a.slot_time, a.status, p.full_name AS patient_name
         FROM appointments a JOIN patients p ON p.id = a.patient_id
         WHERE a.hospital_id = $1 AND (a.appointment_no ILIKE $2 OR p.full_name ILIKE $2)
         ORDER BY a.appointment_date DESC LIMIT 5`,
        [ctx.hospitalId, pattern]
      ),
      db.query(
        `SELECT i.id, i.invoice_no, i.total_amount, i.status, p.full_name AS patient_name
         FROM invoices i JOIN patients p ON p.id = i.patient_id
         WHERE i.hospital_id = $1 AND (i.invoice_no ILIKE $2 OR p.full_name ILIKE $2)
         ORDER BY i.issued_at DESC LIMIT 5`,
        [ctx.hospitalId, pattern]
      ),
      db.query(
        `SELECT d.id, d.full_name, d.specialization, dep.name AS department_name
         FROM doctors d JOIN departments dep ON dep.id = d.department_id
         WHERE d.hospital_id = $1 AND (d.full_name ILIKE $2 OR d.specialization ILIKE $2)
         LIMIT 5`,
        [ctx.hospitalId, pattern]
      ),
      db.query(
        `SELECT ad.id, ad.admission_no, ad.status, p.full_name AS patient_name, w.name AS ward_name
         FROM admissions ad
         JOIN patients p ON p.id = ad.patient_id
         JOIN wards w ON w.id = ad.ward_id
         WHERE ad.hospital_id = $1 AND (ad.admission_no ILIKE $2 OR p.full_name ILIKE $2)
         ORDER BY ad.admitted_at DESC LIMIT 5`,
        [ctx.hospitalId, pattern]
      ),
      db.query(
        `SELECT lo.id, lo.order_no, lo.status, p.full_name AS patient_name
         FROM lab_orders lo JOIN patients p ON p.id = lo.patient_id
         WHERE lo.hospital_id = $1 AND (lo.order_no ILIKE $2 OR p.full_name ILIKE $2)
         ORDER BY lo.ordered_at DESC LIMIT 5`,
        [ctx.hospitalId, pattern]
      ),
    ]);

    return apiSuccess({
      patients: patients.rows,
      appointments: appointments.rows,
      invoices: invoices.rows,
      doctors: doctors.rows,
      admissions: admissions.rows,
      labOrders: labOrders.rows,
    });
  } catch (err) {
    return apiError(err);
  }
}
