import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { adminContext } from "@/lib/admin-guard";
import { getSettings, getTelegramConfig } from "@/lib/settings";
import { SETTING_KEYS } from "@/lib/settings-shared";

export async function GET() {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const [settings, tg] = await Promise.all([getSettings(), getTelegramConfig(true)]);
  return NextResponse.json({
    settings,
    telegram: {
      hasToken: Boolean(tg.botToken),
      tokenHint: tg.botToken ? `…${tg.botToken.slice(-6)}` : "",
      fromEnv: Boolean(process.env.TELEGRAM_BOT_TOKEN),
      chatIds: tg.chatIds,
      notify: tg.notify,
      lowStockThreshold: tg.lowStockThreshold
    }
  });
}

export async function PUT(req: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const { key, value } = await req.json();
  if (key === "telegram") {
    const cur = await getTelegramConfig(true);
    const { data: row } = await ctx.admin.from("settings").select("value").eq("key", "telegram").maybeSingle();
    const stored = (row?.value ?? {}) as { botToken?: string };
    const next = {
      botToken: typeof value.botToken === "string" && value.botToken.trim() ? value.botToken.trim() : value.clearToken ? "" : stored.botToken ?? "",
      chatIds: Array.isArray(value.chatIds) ? value.chatIds.map((x: unknown) => String(x).trim()).filter(Boolean).slice(0, 10) : cur.chatIds,
      notify: { ...cur.notify, ...(value.notify ?? {}) },
      lowStockThreshold: Math.max(0, Math.min(100, Number(value.lowStockThreshold ?? cur.lowStockThreshold)))
    };
    const { error } = await ctx.admin.from("settings").upsert({ key: "telegram", value: next, updated_at: new Date().toISOString() });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    revalidateTag("settings");
    return NextResponse.json({ ok: true });
  }
  if (!SETTING_KEYS.includes(key)) return NextResponse.json({ error: "Noma’lum bo‘lim" }, { status: 400 });
  if (JSON.stringify(value).length > 100000) return NextResponse.json({ error: "Juda katta" }, { status: 413 });
  const { error } = await ctx.admin.from("settings").upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateTag("settings");
  return NextResponse.json({ ok: true });
}
