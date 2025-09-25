import { NextResponse } from "next/server";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const raw = process.env.DATABASE_URL || "";
  const masked = raw.replace(/:[^@]+@/, ":***@");
  // Also echo prisma's resolved value if available on globalThis
  const anyGlobal: any = globalThis as any;
  const prismaUrl = anyGlobal?.prisma?._engineConfig?.datasources?.[0]?.url ?? undefined;
  const maskedPrisma = typeof prismaUrl === "string" ? prismaUrl.replace(/:[^@]+@/, ":***@") : undefined;
  return NextResponse.json({
    hasEnv: !!raw,
    startsWith: raw.slice(0, 12),
    masked,
    prismaUrl: maskedPrisma,
  });
}


