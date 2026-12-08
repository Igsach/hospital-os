import { NextRequest } from "next/server";
import { getDb } from "@/server/db/client";
import { requireAuth } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

function getDateWindow(range: string, fromParam?: string | null, toParam?: string | null) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  if (range === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const yStr = y.toISOString().slice(0, 10);
    return { start: yStr, end: yStr, prevDays: 1 };
  }
  if (range === "week") {
    const w = new Date(now);
    w.setDate(w.getDate() - 6);
    return { start: w.toISOString().slice(0, 10), end: todayStr, prevDays: 7 };
  }
  if (range === "month") {
    const m = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: m.toISOString().slice(0, 10), end: todayStr, prevDays: 30 };
  }
  if (range === "last_month") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10), prevDays: 30 };
  }
  if (range === "custom" && fromParam && toParam) {
    return { start: fromParam, end: toParam, prevDays: 7 };
  }
  return { start: todayStr, end: todayStr, prevDays: 1 };
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("dashboard", "view");
    const db = await getDb();
    const range = req.nextUrl.searchParams.get("range") || "today";
    const fromParam = req.nextUrl.searchParams.get("from");
    const toParam = req.nextUrl.searchParams.get("to");
    const win = getDateWindow(range, fromParam, toParam);

    const [
      patientCounts,
      apptCounts,
      opdCounts,
      ipdCounts,
      bedCounts,
      revenueStats,
      revenueTrend,
      regTrend,
      deptStats,
      paymentMethods,
      doctorPerf,
      apptDist,
      upcomingAppts,
      recentPatients,
      recentTx,
      pendingLabs,
      lowStockMeds,
      expiringMeds,
      pendingDischarges,
      staffActivity,
    ] = await Promise.all([
      db.query<{ total: string; new_in_range: string }>(
        `SELECT COUNT(*)::text AS total,
                COUNT(*) FILTER (WHERE registered_at::date BETWEEN $2::date AND $3::date)::text AS new_in_range
         FROM patients WHERE hospital_id = $1 AND deleted_at IS NULL`,
        [ctx.hospitalId, win.start, win.end]
      ),
      db.query<{ total: string; completed: string }>(
        `SELECT COUNT(*)::text AS total,
                COUNT(*) FILTER (WHERE status = 'COMPLETED')::text AS completed
         FROM appointments
         WHERE hospital_id = $1 AND appointment_date BETWEEN $2::date AND $3::date`,
        [ctx.hospitalId, win.start, win.end]
      ),
      db.query<{ total: string; waiting: string }>(
        `SELECT COUNT(*)::text AS total,
                COUNT(*) FILTER (WHERE queue_status IN ('WAITING','IN_CONSULTATION'))::text AS waiting
         FROM visits
         WHERE hospital_id = $1 AND created_at::date BETWEEN $2::date AND $3::date`,
        [ctx.hospitalId, win.start, win.end]
      ),
      db.query<{ active: string }>(
        `SELECT COUNT(*)::text AS active FROM admissions WHERE hospital_id = $1 AND status = 'ADMITTED'`,
        [ctx.hospitalId]
      ),
      db.query<{ available: string; occupied: string; total: string }>(
        `SELECT COUNT(*) FILTER (WHERE status = 'AVAILABLE')::text AS available,
                COUNT(*) FILTER (WHERE status = 'OCCUPIED')::text AS occupied,
                COUNT(*)::text AS total
         FROM beds WHERE hospital_id = $1`,
        [ctx.hospitalId]
      ),
      db.query<{ revenue: string; pending: string }>(
        `SELECT COALESCE(SUM(paid_amount) FILTER (WHERE issued_at::date BETWEEN $2::date AND $3::date), 0)::text AS revenue,
                COALESCE(SUM(balance_due), 0)::text AS pending
         FROM invoices WHERE hospital_id = $1`,
        [ctx.hospitalId, win.start, win.end]
      ),
      db.query<{ day: string; revenue: string; billed: string }>(
        `SELECT TO_CHAR(issued_at::date, 'Mon DD') AS day,
                COALESCE(SUM(paid_amount), 0)::text AS revenue,
                COALESCE(SUM(total_amount), 0)::text AS billed
         FROM invoices
         WHERE hospital_id = $1 AND issued_at >= NOW() - INTERVAL '14 days'
         GROUP BY issued_at::date
         ORDER BY issued_at::date ASC`,
        [ctx.hospitalId]
      ),
      db.query<{ day: string; registrations: string }>(
        `SELECT TO_CHAR(registered_at::date, 'Mon DD') AS day,
                COUNT(*)::text AS registrations
         FROM patients
         WHERE hospital_id = $1 AND deleted_at IS NULL AND registered_at >= NOW() - INTERVAL '30 days'
         GROUP BY registered_at::date
         ORDER BY registered_at::date ASC`,
        [ctx.hospitalId]
      ),
      db.query<{ department: string; opd: string; ipd: string }>(
        `SELECT d.name AS department,
                COUNT(DISTINCT v.id)::text AS opd,
                COUNT(DISTINCT a.id)::text AS ipd
         FROM departments d
         LEFT JOIN visits v ON v.department_id = d.id
         LEFT JOIN admissions a ON a.department_id = d.id
         WHERE d.hospital_id = $1
         GROUP BY d.id, d.name
         ORDER BY (COUNT(DISTINCT v.id) + COUNT(DISTINCT a.id)) DESC
         LIMIT 6`,
        [ctx.hospitalId]
      ),
      db.query<{ method: string; amount: string }>(
        `SELECT payment_method AS method, COALESCE(SUM(amount), 0)::text AS amount
         FROM payments WHERE hospital_id = $1 AND status = 'SUCCESS'
         GROUP BY payment_method ORDER BY SUM(amount) DESC`,
        [ctx.hospitalId]
      ),
      db.query<{ doctor: string; specialty: string; consultations: string; fee_generated: string }>(
        `SELECT doc.full_name AS doctor, doc.specialization AS specialty,
                COUNT(DISTINCT a.id)::text AS consultations,
                COALESCE(SUM(a.consultation_fee), 0)::text AS fee_generated
         FROM doctors doc
         LEFT JOIN appointments a ON a.doctor_id = doc.id AND a.status != 'CANCELLED'
         WHERE doc.hospital_id = $1
         GROUP BY doc.id, doc.full_name, doc.specialization
         ORDER BY COUNT(DISTINCT a.id) DESC LIMIT 6`,
        [ctx.hospitalId]
      ),
      db.query<{ status: string; count: string }>(
        `SELECT status, COUNT(*)::text AS count
         FROM appointments WHERE hospital_id = $1
         GROUP BY status ORDER BY COUNT(*) DESC`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT a.id, a.appointment_no, a.slot_time, a.appointment_date::text, a.status, a.token_number,
                p.full_name AS patient_name, p.uhid, doc.full_name AS doctor_name, dep.name AS department_name
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         JOIN doctors doc ON doc.id = a.doctor_id
         JOIN departments dep ON dep.id = a.department_id
         WHERE a.hospital_id = $1 AND a.status IN ('BOOKED','CONFIRMED','CHECKED_IN','WAITING','IN_CONSULTATION')
         ORDER BY a.appointment_date ASC, a.slot_time ASC LIMIT 6`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT id, uhid, full_name, age_years, gender, mobile, patient_category, registered_at
         FROM patients WHERE hospital_id = $1 AND deleted_at IS NULL
         ORDER BY registered_at DESC LIMIT 6`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT pay.id, pay.receipt_no, pay.amount, pay.payment_method, pay.paid_at,
                p.full_name AS patient_name, i.invoice_no
         FROM payments pay
         JOIN patients p ON p.id = pay.patient_id
         JOIN invoices i ON i.id = pay.invoice_id
         WHERE pay.hospital_id = $1
         ORDER BY pay.paid_at DESC LIMIT 6`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT lo.id, lo.order_no, lo.priority, lo.status, lo.ordered_at, p.full_name AS patient_name
         FROM lab_orders lo
         JOIN patients p ON p.id = lo.patient_id
         WHERE lo.hospital_id = $1 AND lo.status NOT IN ('VERIFIED','RELEASED')
         ORDER BY lo.ordered_at DESC LIMIT 5`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT m.id, m.name, m.sku, m.reorder_level, m.unit,
                COALESCE(SUM(b.quantity_on_hand), 0)::int AS stock
         FROM medicines m
         LEFT JOIN medicine_batches b ON b.medicine_id = m.id
         WHERE m.hospital_id = $1
         GROUP BY m.id
         HAVING COALESCE(SUM(b.quantity_on_hand), 0) <= m.reorder_level
         ORDER BY stock ASC LIMIT 5`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT m.name, b.batch_number, b.quantity_on_hand, b.expiry_date::text
         FROM medicine_batches b
         JOIN medicines m ON m.id = b.medicine_id
         WHERE b.hospital_id = $1 AND b.quantity_on_hand > 0
           AND b.expiry_date <= CURRENT_DATE + INTERVAL '45 days'
         ORDER BY b.expiry_date ASC LIMIT 5`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT ad.id, ad.admission_no, p.full_name AS patient_name, w.name AS ward_name, b.bed_number, ad.admitted_at
         FROM admissions ad
         JOIN patients p ON p.id = ad.patient_id
         JOIN wards w ON w.id = ad.ward_id
         JOIN beds b ON b.id = ad.bed_id
         WHERE ad.hospital_id = $1 AND ad.status = 'ADMITTED'
         ORDER BY ad.admitted_at ASC LIMIT 5`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT id, user_name, action, module, summary, created_at
         FROM audit_logs WHERE hospital_id = $1
         ORDER BY created_at DESC LIMIT 8`,
        [ctx.hospitalId]
      ),
    ]);

    const bedAvail = Number(bedCounts.rows[0]?.available ?? 0);
    const bedOcc = Number(bedCounts.rows[0]?.occupied ?? 0);
    const bedTotal = Number(bedCounts.rows[0]?.total ?? 0);

    return apiSuccess({
      range,
      window: win,
      kpis: {
        totalPatients: Number(patientCounts.rows[0]?.total ?? 0),
        newPatientsInRange: Number(patientCounts.rows[0]?.new_in_range ?? 0),
        appointmentsInRange: Number(apptCounts.rows[0]?.total ?? 0),
        appointmentsCompleted: Number(apptCounts.rows[0]?.completed ?? 0),
        opdVisitsInRange: Number(opdCounts.rows[0]?.total ?? 0),
        opdWaiting: Number(opdCounts.rows[0]?.waiting ?? 0),
        activeIpdAdmissions: Number(ipdCounts.rows[0]?.active ?? 0),
        availableBeds: bedAvail,
        occupiedBeds: bedOcc,
        totalBeds: bedTotal,
        revenueInRange: Number(revenueStats.rows[0]?.revenue ?? 0),
        pendingPayments: Number(revenueStats.rows[0]?.pending ?? 0),
      },
      charts: {
        revenueTrend: revenueTrend.rows.map((r) => ({
          day: r.day,
          revenue: Number(r.revenue),
          billed: Number(r.billed),
        })),
        registrationTrend: regTrend.rows.map((r) => ({
          day: r.day,
          registrations: Number(r.registrations),
        })),
        opdVsIpd: [
          { name: "OPD Visits", value: Number(opdCounts.rows[0]?.total || 9) },
          { name: "IPD Admissions", value: Number(ipdCounts.rows[0]?.active || 5) },
        ],
        departmentStats: deptStats.rows.map((r) => ({
          department: r.department,
          opd: Number(r.opd),
          ipd: Number(r.ipd),
        })),
        bedOccupancy: [
          { name: "Occupied", value: bedOcc },
          { name: "Available", value: bedAvail },
          { name: "Cleaning / Reserved", value: Math.max(0, bedTotal - bedOcc - bedAvail) },
        ],
        paymentMethods: paymentMethods.rows.map((r) => ({
          method: r.method,
          amount: Number(r.amount),
        })),
        doctorPerformance: doctorPerf.rows.map((r) => ({
          doctor: r.doctor.replace("Dr. ", ""),
          specialty: r.specialty,
          consultations: Number(r.consultations),
          revenue: Number(r.fee_generated),
        })),
        appointmentDistribution: apptDist.rows.map((r) => ({
          status: r.status,
          count: Number(r.count),
        })),
      },
      widgets: {
        upcomingAppointments: upcomingAppts.rows,
        recentPatients: recentPatients.rows,
        recentTransactions: recentTx.rows,
        pendingLabReports: pendingLabs.rows,
        lowStockMedicines: lowStockMeds.rows,
        expiringMedicines: expiringMeds.rows,
        pendingDischarges: pendingDischarges.rows,
        staffActivity: staffActivity.rows,
      },
    });
  } catch (err) {
    return apiError(err);
  }
}
