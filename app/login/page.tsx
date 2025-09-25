// app/login/page.tsx
import { Suspense } from "react";
import LoginClient from "./LoginClient";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-black/60 dark:text-white/60">Loading…</div>}>
      <LoginClient />
    </Suspense>
  );
}
