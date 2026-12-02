/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import { adminContext } from "@/lib/admin-guard";
import { getTelegramConfig } from "@/lib/settings";

/** Botga yozgan chatlarni topish — admin “Chat ID”ni qo'lda qidirmasligi uchun */
export async function POST(req: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const body = await req.json().catch(() => ({}));
  const token = String(body.botToken || "").trim() || (await getTelegramConfig(true)).botToken;
  if (!token) return NextResponse.json({ error: "Avval bot tokenini kiriting" }, { status: 400 });
  try {
    const me = await fetch(`https://api.telegram.org/bot${token}/getMe`).then((r) => r.json());
    if (!me.ok) return NextResponse.json({ error: "Token noto‘g‘ri. @BotFather bergan tokenni to‘liq nusxalang." }, { status: 400 });
    const up = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=100`).then((r) => r.json());
    const chats = new Map<string, { id: string; title: string; type: string }>();
    (up.result ?? []).forEach((u: any) => {
      const c = u.message?.chat ?? u.my_chat_member?.chat ?? u.channel_post?.chat;
      if (c) chats.set(String(c.id), { id: String(c.id), title: c.title || [c.first_name, c.last_name].filter(Boolean).join(" ") || c.username || String(c.id), type: c.type });
    });
    return NextResponse.json({ bot: { username: me.result.username, name: me.result.first_name }, chats: Array.from(chats.values()) });
  } catch {
    return NextResponse.json({ error: "Telegram bilan bog‘lanib bo‘lmadi" }, { status: 502 });
  }
}
