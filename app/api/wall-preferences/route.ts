// app/api/wall-preferences/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";
 

export async function GET() {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  const s = verifySession(token, getAuthSecret());
  if (!s?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const pref = await prisma.userPreference.findUnique({ where: { email: s.email } });
  return NextResponse.json(
    pref ?? { email: s.email, wallShowCarers: true, wallShowStaff: true, wallShowClients: true }
  );
}

export async function PUT(req: Request) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  const s = verifySession(token, getAuthSecret());
  if (!s?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  const saved = await prisma.userPreference.upsert({
    where: { email: s.email },
    create: {
      email: s.email,
      wallShowCarers: !!body.wallShowCarers,
      wallShowStaff: !!body.wallShowStaff,
      wallShowClients: !!body.wallShowClients,
    },
    update: {
      wallShowCarers: !!body.wallShowCarers,
      wallShowStaff: !!body.wallShowStaff,
      wallShowClients: !!body.wallShowClients,
    },
  });
  return NextResponse.json(saved);
}
