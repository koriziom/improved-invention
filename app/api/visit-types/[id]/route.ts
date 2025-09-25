import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const id = params?.id?.trim();
  if (!id) {
    return NextResponse.json({ error: "missing_id" }, { status: 400 });
  }

  try {
    await prisma.visitType.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2025") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    if (err?.code === "P2003") {
      return NextResponse.json({ error: "visit_type_in_use" }, { status: 409 });
    }
    throw error;
  }
}
