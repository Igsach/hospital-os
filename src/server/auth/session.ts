import { cookies } from "next/headers";
import { getDb, type DbClient } from "../db/client";
import {
  generateSessionToken,
  hashSessionToken,
  signCookieToken,
  verifyPassword,
  verifySignedCookieToken,
} from "./crypto";

export const SESSION_COOKIE_NAME = "hospitalos_session";
const SESSION_TTL_HOURS = 12;

export interface AuthContext {
  sessionId: string;
  userId: string;
  hospitalId: string;
  hospitalName: string;
  branchId: string | null;
  fullName: string;
  email: string;
  roleId: string;
  roleCode: string;
  roleName: string;
  permissions: string[];
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function getCurrentSession(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawCookie) return null;

  const rawToken = verifySignedCookieToken(rawCookie);
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const db = await getDb();

  const res = await db.query<{
    session_id: string;
    user_id: string;
    hospital_id: string;
    hospital_name: string;
    branch_id: string | null;
    full_name: string;
    email: string;
    role_id: string;
    role_code: string;
    role_name: string;
  }>(
    `SELECT s.id AS session_id, u.id AS user_id, u.hospital_id, h.name AS hospital_name,
            u.branch_id, u.full_name, u.email, r.id AS role_id, r.code AS role_code, r.name AS role_name
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.id = u.role_id
     JOIN hospitals h ON h.id = u.hospital_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND u.deleted_at IS NULL
       AND u.status = 'ACTIVE'`,
    [tokenHash]
  );

  const row = res.rows[0];
  if (!row) return null;

  const permRes = await db.query<{ code: string }>(
    `SELECT p.code
     FROM role_permissions rp
     JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = $1`,
    [row.role_id]
  );

  return {
    sessionId: row.session_id,
    userId: row.user_id,
    hospitalId: row.hospital_id,
    hospitalName: row.hospital_name,
    branchId: row.branch_id,
    fullName: row.full_name,
    email: row.email,
    roleId: row.role_id,
    roleCode: row.role_code,
    roleName: row.role_name,
    permissions: permRes.rows.map((p) => p.code),
  };
}

export function hasPermission(ctx: AuthContext, module: string, action = "view"): boolean {
  if (ctx.roleCode === "SUPER_ADMIN") return true;
  return ctx.permissions.includes(`${module}.${action}`);
}

export async function requireAuth(module?: string, action = "view"): Promise<AuthContext> {
  const ctx = await getCurrentSession();
  if (!ctx) {
    throw new AuthError("Authentication required. Please sign in to HospitalOS.", 401);
  }
  if (module && !hasPermission(ctx, module, action)) {
    throw new AuthError(`Forbidden: role ${ctx.roleName} lacks ${module}.${action} permission.`, 403);
  }
  return ctx;
}

export async function authenticateUser(
  email: string,
  password: string,
  ipAddress = "127.0.0.1",
  userAgent = "browser"
): Promise<{ cookieValue: string; expiresAt: Date; user: AuthContext }> {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const userRes = await db.query<{
    id: string;
    hospital_id: string;
    hospital_name: string;
    branch_id: string | null;
    role_id: string;
    role_code: string;
    role_name: string;
    full_name: string;
    email: string;
    password_hash: string;
    status: string;
    failed_attempts: number;
    locked_until: string | null;
  }>(
    `SELECT u.*, r.code AS role_code, r.name AS role_name, h.name AS hospital_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     JOIN hospitals h ON h.id = u.hospital_id
     WHERE LOWER(u.email) = $1 AND u.deleted_at IS NULL`,
    [normalizedEmail]
  );

  const user = userRes.rows[0];
  if (!user) {
    throw new AuthError("Invalid email or password.", 401);
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new AuthError("Account temporarily locked due to repeated failed attempts. Try again later.", 423);
  }

  if (user.status !== "ACTIVE") {
    throw new AuthError("Account is disabled. Contact Hospital Administrator.", 403);
  }

  const valid = verifyPassword(password, user.password_hash);
  if (!valid) {
    const attempts = (user.failed_attempts ?? 0) + 1;
    const lockSql = attempts >= 5 ? "NOW() + INTERVAL '15 minutes'" : "NULL";
    await db.query(
      `UPDATE users SET failed_attempts = $1, locked_until = ${lockSql} WHERE id = $2`,
      [attempts, user.id]
    );
    throw new AuthError("Invalid email or password.", 401);
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);

  const sessionRes = await db.query<{ id: string }>(
    `INSERT INTO user_sessions (user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [user.id, tokenHash, ipAddress, userAgent, expiresAt.toISOString()]
  );

  await db.query(
    `UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = $1`,
    [user.id]
  );

  const permRes = await db.query<{ code: string }>(
    `SELECT p.code FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = $1`,
    [user.role_id]
  );

  await writeAuditLog(db, {
    hospitalId: user.hospital_id,
    userId: user.id,
    userName: user.full_name,
    action: "LOGIN",
    module: "auth",
    entityType: "user_session",
    entityId: sessionRes.rows[0].id,
    summary: `${user.full_name} (${user.role_code}) signed in`,
    ipAddress,
  });

  return {
    cookieValue: signCookieToken(rawToken),
    expiresAt,
    user: {
      sessionId: sessionRes.rows[0].id,
      userId: user.id,
      hospitalId: user.hospital_id,
      hospitalName: user.hospital_name,
      branchId: user.branch_id,
      fullName: user.full_name,
      email: user.email,
      roleId: user.role_id,
      roleCode: user.role_code,
      roleName: user.role_name,
      permissions: permRes.rows.map((p) => p.code),
    },
  };
}

export async function writeAuditLog(
  db: DbClient,
  entry: {
    hospitalId: string;
    userId?: string | null;
    userName?: string | null;
    action: string;
    module: string;
    entityType: string;
    entityId?: string | null;
    summary: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
  }
): Promise<void> {
  await db.query(
    `INSERT INTO audit_logs (hospital_id, user_id, user_name, action, module, entity_type, entity_id, summary, metadata_json, ip_address)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      entry.hospitalId,
      entry.userId ?? null,
      entry.userName ?? null,
      entry.action,
      entry.module,
      entry.entityType,
      entry.entityId ?? null,
      entry.summary,
      entry.metadata ? JSON.stringify(entry.metadata) : null,
      entry.ipAddress ?? "127.0.0.1",
    ]
  );
}
