"use client";

import { useEffect, useState } from "react";

export default function UserWallViewQuickEdit() {
  const [carers, setCarers] = useState(true);
  const [staff, setStaff] = useState(true);
  const [clients, setClients] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/wall-preferences", { cache: "no-store" });
      if (res.ok) {
        const p = await res.json();
        setCarers(!!p.wallShowCarers); setStaff(!!p.wallShowStaff); setClients(!!p.wallShowClients);
      }
    })();
  }, []);

  async function save() {
    setSaving(true);
    await fetch("/api/wall-preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ carers, staff, clients }) });
    try {
      localStorage.removeItem("wall_showCarers");
      localStorage.removeItem("wall_showStaff");
      localStorage.removeItem("wall_showClients");
    } catch {}
    setSaving(false);
    alert("Saved");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Wall View</h1>
      <div className="rounded-2xl border border-black/10 dark:border-white/10 p-4">
        <div className="flex items-center gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={carers} onChange={(e) => setCarers(e.target.checked)} /> Carers</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={staff} onChange={(e) => setStaff(e.target.checked)} /> Staff</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={clients} onChange={(e) => setClients(e.target.checked)} /> Clients</label>
        </div>
        <div className="mt-4">
          <button onClick={save} className="h-10 px-4 rounded-lg bg-blue-600 text-white" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}


