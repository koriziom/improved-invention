"use client";

import React, { createContext, useContext, useMemo, useState } from "react";

type UnsavedContextValue = {
  unsaved: boolean;
  setUnsaved: (v: boolean) => void;
};

const UnsavedContext = createContext<UnsavedContextValue | null>(null);

export function UnsavedProvider({ children }: { children: React.ReactNode }) {
  const [unsaved, setUnsaved] = useState(false);
  const value = useMemo(() => ({ unsaved, setUnsaved }), [unsaved]);
  return <UnsavedContext.Provider value={value}>{children}</UnsavedContext.Provider>;
}

export function useUnsaved() {
  const ctx = useContext(UnsavedContext);
  if (!ctx) {
    return { unsaved: false, setUnsaved: () => {} } as UnsavedContextValue;
  }
  return ctx;
}





