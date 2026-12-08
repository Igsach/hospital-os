import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticateUser, SESSION_COOKIE_NAME } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";
import { NextResponse } from "next/server";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = loginSchema.parse(body);
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const ua = req.headers.get("user-agent") || "HospitalOS-Web";

    const { cookieValue, expiresAt, user } = await authenticateUser(email, password, ip, ua);
    const res = NextResponse.json({ ok: true, data: { user } }, { status: 200 });
    res.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiresAt,
    });
    return res;
  } catch (err) {
    return apiError(err);
  }
}
