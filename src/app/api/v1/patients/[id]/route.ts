import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const updatePatientSchema = z.object({
  fullName: z.string().min(2).optional(),
  mobile: z.string().min(10).optional(),
  email: z.string().email().optional().or(z.literal("")).nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  pinCode: z.string().optional().nullable(),
  bloodGroup: z.string().optional().nullable(),
  patientCategory: z.string().optional(),
  allergiesSummary: z.string().optional().nullable(),
  chronicConditions: z.string().optional().nullable(),
  currentMedications: z.string().optional().nullable(),
  status: z.enum(["ACTIVE", "INACTIVE", "DECEASED"]).optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth("patients", "view");
    const { id } = await params;
    const db = await getDb();

    const patRes = await db.query(
      `SELECT * FROM patients WHERE id = $1 AND hospital_id = $2 AND deleted_at IS NULL`,
      [id, ctx.hospitalId]
    );
    if (!patRes.rows[0]) {
      return apiSuccess({ error: "Patient not found" }, 404);
    }

    const [
      allergies,
      appointments,
      visits,
      vitals,
      consultations,
      prescriptions,
      labOrders,
      radiologyOrders,
      admissions,
      invoices,
      payments,
      followups,
    ] = await Promise.all([
      db.query(`SELECT * FROM allergies WHERE patient_id = $1 ORDER BY recorded_at DESC`, [id]),
      db.query(
        `SELECT a.*, d.full_name AS doctor_name, dep.name AS department_name
         FROM appointments a JOIN doctors d ON d.id = a.doctor_id JOIN departments dep ON dep.id = a.department_id
         WHERE a.patient_id = $1 ORDER BY a.appointment_date DESC, a.slot_time DESC`,
        [id]
      ),
      db.query(
        `SELECT v.*, d.full_name AS doctor_name, dep.name AS department_name
         FROM visits v JOIN doctors d ON d.id = v.doctor_id JOIN departments dep ON dep.id = v.department_id
         WHERE v.patient_id = $1 ORDER BY v.created_at DESC`,
        [id]
      ),
      db.query(`SELECT * FROM vitals WHERE patient_id = $1 ORDER BY recorded_at DESC`, [id]),
      db.query(
        `SELECT c.*, d.full_name AS doctor_name,
                (SELECT json_agg(dg.*) FROM diagnoses dg WHERE dg.consultation_id = c.id) AS diagnoses
         FROM consultations c JOIN doctors d ON d.id = c.doctor_id
         WHERE c.patient_id = $1 ORDER BY c.created_at DESC`,
        [id]
      ),
      db.query(
        `SELECT pr.*, d.full_name AS doctor_name,
                (SELECT json_agg(pi.*) FROM prescription_items pi WHERE pi.prescription_id = pr.id) AS items
         FROM prescriptions pr JOIN doctors d ON d.id = pr.doctor_id
         WHERE pr.patient_id = $1 ORDER BY pr.created_at DESC`,
        [id]
      ),
      db.query(
        `SELECT lo.*, d.full_name AS doctor_name,
                (SELECT json_agg(json_build_object('test_name', lt.name, 'result_value', lr.result_value, 'unit', lr.unit, 'abnormal_flag', lr.abnormal_flag, 'status', lr.status))
                 FROM lab_results lr JOIN lab_tests lt ON lt.id = lr.lab_test_id WHERE lr.lab_order_id = lo.id) AS results
         FROM lab_orders lo LEFT JOIN doctors d ON d.id = lo.doctor_id
         WHERE lo.patient_id = $1 ORDER BY lo.ordered_at DESC`,
        [id]
      ),
      db.query(
        `SELECT ro.*, rr.findings, rr.impression
         FROM radiology_orders ro LEFT JOIN radiology_reports rr ON rr.radiology_order_id = ro.id
         WHERE ro.patient_id = $1 ORDER BY ro.created_at DESC`,
        [id]
      ),
      db.query(
        `SELECT ad.*, w.name AS ward_name, b.bed_number, d.full_name AS doctor_name
         FROM admissions ad
         JOIN wards w ON w.id = ad.ward_id
         JOIN beds b ON b.id = ad.bed_id
         JOIN doctors d ON d.id = ad.attending_doctor_id
         WHERE ad.patient_id = $1 ORDER BY ad.admitted_at DESC`,
        [id]
      ),
      db.query(`SELECT * FROM invoices WHERE patient_id = $1 ORDER BY issued_at DESC`, [id]),
      db.query(`SELECT * FROM payments WHERE patient_id = $1 ORDER BY paid_at DESC`, [id]),
      db.query(`SELECT * FROM followups WHERE patient_id = $1 ORDER BY scheduled_date DESC`, [id]),
    ]);

    // Build chronological timeline
    const timeline: Array<{ id: string; type: string; title: string; subtitle: string; timestamp: string }> = [];
    for (const a of appointments.rows as Array<Record<string, unknown>>) {
      timeline.push({
        id: String(a.id),
        type: "APPOINTMENT",
        title: `Appointment ${a.appointment_no} (${a.status})`,
        subtitle: `${a.doctor_name} · ${a.department_name}`,
        timestamp: String(a.created_at),
      });
    }
    for (const c of consultations.rows as Array<Record<string, unknown>>) {
      timeline.push({
        id: String(c.id),
        type: "CONSULTATION",
        title: `Clinical Consultation · ${c.doctor_name}`,
        subtitle: String(c.chief_complaints || ""),
        timestamp: String(c.created_at),
      });
    }
    for (const pr of prescriptions.rows as Array<Record<string, unknown>>) {
      timeline.push({
        id: String(pr.id),
        type: "PRESCRIPTION",
        title: `Prescription ${pr.rx_no}`,
        subtitle: `Issued by ${pr.doctor_name}`,
        timestamp: String(pr.created_at),
      });
    }
    for (const ad of admissions.rows as Array<Record<string, unknown>>) {
      timeline.push({
        id: String(ad.id),
        type: "ADMISSION",
        title: `IPD Admission ${ad.admission_no} (${ad.status})`,
        subtitle: `${ad.ward_name} · Bed ${ad.bed_number}`,
        timestamp: String(ad.admitted_at),
      });
    }
    for (const inv of invoices.rows as Array<Record<string, unknown>>) {
      timeline.push({
        id: String(inv.id),
        type: "BILLING",
        title: `Invoice ${inv.invoice_no} — ₹${inv.total_amount}`,
        subtitle: `Status: ${inv.status}`,
        timestamp: String(inv.issued_at),
      });
    }
    timeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return apiSuccess({
      patient: patRes.rows[0],
      allergies: allergies.rows,
      appointments: appointments.rows,
      visits: visits.rows,
      vitals: vitals.rows,
      consultations: consultations.rows,
      prescriptions: prescriptions.rows,
      labOrders: labOrders.rows,
      radiologyOrders: radiologyOrders.rows,
      admissions: admissions.rows,
      invoices: invoices.rows,
      payments: payments.rows,
      followups: followups.rows,
      timeline,
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth("patients", "edit");
    const { id } = await params;
    const body = await req.json();
    const data = updatePatientSchema.parse(body);
    const db = await getDb();

    const updated = await db.query(
      `UPDATE patients
       SET full_name = COALESCE($1, full_name),
           mobile = COALESCE($2, mobile),
           email = COALESCE($3, email),
           address = COALESCE($4, address),
           city = COALESCE($5, city),
           state = COALESCE($6, state),
           pin_code = COALESCE($7, pin_code),
           blood_group = COALESCE($8, blood_group),
           patient_category = COALESCE($9, patient_category),
           allergies_summary = COALESCE($10, allergies_summary),
           chronic_conditions = COALESCE($11, chronic_conditions),
           current_medications = COALESCE($12, current_medications),
           status = COALESCE($13, status),
           updated_at = NOW()
       WHERE id = $14 AND hospital_id = $15 AND deleted_at IS NULL
       RETURNING *`,
      [
        data.fullName ?? null, data.mobile ?? null, data.email ?? null, data.address ?? null,
        data.city ?? null, data.state ?? null, data.pinCode ?? null, data.bloodGroup ?? null,
        data.patientCategory ?? null, data.allergiesSummary ?? null, data.chronicConditions ?? null,
        data.currentMedications ?? null, data.status ?? null, id, ctx.hospitalId,
      ]
    );

    if (!updated.rows[0]) {
      return apiSuccess({ error: "Patient not found" }, 404);
    }

    await writeAuditLog(db, {
      hospitalId: ctx.hospitalId,
      userId: ctx.userId,
      userName: ctx.fullName,
      action: "UPDATE",
      module: "patients",
      entityType: "patient",
      entityId: id,
      summary: `Updated patient profile ${updated.rows[0].uhid}`,
    });

    return apiSuccess({ patient: updated.rows[0] });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth("patients", "delete");
    const { id } = await params;
    const db = await getDb();

    const res = await db.query<{ uhid: string; full_name: string }>(
      `UPDATE patients SET deleted_at = NOW(), status = 'INACTIVE' WHERE id = $1 AND hospital_id = $2 RETURNING uhid, full_name`,
      [id, ctx.hospitalId]
    );
    if (!res.rows[0]) return apiSuccess({ error: "Patient not found" }, 404);

    await writeAuditLog(db, {
      hospitalId: ctx.hospitalId,
      userId: ctx.userId,
      userName: ctx.fullName,
      action: "SOFT_DELETE",
      module: "patients",
      entityType: "patient",
      entityId: id,
      summary: `Archived patient ${res.rows[0].full_name} (${res.rows[0].uhid})`,
    });

    return apiSuccess({ archived: true });
  } catch (err) {
    return apiError(err);
  }
}
