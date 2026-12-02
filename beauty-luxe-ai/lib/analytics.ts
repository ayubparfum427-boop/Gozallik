"use client";
// Anonim statistika: tasodifiy tashrifchi ID (localStorage) va sessiya ID (30 daqiqa harakatsizlikdan keyin yangilanadi).
// Yuz tasvirlari, kamera kadrlari, ism yoki telefon yozilmaydi.

export type EventName =
  | "session_start"
  | "page_view"
  | "camera_open"
  | "camera_start"
  | "tryon_shade"
  | "photo_capture"
  | "add_to_cart"
  | "checkout_start"
  | "order_placed"
  | "analysis_done"
  | "match_built"
  | "routine_built"
  | "look_built"
  | "box_built"
  | "ai_message"
  | "search"
  | "social_click";

const KEY_V = "bl-vid";
const KEY_S = "bl-sid";
const KEY_T = "bl-sts";
const KEY_OFF = "bl-analytics-off";
const SESSION_GAP = 30 * 60 * 1000;

type Ev = { name: EventName; path: string; meta?: Record<string, unknown>; ts: number };
let queue: Ev[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let ids: { v: string; s: string } | null = null;

const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export function analyticsEnabled() {
  try {
    return localStorage.getItem(KEY_OFF) !== "1";
  } catch {
    return false;
  }
}
export function setAnalyticsEnabled(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY_OFF);
    else localStorage.setItem(KEY_OFF, "1");
  } catch {
    /* ignore */
  }
}

function ensureIds(): { v: string; s: string; isNew: boolean } {
  let v = localStorage.getItem(KEY_V);
  if (!v) {
    v = rid();
    localStorage.setItem(KEY_V, v);
  }
  const now = Date.now();
  let s = sessionStorage.getItem(KEY_S);
  const last = Number(localStorage.getItem(KEY_T) || 0);
  let isNew = false;
  if (!s || now - last > SESSION_GAP) {
    s = rid();
    sessionStorage.setItem(KEY_S, s);
    isNew = true;
  }
  localStorage.setItem(KEY_T, String(now));
  ids = { v, s };
  return { v, s, isNew };
}

function flush(beacon = false) {
  if (!queue.length || !ids) return;
  const body = JSON.stringify({ visitorId: ids.v, sessionId: ids.s, events: queue.splice(0, 50) });
  try {
    if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {
    /* ignore */
  }
}

export function track(name: EventName, meta?: Record<string, unknown>) {
  if (typeof window === "undefined" || !analyticsEnabled()) return;
  if (location.pathname.startsWith("/admin")) return;
  try {
    const { isNew } = ensureIds();
    if (isNew && name !== "session_start") {
      const p = new URLSearchParams(location.search);
      queue.push({
        name: "session_start",
        path: location.pathname,
        ts: Date.now(),
        meta: { ref: document.referrer ? new URL(document.referrer).hostname : "", utm: p.get("utm_source") || "", w: window.innerWidth, standalone: matchMedia("(display-mode: standalone)").matches }
      });
    }
    queue.push({ name, path: location.pathname, meta, ts: Date.now() });
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => flush(), 3000);
  } catch {
    /* ignore */
  }
}

let bound = false;
export function bindAnalyticsFlush() {
  if (bound || typeof window === "undefined") return;
  bound = true;
  const onHide = () => document.visibilityState === "hidden" && flush(true);
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", () => flush(true));
}
