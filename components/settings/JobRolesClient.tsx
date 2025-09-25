"use client";

import { useEffect, useState } from "react";

function Modal({ open, title, onClose, children, onSave }: { open: boolean; title: string; onClose: () => void; onSave: () => void; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
      <div className="w-full max-w-lg rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-5">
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

type Role = { id: string; name: string };

export default function JobRolesClient({ initial }: { initial: Role[] }) {
  const [name, setName] = useState("");
  const [items, setItems] = useState<Role[]>(initial);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<string>("");

  async function refresh() {
    const res = await fetch("/api/job-roles", { cache: "no-store" });
    setItems(await res.json());
  }

  async function add() {
    const nm = name.trim();
    if (!nm) return;
    await fetch("/api/job-roles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nm }) });
    setName("");
    await refresh();
  }

  async function remove(id: string) {
    await fetch(`/api/job-roles/${id}`, { method: "DELETE" });
    await refresh();
  }

  async function save() {
    const id = editingId!;
    const nm = draft.trim();
    if (!nm) return;
    await fetch("/api/job-roles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, name: nm }) });
    setEditingId(null);
    await refresh();
  }

  useEffect(() => { refresh(); }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Job Roles</h1>
      <div className="rounded-2xl border border-black/10 dark:border-white/10 p-4">
        <div className="flex items-center gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add job role" className="h-10 flex-1 rounded-lg px-3 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
          <button onClick={add} className="h-10 px-4 rounded-lg bg-blue-600 text-white">Add</button>
        </div>
      </div>
      <div className="rounded-2xl border border-black/10 dark:border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <tbody>
            {items.map((r) => (
              <tr key={r.id} className="border-t border-black/10 dark:border-white/10">
                <td className="px-4 py-3">{r.name}</td>
                <td className="px-4 py-3 text-right space-x-3">
                  <button onClick={() => { setEditingId(r.id); setDraft(r.name); }} className="text-blue-600">Edit</button>
                  <button onClick={() => remove(r.id)} className="text-red-600">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!editingId} title="Edit job role" onClose={() => setEditingId(null)} onSave={save}>
        <label className="block">
          <div className="text-sm mb-1">Name</div>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} className="w-full h-11 rounded-xl px-4 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10" />
        </label>
      </Modal>
    </div>
  );
}



