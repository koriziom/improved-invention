"use client";

import { useEffect, useState } from "react";

function Modal({ open, title, onClose, children, onSave }: { open: boolean; title: string; onClose: () => void; onSave: () => void; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
      <div className="w-full max-w-2xl rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-5">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">{title}</div>
          <button className="text-sm" onClick={onClose}>Close</button>
        </div>
        <div className="mt-3">{children}</div>
        <div className="mt-4 flex items-center justify-end gap-2">
          <button className="h-10 px-4 rounded-lg border border-black/10 dark:border-white/10" onClick={onClose}>Cancel</button>
          <button className="h-10 px-4 rounded-lg bg-blue-600 text-white" onClick={onSave}>Save</button>
        </div>
      </div>
    </div>
  );
}

type VisitType = { id: string; name: string; color?: string; defaultEarliestStart?: string | null; defaultLatestEnd?: string | null; defaultDurationMinutes?: number | null };

export default function VisitTypesClient({ initial }: { initial: VisitType[] }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#2f80ed");
  const [items, setItems] = useState<VisitType[]>(initial);
  const [defaultEarliestStart, setDefaultEarliestStart] = useState<string>("09:00");
  const [defaultLatestEnd, setDefaultLatestEnd] = useState<string>("10:00");
  const [defaultDurationMinutes, setDefaultDurationMinutes] = useState<number>(60);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<VisitType | null>(null);

  async function refresh() {
    const res = await fetch("/api/visit-types", { cache: "no-store" });
    setItems(await res.json());
  }

  async function add() {
    const nm = name.trim();
    if (!nm) return;
    await fetch("/api/visit-types", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nm, color, defaultEarliestStart, defaultLatestEnd, defaultDurationMinutes }) });
    setName("");
    await refresh();
  }

  async function remove(id: string) {
    await fetch(`/api/visit-types/${id}`, { method: "DELETE" });
    await refresh();
  }

  async function save() {
    if (!editingId || !draft) return;
    const id = editingId;
    const data = draft as any;
    await fetch("/api/visit-types", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, name: data.name, color: data.color, defaultEarliestStart: data.defaultEarliestStart, defaultLatestEnd: data.defaultLatestEnd, defaultDurationMinutes: data.defaultDurationMinutes }),
    });
    setEditingId(null);
    setDraft(null);
    await refresh();
  }

  useEffect(() => { refresh(); }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Visit Types</h1>
      <div className="rounded-2xl border border-black/10 dark:border-white/10 space-y-3 p-4">
        <div className="flex items-center gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add visit type" className="h-10 flex-1 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-12 rounded-lg border border-black/10 dark:border-white/10" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <label className="block">
            <div className="text-xs mb-1">Default earliest start</div>
            <input type="time" value={defaultEarliestStart} onChange={(e) => setDefaultEarliestStart(e.target.value)} className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          </label>
          <label className="block">
            <div className="text-xs mb-1">Default latest end</div>
            <input type="time" value={defaultLatestEnd} onChange={(e) => setDefaultLatestEnd(e.target.value)} className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          </label>
          <label className="block">
            <div className="text-xs mb-1">Default duration (min)</div>
            <input type="number" min={0} max={480} value={defaultDurationMinutes} onChange={(e) => setDefaultDurationMinutes(Number(e.target.value || 0))} className="w-full h-10 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          </label>
        </div>
        <div>
          <button onClick={add} className="h-10 px-4 rounded-lg bg-blue-600 text-white">Add</button>
        </div>
      </div>
      <div className="rounded-2xl border border-black/10 dark:border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/[.03] dark:bg-white/[.03]">
            <tr>
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Defaults</th>
              <th className="text-left px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id} className="border-t border-black/10 dark:border-white/10">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="inline-block size-3 rounded-full" style={{ backgroundColor: r.color || "#999" }} />
                    {r.name}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-black/60 dark:text-white/60">
                  <span>{(r.defaultEarliestStart && r.defaultLatestEnd) ? `${r.defaultEarliestStart}–${r.defaultLatestEnd}` : "—"} · {r.defaultDurationMinutes ?? "—"}m</span>
                </td>
                <td className="px-4 py-3 text-right space-x-3">
                  <button className="text-blue-600" onClick={() => { setEditingId(r.id); setDraft({ ...r }); }}>Edit</button>
                  <button onClick={() => remove(r.id)} className="text-red-600">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!editingId && !!draft} title="Edit visit type" onClose={() => { setEditingId(null); setDraft(null); }} onSave={save}>
        {draft && (
          <div className="space-y-3">
            <label className="block">
              <div className="text-sm mb-1">Name</div>
              <input value={draft.name} onChange={(e) => setDraft({ ...(draft as any), name: e.target.value })} className="w-full h-11 rounded-xl px-4 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
            </label>
            <label className="block">
              <div className="text-sm mb-1">Color</div>
              <input type="color" value={draft.color || "#2f80ed"} onChange={(e) => setDraft({ ...(draft as any), color: e.target.value })} className="h-11 w-14 rounded-lg border border-black/10 dark:border-white/10" />
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <label className="block">
                <div className="text-sm mb-1">Default earliest start</div>
                <input type="time" value={(draft as any).defaultEarliestStart || ""} onChange={(e) => setDraft({ ...(draft as any), defaultEarliestStart: e.target.value } as any)} className="w-full h-11 rounded-xl px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
              </label>
              <label className="block">
                <div className="text-sm mb-1">Default latest end</div>
                <input type="time" value={(draft as any).defaultLatestEnd || ""} onChange={(e) => setDraft({ ...(draft as any), defaultLatestEnd: e.target.value } as any)} className="w-full h-11 rounded-xl px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
              </label>
              <label className="block">
                <div className="text-sm mb-1">Default duration (min)</div>
                <input type="number" min={0} max={480} value={draft.defaultDurationMinutes ?? 0} onChange={(e) => setDraft({ ...(draft as any), defaultDurationMinutes: Number(e.target.value || 0) })} className="w-full h-11 rounded-xl px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
              </label>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}



