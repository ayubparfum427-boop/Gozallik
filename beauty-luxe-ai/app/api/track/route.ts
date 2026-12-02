import { NextResponse } from "next/server";
import { getAdminSupabase } from "@/lib/supabase/server";

const NAMES = new Set(["session_start", "page_view", "camera_open", "camera_start", "tryon_shade", "photo_capture", "add_to_cart", "checkout_start", "order_placed", "analysis_done", "match_built", "routine_built", "look_built", "box_built", "ai_message", "search", "social_click"]);

function device(ua: string) {
  const os = /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Android/i.test(ua) ? "Android" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "Mac" : "Boshqa";
  const type = /Mobi|iPhone|Android/i.test(ua) ? "telefon" : /iPad|Tablet/i.test(ua) ? "planshet" : "kompyuter";
  return `${type} · ${os}`;
}

export async function POST(req: Request) {
  const admin = getAdminSupabase();
  if (!admin) return new NextResponse(null, { status: 204 });
  const b = await req.json().catch(() => null);
  const v = String(b?.visitorId ?? "").slice(0, 64), s = String(b?.sessionId ?? "").slice(0, 64);
  if (v.length < 8 || s.length < 8 || !Array.isArray(b?.events)) return new NextResponse(null, { status: 400 });
  if (/bot|crawler|spider|preview/i.test(req.headers.get("user-agent") || "")) return new NextResponse(null, { status: 204 });
  const dev = device(req.headers.get("user-agent") || "");
  const rows = b.events
    .slice(0, 50)
    .filter((e: { name?: string }) => e && NAMES.has(String(e.name)))
    .map((e: { name: string; path?: string; meta?: unknown; ts?: number }) => {
      const meta = e.meta && typeof e.meta === "object" && JSON.stringify(e.meta).length <= 1000 ? e.meta : null;
      const ts = Number(e.ts);
      const created = Number.isFinite(ts) && Math.abs(Date.now() - ts) < 86400000 ? new Date(ts).toISOString() : new Date().toISOString();
      return { visitor_id: v, session_id: s, name: e.name, path: String(e.path ?? "").slice(0, 200), meta, device: dev, created_at: created };
    });
  if (rows.length) await admin.from("events").insert(rows);
  return new NextResponse(null, { status: 204 });
}
