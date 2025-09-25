import { NextRequest, NextResponse } from "next/server";
import { allowRequest } from "@/lib/rateLimit";

export async function GET(request: NextRequest) {
  // NextRequest doesn't expose .ip; rely on XFF only
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  // friendlier dev limit; bump down later if you want
  if (!allowRequest(`geocode:${ip}`, 60, 60)) {
    return NextResponse.json({ items: [], error: "rate_limited" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const auto = (searchParams.get("autocomplete") || "").trim();
  const id = (searchParams.get("id") || "").trim();
  if (!q) return NextResponse.json({ items: [] });

  const isUkPostcode =
    /^(GIR 0AA|(?:[A-PR-UWYZ][0-9]{1,2}|(?:[A-PR-UWYZ][A-HK-Y][0-9]{1,2}|[A-PR-UWYZ][0-9][A-HJKPSTUW]|[A-PR-UWYZ][A-HK-Y][0-9][ABEHMNPRV-Y]))\s?[0-9][ABD-HJLNP-UW-Z]{2})$/i.test(
      q,
    );
  const normalizedPostcode = q.replace(/\s+/g, "").toUpperCase();

  // getAddress.io first if you provided a key
  const getAddressKey = process.env.GETADDRESS_API_KEY?.trim();

  // Resolve a selected suggestion id -> full address
  if (getAddressKey && id) {
    try {
      const url = `https://api.getaddress.io/get/${encodeURIComponent(
        id,
      )}?api-key=${encodeURIComponent(getAddressKey)}`;
      const resGet = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (resGet.ok) {
        const data = await resGet.json();
        const label = [
          data.building_number,
          data.thoroughfare,
          data.town_or_city,
          data.post_town,
          data.postcode,
        ]
          .filter(Boolean)
          .join(", ");
        return NextResponse.json({
          item: {
            label,
            postcode: data.postcode,
            lat: data.latitude,
            lng: data.longitude,
          },
          provider: "getaddress-get",
        });
      }
    } catch {}
  }

  // Autocomplete suggestions
  if (getAddressKey && auto) {
    try {
      const acUrl = `https://api.getaddress.io/autocomplete/${encodeURIComponent(
        auto,
      )}?api-key=${encodeURIComponent(getAddressKey)}&all=true`;
      const acRes = await fetch(acUrl, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (acRes.ok) {
        const ac = await acRes.json();
        const items = (ac?.suggestions || []).map((s: any) => ({
          id: s.id,
          label: s.address,
          postcode: s.postcode,
        }));
        return NextResponse.json({ items, provider: "getaddress-autocomplete" });
      }
    } catch {}
  }

  // UK postcode -> list of full addresses
  if (getAddressKey && isUkPostcode) {
    try {
      const url = `https://api.getaddress.io/find/${normalizedPostcode}?api-key=${encodeURIComponent(
        getAddressKey,
      )}&expand=true`;
      const gaRes = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (gaRes.ok) {
        const ga = await gaRes.json();
        const items = (ga?.addresses || []).map((a: any) => ({
          label: [
            a.building_number,
            a.thoroughfare,
            a.town_or_city,
            a.post_town,
            a.postcode,
          ]
            .filter(Boolean)
            .join(", "),
          postcode: a.postcode,
          lat: a.latitude,
          lng: a.longitude,
        }));
        if (items.length > 0)
          return NextResponse.json({ items, provider: "getaddress-find" });
      }
      // fallback to autocomplete for partials
      const acUrl = `https://api.getaddress.io/autocomplete/${encodeURIComponent(
        q,
      )}?api-key=${encodeURIComponent(getAddressKey)}&all=true`;
      const acRes = await fetch(acUrl, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (acRes.ok) {
        const ac = await acRes.json();
        const items = (ac?.suggestions || []).map((s: any) => ({
          id: s.id,
          label: s.address,
          postcode: s.postcode,
        }));
        if (items.length > 0)
          return NextResponse.json({ items, provider: "getaddress-autocomplete" });
      }
    } catch {}
  }

  // Optional OS Places if you have a key
  const osKey = process.env.OS_PLACES_API_KEY?.trim();
  if (!getAddressKey && osKey) {
    const osUrl = `https://api.os.uk/search/places/v1/find?key=${encodeURIComponent(
      osKey,
    )}&output_srs=4326&maxresults=${isUkPostcode ? 100 : 20}&query=${encodeURIComponent(
      q,
    )}`;
    const osRes = await fetch(osUrl, { next: { revalidate: 30 } });
    if (osRes.ok) {
      const os = await osRes.json();
      const items = (os?.results || [])
        .map((r: any) => {
          const d = r.DPA || r.LPI || {};
          return {
            label:
              d.ADDRESS ||
              d.BUILDING_NAME ||
              d.ORGANISATION_NAME ||
              d.POST_TOWN ||
              "",
            postcode: d.POSTCODE || "",
            lat:
              typeof d.LAT === "number"
                ? d.LAT
                : typeof d.LATITUDE === "number"
                ? d.LATITUDE
                : undefined,
            lng:
              typeof d.LNG === "number"
                ? d.LNG
                : typeof d.LONGITUDE === "number"
                ? d.LONGITUDE
                : undefined,
          };
        })
        .filter((x: any) => x.label);
      if (items.length > 0) return NextResponse.json({ items });
    }
  }

  // Fallback: Nominatim
  const base = "https://nominatim.openstreetmap.org/search";
  const url = `${base}?format=jsonv2&addressdetails=1&limit=${
    isUkPostcode ? 50 : 8
  }&countrycodes=gb&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "reablement-demo/1.0 (nextjs app)",
      Accept: "application/json",
    },
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    return NextResponse.json({ items: [], provider: "nominatim", error: "upstream_error" });
  }
  const data = await res.json();

  const items = (data || [])
    .map((d: any) => ({
      label: d.display_name as string,
      lat: parseFloat(d.lat),
      lng: parseFloat(d.lon),
      postcode: d.address?.postcode || "",
      type: d.type as string,
      klass: d.class as string, // avoid reserved word "class"
    }))
    .sort((a: any, b: any) => {
      const rank = (x: any) =>
        x.klass === "building" || x.type === "house" || x.type === "residential"
          ? 0
          : x.type === "postcode"
          ? 2
          : 1;
      return rank(a) - rank(b);
    })
    .slice(0, 50)
    .map(({ type: _t, klass: _k, ...rest }: any) => rest);

  return NextResponse.json({ items, provider: osKey ? "os-names" : "nominatim" });
}
