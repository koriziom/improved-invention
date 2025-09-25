"use client";

import { useEffect, useMemo, useState } from "react";

/** Availability row coming from /api/availability */
type EmpAvailability = {
  id: string;
  firstName: string;
  lastName: string;
  type: "carer" | "staff";
  ranges: Array<{ start: string; end: string }>; // "HH:mm"
};

function rangesToSegments(ranges: { start: string; end: string }[], hour: number): [number, number][] {
  const out: [number, number][] = [];
  for (const r of ranges) {
    const [sh, sm] = r.start.split(":").map(Number);
    const [eh, em] = r.end.split(":").map(Number);
    const s = sh * 60 + sm;
    let e = eh * 60 + em;
    if (e < s) e += 1440; // overnight carries into next day
    const hs = hour * 60, he = hs + 60;
    const a = Math.max(hs, s), b = Math.min(he, e);
    if (b > a) out.push([(a - hs) / 60, (b - hs) / 60]);
  }
  return out;
}

export default function ScheduleWallPage() {
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [showCarers, setShowCarers] = useState<boolean | null>(null);
  const [showStaff, setShowStaff] = useState<boolean | null>(null);
  const [showClients, setShowClients] = useState<boolean | null>(null);

  const [loading, setLoading] = useState<boolean>(true);

  // New: all employees with ranges for the date
  const [availability, setAvailability] = useState<EmpAvailability[]>([]);

  // Client visits (unchanged)
  const [clientVisits, setClientVisits] = useState<
    Array<{ clientId: string; clientName: string; windowStart: string; windowEnd: string; durationMinutes: number; visitTypeName?: string; color?: string; startForRendering?: string; endForRendering?: string }>
  >([]);
  const [clients, setClients] = useState<
    Array<{ id: string; firstName: string; lastName: string; startDate: string; endDate?: string }>
  >([]);

  // Load wall preferences
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/wall-preferences", { cache: "no-store" });
        if (res.ok) {
          const p = await res.json();
          setShowCarers(!!p.wallShowCarers);
          setShowStaff(!!p.wallShowStaff);
          setShowClients(!!p.wallShowClients);
          return;
        }
        setShowCarers(true); setShowStaff(true); setShowClients(true);
      } catch {
        setShowCarers(true); setShowStaff(true); setShowClients(true);
      }
    })();
  }, []);

  // ⬇️ Single fetch for availability for the selected date
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/availability?date=${date}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: EmpAvailability[]) => { if (active) setAvailability(rows || []); })
      .catch(() => { if (active) setAvailability([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date]);

  // Client visits & clients (unchanged logic)
  useEffect(() => {
    if (!showClients) return;
    let active = true;
    fetch(`/api/clients/visits?date=${date}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => { if (active) setClientVisits(rows); })
      .catch(() => { if (active) setClientVisits([]); });
    return () => { active = false; };
  }, [date, showClients]);

  useEffect(() => {
    if (!showClients) return;
    let active = true;
    fetch(`/api/clients`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => { if (active) setClients(rows || []); })
      .catch(() => { if (active) setClients([]); });
    return () => { active = false; };
  }, [showClients]);

  // Filter by toggle: carers/staff
  const filtered = useMemo(() => {
    return availability.filter((e) => {
      const typeOk = (e.type === "carer" && showCarers) || (e.type === "staff" && showStaff);
      return !!typeOk;
    });
  }, [availability, showCarers, showStaff]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={showCarers === null} checked={!!showCarers} onChange={(e) => setShowCarers(e.target.checked)} /> Carers
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={showStaff === null} checked={!!showStaff} onChange={(e) => setShowStaff(e.target.checked)} /> Staff
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={showClients === null} checked={!!showClients} onChange={(e) => setShowClients(e.target.checked)} /> Clients
        </label>
        <div className="ml-4 flex items-center gap-2 text-sm">
          <span>Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-black/10 dark:border-white/10 p-4">
        {loading && <div className="text-sm text-black/60 dark:text-white/60">Loading…</div>}

        <div className={`grid grid-cols-[200px_repeat(24,minmax(12px,1fr))] gap-1 ${showCarers===null||showStaff===null||showClients===null ? 'opacity-50 pointer-events-none' : ''}`}>
          <div />
          {Array.from({ length: 24 }, (_, i) => (
            <div key={i} className="text-[10px] text-black/60 dark:text-white/60 text-center select-none">
              {i}
            </div>
          ))}

          {filtered.map((row) => (
            <div className="contents" key={row.id}>
              <div className="text-sm pr-2">
                {row.firstName} {row.lastName}
                <span className="ml-1 text-xs text-black/60 dark:text-white/60">({row.type})</span>
              </div>
              {Array.from({ length: 24 }, (_, h) => {
                const segs = rangesToSegments(row.ranges, h);
                return (
                  <div key={`${row.id}-${h}`} className="relative h-5 rounded-sm border border-black/10 dark:border-white/10 bg-transparent">
                    {segs.map((s, i) => (
                      <div
                        key={`${row.id}-${h}-${i}`}
                        className="absolute inset-y-0 bg-emerald-500/80"
                        style={{ left: `${s[0] * 100}%`, width: `${(s[1] - s[0]) * 100}%` }}
                        title={`${String(Math.round(s[0] * 60)).padStart(2, "0")}–${String(Math.round(s[1] * 60)).padStart(2, "0")}`}
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {showClients && (
          <div className="mt-6">
            <div className="text-sm font-medium mb-2">Client visits</div>
            <div className="grid grid-cols-[200px_repeat(24,minmax(12px,1fr))] gap-1">
              <div />
              {Array.from({ length: 24 }, (_, i) => (
                <div key={`c-${i}`} className="text-[10px] text-black/60 dark:text-white/60 text-center select-none">
                  {i}
                </div>
              ))}

              {(() => {
                const activeClients = (clients || []).filter((c) => {
                  const sd = c.startDate || "0001-01-01";
                  const ed = c.endDate || "9999-12-31";
                  return sd <= date && ed >= date;
                });

                const byClient: Record<string, Array<{ start: string; end: string; color?: string; title?: string }>> = {};
                for (const v of clientVisits) {
                  const arr = byClient[v.clientId] || (byClient[v.clientId] = []);
                  arr.push({
                    start: v.startForRendering || v.windowStart,
                    end: v.endForRendering || v.windowEnd,
                    color: v.color,
                    title: `${v.visitTypeName || "Visit"} ${v.startForRendering || v.windowStart}–${v.endForRendering || v.windowEnd}`,
                  });
                }

                return activeClients.map((c) => (
                  <ClientVisitsRow key={c.id} label={`${c.firstName} ${c.lastName}`} visits={byClient[c.id] || []} />
                ));
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ClientVisitsRow({
  label,
  visits,
}: {
  label: string;
  visits: Array<{ start: string; end: string; color?: string; title?: string }>;
}) {
  function segsForHourAll(h: number): Array<[number, number, string, string]> {
    const out: Array<[number, number, string, string]> = [];
    for (const v of visits) {
      const [sh, sm] = v.start.split(":").map(Number);
      const [eh, em] = v.end.split(":").map(Number);
      const s = sh * 60 + sm;
      let e = eh * 60 + em;
      if (e < s) e += 1440;
      const hs = h * 60,
        he = hs + 60;
      const a = Math.max(hs, s),
        b = Math.min(he, e);
      if (b > a) out.push([(a - hs) / 60, (b - hs) / 60, v.color || "#10b981", v.title || "Visit"]);
    }
    return out;
  }
  return (
    <div className="contents">
      <div className="text-sm pr-2">{label}</div>
      {Array.from({ length: 24 }, (_, h) => {
        const segs = segsForHourAll(h);
        return (
          <div key={`${label}-${h}`} className="relative h-5 rounded-sm border border-black/10 dark:border-white/10 bg-transparent">
            {segs.map((s, i) => (
              <div
                key={`${label}-${h}-${i}`}
                className="absolute inset-y-0"
                title={s[3]}
                style={{ left: `${s[0] * 100}%`, width: `${(s[1] - s[0]) * 100}%`, backgroundColor: s[2] }}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
