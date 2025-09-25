// app/api/clients/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nextClientReference } from "@/lib/reference";
import { ClientUpsert, zodErrorResponse, normalizeAddress } from "@/lib/schemas";
import { geocodeAddress } from "@/lib/geocode";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";
import crypto from "crypto";

// GET /api/clients?q=...
export async function GET(request: NextRequest) {
  // auth
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();

  const clients = await prisma.client.findMany({
    where: q
      ? {
          OR: [
            { firstName: { contains: q, mode: "insensitive" as const } },
            { lastName: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { referenceId: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(clients);
}

// POST /api/clients  (create or update)
export async function POST(request: NextRequest) {
  // auth
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const json = await request.json().catch(() => null);
    const parsed = ClientUpsert.safeParse(json);
    if (!parsed.success) return zodErrorResponse(parsed.error.issues);

    const body = parsed.data as any;

    // We accept either `address` or `homeAddress` from the UI
    const raw = body.homeAddress ?? body.address ?? "";
    const base = normalizeAddress(raw);
    const ref  = (body.referenceId ?? "").toString().trim();

    let addr = base;
    if ((addr.label || "").trim() && (addr.postcode == null || addr.lat == null || addr.lng == null)) {
      const g = await geocodeAddress(addr.label);
      if (g) {
        addr = {
          label: addr.label || g.label,
          postcode: addr.postcode ?? g.postcode ?? null,
          lat: addr.lat ?? g.lat ?? null,
          lng: addr.lng ?? g.lng ?? null,
        };
      }
    }

    if (!body.id) {
      const created = await prisma.client.create({
        data: {
          id: crypto.randomUUID(),
          referenceId: ref || (await nextClientReference()),
          firstName: body.firstName,
          lastName: body.lastName,
          email: body.email ?? null,
          phone: body.phone ?? null,
          homeAddress: addr.label, // your UI uses "homeAddress" field everywhere
          postcode: addr.postcode,
          lat: addr.lat,
          lng: addr.lng,
          startDate: body.startDate,
          endDate: body.endDate ?? null,
        },
      });
      return NextResponse.json(created, { status: 201 });
    }

    const updated = await prisma.client.update({
      where: { id: body.id },
      data: {
        ...(ref !== "" ? { referenceId: ref } : {}),
        firstName: body.firstName,
        lastName: body.lastName,
        email: body.email ?? null,
        phone: body.phone ?? null,
        homeAddress: addr.label,
        postcode: addr.postcode,
        lat: addr.lat,
        lng: addr.lng,
        startDate: body.startDate,
        endDate: body.endDate ?? null,
      },
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (err: any) {
    console.error("POST /api/clients failed:", err);
    return NextResponse.json({ error: "internal_error", message: err?.message || "unexpected" }, { status: 500 });
  }
}
