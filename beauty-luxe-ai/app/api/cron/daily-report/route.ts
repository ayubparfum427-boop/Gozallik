import { NextResponse } from "next/server";
import { getAdminSupabase } from "@/lib/supabase/server";
import { getTelegramConfig, sendTelegram } from "@/lib/settings";
import { getCatalog } from "@/lib/catalog";
import { som } from "@/lib/format";
import { esc } from "@/lib/telegram";

// Har kuni kechqurun (vercel.json → 20:00 Toshkent) Telegramga kunlik hisobot
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 401 });
  const admin = getAdminSupabase();
  const cfg = await getTelegramConfig(true);
  if (!admin || !cfg.notify.daily) return NextResponse.json({ skipped: true });

  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 5 * 3600000);
  if (now.getTime() - since.getTime() >= 86400000) since.setTime(since.getTime() + 86400000);
  const iso = since.toISOString();

  const [{ data: orders }, { data: events }, { data: fb }, { products }] = await Promise.all([
    admin.from("orders").select("total,status,order_items(name,qty)").gte("created_at", iso),
    admin.from("events").select("visitor_id,session_id,name").gte("created_at", iso).limit(50000),
    admin.from("product_feedback").select("result").gte("created_at", iso),
    getCatalog()
  ]);
  const valid = (orders ?? []).filter((o: { status: string }) => o.status !== "bekor");
  const revenue = valid.reduce((s: number, o: { total: number }) => s + o.total, 0);
  const visitors = new Set((events ?? []).map((e: { visitor_id: string }) => e.visitor_id)).size;
  const sessions = new Set((events ?? []).map((e: { session_id: string }) => e.session_id)).size;
  const cams = new Set((events ?? []).filter((e: { name: string }) => e.name === "camera_start").map((e: { session_id: string }) => e.session_id)).size;
  const carts = new Set((events ?? []).filter((e: { name: string }) => e.name === "add_to_cart").map((e: { session_id: string }) => e.session_id)).size;
  const top = new Map<string, number>();
  valid.forEach((o: { order_items: { name: string; qty: number }[] }) => o.order_items?.forEach((i) => top.set(i.name.split(" · ")[0], (top.get(i.name.split(" · ")[0]) ?? 0) + i.qty)));
  const topList = Array.from(top.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const reactions = (fb ?? []).filter((f: { result: string }) => f.result === "reaction").length;
  const low = products.filter((p) => p.active !== false && p.stock <= cfg.lowStockThreshold);

  const text = [
    `📊 <b>Kunlik hisobot</b> — ${now.toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent" })}`,
    "",
    `👥 Foydalanuvchilar: <b>${visitors}</b> (${sessions} tashrif)`,
    `📷 Kamerada sinaganlar: ${cams}`,
    `🛍 Savatga qo‘shganlar: ${carts}`,
    `✅ Buyurtmalar: <b>${valid.length}</b> · ${som(revenue)}`,
    sessions ? `📈 Konversiya: ${Math.round((valid.length / sessions) * 1000) / 10}%` : "",
    topList.length ? `\n🏆 Ko‘p sotilgan:\n${topList.map(([n, q]) => `• ${esc(n)} — ${q} dona`).join("\n")}` : "",
    reactions ? `\n⚠️ Noqulaylik haqida xabarlar: ${reactions}` : "",
    low.length ? `\n📦 Omborda kam qolgan: ${low.slice(0, 5).map((p) => `${esc(p.name.split(" — ")[0])} (${p.stock})`).join(", ")}${low.length > 5 ? ` va yana ${low.length - 5} ta` : ""}` : ""
  ].filter(Boolean).join("\n");
  const r = await sendTelegram(text, cfg);
  return NextResponse.json(r);
}
