"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Mijoz ilovasi telefon kengligida; admin panel esa planshet/kompyuterda keng ochiladi */
export function ShellWrapper({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path.startsWith("/admin")) return <div className="admin-theme min-h-[100dvh]">{children}</div>;
  return <div className="shell">{children}</div>;
}
