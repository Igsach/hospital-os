import { getDb } from "@/server/db/client";
import { requireAuth } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const db = await getDb();
    const branches = await db.query(
      `SELECT id, name, code, city, is_primary FROM branches WHERE hospital_id = $1 AND is_active = TRUE ORDER BY is_primary DESC, name ASC`,
      [ctx.hospitalId]
    );
    const notifications = await db.query(
      `SELECT id, title, message, severity, module, link_url, is_read, created_at
       FROM notifications WHERE hospital_id = $1 ORDER BY created_at DESC LIMIT 12`,
      [ctx.hospitalId]
    );
    return apiSuccess({
      user: ctx,
      branches: branches.rows,
      notifications: notifications.rows,
    });
  } catch (err) {
    return apiError(err);
  }
}
