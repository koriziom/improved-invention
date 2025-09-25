// app/api/wall-preferences/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

type PreferenceInput = {
  wallShowCarers?: unknown;
  wallShowStaff?: unknown;
  wallShowClients?: unknown;
  carers?: unknown;
  staff?: unknown;
  clients?: unknown;
};

async function readSessionEmail(): Promise<string | null> {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySession(token, getAuthSecret());
  return session?.email ?? null;
}

function coerceBoolean(...values: unknown[]): boolean {
  for (const value of values) {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
      if (value.toLowerCase() === "true") return true;
      if (value.toLowerCase() === "false") return false;
    }
    if (typeof value === "number") return value !== 0;
  }
  return false;
}

async function savePreferences(email: string, raw: PreferenceInput) {
  const payload = {
    wallShowCarers: coerceBoolean(raw.wallShowCarers, raw.carers),
    wallShowStaff: coerceBoolean(raw.wallShowStaff, raw.staff),
    wallShowClients: coerceBoolean(raw.wallShowClients, raw.clients),
  };

  return prisma.userPreference.upsert({
    where: { email },
    create: { email, ...payload },
    update: payload,
  });
}

export async function GET() {
  const email = await readSessionEmail();
  if (!email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const pref = await prisma.userPreference.findUnique({ where: { email } });
  return NextResponse.json(
    pref ?? { email, wallShowCarers: true, wallShowStaff: true, wallShowClients: true }
  );
}

async function parseBody(req: Request): Promise<PreferenceInput> {
  try {
    return (await req.json()) as PreferenceInput;
  } catch {
    return {};
  }
}

export async function PUT(req: Request) {
  const email = await readSessionEmail();
  if (!email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await parseBody(req);
  const saved = await savePreferences(email, body);
  return NextResponse.json(saved);
}

export async function POST(req: Request) {
  const email = await readSessionEmail();
  if (!email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await parseBody(req);
  const saved = await savePreferences(email, body);
  return NextResponse.json(saved);
}
