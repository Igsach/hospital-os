import crypto from "node:crypto";

const SESSION_SECRET = process.env.HOSPITALOS_SESSION_SECRET || "hospitalos-dev-secret-change-in-prod-2026";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string): string {
  return crypto.createHmac("sha256", SESSION_SECRET).update(token).digest("hex");
}

export function signCookieToken(rawToken: string): string {
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(rawToken).digest("hex");
  return `${rawToken}.${sig}`;
}

export function verifySignedCookieToken(cookieValue: string): string | null {
  const idx = cookieValue.lastIndexOf(".");
  if (idx <= 0) return null;
  const rawToken = cookieValue.slice(0, idx);
  const sig = cookieValue.slice(idx + 1);
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(rawToken).digest("hex");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  return rawToken;
}
