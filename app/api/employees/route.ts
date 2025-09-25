// app/api/employees/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nextEmployeeReference } from "@/lib/reference"; // correct helper for employees
import { EmployeeUpsert, zodErrorResponse, normalizeAddress } from "@/lib/schemas";
import { geocodeAddress } from "@/lib/geocode";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

// GET /api/employees?q=...
export async function GET(request: NextRequest) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();

  const employees = await prisma.employee.findMany({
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
  return NextResponse.json(employees);
}

// POST /api/employees  (create OR update safely)
// - If body.id exists and the row exists -> update
// - If body.id exists but the row does NOT exist -> create (no crash)
// - If body.id is missing -> create
export async function POST(request: NextRequest) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const json = await request.json().catch(() => null);
    const parsed = EmployeeUpsert.safeParse(json);
    if (!parsed.success) return zodErrorResponse(parsed.error.issues);

    const body = parsed.data as any;

    // 1) Normalize what came from the UI (string or object)
    const base = normalizeAddress(body.homeAddress ?? body.address ?? "");
    const refIn = (body.referenceId ?? "").toString().trim();

    // 2) If postcode/lat/lng are missing, enrich with Google Geocoding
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

    // Common data for create/update
    const data = {
      // referenceId: honor user input if provided; otherwise generate one on CREATE only
      type: body.type,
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
      jobRoleId: body.jobRoleId ?? null,
    } as const;

    const id: string | undefined = typeof (json as any)?.id === "string" ? (json as any).id.trim() : undefined;

    if (id) {
      // Try update; if it doesn't exist, fall back to create
      const exists = await prisma.employee.findUnique({ where: { id } });
      if (exists) {
        const updated = await prisma.employee.update({
          where: { id },
          data: {
            ...(refIn !== "" ? { referenceId: refIn } : {}), // don't forcibly clear if user left it blank
            ...data,
          },
        });
        return NextResponse.json(updated, { status: 200 });
      }
      // no existing row -> create
    }

    const created = await prisma.employee.create({
      data: {
        referenceId: refIn || (await nextEmployeeReference()),
        ...data,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/employees failed:", err);
    return NextResponse.json(
      { error: "internal_error", message: err?.message || "unexpected" },
      { status: 500 }
    );
  }
}
