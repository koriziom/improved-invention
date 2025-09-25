"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useUnsaved } from "@/components/unsaved/UnsavedProvider";
import AddressField, { AddressValue } from "@/components/ui/AddressField";

type Client = {
  id: string;
  referenceId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  // can be string (legacy) or object via AddressField (we’ll handle both)
  homeAddress: any;
  startDate: string;
  endDate?: string;
};

type VisitType = {
  id: string;
  name: string;
  color?: string;
  defaultEarliestStart?: string | null;
  defaultLatestEnd?: string | null;
  defaultDurationMinutes?: number | null;
};

type ClientVisit = {
  id: string;
  clientId: string;
  visitTypeId: string;
  windowStart: string;
  windowEnd: string;
  durationMinutes: number;
  frequencyPerWeek: number;
  daysOfWeek: number[];
  archivedAt?: string | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function pickAddressParts(input: any) {
  if (typeof input === "string") {
    return { label: input, postcode: null, lat: null, lng: null };
  }
  const label = (input?.label ?? input?.address ?? "").toString();
  const postcode = input?.postcode ?? null;
  const lat = typeof input?.lat === "number" ? input.lat : null;
  const lng = typeof input?.lng === "number" ? input.lng : null;
  return { label, postcode, lat, lng };
}

function hasAddressValue(input: any): boolean {
  if (typeof input === "string") return input.trim().length > 0;
  const label = (input?.label ?? input?.address ?? "").toString();
  return label.trim().length > 0;
}

export default function ClientEditor({ initial, isNew = false }: { initial: Client; isNew?: boolean }) {
  const router = useRouter();
  const { setUnsaved } = useUnsaved();
  const [form, setForm] = useState<Client>({ ...(initial as any) });
  const [saving, setSaving] = useState(false);
  const [, setIsDirty] = useState(false);
  const [error, setError] = useState<string>("");

  const [visitTypes, setVisitTypes] = useState<VisitType[]>([]);
  const [visits, setVisits] = useState<ClientVisit[]>([]);
  const [editing, setEditing] = useState<null | ClientVisit>(null);

  function update<K extends keyof Client>(key: K, value: Client[K]) {
    setForm((prev) => ({ ...(prev as any), [key]: value }) as Client);
    setIsDirty(true);
    setUnsaved(true);
  }

  useEffect(() => {
    fetch("/api/visit-types", { cache: "no-store" }).then(async (r) => setVisitTypes(await r.json()));
    if (!isNew) {
      fetch(`/api/clients/${initial.id}/visits`, { cache: "no-store" }).then(async (r) => setVisits(await r.json()));
    }
  }, [initial?.id, isNew]);

  async function onSave() {
    try {
      setSaving(true);
      setError("");

      const emailTrim = (form.email ?? "").trim();
      if (emailTrim && !EMAIL_RE.test(emailTrim)) {
        setError("Please enter a valid email address");
        return;
      }

      const hasAddr = hasAddressValue((form as any).homeAddress);
      if (!form.firstName?.trim() || !form.lastName?.trim() || !hasAddr || !form.startDate?.trim()) {
        setError("First name, last name, home address and start date are required");
        return;
      }

      const addrPayload = pickAddressParts((form as any).homeAddress);

      const payload: any = {
        id: isNew ? undefined : (form as any).id,
        referenceId: (form as any).referenceId || undefined,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: emailTrim ? emailTrim : null, // null clears on server
        phone: form.phone?.trim() || undefined,
        homeAddress: addrPayload,
        startDate: form.startDate,
        endDate: form.endDate || null,
      };

      const method = isNew ? "POST" : "PUT";
      const url = isNew ? "/api/clients" : `/api/clients/${(initial as any).id}`;
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({} as any));
        const firstIssue = data?.issues?.[0]?.message;
        throw new Error(firstIssue || data?.error || "Failed to save");
      }

      setIsDirty(false);
      setUnsaved(false);
      router.replace("/clients");
    } catch (e: any) {
      setError(e?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{isNew ? "New" : "Edit"} Client</h1>
        <div className="flex items-center gap-2">
          <button onClick={() => router.replace("/clients")} className="h-10 px-4 rounded-lg border border-black/10 dark:border-white/10">
            Cancel
          </button>
          <button disabled={saving} onClick={onSave} className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
      {!!error && <div className="text-sm text-red-600 dark:text-red-400">{error}</div>}

      <div className="space-y-4">
        <Tabs tabs={[{ id: "general", label: "General" }, { id: "care", label: "Care Plan" }]}>
          <div data-tab="general" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TextField label="Reference ID *" value={(form as any).referenceId || ""} onChange={(v) => update("referenceId", v as any)} />
            <TextField label="First name *" value={form.firstName} onChange={(v) => update("firstName", v)} />
            <TextField label="Last name *" value={form.lastName} onChange={(v) => update("lastName", v)} />
            <TextField label="Email" type="email" value={form.email ?? ""} onChange={(v) => update("email", v)} />
            <TextField label="Phone" value={form.phone || ""} onChange={(v) => update("phone", v as any)} />

            <AddressField
  label="Home address *"
  placeholder="Start typing postcode…"
  value={{
    address: (form as any).homeAddress?.label ?? (form as any).homeAddress ?? "",
    postcode: (form as any).homeAddress?.postcode ?? (form as any).postcode,
    lat: (form as any).homeAddress?.lat ?? (form as any).lat,
    lng: (form as any).homeAddress?.lng ?? (form as any).lng,
  }}
  onChange={(v: AddressValue) => {
    const formatted =
      (v as any).label ??
      (v as any).formatted ??
      v.address ??
      [ (v as any).line1, (v as any).city ?? (v as any).town, v.postcode ]
        .filter(Boolean)
        .join(", ");

    update("homeAddress" as any, {
      label: formatted,
      postcode: v.postcode ?? null,
      lat: v.lat ?? null,
      lng: v.lng ?? null,
    } as any);
  }}
  className="md:col-span-2"
/>


            <TextField label="Start date *" type="date" value={form.startDate} onChange={(v) => update("startDate", v)} />
            <TextField label="End date" type="date" value={form.endDate || ""} onChange={(v) => update("endDate", v as any)} />
          </div>

          <div data-tab="care" className="space-y-4">
            <AddVisit visitTypes={visitTypes} clientId={(initial as any).id} onAdded={(v) => setVisits((prev) => [v, ...prev])} />
            <div className="rounded-2xl border border-black/10 dark:border-white/10 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-black/[.03] dark:bg-white/[.03]">
                  <tr>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-left px-4 py-3">Window</th>
                    <th className="text-left px-4 py-3">Duration</th>
                    <th className="text-left px-4 py-3">Repeat (wks)</th>
                    <th className="text-left px-4 py-3">Days</th>
                    <th className="text-left px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {visits
                    .filter((v) => !v.archivedAt)
                    .map((v) => {
                      const vt = visitTypes.find((t) => t.id === v.visitTypeId);

                      // Labels by canonical index (0=Sun..6=Sat), but show Monday first
                      const LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                      const ORDER = [1, 2, 3, 4, 5, 6, 0];

                      const days = ORDER
                        .filter((i) => v.daysOfWeek.includes(i))
                        .map((i) => LABELS[i])
                        .join(", ");

                      // Support new + legacy repeat field names
                      const repeat = (v as any).repeatEveryWeeks ?? v.frequencyPerWeek;
                      return (
                        <tr key={v.id} className="border-t border-black/10 dark:border-white/10">
                          <td className="px-4 py-3">{vt?.name ?? v.visitTypeId}</td>
                          <td className="px-4 py-3">
                            {v.windowStart}–{v.windowEnd}
                          </td>
                          <td className="px-4 py-3">{v.durationMinutes}m</td>
                          <td className="px-4 py-3">{repeat}</td>
                          <td className="px-4 py-3">{days || "—"}</td>
                          <td className="px-4 py-3 text-right">
                            <button className="text-blue-600 mr-3" onClick={() => setEditing(v)}>
                              Edit
                            </button>
                            <button
                              className="text-red-600"
                              onClick={async () => {
                                await fetch(`/api/clients/${(initial as any).id}/visits?visitId=${v.id}`, { method: "DELETE" });
                                setVisits((prev) => prev.filter((x) => x.id !== v.id));
                              }}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
              {visits.length === 0 && <div className="p-6 text-sm text-black/60 dark:text-white/60">No visits yet.</div>}
            </div>

            {visits.some((v) => v.archivedAt) && (
              <div className="mt-4 rounded-2xl border border-black/10 dark:border-white/10 overflow-hidden">
                <div className="px-4 py-3 text-sm font-medium bg-black/[.03] dark:bg-white/[.03]">Archived visits</div>
                <table className="w-full text-sm">
                  <tbody>
                    {visits
                      .filter((v) => !!v.archivedAt)
                      .map((v) => {
                        const vt = visitTypes.find((t) => t.id === v.visitTypeId);

                        // Labels by canonical index (0=Sun..6=Sat), but show Monday first
                        const LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                        const ORDER = [1, 2, 3, 4, 5, 6, 0];

                        const days = ORDER
                          .filter((i) => v.daysOfWeek.includes(i))
                          .map((i) => LABELS[i])
                          .join(", ");

                        // Support new + legacy repeat field names
                        const repeat = (v as any).repeatEveryWeeks ?? v.frequencyPerWeek;
                        return (
                          <tr key={v.id} className="border-t border-black/10 dark:border-white/10 text-black/60 dark:text-white/60">
                            <td className="px-4 py-3">{vt?.name ?? v.visitTypeId}</td>
                            <td className="px-4 py-3">
                              {v.windowStart}–{v.windowEnd}
                            </td>
                            <td className="px-4 py-3">{v.durationMinutes}m</td>
                            <td className="px-4 py-3">{repeat}</td>
                            <td className="px-4 py-3">{days || "—"}</td>
                            <td className="px-4 py-3 text-right">Ended: {v.archivedAt}</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}

            {editing && (
              <EditVisitModal
                key={editing.id}
                visit={editing}
                onClose={() => setEditing(null)}
                onSaved={(nv: ClientVisit) => {
                  setVisits((prev) => prev.map((x) => (x.id === nv.id ? nv : x)));
                  setEditing(null);
                }}
              />
            )}
          </div>
        </Tabs>
      </div>
    </div>
  );
}

/* ---- EditVisitModal / Tabs / TextField / AddVisit (your existing versions) ---- */
function EditVisitModal({ visit, onClose, onSaved }: { visit: ClientVisit; onClose: () => void; onSaved: (v: ClientVisit) => void }) {
  const [draft, setDraft] = useState<ClientVisit>({ ...visit });
  const [endDate, setEndDate] = useState<string>(visit.archivedAt || "");
  const [archiving, setArchiving] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/clients/${visit.clientId}/visits`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: draft.id,
          visitTypeId: draft.visitTypeId,
          windowStart: draft.windowStart,
          windowEnd: draft.windowEnd,
          durationMinutes: draft.durationMinutes,
          frequencyPerWeek: draft.frequencyPerWeek,
          daysOfWeek: draft.daysOfWeek,
          archivedAt: archiving ? endDate || null : draft.archivedAt || null,
        }),
      });
      if (!res.ok) {
        const msg = await res.json().catch(() => ({} as any));
        throw new Error(msg?.error || "Failed to save");
      }
      const nv = (await res.json()) as ClientVisit;
      onSaved(nv);
    } catch (e: any) {
      setError(e?.message || "Error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
      <div className="w-full max-w-3xl rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-5">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">Edit visit</div>
          <button className="text-sm" onClick={onClose}>
            Close
          </button>
        </div>
        {error && <div className="text-sm text-red-600 mt-2">{error}</div>}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-3">
          <label className="block">
            <div className="text-xs mb-1">Window start</div>
            <input type="time" value={draft.windowStart} onChange={(e) => setDraft({ ...draft, windowStart: e.target.value })} className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          </label>
          <label className="block">
            <div className="text-xs mb-1">Window end</div>
            <input type="time" value={draft.windowEnd} onChange={(e) => setDraft({ ...draft, windowEnd: e.target.value })} className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          </label>
          <label className="block">
            <div className="text-xs mb-1">Duration (min)</div>
            <input type="number" min={0} max={480} value={draft.durationMinutes} onChange={(e) => setDraft({ ...draft, durationMinutes: Number(e.target.value || 0) })} className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          </label>
          <label className="block">
            <div className="text-xs mb-1">Frequency per week</div>
            <input type="number" min={0} max={70} value={draft.frequencyPerWeek} onChange={(e) => setDraft({ ...draft, frequencyPerWeek: Number(e.target.value || 0) })} className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          </label>
        </div>

        <div className="mt-3">
          <div className="text-xs mb-1">Days</div>
          <div className="flex flex-wrap gap-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((lbl, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  const has = draft.daysOfWeek.includes(i);
                  const next = has ? draft.daysOfWeek.filter((d) => d !== i) : [...draft.daysOfWeek, i];
                  setDraft({ ...draft, daysOfWeek: next });
                }}
                className={`h-8 px-3 rounded-lg text-xs border ${draft.daysOfWeek.includes(i) ? "bg-blue-600 text-white border-blue-600" : "border-black/10 dark:border-white/10"}`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-black/10 dark:border-white/10 p-3">
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={archiving} onChange={(e) => setArchiving(e.target.checked)} />
            <span className="text-sm">Archive this visit</span>
          </label>
          {archiving && (
            <div className="mt-2">
              <label className="block">
                <div className="text-xs mb-1">End date</div>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
              </label>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button className="h-10 px-4 rounded-lg border border-black/10 dark:border-white/10" onClick={onClose}>
            Cancel
          </button>
          <button className="h-10 px-4 rounded-lg bg-blue-600 text-white disabled:opacity-60" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Tabs({ tabs, children }: { tabs: { id: string; label: string }[]; children: React.ReactNode }) {
  const [active, setActive] = useState(tabs[0]?.id);
  return (
    <div>
      <div className="flex items-center gap-2 border-b border-black/10 dark:border-white/10 pb-2">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setActive(t.id)} className={`px-3 py-1.5 rounded-lg text-sm ${active === t.id ? "bg-black/[.06] dark:bg-white/[.06]" : "hover:bg-black/[.03] dark:hover:bg-white/[.03]"}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-4">{Array.isArray(children) ? (children as any[]).find((c) => (c as any)?.props?.["data-tab"] === active) : children}</div>
    </div>
  );
}

function TextField({ label, value, onChange, type = "text", className }: { label: string; value: string; onChange: (v: string) => void; type?: string; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <div className="text-sm mb-1">{label}</div>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="w-full h-11 rounded-xl px-4 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 focus:outline-none focus:ring-4 focus:ring-blue-500/20" />
    </label>
  );
}

function AddVisit({
  visitTypes,
  clientId,
  onAdded,
}: {
  visitTypes: VisitType[];
  clientId: string;
  onAdded: (v: ClientVisit) => void;
}) {
  // options + chosen visit type
  const vtOptions = visitTypes.map((v) => ({ value: v.id, label: v.name }));
  const [visitTypeId, setVisitTypeId] = useState<string>(vtOptions[0]?.value || "");
  const chosen = useMemo(() => visitTypes.find((v) => v.id === visitTypeId), [visitTypes, visitTypeId]);

  // defaults from type, or sensible fallbacks
  const [windowStart, setWindowStart] = useState<string>(chosen?.defaultEarliestStart || "09:00");
  const [windowEnd, setWindowEnd] = useState<string>(chosen?.defaultLatestEnd || "10:00");
  const [durationMinutes, setDurationMinutes] = useState<number>(chosen?.defaultDurationMinutes ?? 60);

  // NEW semantics: repeat every N weeks (1 = weekly)
  const [repeatEveryWeeks, setRepeatEveryWeeks] = useState<number>(1);

  // Keep canonical day indexes in state (0=Sun..6=Sat), but display Mon→Sun
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const MON_FIRST = [
    { label: "Mon", idx: 1 },
    { label: "Tue", idx: 2 },
    { label: "Wed", idx: 3 },
    { label: "Thu", idx: 4 },
    { label: "Fri", idx: 5 },
    { label: "Sat", idx: 6 },
    { label: "Sun", idx: 0 },
  ];

  // Start date for the visit definition (validFrom)
  function todayLocalISO() {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  const [validFrom, setValidFrom] = useState<string>(todayLocalISO());

  // ✅ fix: depend on `chosen`, not `chosen?.id`
  useEffect(() => {
    if (chosen) {
      setWindowStart(chosen.defaultEarliestStart || "09:00");
      setWindowEnd(chosen.defaultLatestEnd || "10:00");
      setDurationMinutes(chosen.defaultDurationMinutes ?? 60);
    }
  }, [chosen]);

  function toggleDay(idx: number) {
    setDaysOfWeek((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort((a, b) => a - b),
    );
  }

  async function add() {
    const body = {
      visitTypeId,
      windowStart,
      windowEnd,
      durationMinutes,
      repeatEveryWeeks,                 // new name
      frequencyPerWeek: repeatEveryWeeks, // legacy alias for safety
      daysOfWeek,
      validFrom,                        // NEW: start date
    };

    const res = await fetch(`/api/clients/${clientId}/visits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) onAdded((await res.json()) as ClientVisit);
  }

  return (
    <div className="rounded-2xl border border-black/10 dark:border-white/10 p-4">
      <div className="text-sm font-medium mb-3">Add visit</div>

      {/* inputs */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
        <label className="block md:col-span-2">
          <div className="text-xs mb-1">Type</div>
          <select
            value={visitTypeId}
            onChange={(e) => setVisitTypeId(e.target.value)}
            className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
          >
            {vtOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <div className="text-xs mb-1">Window start</div>
          <input
            type="time"
            value={windowStart}
            onChange={(e) => setWindowStart(e.target.value)}
            className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
          />
        </label>

        <label className="block">
          <div className="text-xs mb-1">Window end</div>
          <input
            type="time"
            value={windowEnd}
            onChange={(e) => setWindowEnd(e.target.value)}
            className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
          />
        </label>

        <label className="block">
          <div className="text-xs mb-1">Duration (min)</div>
          <input
            type="number"
            min={1}
            max={24 * 60}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Math.max(1, Math.min(24 * 60, Number(e.target.value) || 0)))}
            className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
          />
        </label>

        <label className="block">
          <div className="text-xs mb-1">Repeat (weeks)</div>
          <input
            type="number"
            min={1}
            value={repeatEveryWeeks}
            onChange={(e) => setRepeatEveryWeeks(Math.max(1, Number(e.target.value) || 1))}
            className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
          />
        </label>
      </div>

      {/* NEW: Start date */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-2 mt-2">
        <label className="block md:col-span-2">
          <div className="text-xs mb-1">Start date</div>
          <input
            type="date"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
            className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
          />
        </label>
      </div>

      {/* Mon → Sun chips */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {MON_FIRST.map(({ label, idx }) => (
          <button
            key={idx}
            type="button"
            onClick={() => toggleDay(idx)}
            className={`h-8 px-3 rounded-lg text-xs border ${
              daysOfWeek.includes(idx) ? "bg-blue-600 text-white border-blue-600" : "border-black/10 dark:border-white/10"
            }`}
          >
            {label}
          </button>
        ))}
        <div className="ml-auto">
          <button onClick={add} className="h-10 px-4 rounded-lg bg-blue-600 text-white">
            Add visit
          </button>
        </div>
      </div>
    </div>
  );
}
