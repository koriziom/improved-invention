"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUnsaved } from "@/components/unsaved/UnsavedProvider";
import AddressField, { AddressValue } from "@/components/ui/AddressField";
import {
  WorkingPattern,
  WorkingPatternVersion,
  createDefaultWorkingPattern,
} from "@/lib/types";

/* -----------------------------------------------------------
   Types & helpers
----------------------------------------------------------- */

type JobRole = { id: string; name: string };
type MealBreak = {
  enabled: boolean;
  windowStart: string;
  windowEnd: string;
  durationMinutes: number;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hasAddressValue(input: any): boolean {
  if (typeof input === "string") return input.trim().length > 0;
  const label = (input?.label ?? input?.address ?? "").toString();
  return label.trim().length > 0;
}

function pickAddressParts(input: any) {
  if (typeof input === "string") {
    return { label: input, postcode: null, lat: null, lng: null };
  }
  return {
    label: input?.label ?? input?.address ?? "",
    postcode: input?.postcode ?? null,
    lat: typeof input?.lat === "number" ? input.lat : null,
    lng: typeof input?.lng === "number" ? input.lng : null,
  };
}

const defaults = {
  mealBreak: {
    enabled: false,
    windowStart: "12:00",
    windowEnd: "14:00",
    durationMinutes: 30,
  } as MealBreak,
};

/* -----------------------------------------------------------
   Component
----------------------------------------------------------- */

export default function EmployeeEditor({
  initial,
  jobRoles,
  isNew = false,
}: {
  initial: any; // keep loose to avoid TS conflicts with legacy fields
  jobRoles: JobRole[];
  isNew?: boolean;
}) {
  const router = useRouter();
  const { setUnsaved } = useUnsaved();

  // sanitize incoming jobRoleId (don't bind non-uuids)
  const sanitizedInitial: any = {
    ...initial,
    type: initial?.type ?? "staff",
    jobRoleId: typeof initial?.jobRoleId === "string" ? initial.jobRoleId : undefined,
  };

  const [form, setForm] = useState<any>({ ...sanitizedInitial });
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState<string>("");

  // Load working pattern versions for existing employees
  useEffect(() => {
    let cancelled = false;
    async function loadVersions() {
      if (!sanitizedInitial?.id || isNew) return;
      try {
        const res = await fetch(`/api/employees/versions/${sanitizedInitial.id}`, { cache: "no-store" });
        if (!res.ok) return;
        const arr = await res.json();
        if (cancelled) return;
        setForm((prev: any) => ({
          ...prev,
          workingPatternHistory: (arr || []).map((v: any) => ({
            validFrom: v.validFrom,
            validTo: v.validTo,
            pattern: v.pattern as WorkingPattern,
          })),
        }));
      } catch {
        /* ignore */
      }
    }
    void loadVersions();
    return () => {
      cancelled = true;
    };
  }, [sanitizedInitial?.id, isNew]);

  function update(key: string, value: any) {
    setForm((prev: any) => ({ ...prev, [key]: value }));
    setIsDirty(true);
    setUnsaved(true);
  }

  function onChangeMealEnabled(enabled: boolean) {
    update("mealBreak", { ...(form.mealBreak ?? defaults.mealBreak), enabled });
  }

  async function onSave() {
    try {
      setSaving(true);
      setError("");

      // Email optional; validate if present
      const emailTrim = (form.email ?? "").trim();
      if (emailTrim && !EMAIL_RE.test(emailTrim)) {
        setError("Please enter a valid email address");
        return;
      }

      // Required fields (address may be string or object)
      if (!form.firstName?.trim() || !form.lastName?.trim() || !hasAddressValue(form.homeAddress) || !form.startDate?.trim()) {
        setError("First name, last name, home address and start date are required");
        return;
      }

      // Normalize address payload
      const addrPayload = pickAddressParts(form.homeAddress);

      const payload: any = {
        id: form.id,
        referenceId: form.referenceId,
        type: form.type ?? "staff",
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: emailTrim ? emailTrim : null, // null clears it on server
        phone: form.phone?.trim() || undefined,
        homeAddress: addrPayload,
        startDate: form.startDate,
        endDate: form.endDate || null,
        jobRoleId: typeof form.jobRoleId === "string" && form.jobRoleId ? form.jobRoleId : undefined,
      };

      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({} as any));
        const firstIssue = data?.issues?.[0]?.message;
        throw new Error(firstIssue || data?.error || "Failed to save");
      }

      // Persist versions for existing employee
      if (!isNew && form.workingPatternHistory?.length > 0) {
        await fetch(`/api/employees/versions/${sanitizedInitial.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ versions: form.workingPatternHistory }),
        }).catch(() => {});
      }

      setIsDirty(false);
      setUnsaved(false);
      router.replace(form.type === "carer" ? "/employees/carers" : "/employees/staff");
    } catch (e: any) {
      setError(e?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  // Build a stable value for AddressField to avoid TS narrowing complaints
  const addressValue = (() => {
    if (typeof form.homeAddress === "string" || form.homeAddress == null) {
      return {
        address: form.homeAddress ?? "",
        postcode: form.postcode ?? null,
        lat: form.lat ?? null,
        lng: form.lng ?? null,
      } as AddressValue;
    }
    return {
      address: form.homeAddress?.label ?? "",
      postcode: form.homeAddress?.postcode ?? null,
      lat: form.homeAddress?.lat ?? null,
      lng: form.homeAddress?.lng ?? null,
    } as AddressValue;
  })();

  return (
    <div className="space-y-6">
      <UnsavedChangesGuard active={isDirty} />

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{isNew ? "New" : "Edit"} {form.type === "carer" ? "Carer" : "Staff"}</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (!isDirty || window.confirm("You have unsaved changes. Leave without saving?")) {
                setIsDirty(false);
                setUnsaved(false);
                router.replace(form.type === "carer" ? "/employees/carers" : "/employees/staff");
              }
            }}
            className="h-10 px-4 rounded-lg border border-black/10 dark:border-white/10"
          >
            Cancel
          </button>
          <button
            disabled={saving}
            onClick={onSave}
            className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {!!error && <div className="text-sm text-red-600 dark:text-red-400">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4">
          <Card title="Profile">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextField label="Reference ID *" value={form.referenceId || ""} onChange={(v) => update("referenceId", v)} />
              <TextField label="First name *" value={form.firstName || ""} onChange={(v) => update("firstName", v)} />
              <TextField label="Last name *" value={form.lastName || ""} onChange={(v) => update("lastName", v)} />
              {/* Email is optional */}
              <TextField label="Email" type="email" value={form.email ?? ""} onChange={(v) => update("email", v)} />
              <TextField label="Phone" value={form.phone ?? ""} onChange={(v) => update("phone", v)} />

              <SelectField
                label="Job role"
                value={typeof form.jobRoleId === "string" ? (form.jobRoleId as string) : ""}
                onChange={(v) => update("jobRoleId", v || undefined)}
                options={[{ value: "", label: "—" }, ...jobRoles.map((r) => ({ value: r.id, label: r.name }))]}
              />

              <AddressField
                label="Home address *"
                value={addressValue}
                onChange={(v: AddressValue) => {
                  update("homeAddress", {
                    label: v.address,
                    postcode: v.postcode ?? null,
                    lat: v.lat ?? null,
                    lng: v.lng ?? null,
                  });
                }}
                className="md:col-span-2"
              />
            </div>
          </Card>

          <Card title="Employment">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextField label="Start date *" type="date" value={form.startDate || ""} onChange={(v) => update("startDate", v)} />
              <TextField label="End date" type="date" value={form.endDate ?? ""} onChange={(v) => update("endDate", v || undefined)} />
            </div>
          </Card>

          <Card title="Availability & Working Pattern">
  <div
    className="rounded-2xl border border-black/10 dark:border-white/10 p-4"
    suppressHydrationWarning
  >
    <PatternVersionEditor
      employeeId={isNew ? undefined : sanitizedInitial.id}
      current={form.workingPattern as WorkingPattern}
      history={(form.workingPatternHistory || []) as WorkingPatternVersion[]}
      onChange={(cur, hist) => {
        update("workingPattern", cur);
        update("workingPatternHistory", hist);
      }}
    />
    <WorkingPatternTemplates
      value={form.workingPattern as WorkingPattern}
      onApply={(p: WorkingPattern) => update("workingPattern", p)}
    />
  </div>
</Card>
        </section>

        <section className="space-y-4">
          <Card title="Meal break">
            <div className="space-y-3">
              <CheckboxField label="Enable meal break" checked={form.mealBreak?.enabled ?? false} onChange={onChangeMealEnabled} />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <TextField
                  label="Window start"
                  type="time"
                  value={form.mealBreak?.windowStart ?? "12:00"}
                  onChange={(v) => update("mealBreak", { ...(form.mealBreak ?? defaults.mealBreak), windowStart: v })}
                />
                <TextField
                  label="Window end"
                  type="time"
                  value={form.mealBreak?.windowEnd ?? "14:00"}
                  onChange={(v) => update("mealBreak", { ...(form.mealBreak ?? defaults.mealBreak), windowEnd: v })}
                />
                <NumberField
                  label="Duration (min)"
                  value={form.mealBreak?.durationMinutes ?? 30}
                  onChange={(n) => update("mealBreak", { ...(form.mealBreak ?? defaults.mealBreak), durationMinutes: n })}
                />
              </div>
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}

/* -----------------------------------------------------------
   UI atoms
----------------------------------------------------------- */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-black/10 dark:border-white/10 p-6 bg-white/60 dark:bg-black/30 backdrop-blur">
      <div className="text-sm text-black/60 dark:text-white/60">{title}</div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  className?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <div className="text-sm mb-1">{label}</div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-11 rounded-xl px-4 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
      />
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <div className="text-sm mb-1">{label}</div>
      <input
        type="number"
        value={value}
        min={0}
        max={240}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-11 rounded-xl px-4 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
      />
    </label>
  );
}

function CheckboxField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4" />
      <span className="text-sm">{label}</span>
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      <div className="text-sm mb-1">{label}</div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-11 rounded-xl px-4 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 focus:outline-none"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/* -----------------------------------------------------------
   Working pattern (same behavior as your version)
----------------------------------------------------------- */

function PatternVersionEditor({
  employeeId,
  current,
  history,
  onChange,
}: {
  employeeId?: string;
  current: WorkingPattern;
  history: WorkingPatternVersion[];
  onChange: (cur: WorkingPattern, hist: WorkingPatternVersion[]) => void;
}) {
  const [validFrom, setValidFrom] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [validTo, setValidTo] = useState<string>("");
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [error, setError] = useState<string>("");
  const [modal, setModal] = useState<null | { idx: number; draft: WorkingPatternVersion }>(null);
  const todayIso = new Date().toISOString().slice(0, 10);

  function overlaps(aFrom: string, aTo?: string, bFrom?: string, bTo?: string): boolean {
    const aStart = aFrom;
    const aEnd = aTo ?? "9999-12-31";
    const bStart = bFrom ?? "0001-01-01";
    const bEnd = bTo ?? "9999-12-31";
    return !(aEnd < bStart || bEnd < aStart);
  }

  async function addVersion() {
    setError("");
    if (!validFrom) {
      setError("Start date is required");
      return;
    }
    if (!validTo) {
      setError("End date is required");
      return;
    }
    if (validTo < validFrom) {
      setError("End date must be on or after start date");
      return;
    }
    const existsOverlap = history.some(
      (v, idx) => overlaps(validFrom, validTo, v.validFrom, v.validTo) && (editingIdx === null || editingIdx !== idx),
    );
    if (existsOverlap) {
      setError("Dates overlap with an existing version");
      return;
    }

    if (employeeId) {
      try {
        const res = await fetch(`/api/employees/versions/${employeeId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ validFrom, validTo, pattern: current }),
        });
        if (!res.ok) {
          const msg = await res.json().catch(() => ({} as any));
          setError(msg?.error || "Failed to save version");
          return;
        }
      } catch {
        /* ignore */
      }
    }

    const version: WorkingPatternVersion = { validFrom, validTo, pattern: JSON.parse(JSON.stringify(current)) };
    const nextHistory = history.slice();
    if (editingIdx !== null) nextHistory.splice(editingIdx, 1, version);
    else nextHistory.push(version);
    nextHistory.sort((a, b) => a.validFrom.localeCompare(b.validFrom));
    onChange(current, nextHistory);
    setEditingIdx(null);
  }

  function removeVersion(idx: number) {
    const next = history.slice();
    next.splice(idx, 1);
    onChange(current, next);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-black/10 dark:border-white/10 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block">
            <div className="text-xs mb-1">Pattern start date</div>
            <input
              type="date"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
            />
          </label>
          <label className="block">
          <div className="text-xs mb-1">Pattern end date</div>
            <input
              type="date"
              value={validTo}
              onChange={(e) => setValidTo(e.target.value)}
              className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              onClick={addVersion}
              className="h-10 px-4 rounded-lg border border-black/10 dark:border-white/10"
            >
              {editingIdx !== null ? "Update version" : "Save as version"}
            </button>
          </div>
        </div>
        {!!error && <div className="text-xs text-red-600 mt-2">{error}</div>}
        <div className="text-[11px] text-black/60 dark:text-white/60 mt-2">
          Saving as a version keeps your historic availability. Versions cannot overlap and must have an end date.
        </div>
      </div>

      <WorkingPatternEditor value={current} onChange={(v) => onChange(v, history)} />

      {history.length > 0 && (
        <div className="rounded-2xl border border-black/10 dark:border-white/10 p-4">
          <div className="text-sm font-medium mb-2">Saved versions</div>
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="text-left px-2 py-2">Valid from</th>
                <th className="text-left px-2 py-2">Valid to</th>
                <th className="text-left px-2 py-2">Status</th>
                <th className="text-left px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {history.map((v, i) => (
                <tr key={i} className="border-t border-black/10 dark:border-white/10" title={summarizePattern(v.pattern)}>
                  <td className="px-2 py-2">{v.validFrom}</td>
                  <td className="px-2 py-2">{v.validTo}</td>
                  <td className="px-2 py-2">
                    <VersionBadge validFrom={v.validFrom} validTo={v.validTo!} todayIso={todayIso} />
                  </td>
                  <td className="px-2 py-2 text-right space-x-3">
                    <button
                      type="button"
                      className="text-blue-600"
                      onClick={() =>
                        setModal({
                          idx: i,
                          draft: { validFrom: v.validFrom, validTo: v.validTo, pattern: JSON.parse(JSON.stringify(v.pattern)) },
                        })
                      }
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-blue-600"
                      onClick={() => onChange(JSON.parse(JSON.stringify(v.pattern)), history)}
                    >
                      Load
                    </button>
                    <button type="button" className="text-red-600" onClick={() => removeVersion(i)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
          <div className="w-full max-w-4xl rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Edit version</div>
              <button className="text-sm" onClick={() => setModal(null)}>
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
              <label className="block">
                <div className="text-xs mb-1">Valid from</div>
                <input
                  type="date"
                  value={modal.draft.validFrom}
                  onChange={(e) => setModal({ ...modal, draft: { ...modal.draft, validFrom: e.target.value } })}
                  className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
                />
              </label>
              <label className="block">
                <div className="text-xs mb-1">Valid to</div>
                <input
                  type="date"
                  value={modal.draft.validTo || ""}
                  onChange={(e) => setModal({ ...modal, draft: { ...modal.draft, validTo: e.target.value } })}
                  className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
                />
              </label>
              <div className="flex items-end">
                <button
                  className="h-10 px-4 rounded-lg border border-black/10 dark:border-white/10"
                  onClick={() => {
                    if (!modal.draft.validTo) {
                      setError("End date is required");
                      return;
                    }
                    const next = history.slice();
                    next.splice(modal.idx, 1, JSON.parse(JSON.stringify(modal.draft)));
                    next.sort((a, b) => a.validFrom.localeCompare(b.validFrom));
                    onChange(current, next);
                    setModal(null);
                  }}
                >
                  Save
                </button>
              </div>
            </div>

            <div className="mt-4">
              <WorkingPatternEditor
                value={modal.draft.pattern}
                onChange={(p) => setModal({ ...modal, draft: { ...modal.draft, pattern: p } })}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function summarizePattern(p: WorkingPattern): string {
  const weeks = p.weeksInCycle;
  let minutes = 0;
  for (const wk of p.weeks) {
    for (const day of Object.values(wk.days)) {
      for (const r of day as any) {
        const [sh, sm] = (r.start as string).split(":").map(Number);
        const [eh, em] = (r.end as string).split(":").map(Number);
        const s = sh * 60 + sm,
          e = eh * 60 + em;
        minutes += e >= s ? e - s : 1440 - s + e;
      }
    }
  }
  const hours = Math.floor(minutes / 60),
    m = minutes % 60;
  return `Weeks in cycle: ${weeks}. Total per cycle: ${hours}h ${m}m.`;
}

function VersionBadge({ validFrom, validTo, todayIso }: { validFrom: string; validTo: string; todayIso: string }) {
  let label = "Past";
  let cls = "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300";
  if (validFrom <= todayIso && validTo >= todayIso) {
    label = "Current";
    cls = "bg-green-500/15 text-green-700 dark:text-green-300";
  } else if (validFrom > todayIso) {
    label = "Upcoming";
    cls = "bg-blue-500/15 text-blue-700 dark:text-blue-300";
  }
  return <span className={`inline-flex items-center h-6 px-2 rounded-full text-xs font-medium ${cls}`}>{label}</span>;
}

function UnsavedChangesGuard({ active }: { active: boolean }) {
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!active) return;
      e.preventDefault();
      e.returnValue = "";
    };
    if (active) window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [active]);
  return null;
}

/* ----------------- WorkingPatternEditor + Wall ----------------- */

type Range = { start: string; end: string };

function WorkingPatternEditor({ value, onChange }: { value: WorkingPattern; onChange: (v: WorkingPattern) => void }) {
  const [activeWeek, setActiveWeek] = useState(0);

  function setWeeksInCycle(n: number) {
    const clamped = Math.max(1, Math.min(5, Math.floor(n)));
    const weeks = value.weeks.slice(0, clamped);
    while (weeks.length < clamped) weeks.push(createDefaultWorkingPattern(1).weeks[0]);
    onChange({ weeksInCycle: clamped, weeks });
    if (activeWeek > clamped - 1) setActiveWeek(clamped - 1);
  }

  const week = value.weeks[activeWeek];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="text-sm">Weeks in cycle</div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setWeeksInCycle(value.weeksInCycle - 1)} className="h-10 w-10 rounded-lg border border-black/10 dark:border-white/10">
            -
          </button>
          <input
            type="number"
            min={1}
            max={5}
            value={value.weeksInCycle}
            onChange={(e) => setWeeksInCycle(Number(e.target.value))}
            className="w-20 h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
          />
          <button type="button" onClick={() => setWeeksInCycle(value.weeksInCycle + 1)} className="h-10 w-10 rounded-lg border border-black/10 dark:border-white/10">
            +
          </button>
        </div>
        <div className="ml-auto text-xs text-black/60 dark:text-white/60">Editing week {activeWeek + 1} of {value.weeksInCycle}</div>
      </div>

      <div className="flex flex-wrap gap-2">
        {Array.from({ length: value.weeksInCycle }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setActiveWeek(i)}
            className={`h-9 px-3 rounded-lg border text-sm ${i === activeWeek ? "bg-blue-600 text-white border-blue-600" : "border-black/10 dark:border-white/10"}`}
          >
            Week {i + 1}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-black/10 dark:border-white/10 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm font-medium">Week {activeWeek + 1}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const weeks = value.weeks.slice();
                weeks[activeWeek] = createDefaultWorkingPattern(1).weeks[0];
                onChange({ ...value, weeks });
              }}
              className="text-xs px-2 h-8 rounded-md border border-black/10 dark:border-white/10"
            >
              Clear week
            </button>
            {Array.from({ length: value.weeksInCycle }).map(
              (_, i) =>
                i !== activeWeek && (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      const weeks = value.weeks.slice();
                      weeks[i] = JSON.parse(JSON.stringify(value.weeks[activeWeek]));
                      onChange({ ...value, weeks });
                    }}
                    className="text-xs px-2 h-8 rounded-md border border-black/10 dark:border-white/10"
                  >
                    Copy to week {i + 1}
                  </button>
                ),
            )}
          </div>
        </div>

        <WallView
          week={week}
          onChangeDays={(updates) => {
            const weeks = value.weeks.slice();
            const newDays = { ...week.days } as any;
            for (const u of updates) newDays[u.di] = u.ranges;
            weeks[activeWeek] = { days: newDays } as any;
            onChange({ ...value, weeks });
          }}
        />

        <WeekSummary week={week} />
      </div>
    </div>
  );
}

