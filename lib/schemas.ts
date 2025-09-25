// lib/schemas.ts
import { z } from "zod";

/** Normalized address shape coming from the geocoder */
export const AddressValue = z.union([
  z.string().min(1),
  z
    .object({
      // accept either "label" (old) or "address" (current UI)
      label: z.string().min(1).optional(),
      address: z.string().min(1).optional(),
      postcode: z.string().optional().nullable(),
      lat: z.number().optional().nullable(),
      lng: z.number().optional().nullable(),
    })
    .passthrough(),
]);

export function normalizeAddress(
  v: unknown,
): { label: string; postcode: string | null; lat: number | null; lng: number | null } {
  // Very permissive UK postcode matcher (A9 9AA / AA9A 9AA etc.)
  const UK_POSTCODE = /\b([A-Z]{1,2}\d{1,2}[A-Z]?)\s*(\d[A-Z]{2})\b/i;

  const extractPostcode = (s?: string | null) => {
    if (!s) return null;
    const m = s.match(UK_POSTCODE);
    return m ? (m[1] + " " + m[2]).toUpperCase() : null;
  };

  if (typeof v === "string") {
    const label = v.trim();
    return {
      label,
      postcode: extractPostcode(label),
      lat: null,
      lng: null,
    };
  }

  if (v && typeof v === "object") {
    const o = v as any;
    const label = String((o.label ?? o.address ?? "")).trim();

    // Accept multiple key spellings for postcode/lat/lng
    const rawPostcode = o.postcode ?? o.postCode ?? o.postalCode ?? null;
    const postcode = rawPostcode != null ? String(rawPostcode) : extractPostcode(label);

    const lat =
      typeof o.lat === "number" ? o.lat :
      typeof o.latitude === "number" ? o.latitude :
      null;

    const lng =
      typeof o.lng === "number" ? o.lng :
      typeof o.longitude === "number" ? o.longitude :
      null;

    return { label, postcode, lat, lng };
  }

  return { label: "", postcode: null, lat: null, lng: null };
}

// ---------------- Common helpers ----------------
const idLike = z.string().refine(v => {
  if (typeof v !== "string") return false;
  const uuidRe = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$/u;
  const cuidRe = /^c[\da-z]{24,}$/iu; // Prisma cuid()
  return uuidRe.test(v) || cuidRe.test(v);
}, "Invalid id");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u, "Invalid date");
const hhmm = z.string().regex(/^\d{2}:\d{2}$/u, "Invalid time");

// Make email OPTIONAL, but validate format if provided.
const optionalEmail = z
  .preprocess(v => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().email())
  .optional()
  .nullable();

/** Helper: accept number or numeric string, enforce int/min/max */
const intNumber = (min: number, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v),
    z.number().int().min(min).max(max),
  );

// ---------------- Employees ----------------
export const EmployeeUpsert = z
  .object({
    id: idLike.optional(),
    referenceId: z.string().optional(),
    type: z.enum(["staff", "carer"]),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: optionalEmail,                 // optional
    phone: z.string().optional().nullable(),
    homeAddress: AddressValue,            // string or object
    startDate: isoDate,
    endDate: isoDate.optional().nullable(),
    jobRoleId: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.string().min(1).optional().nullable()
    ),
  })
  .passthrough(); // allow extra keys quietly

// ---------------- Clients ----------------
export const ClientUpsert = z
  .object({
    id: idLike.optional(),
    referenceId: z.string().optional(),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: optionalEmail,                 // optional
    phone: z.string().optional().nullable(),
    address: AddressValue.optional().nullable(),
    homeAddress: AddressValue.optional().nullable(),
    startDate: isoDate,
    endDate: isoDate.optional().nullable(),
  })
  .passthrough();

// ---------------- Client Visits ----------------
// ---------------- Client Visits ----------------

const coerceInt = (min: number, max: number) =>
  z.preprocess((v) => (typeof v === "string" ? Number(v) : v), z.number().int().min(min).max(max));

export const ClientVisitCreate = z
  .object({
    clientId: z.string().min(1),
    visitTypeId: z.string().min(1),

    windowStart: z.string().regex(/^\d{2}:\d{2}$/u).optional(),  // HH:mm
    windowEnd: z.string().regex(/^\d{2}:\d{2}$/u).optional(),    // HH:mm
    durationMinutes: coerceInt(1, 24 * 60).optional(),

    // cadence in weeks (1 = weekly, 2 = every 2 weeks, …)
    repeatEveryWeeks: coerceInt(1, 26).optional(),

    // 0..6 = Sun..Sat
    daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),

    // versioning range
    validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),         // required
    validTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).optional().nullable(),

    // legacy (ignored by new logic; accepted to be tolerant)
    archivedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).optional().nullable(),
  })
  .strict();

export const ClientVisitUpdate = z
  .object({
    id: z.string().min(1),

    visitTypeId: z.string().min(1).optional(),
    windowStart: z.string().regex(/^\d{2}:\d{2}$/u).optional(),
    windowEnd: z.string().regex(/^\d{2}:\d{2}$/u).optional(),
    durationMinutes: coerceInt(1, 24 * 60).optional(),

    repeatEveryWeeks: coerceInt(1, 26).optional(),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),

    validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).optional(),
    validTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).optional().nullable(),

    archivedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).optional().nullable(), // tolerated
  })
  .strict();


// ---------------- Visit type / Job role ----------------
export const VisitTypeUpsert = z
  .object({
    id: idLike.optional(),
    name: z.string().min(1),
    color: z.string().optional().nullable(),
    defaultEarliestStart: hhmm.optional().nullable(),
    defaultLatestEnd: hhmm.optional().nullable(),
    // ✅ fix: preprocess to number and apply min/max to the inner number
    defaultDurationMinutes: intNumber(1, 24 * 60).optional().nullable(),
  })
  .strict();

export const JobRoleUpsert = z
  .object({
    id: idLike.optional(),
    name: z.string().min(1),
  })
  .strict();

// ---------------- Working pattern templates/versions ----------------
export const WorkingPatternTemplateUpsert = z
  .object({
    name: z.string().min(1),
    pattern: z.any(),
  })
  .strict();

export const WorkingPatternVersionsReplace = z
  .object({
    versions: z.array(
      z.object({
        validFrom: isoDate,
        validTo: isoDate,
        pattern: z.any(),
      }),
    ),
  })
  .strict();

// ---------------- Common error helper ----------------
export function zodErrorResponse(issues: z.ZodIssue[]) {
  return new Response(JSON.stringify({ error: "validation_failed", issues }), {
    status: 400,
    headers: { "Content-Type": "application/json" },
  });
}
