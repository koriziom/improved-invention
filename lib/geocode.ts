// lib/geocode.ts
type GComponent = { long_name: string; short_name: string; types: string[] };
type GResult = {
  formatted_address?: string;
  address_components?: GComponent[];
  geometry?: { location?: { lat?: number; lng?: number } };
};

export type GeocodeOut = {
  label: string;
  postcode: string | null;
  lat: number | null;
  lng: number | null;
};

/**
 * Server-side geocode using Google Geocoding API.
 * We bias to GB so results stay UK-specific.
 */
export async function geocodeAddress(rawAddress: string): Promise<GeocodeOut | null> {
  const query = (rawAddress || "").trim();
  if (!query) return null;

  // Prefer getAddress.io when available (user preference)
  const getAddressKey = process.env.GETADDRESS_API_KEY?.trim();
  if (getAddressKey) {
    const UK_POSTCODE = /^(GIR 0AA|(?:[A-PR-UWYZ][0-9]{1,2}|(?:[A-PR-UWYZ][A-HK-Y][0-9]{1,2}|[A-PR-UWYZ][0-9][A-HJKPSTUW]|[A-PR-UWYZ][A-HK-Y][0-9][ABEHMNPRV-Y]))\s?[0-9][ABD-HJLNP-UW-Z]{2})$/i;
    const isPostcode = UK_POSTCODE.test(query);
    try {
      if (isPostcode) {
        const normalized = query.replace(/\s+/g, "").toUpperCase();
        const url = `https://api.getaddress.io/find/${encodeURIComponent(normalized)}?api-key=${encodeURIComponent(getAddressKey)}&expand=true`;
        const res = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
        if (res.ok) {
          const ga = await res.json();
          const first = (ga?.addresses || [])[0];
          if (first) {
            const label = [first.building_number, first.thoroughfare, first.town_or_city, first.post_town, first.postcode]
              .filter(Boolean)
              .join(", ");
            return {
              label: label || query,
              postcode: first.postcode ?? null,
              lat: typeof first.latitude === "number" ? first.latitude : null,
              lng: typeof first.longitude === "number" ? first.longitude : null,
            };
          }
        }
      } else {
        // Try autocomplete → resolve first suggestion to precise lat/lng
        const acUrl = `https://api.getaddress.io/autocomplete/${encodeURIComponent(query)}?api-key=${encodeURIComponent(getAddressKey)}&all=true`;
        const acRes = await fetch(acUrl, { headers: { Accept: "application/json" }, cache: "no-store" });
        if (acRes.ok) {
          const ac = await acRes.json();
          const first = (ac?.suggestions || [])[0];
          if (first?.id) {
            const getUrl = `https://api.getaddress.io/get/${encodeURIComponent(first.id)}?api-key=${encodeURIComponent(getAddressKey)}`;
            const gRes = await fetch(getUrl, { headers: { Accept: "application/json" }, cache: "no-store" });
            if (gRes.ok) {
              const data = await gRes.json();
              const label = [data.building_number, data.thoroughfare, data.town_or_city, data.post_town, data.postcode]
                .filter(Boolean)
                .join(", ");
              return {
                label: label || first.address || query,
                postcode: data.postcode ?? first.postcode ?? null,
                lat: typeof data.latitude === "number" ? data.latitude : null,
                lng: typeof data.longitude === "number" ? data.longitude : null,
              };
            }
          }
        }
      }
    } catch {
      // fall through to Google
    }
  }

  // Fallback: Google Geocoding
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return null;

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", query);
  url.searchParams.set("key", key);
  url.searchParams.set("components", "country:GB");
  url.searchParams.set("language", "en-GB");

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) return null;

  const data: { status: string; results?: GResult[] } = await res.json().catch(() => ({ status: "ERR" }));
  if (data.status !== "OK" || !data.results?.length) return null;

  const r = data.results[0];
  const pc = r.address_components?.find((c) => c.types?.includes("postal_code"))?.long_name ?? null;
  const lat = typeof r.geometry?.location?.lat === "number" ? r.geometry!.location!.lat! : null;
  const lng = typeof r.geometry?.location?.lng === "number" ? r.geometry!.location!.lng! : null;

  return { label: r.formatted_address || query, postcode: pc, lat, lng };
}
