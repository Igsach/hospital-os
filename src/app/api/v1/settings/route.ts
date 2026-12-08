import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { hashPassword } from "@/server/auth/crypto";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const createUserSchema = z.object({
  action: z.literal("CREATE_USER"),
  fullName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional().nullable(),
  roleId: z.string().uuid(),
  password: z.string().min(8),
});

const updateHospitalSchema = z.object({
  action: z.literal("UPDATE_HOSPITAL"),
  name: z.string().min(2),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),
  address: z.string().optional().nullable(),
  gstNumber: z.string().optional().nullable(),
  abdmHfrId: z.string().optional().nullable(),
});

const createDeptSchema = z.object({
  action: z.literal("CREATE_DEPARTMENT"),
  name: z.string().min(2),
  code: z.string().min(2).max(12),
  floorWing: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("settings", "view");
    const db = await getDb();

    const [hospital, branches, departments, users, roles, auditLogs] = await Promise.all([
      db.query(`SELECT * FROM hospitals WHERE id = $1`, [ctx.hospitalId]),
      db.query(`SELECT * FROM branches WHERE hospital_id = $1 ORDER BY is_primary DESC, name ASC`, [ctx.hospitalId]),
      db.query(`SELECT * FROM departments WHERE hospital_id = $1 ORDER BY name ASC`, [ctx.hospitalId]),
      db.query(
        `SELECT u.id, u.full_name, u.email, u.phone, u.status, u.mfa_enabled, u.last_login_at, r.name AS role_name, r.code AS role_code
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.hospital_id = $1 AND u.deleted_at IS NULL ORDER BY u.created_at ASC`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT r.*, COUNT(rp.permission_id)::int AS permission_count
         FROM roles r LEFT JOIN role_permissions rp ON rp.role_id = r.id
         WHERE r.hospital_id = $1 GROUP BY r.id ORDER BY r.name ASC`,
        [ctx.hospitalId]
      ),
      db.query(
        `SELECT * FROM audit_logs WHERE hospital_id = $1 ORDER BY created_at DESC LIMIT 40`,
        [ctx.hospitalId]
      ),
    ]);

    return apiSuccess({
      hospital: hospital.rows[0],
      branches: branches.rows,
      departments: departments.rows,
      users: users.rows,
      roles: roles.rows,
      auditLogs: auditLogs.rows,
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("settings", "edit");
    const body = await req.json();
    const db = await getDb();

    if (body.action === "CREATE_USER") {
      const data = createUserSchema.parse(body);
      const ur = await db.query(
        `INSERT INTO users (hospital_id, branch_id, role_id, full_name, email, phone, password_hash)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, full_name, email, status`,
        [ctx.hospitalId, ctx.branchId, data.roleId, data.fullName, data.email.toLowerCase(), data.phone || null, hashPassword(data.password)]
      );
      await writeAuditLog(db, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "CREATE",
        module: "settings",
        entityType: "user",
        entityId: ur.rows[0].id as string,
        summary: `Created staff account ${data.email}`,
      });
      return apiSuccess({ user: ur.rows[0] }, 201);
    }

    if (body.action === "CREATE_DEPARTMENT") {
      const data = createDeptSchema.parse(body);
      const dr = await db.query(
        `INSERT INTO departments (hospital_id, branch_id, name, code, floor_wing)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [ctx.hospitalId, ctx.branchId, data.name, data.code.toUpperCase(), data.floorWing || null]
      );
      return apiSuccess({ department: dr.rows[0] }, 201);
    }

    const data = updateHospitalSchema.parse(body);
    const hr = await db.query(
      `UPDATE hospitals SET name = $1, phone = $2, email = $3, address = $4, gst_number = $5, abdm_hfr_id = $6, updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [data.name, data.phone || null, data.email || null, data.address || null, data.gstNumber || null, data.abdmHfrId || null, ctx.hospitalId]
    );
    await writeAuditLog(db, {
      hospitalId: ctx.hospitalId,
      userId: ctx.userId,
      userName: ctx.fullName,
      action: "UPDATE",
      module: "settings",
      entityType: "hospital",
      entityId: ctx.hospitalId,
      summary: `Updated hospital profile (${data.name})`,
    });
    return apiSuccess({ hospital: hr.rows[0] });
  } catch (err) {
    return apiError(err);
  }
}
