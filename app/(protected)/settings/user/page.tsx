"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

type Row = { key: string; label: string; description?: string; href: string };

export default function UserSettingsIndex() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    setRows([
      { key: "wall", label: "Wall View", description: "Default visibility for the wall (carers/staff/clients)", href: "/settings/user/wall-view" },
    ]);
  }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">User Settings</h1>
      <div className="rounded-2xl border border-black/10 dark:border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/[.03] dark:bg-white/[.03]">
            <tr>
              <th className="text-left px-4 py-3">Setting</th>
              <th className="text-left px-4 py-3">Description</th>
              <th className="text-right px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-black/10 dark:border-white/10">
                <td className="px-4 py-3">{r.label}</td>
                <td className="px-4 py-3 text-black/60 dark:text-white/60">{r.description || ""}</td>
                <td className="px-4 py-3 text-right">
                  {/* Inline modal quick-edit for Wall View */}
                  {r.key === "wall" ? (
                    // @ts-expect-error Async Server Component interop
                    dynamic(() => import("@/components/user/WallViewQuickEditModal"), { ssr: false })({})
                  ) : (
                    <Link href={r.href} className="text-blue-600 hover:underline">Edit</Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


