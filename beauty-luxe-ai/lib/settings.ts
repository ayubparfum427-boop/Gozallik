import "server-only";
import { unstable_cache } from "next/cache";
import { getAdminSupabase } from "./supabase/server";
import { DEFAULT_SETTINGS, mergeSettings, SETTING_KEYS, type PublicSettings } from "./settings-shared";

export interface TelegramConfig {
  botToken: string;
  chatIds: string[];
  notify: { orders: boolean; reactions: boolean; lowStock: boolean; daily: boolean };
  lowStockThreshold: number;
}
export const DEFAULT_TELEGRAM: TelegramConfig = {
  botToken: "",
  chatIds: [],
  notify: { orders: true, reactions: true, lowStock: true, daily: true },
  lowStockThreshold: 5
};

async function loadAll(): Promise<Record<string, unknown>> {
  const admin = getAdminSupabase();
  if (!admin) return {};
  try {
    const { data, error } = await admin.from("settings").select("key,value");
    if (error || !data) return {};
    return Object.fromEntries(data.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}
const cachedAll = unstable_cache(loadAll, ["settings-v1"], { revalidate: 60, tags: ["settings"] });

export async function getSettings(): Promise<PublicSettings> {
  const raw = await cachedAll();
  return Object.keys(raw).length ? mergeSettings(raw as Partial<Record<keyof PublicSettings, unknown>>) : DEFAULT_SETTINGS;
}

/** Telegram sozlamalari: admin paneldan kiritilgan bo'lsa — o'sha, bo'lmasa .env (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID) */
export async function getTelegramConfig(fresh = false): Promise<TelegramConfig> {
  const raw = fresh ? await loadAll() : await cachedAll();
  const t = (raw.telegram ?? {}) as Partial<TelegramConfig>;
  const envChats = (process.env.TELEGRAM_CHAT_ID || "").split(",").map((s) => s.trim()).filter(Boolean);
  return {
    botToken: t.botToken || process.env.TELEGRAM_BOT_TOKEN || "",
    chatIds: t.chatIds?.length ? t.chatIds : envChats,
    notify: { ...DEFAULT_TELEGRAM.notify, ...(t.notify ?? {}) },
    lowStockThreshold: Number(t.lowStockThreshold ?? DEFAULT_TELEGRAM.lowStockThreshold)
  };
}

export async function sendTelegram(text: string, cfg?: TelegramConfig): Promise<{ ok: boolean; error?: string }> {
  const c = cfg ?? (await getTelegramConfig());
  if (!c.botToken || !c.chatIds.length) return { ok: false, error: "Bot tokeni yoki chat ID kiritilmagan" };
  const res = await Promise.all(
    c.chatIds.map((chat_id) =>
      fetch(`https://api.telegram.org/bot${c.botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id, text, parse_mode: "HTML", disable_web_page_preview: true })
      })
        .then(async (r) => (r.ok ? null : ((await r.json().catch(() => ({}))) as { description?: string }).description ?? `HTTP ${r.status}`))
        .catch((e) => String(e))
    )
  );
  const errs = res.filter(Boolean);
  return errs.length ? { ok: false, error: errs.join("; ") } : { ok: true };
}

export const PUBLIC_KEYS = SETTING_KEYS;
