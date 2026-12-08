import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { getCurrentSession, SESSION_COOKIE_NAME, writeAuditLog } from "@/server/auth/session";
import { apiError } from "@/server/http/response";

export async function POST() {
  try {
    const session = await getCurrentSession();
    if (session) {
      const db = await getDb();
      await db.query(`UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1`, [session.sessionId]);
      await writeAuditLog(db, {
        hospitalId: session.hospitalId,
        userId: session.userId,
        userName: session.fullName,
        action: "LOGOUT",
        module: "auth",
        entityType: "user_session",
        entityId: session.sessionId,
        summary: `${session.fullName} signed out`,
      });
    }
    const res = NextResponse.json({ ok: true, data: { signedOut: true } });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  } catch (err) {
    return apiError(err);
  }
}
