import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const createDoctorSchema = z.object({
  fullName: z.string().min(3),
  registrationNumber: z.string().min(3),
  hprId: z.string().optional().nullable(),
  qualification: z.string().min(2),
  specialization: z.string().min(2),
  departmentId: z.string().uuid(),
  experienceYears: z.coerce.number().int().min(0).max(70),
  consultationFee: z.coerce.number().min(0),
  followUpFee: z.coerce.number().min(0).default(300),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().or(z.literal("")).nullable(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("doctors", "view");
    const db = await getDb();

    const [doctorsRes, deptsRes] = await Promise.all([
      db.query(
        `SELECT d.*, dep.name AS department_name, dep.code AS department_code,
                (SELECT COUNT(*)::int FROM appointments a WHERE a.doctor_id = d.id AND a.status != 'CANCELLED') AS total_appointments,
                (SELECT COUNT(*)::int FROM appointments a WHERE a.doctor_id = d.id AND a.appointment_date = CURRENT_DATE AND a.status != 'CANCELLED') AS today_appointments,
                (SELECT json_agg(ds.* ORDER BY ds.day_of_week) FROM doctor_schedules ds WHERE ds.doctor_id = d.id) AS schedules
         FROM doctors d
         JOIN departments dep ON dep.id = d.department_id
         WHERE d.hospital_id = $1
         ORDER BY d.full_name ASC`,
        [ctx.hospitalId]
      ),
      db.query(`SELECT id, name, code FROM departments WHERE hospital_id = $1 AND is_active = TRUE ORDER BY name ASC`, [ctx.hospitalId]),
    ]);

    return apiSuccess({ doctors: doctorsRes.rows, departments: deptsRes.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("doctors", "create");
    const body = await req.json();
    const data = createDoctorSchema.parse(body);
    const db = await getDb();

    const doctor = await db.transaction(async (tx) => {
      const dr = await tx.query<{ id: string }>(
        `INSERT INTO doctors (hospital_id, branch_id, department_id, full_name, registration_number, hpr_id, qualification, specialization, experience_years, consultation_fee, follow_up_fee, phone, email, signature_text)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
        [
          ctx.hospitalId, ctx.branchId, data.departmentId, data.fullName, data.registrationNumber,
          data.hprId || null, data.qualification, data.specialization, data.experienceYears,
          data.consultationFee, data.followUpFee, data.phone || null, data.email || null, data.fullName,
        ]
      );
      for (const dow of [1, 2, 3, 4, 5, 6]) {
        await tx.query(
          `INSERT INTO doctor_schedules (doctor_id, branch_id, day_of_week, start_time, end_time)
           VALUES ($1,$2,$3,'09:00','17:00')`,
          [dr.rows[0].id, ctx.branchId, dow]
        );
      }
      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "CREATE",
        module: "doctors",
        entityType: "doctor",
        entityId: dr.rows[0].id,
        summary: `Added doctor ${data.fullName} (${data.registrationNumber})`,
      });
      return dr.rows[0];
    });

    return apiSuccess({ doctor }, 201);
  } catch (err) {
    return apiError(err);
  }
}
