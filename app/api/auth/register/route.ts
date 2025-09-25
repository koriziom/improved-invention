import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Argon2id } from "oslo/password";

export async function POST(request: NextRequest) {
  if ((process.env.ALLOW_REGISTRATION || "").toLowerCase() !== "true") {
    return NextResponse.json({ error: "registration_disabled" }, { status: 403 });
  }
  const body = await request.json().catch(() => null) as { email?: string; password?: string } | null;
  if (!body?.email || !body?.password) return NextResponse.json({ error: "email and password required" }, { status: 400 });
  const passwordHash = await new Argon2id().hash(body.password);
  const u = await prisma.user.upsert({
    where: { email: body.email },
    update: { passwordHash },
    create: { email: body.email, passwordHash },
  });
  return NextResponse.json({ id: u.id, email: u.email });
}


