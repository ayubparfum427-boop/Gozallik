"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { bindAnalyticsFlush, track } from "@/lib/analytics";

/** Har sahifa ochilganda anonim “page_view” yozadi */
export function Analytics() {
  const path = usePathname();
  useEffect(() => {
    bindAnalyticsFlush();
  }, []);
  useEffect(() => {
    track("page_view", path.startsWith("/mahsulot/") ? { slug: path.split("/")[2] } : undefined);
  }, [path]);
  return null;
}
