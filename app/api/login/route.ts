// app/api/login/route.ts
import { NextResponse } from "next/server";
import { Argon2id } from "oslo/password";
import { prisma } from "@/lib/prisma";
import { signSession, applySessionCookie } from "@/lib/session";

export async function POST(req: Request) {
  const { email, password } = await req.json();

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: 400 });
  }

  const ok = await new Argon2id().verify(user.passwordHash, password);
  if (!ok) {
    return NextResponse.json({ error: "invalid_credentials" }, { status: 400 });
  }

  const token = signSession({ userId: user.id, email: user.email });
  const res = NextResponse.json({ ok: true });
  return applySessionCookie(res, token);
}
