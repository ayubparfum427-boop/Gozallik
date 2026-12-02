"use client";
import { useEffect } from "react";

/** Ilovani telefon/planshetga o'rnatish uchun service worker */
export function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
