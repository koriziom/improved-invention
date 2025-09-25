'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

type Props = {
  /** Path to navigate to when searching, e.g. "/employees/carers" */
  actionHref: string;
  /** Querystring parameter name (defaults to "q") */
  paramName?: string;
  placeholder?: string;
  className?: string;
};

export default function SearchBox({
  actionHref,
  paramName = 'q',
  placeholder = 'Search…',
  className,
}: Props) {
  const router = useRouter();
  const sp = useSearchParams();

  // Hydrate with the current query value (if present)
  const [q, setQ] = useState<string>('');
  useEffect(() => {
    setQ(sp.get(paramName) ?? '');
  }, [sp, paramName]);

  const submit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const value = q.trim();
      const qs = value ? `?${paramName}=${encodeURIComponent(value)}` : '';
      router.push(`${actionHref}${qs}`);
    },
    [router, actionHref, paramName, q],
  );

  const clear = useCallback(() => {
    setQ('');
    router.push(actionHref);
  }, [router, actionHref]);

  return (
    <form onSubmit={submit} className={className ?? 'flex items-center gap-2'}>
      <input
        type="search"
        inputMode="search"
        value={q}
        onChange={(e) => setQ(e.currentTarget.value)}
        placeholder={placeholder}
        className="h-10 w-full max-w-sm rounded-lg border border-black/10 dark:border-white/10 bg-white/80 dark:bg-black/20 px-3 text-sm outline-none"
        aria-label="Search"
      />
      {q && (
        <button
          type="button"
          onClick={clear}
          className="h-10 px-3 rounded-lg text-sm border border-black/10 dark:border-white/10"
        >
          Clear
        </button>
      )}
      <button
        type="submit"
        className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
      >
        Search
      </button>
    </form>
  );
}
