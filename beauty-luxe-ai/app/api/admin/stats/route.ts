import { NextResponse } from "next/server";
import { adminContext } from "@/lib/admin-guard";
import { getCatalog } from "@/lib/catalog";
import { computeStats, type EventRow, type FeedbackRow, type OrderRow } from "@/lib/stats";

export async function GET(req: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 7));
  // "bugun" — Toshkent vaqti bo'yicha kun boshidan
  const now = new Date();
  const tashkentMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 5 * 3600000);
  if (now.getTime() - tashkentMidnight.getTime() >= 86400000) tashkentMidnight.setTime(tashkentMidnight.getTime() + 86400000);
  const since = new Date(tashkentMidnight.getTime() - (days - 1) * 86400000).toISOString();

  const events: EventRow[] = [];
  for (let from = 0; from < 100000; from += 1000) {
    const { data, error } = await ctx.admin.from("events").select("visitor_id,session_id,name,path,meta,device,created_at").gte("created_at", since).order("created_at").range(from, from + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    events.push(...((data ?? []) as EventRow[]));
    if (!data || data.length < 1000) break;
  }
  const { data: orders } = await ctx.admin.from("orders").select("id,number,total,status,created_at,customer").gte("created_at", since);
  const { products } = await getCatalog();
  const productNames = Object.fromEntries(products.map((p) => [p.slug, p.name.split(" — ")[0]]));
  const productById = Object.fromEntries(products.map((p) => [p.id, { name: p.name.split(" — ")[0], shades: Object.fromEntries(p.shades.map((s) => [s.id, s.name])) }]));
  // mahsulot fikrlari — mahsulot sifatini ko'rish uchun butun davr bo'yicha
  const { data: feedback } = await ctx.admin.from("product_feedback").select("product_id,result,symptoms").order("created_at", { ascending: false }).limit(5000);
  const stats = computeStats(events, (orders ?? []) as OrderRow[], { days, productNames, productById, feedback: (feedback ?? []) as FeedbackRow[] });
  return NextResponse.json({ stats, days, eventsCount: events.length });
}
