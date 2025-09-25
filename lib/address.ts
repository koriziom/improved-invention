// lib/address.ts
export type AddressInput =
  | string
  | { label: string; postcode?: string | null; lat?: number | null; lng?: number | null };

export function normalizeAddress(val: AddressInput | null | undefined) {
  if (!val) return { label: null, postcode: null, lat: null, lng: null };
  if (typeof val === "string") {
    return { label: val, postcode: null, lat: null, lng: null };
  }
  return {
    label: val.label ?? null,
    postcode: val.postcode ?? null,
    lat: typeof val.lat === "number" ? val.lat : null,
    lng: typeof val.lng === "number" ? val.lng : null,
  };
}