function WeekSummary({ week }: { week: { days: Record<0 | 1 | 2 | 3 | 4 | 5 | 6, Range[]> } }) {
  function rangeToMinutes(r: Range) {
    const [sh, sm] = r.start.split(":").map(Number);
    const [eh, em] = r.end.split(":").map(Number);
    const start = sh * 60 + sm;
    const end = eh * 60 + em;
    const minutes = end >= start ? end - start : 24 * 60 - start + end;
    return minutes;
  }
  const totalMinutes = ([1, 2, 3, 4, 5, 6, 0] as const)
    .flatMap((d) => week.days[d] || [])
    .reduce((sum, r) => sum + rangeToMinutes(r), 0);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return (
    <div className="mt-4 text-xs text-black/60 dark:text-white/60">
      Total hours this week: <span className="font-medium text-black dark:text-white">{hours}h {mins}m</span>
    </div>
  );
}

function WallView({
  week,
  onChangeDays,
}: {
  week: { days: Record<0 | 1 | 2 | 3 | 4 | 5 | 6, Range[]> };
  onChangeDays: (updates: { di: 0 | 1 | 2 | 3 | 4 | 5 | 6; ranges: Range[] }[]) => void;
}) {
  const dayOrder = [1, 2, 3, 4, 5, 6, 0] as const;
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
  const hours = Array.from({ length: 24 }, (_, i) => i);

  const [modal, setModal] = useState<null | { di: 0 | 1 | 2 | 3 | 4 | 5 | 6; hour: number; idx?: number }>(null);
  const [start, setStart] = useState<string>("09:00");
  const [end, setEnd] = useState<string>("17:00");

  type Seg = { a: number; b: number; idx: number; src: 0 | 1 | 2 | 3 | 4 | 5 | 6 };

  function hourSegmentsForDay(
    currentWeek: { days: Record<0 | 1 | 2 | 3 | 4 | 5 | 6, Range[]> },
    di: 0 | 1 | 2 | 3 | 4 | 5 | 6,
  ): Array<Array<Seg>> {
    const segments: Array<Array<Seg>> = Array.from({ length: 24 }, () => []);
    const addRange = (idx: number, src: 0 | 1 | 2 | 3 | 4 | 5 | 6, startM: number, endM: number) => {
      for (let h = 0; h < 24; h++) {
        const hs = h * 60;
        const he = hs + 60;
        const a = Math.max(hs, startM);
        const b = Math.min(he, endM);
        if (b > a) {
          const startFrac = (a - hs) / 60;
          const endFrac = (b - hs) / 60;
          segments[h].push({ a: startFrac, b: endFrac, idx, src });
        }
      }
    };
    const ranges = currentWeek.days[di] || [];
    for (let i = 0; i < ranges.length; i++) {
      const r = ranges[i];
      const [sh, sm] = r.start.split(":").map(Number);
      const [eh, em] = r.end.split(":").map(Number);
      const startM = sh * 60 + sm;
      const endM = eh * 60 + em;
      if (endM >= startM) {
        addRange(i, di, startM, endM);
      } else {
        addRange(i, di, startM, 24 * 60);
      }
    }
    const prevDi = ((di + 6) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
    const prevRanges = currentWeek.days[prevDi] || [];
    for (let i = 0; i < prevRanges.length; i++) {
      const r = prevRanges[i];
      const [sh, sm] = r.start.split(":").map(Number);
      const [eh, em] = r.end.split(":").map(Number);
      const startM = sh * 60 + sm;
      const endM = eh * 60 + em;
      if (endM < startM) {
        addRange(i, prevDi, 0, endM);
      }
    }
    return segments;
  }

  function normalizeAndInsert(existing: Range[], candidate: Range, editIdx?: number): Range[] {
    const toMinutes = (t: string) => {
      const [h, m] = t.split(":").map(Number);
      return h * 60 + m;
    };
    const fromMinutes = (n: number) => `${String(Math.floor(n / 60) % 24).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

    const list = existing.slice();
    if (editIdx !== undefined) list.splice(editIdx, 1);

    const s = toMinutes(candidate.start);
    const e = toMinutes(candidate.end);
    if (s === e) return existing;

    const intervals: Array<[number, number]> = e > s ? [[s, e]] : [[s, 1440]];

    const existingIntervals: Array<[number, number]> = [];
    for (const r of list) {
      const rs = toMinutes(r.start);
      const re = toMinutes(r.end);
      if (re > rs) existingIntervals.push([rs, re]);
      else {
        existingIntervals.push([rs, 1440]);
        existingIntervals.push([0, re]);
      }
    }

    const all = existingIntervals.concat(intervals);
    all.sort((a, b) => a[0] - b[0]);

    const merged: Array<[number, number]> = [];
    for (const cur of all) {
      if (merged.length === 0 || cur[0] > merged[merged.length - 1][1]) merged.push([...cur]);
      else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], cur[1]);
    }

    const out: Range[] = merged
      .filter(([a, b]) => b > a)
      .map(([a, b]) => ({ start: fromMinutes(a), end: fromMinutes(b === 1440 ? 0 : b) }));

    return out;
  }

  return (
    <div className="space-y-2">
      <div className="grid" style={{ gridTemplateColumns: `120px repeat(24, minmax(20px, 1fr))` }}>
        <div />
        {hours.map((h) => (
          <div key={h} className="text-[11px] font-medium text-center text-black/70 dark:text-white select-none">
            {h}
          </div>
        ))}
      </div>

      {dayOrder.map((di, idx) => {
        const segments = hourSegmentsForDay(week, di);
        return (
          <div key={di} className="grid items-center" style={{ gridTemplateColumns: `120px repeat(24, minmax(20px, 1fr))` }}>
            <div className="text-sm font-medium pr-2 flex items-center gap-2">
              <span>{labels[idx]}</span>
            </div>
            {hours.map((h) => {
              const seg = segments[h];
              return (
                <div
                  key={h}
                  onClick={() => {
                    setModal({ di, hour: h });
                    setStart(String(h).padStart(2, "0") + ":00");
                    setEnd(String((h + 1) % 24).padStart(2, "0") + ":00");
                  }}
                  className={`h-6 rounded-sm border relative overflow-hidden border-black/10 dark:border-white/10 bg-transparent`}
                >
                  {seg &&
                    seg.map((s, i) => (
                      <div
                        key={i}
                        className="absolute inset-y-0 bg-blue-600 cursor-pointer"
                        style={{ left: `${s.a * 100}%`, width: `${(s.b - s.a) * 100}%` }}
                        onClick={(e) => {
                          e.stopPropagation();
                          const srcDi = s.src;
                          const srcRanges = (week.days as any)[srcDi] as Range[];
                          const r = srcRanges[s.idx];
                          setModal({ di: srcDi, hour: h, idx: s.idx });
                          setStart(r.start);
                          setEnd(r.end);
                        }}
                      />
                    ))}
                </div>
              );
            })}
          </div>
        );
      })}

      {modal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
          <div className="w-full max-w-sm rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-5">
            <div className="text-sm font-medium mb-3">Add working hours</div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <div className="text-xs mb-1">Start</div>
                <input
                  type="time"
                  step="300"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-800 border border-black/10 dark:border-white/10 text-black dark:text-white"
                />
              </label>
              <label className="block">
                <div className="text-xs mb-1">End</div>
                <input
                  type="time"
                  step="300"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-800 border border-black/10 dark:border-white/10 text-black dark:text-white"
                />
              </label>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button className="h-10 px-4 rounded-lg border border-black/10 dark:border-white/10" onClick={() => setModal(null)}>
                Cancel
              </button>
              {modal.idx !== undefined && (
                <button
                  className="h-10 px-4 rounded-lg border border-red-600 text-red-600"
                  onClick={() => {
                    const existing = (week.days as any)[modal.di] as Range[];
                    const next = existing.slice();
                    next.splice(modal.idx!, 1);
                    onChangeDays([{ di: modal.di, ranges: next }]);
                    setModal(null);
                  }}
                >
                  Delete
                </button>
              )}
              <button
                className="h-10 px-4 rounded-lg bg-blue-600 text-white"
                onClick={() => {
                  const existing = (week.days as any)[modal.di] as Range[];
                  const next = normalizeAndInsert(existing, { start, end }, modal.idx);
                  const updates: { di: 0 | 1 | 2 | 3 | 4 | 5 | 6; ranges: Range[] }[] = [{ di: modal.di, ranges: next }];
                  const [sh, sm] = start.split(":").map(Number);
                  const [eh, em] = end.split(":").map(Number);
                  const startM = sh * 60 + sm;
                  const endM = eh * 60 + em;
                  if (endM < startM) {
                    const nextDi = ((modal.di + 1) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
                    const nextDayExisting = (week.days as any)[nextDi] as Range[];
                    const nextDayInserted = normalizeAndInsert(nextDayExisting, { start: "00:00", end }, undefined);
                    updates.push({ di: nextDi, ranges: nextDayInserted });
                  }
                  onChangeDays(updates);
                  setModal(null);
                }}
              >
                {modal.idx !== undefined ? "Save" : "Add"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ----------------- Templates ----------------- */

// Templates: fetch only from DB, no defaults, no caching, same API shape
function WorkingPatternTemplates({
  value,
  onApply,
}: {
  value: WorkingPattern;
  onApply: (p: WorkingPattern) => void;
}) {


  const [name, setName] = useState("");
  const [templates, setTemplates] = useState<Array<{ id: string; name: string }>>([]);

  async function refresh() {
    const res = await fetch("/api/working-pattern-templates", { cache: "no-store" });
    if (res.ok) setTemplates(await res.json());
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function save() {
    const nm = name.trim();
    if (!nm) return;
    const res = await fetch("/api/working-pattern-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ name: nm, pattern: value }),
    });
    if (res.ok) {
      setName("");
      await refresh();
    }
  }

  async function apply(id: string) {
    if (!id) return;
    const res = await fetch(`/api/working-pattern-templates/${id}`, { cache: "no-store" });
    if (!res.ok) return;
    const tpl = await res.json();
    onApply(tpl.pattern as WorkingPattern);
  }

  async function remove(id: string) {
    await fetch(`/api/working-pattern-templates/${id}`, {
      method: "DELETE",
      cache: "no-store",
    });
    await refresh();
  }

  return (
    <div className="mt-6 space-y-3" suppressHydrationWarning>
      <div className="flex items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Save current as template"
          className="h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 w-full"
        />
        <button
          type="button"
          onClick={save}
          className="h-10 px-3 rounded-lg border border-black/10 dark:border-white/10"
        >
          Save template
        </button>
        <select
          defaultValue=""
          onChange={async (e) => {
            const id = e.target.value;
            if (id) {
              await apply(id);
              e.currentTarget.selectedIndex = 0; // reset dropdown label
            }
          }}
          className="h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
        >
          <option value="" disabled>
            Apply saved template…
          </option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {/* Pills with delete */}
      <div className="flex flex-wrap gap-2">
        {templates.map((t) => (
          <div
            key={t.id}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-black/10 dark:border-white/10"
          >
            {t.name}
            <button
              type="button"
              onClick={() => remove(t.id)}
              className="text-red-500"
              title="Delete"
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
