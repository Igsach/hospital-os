import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "../auth/session";

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function apiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: "Validation failed",
        details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400 }
    );
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  console.error("[HospitalOS API Error]", err);
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}
