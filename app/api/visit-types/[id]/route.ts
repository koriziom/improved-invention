import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

// DELETE /api/visit-types/[id]
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  await prisma.visitType.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
