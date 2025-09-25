"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type AddressValue = {
  address: string;
  postcode?: string | null;
  lat?: number | null;
  lng?: number | null;
};

type Suggestion = {
  id?: string;
  label: string;
  postcode?: string | null;
  lat?: number | null;
  lng?: number | null;
};

type Props = {
  label: string;
  value: AddressValue;
  onChange: (v: AddressValue) => void;
  placeholder?: string;
  className?: string;
};

export default function AddressField({
  label,
  value,
  onChange,
  placeholder = "Start typing postcode…",
  className,
}: Props) {
  const [q, setQ] = useState<string>(value.address || "");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [typed, setTyped] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [portalRect, setPortalRect] = useState<{ left: number; top: number; width: number } | null>(null);
  const suppressNextRef = useRef<boolean>(false);

  // keep local input synced if parent value changes externally
  useEffect(() => {
    setQ(value.address || "");
  }, [value.address]);

  // recalc dropdown position
  const updatePortalRect = () => {
    const r = inputRef.current?.getBoundingClientRect();
    if (r) setPortalRect({ left: r.left + window.scrollX, top: r.bottom + window.scrollY, width: r.width });
  };

  useEffect(() => {
    if (!isFocused) return;
    updatePortalRect();
    const onScrollOrResize = () => updatePortalRect();
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize, true);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize, true);
    };
  }, [isFocused]);

  // fetch autocomplete (debounced, abort on new input)
  useEffect(() => {
    if (!isFocused || !typed) return;

    // if we just selected, skip one cycle
    if (suppressNextRef.current) {
      suppressNextRef.current = false;
      return;
    }

    if (!q || q.length < 2) {
      setItems([]);
      setOpen(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        // abort any in-flight call
        if (abortRef.current) abortRef.current.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(q)}&autocomplete=${encodeURIComponent(q)}`,
          { cache: "no-store", signal: controller.signal }
        );

        if (res.ok) {
          const data = (await res.json()) as { items?: Suggestion[] };
          setItems(Array.isArray(data.items) ? data.items : []);
          setOpen((data.items?.length ?? 0) > 0);
          updatePortalRect();
        } else {
          setItems([]);
          setOpen(false);
        }
      } catch {
        // aborted or network error — ignore
      }
    }, 250);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [q, isFocused, typed]);

  async function select(item: Suggestion) {
    suppressNextRef.current = true;

    try {
      // If backend gave us an id, resolve to a full address (lat/lng/postcode)
      if (item.id) {
        if (abortRef.current) abortRef.current.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(item.label)}&id=${encodeURIComponent(item.id)}`,
          { cache: "no-store", signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { item?: Suggestion };
          const resolved = data.item ?? item;
          const label = resolved.label ?? item.label;
          onChange({
            address: label,
            postcode: resolved.postcode ?? item.postcode ?? null,
            lat: resolved.lat ?? item.lat ?? null,
            lng: resolved.lng ?? item.lng ?? null,
          });
          setQ(label);
          setOpen(false);
          return;
        }
      }
    } catch {
      // ignore resolution errors — fall back to provided item
    }

    onChange({
      address: item.label,
      postcode: item.postcode ?? null,
      lat: item.lat ?? null,
      lng: item.lng ?? null,
    });
    setQ(item.label);
    setOpen(false);
  }

  return (
    <label className={`block relative ${className || ""}`} style={{ zIndex: 40 }}>
      <div className="text-sm mb-1">{label}</div>
      <input
        ref={inputRef}
        type="search"
        inputMode="search"
        value={q}
        onChange={(e) => {
          const val = e.currentTarget.value;
          setQ(val);
          setTyped(true);
          onChange({ ...value, address: val });
        }}
        onFocus={() => {
          setIsFocused(true);
          updatePortalRect();
        }}
        onBlur={() => {
          setIsFocused(false);
          setOpen(false);
          setTyped(false);
        }}
        placeholder={placeholder}
        className="w-full h-11 rounded-xl px-4 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 focus:outline-none"
        aria-autocomplete="list"
        aria-label={label}
        // NOTE: no aria-expanded on a textbox (avoids the a11y lint warning)
      />

      {open &&
        isFocused &&
        items.length > 0 &&
        portalRect &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="z-50 max-h-60 overflow-auto rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 shadow-xl"
            style={{ position: "absolute", left: portalRect.left, top: portalRect.top, width: portalRect.width }}
          >
            {items.map((it, i) => (
              <button
                key={`${it.id ?? "noid"}-${i}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  select(it);
                }}
                onTouchStart={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  select(it);
                }}
                className="block w-full text-left px-3 py-2 text-sm hover:bg-black/[.03] dark:hover:bg-white/[.03]"
              >
                {it.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </label>
  );
}
