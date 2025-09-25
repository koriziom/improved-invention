// app/api/session/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

export async function GET() {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySession(token, getAuthSecret());
  return NextResponse.json({ user: payload ? { id: payload.userId, email: payload.email ?? null } : null });
}
