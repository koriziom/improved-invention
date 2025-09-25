"use client";

import { useEffect, useState } from "react";

export default function WallViewQuickEditModal() {
  const [open, setOpen] = useState(false);
  const [carers, setCarers] = useState(true);
  const [staff, setStaff] = useState(true);
  const [clients, setClients] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const res = await fetch("/api/wall-preferences", { cache: "no-store" });
      if (res.ok) {
        const p = await res.json();
        setCarers(!!p.wallShowCarers); setStaff(!!p.wallShowStaff); setClients(!!p.wallShowClients);
      }
    })();
  }, [open]);

  async function save() {
    setSaving(true);
    await fetch("/api/wall-preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ carers, staff, clients }) });
    try {
      localStorage.removeItem("wall_showCarers");
      localStorage.removeItem("wall_showStaff");
      localStorage.removeItem("wall_showClients");
    } catch {}
    setSaving(false);
    setOpen(false);
  }

  return (
    <>
      <button type="button" className="text-blue-600 hover:underline" onClick={() => setOpen(true)}>Edit</button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
          <div className="w-full max-w-lg rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Wall View</div>
              <button className="text-sm" onClick={() => setOpen(false)}>Close</button>
            </div>
            <div className="mt-3 flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={carers} onChange={(e) => setCarers(e.target.checked)} /> Carers</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={staff} onChange={(e) => setStaff(e.target.checked)} /> Staff</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={clients} onChange={(e) => setClients(e.target.checked)} /> Clients</label>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button className="h-10 px-4 rounded-lg border border-black/10 dark:border-white/10" onClick={() => setOpen(false)}>Cancel</button>
              <button className="h-10 px-4 rounded-lg bg-blue-600 text-white" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


