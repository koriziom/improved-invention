// lib/session.ts
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const isProd = process.env.NODE_ENV === "production";
// Do not import this file in middleware; it uses Node APIs not available in Edge
export const SESSION_COOKIE_NAME = isProd ? "__Host-reablement" : "reablement_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

type Role = "admin" | "staff" | "carer" | string;

export type SessionPayload = {
  userId: string;
  email?: string;
  role?: Role;
  iat?: number; // issued at (epoch seconds)
  exp?: number; // expires at (epoch seconds)
};

/** Read AUTH_SECRET (throws if missing/too short) */
export function getAuthSecret(): string {
  const s = process.env.AUTH_SECRET || "";
  if (s.length < 16) {
    throw new Error("AUTH_SECRET is missing or too short (min 16 chars).");
  }
  return s;
}

/** base64url encode without padding */
function b64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function b64urlJson(obj: unknown): string {
  return b64url(Buffer.from(JSON.stringify(obj), "utf8"));
}
function hmacSha256(secret: string, data: string): Buffer {
  return crypto.createHmac("sha256", secret).update(data).digest();
}

/** Create a compact HMAC token (JWT-like) with iat/exp. */
export function signSession(
  payload: Omit<SessionPayload, "iat" | "exp">,
  secretParam?: string
): string {
  const secret = secretParam ?? getAuthSecret();
  const header = b64urlJson({ alg: "HS256", typ: "JWT" });
  const now = Math.floor(Date.now() / 1000);
  const body = b64urlJson({ ...payload, iat: now, exp: now + SESSION_TTL_SECONDS });
  const data = `${header}.${body}`;
  const sig = b64url(hmacSha256(secret, data));
  return `${data}.${sig}`;
}

/** Verify token and return payload if valid & unexpired, else null. */
export function verifySession(
  token: string | undefined | null,
  secretParam?: string
): SessionPayload | null {
  if (!token) return null;
  const secret = secretParam ?? getAuthSecret();
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, b, sig] = parts;

  const expected = b64url(hmacSha256(secret, `${h}.${b}`));
  const a = Buffer.from(sig);
  const e = Buffer.from(expected);
  if (a.length !== e.length) return null;
  if (!crypto.timingSafeEqual(a, e)) return null;

  try {
    const json = JSON.parse(Buffer.from(b, "base64").toString("utf8")) as SessionPayload;
    if (typeof json.exp === "number" && Math.floor(Date.now() / 1000) > json.exp) return null;
    return json;
  } catch {
    return null;
  }
}

/** Set the secure session cookie on the response. */
export function applySessionCookie(res: NextResponse, token: string): NextResponse {
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "strict",
    secure: isProd,
    path: "/", // required for __Host- prefix
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}

/** Clear the session cookie. */
export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "strict",
    secure: isProd,
    path: "/",
    maxAge: 0,
  });
  return res;
}

/** Read & verify session from request cookies. */
export function readSessionFromRequest(req: NextRequest, secretParam?: string) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySession(token, secretParam);
}
