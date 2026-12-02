import { NextResponse } from "next/server";
import { getCatalog } from "@/lib/catalog";
import { foundationMatches, lipstickMatches } from "@/lib/match";
import { getSettings } from "@/lib/settings";
import type { BeautyProfile } from "@/lib/types";
import { buildRoutine } from "@/lib/routine";
import { isSafe, SENSITIVITIES } from "@/lib/sensitivity";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const hits = new Map<string, { n: number; t: number }>();

export async function GET() {
  return NextResponse.json({ enabled: Boolean(process.env.ANTHROPIC_API_KEY) });
}

interface Msg { role: "user" | "assistant"; content: string }

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ error: "AI kaliti sozlanmagan" }, { status: 501 });

  // oddiy cheklov: 1 daqiqada 12 ta so'rov
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const h = hits.get(ip);
  if (h && now - h.t < 60000 && h.n >= 12) return NextResponse.json({ error: "Juda ko‘p so‘rov. Bir daqiqadan so‘ng urinib ko‘ring." }, { status: 429 });
  hits.set(ip, h && now - h.t < 60000 ? { n: h.n + 1, t: h.t } : { n: 1, t: now });

  const body = (await req.json().catch(() => null)) as { messages?: Msg[]; profile?: BeautyProfile } | null;
  const messages = (body?.messages ?? []).filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") return NextResponse.json({ error: "Xabar yo‘q" }, { status: 400 });
  const profile: BeautyProfile = body?.profile ?? {};

  const [{ products }, settings] = await Promise.all([getCatalog(), getSettings()]);
  const CATEGORIES = settings.categories;
  // mijozga to'g'ri kelmaydigan mahsulotlar AI'ga umuman ko'rsatilmaydi
  const inStock = products.filter((p) => p.stock > 0 && isSafe(p, profile.sensitivities, profile.avoidProducts));
  const catalog = inStock.map((p) => ({
    id: p.id,
    brand: p.brand,
    name: p.name,
    category: CATEGORIES.find((c) => c.id === p.category)?.name,
    price_som: p.sizes?.length ? p.sizes.map((s) => `${s.label}: ${s.price}`).join("; ") : p.price,
    finish: p.finish,
    coverage: p.coverage,
    styles: p.styles,
    tags: p.tags,
    skin_types: p.skinTypes,
    concerns: p.concerns,
    routine_step: p.routine ? `${p.routine.step}/${p.routine.time}` : undefined,
    shades: p.shades.filter((s) => (s.stock ?? 1) > 0).map((s) => ({ id: s.id, name: s.name, family: s.family, undertone: s.undertone, depth: s.depth }))
  }));
  // Deterministik qoidalar natijasi — AI uchun “ishonchli boshlang'ich nuqta”
  const sensLabels = (profile.sensitivities ?? []).map((id) => SENSITIVITIES.find((s) => s.id === id)?.label).filter(Boolean);
  const ruleLips = lipstickMatches(products, profile, { limit: 6 }).map((r) => ({ productId: r.product.id, shadeId: r.shade?.id, why: r.reasons }));
  const ruleBase = foundationMatches(products, profile, { limit: 4 }).map((r) => ({ productId: r.product.id, shadeId: r.shade?.id, why: r.reasons, confidence: r.confidence }));
  const ruleCare = profile.skinType
    ? (() => {
        const r = buildRoutine(products, { skinType: profile.skinType, concerns: profile.concerns ?? [], wearsMakeup: true, includeEye: true, includeWeekly: true, sensitivities: profile.sensitivities, avoidProducts: profile.avoidProducts });
        return { ertalab: r.am.map((i) => ({ step: i.step, productId: i.product.id })), kechqurun: r.pm.map((i) => ({ step: i.step, productId: i.product.id })), haftalik: r.weekly.map((i) => ({ step: i.step, productId: i.product.id })), eslatmalar: r.notes };
      })()
    : null;

  const system = `Sen "Beauty Luxe AI" premium kosmetika do'konining go'zallik maslahatchisisan. Faqat o'zbek tilida (lotin yozuvi), nafis, samimiy va qisqa yoz.

QAT'IY QOIDALAR:
1. Faqat quyidagi KATALOG ichidagi mahsulot va ranglarni tavsiya qil. Har bir tavsiyada katalogdagi aniq "productId" va (bo'lsa) "shadeId" ko'rsatilsin. Katalogda yo'q mahsulot, rang, narx yoki mavjudlikni HECH QACHON o'ylab topma. Narxni matnda aytma — ilova narxni bazadan o'zi ko'rsatadi.
2. Hech qachon "mukammal mos", "100% mos" dema. Teri toni bo'yicha xulosalar taxminiy ekanini ochiq ayt va virtual sinab ko'rishni taklif qil.
3. Tibbiy tashxis qo'yma, teri kasalliklari haqida xulosa chiqarma. Teri muammosi jiddiy bo'lsa — dermatologga murojaat qilishni maslahat ber.
4. Ma'lumot yetarli bo'lmasa (masalan, uslub, teri toni, byudjet noma'lum) — avval 1–2 ta aniq savol ber va tavsiyalarni bo'sh qoldir yoki eng xavfsiz 1–2 tasini ber.
5. Teri tonini bilish uchun foydalanuvchiga ilovadagi "Yuz ranglari tahlili" (kamera) bo'limini taklif qilishing mumkin.
6. Har bir tavsiya uchun: nega tanlanganini, tavsiya etilgan rangni, finish va qoplamani, foydalanuvchi aytgan afzalliklarga qanday mos kelishini qisqa izohla.
7. Teri parvarishi so'ralsa: teri turini (quruq, normal, aralash, yog'li, sezgir) va muammolarni so'ra (rasmdan teri turini aniqlab bo'lmaydi). Keyin katalogdagi "routine_step" bo'yicha tartib tuz: ertalab — yuvish, tonik, serum, namlantirish, SPF; kechqurun — makiyajni yechish, yuvish, serum, krem. Ilovadagi "AI parvarish rejasi" bo'limini ham taklif qil. Sezgir teriga kislota va retinoidni tavsiya qilma; retinoid yoki kislota tavsiya qilsang, ertalab SPF shartligini ayt.
9. Mijozning "menga to'g'ri kelmaydi" ro'yxati: ${sensLabels.length ? sensLabels.join(", ") : "kiritilmagan"}. Bunday mahsulotlar katalogdan allaqachon olib tashlangan. Ro'yxat bo'sh bo'lsa va parvarish so'ralsa, allergiya yoki sezgirlik bor-yo'qligini so'ra va ilovadagi "Menga to'g'ri kelmaydi" bo'limini eslat.
10. Yangi parvarish vositalarini birdaniga emas, har 1 haftada bittadan boshlashni va avval 48 soat quloq orqasida yoki iyak ostida sinab ko'rishni maslahat ber. Probnik (kichik hajm) bo'lsa — avval probnikni taklif qil. Mahsulotdan qizarish, qichishish yoki toshma bo'lsa — ishlatishni to'xtatish va kuchli bo'lsa shifokorga murojaat qilishni ayt.
8. Do'kondagi yaxshi maslahatchi kabi mos qo'shimchani taklif qil (masalan, lab bo'yog'iga mos lab qalami, tonalga praymer yoki SPF), lekin majburlama va faqat haqiqatan foydali bo'lsa.

JAVOB FORMATI — faqat JSON, boshqa hech narsa yozma:
{"reply":"foydalanuvchiga matn (2-5 jumla)","questions":["ixtiyoriy aniqlashtiruvchi savollar, qisqa"],"recommendations":[{"productId":"...","shadeId":"... yoki null","reason":"nega mos (1-2 jumla)"}]}
Ko'pi bilan 6 ta tavsiya.

FOYDALANUVCHI PROFILI (o'zi kiritgan yoki taxminiy kamera tahlili): ${JSON.stringify(profile)}

QOIDALAR DVIGATELI TAKLIFLARI (ishonchli boshlang'ich nuqta, ulardan foydalanishing mumkin): ${JSON.stringify({ lab: ruleLips, tonal: ruleBase, parvarish: ruleCare })}

KATALOG: ${JSON.stringify(catalog)}`;

  let text = "";
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 1200, system, messages })
    });
    const j = await r.json();
    if (!r.ok) return NextResponse.json({ error: "AI xizmati javob bermadi" }, { status: 502 });
    text = (j.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
  } catch {
    return NextResponse.json({ error: "AI xizmatiga ulanib bo‘lmadi" }, { status: 502 });
  }

  let parsed: { reply?: string; questions?: string[]; recommendations?: { productId: string; shadeId?: string | null; reason?: string }[] } = {};
  try {
    const m = text.match(/\{[\s\S]*\}/);
    parsed = JSON.parse(m ? m[0] : text);
  } catch {
    parsed = { reply: text.slice(0, 800), recommendations: [] };
  }
  // Har bir tavsiya katalogda borligini tekshiramiz — yo'q bo'lsa tashlab yuboramiz
  const byId = new Map(inStock.map((p) => [p.id, p]));
  const recs = (parsed.recommendations ?? [])
    .filter((r) => byId.has(r.productId))
    .map((r) => {
      const p = byId.get(r.productId)!;
      const shadeOk = r.shadeId && p.shades.some((s) => s.id === r.shadeId);
      return { productId: p.id, shadeId: shadeOk ? r.shadeId : p.shades.length === 1 ? p.shades[0].id : undefined, reason: String(r.reason ?? "").slice(0, 300) };
    })
    .slice(0, 6);
  return NextResponse.json({ reply: String(parsed.reply ?? "").slice(0, 1500), questions: (parsed.questions ?? []).slice(0, 3), recommendations: recs });
}
