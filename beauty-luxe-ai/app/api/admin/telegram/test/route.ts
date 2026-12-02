import { NextResponse } from "next/server";
import { adminContext } from "@/lib/admin-guard";
import { getTelegramConfig, sendTelegram } from "@/lib/settings";

export async function POST() {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const cfg = await getTelegramConfig(true);
  const r = await sendTelegram("✅ <b>Beauty Luxe</b>: Telegram muvaffaqiyatli ulandi. Yangi buyurtmalar va ogohlantirishlar shu yerga keladi.", cfg);
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
