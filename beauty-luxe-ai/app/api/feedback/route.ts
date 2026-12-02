import { NextResponse } from "next/server";
import { getAdminSupabase } from "@/lib/supabase/server";
import { getCatalog } from "@/lib/catalog";
import { getTelegramConfig, sendTelegram } from "@/lib/settings";
import { esc } from "@/lib/telegram";

const SYMPTOMS = ["Qizarish", "Qichishish", "Achishish", "Toshma yoki husnbuzar", "Quruqlik yoki po‘st tashlash", "Shishish"];

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const result = String(b?.result ?? "");
  if (!["liked", "neutral", "reaction"].includes(result)) return NextResponse.json({ error: "Noto‘g‘ri" }, { status: 400 });
  const { products } = await getCatalog();
  const p = products.find((x) => x.id === b?.productId);
  if (!p) return NextResponse.json({ error: "Mahsulot topilmadi" }, { status: 400 });
  const symptoms = Array.isArray(b?.symptoms) ? b.symptoms.filter((x: unknown) => SYMPTOMS.includes(String(x))) : [];
  const admin = getAdminSupabase();
  if (admin)
    await admin.from("product_feedback").insert({
      product_id: p.id,
      order_number: String(b?.orderNumber ?? "").slice(0, 40) || null,
      result,
      symptoms,
      visitor_id: String(b?.visitorId ?? "").slice(0, 64) || null
    });
  // noqulaylik bo'lsa — admin darhol bilsin
  if (result === "reaction") {
    const cfg = await getTelegramConfig();
    if (cfg.notify.reactions)
      await sendTelegram(`⚠️ <b>Mijozda noqulaylik</b>\nMahsulot: ${esc(p.name)}\nBuyurtma: ${esc(String(b?.orderNumber ?? "—"))}\nBelgilar: ${esc(symptoms.join(", ") || "ko‘rsatilmagan")}\n\nMijozga ishlatishni to‘xtatish tavsiya qilindi. Kerak bo‘lsa, bog‘lanib almashtirishni taklif qiling.`, cfg);
  }
  return NextResponse.json({ ok: true });
}
