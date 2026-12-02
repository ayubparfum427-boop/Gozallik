import { NextResponse } from "next/server";
import { adminContext } from "@/lib/admin-guard";
import { analyzeShades, heuristicAnalyze, type Suggestion } from "@/lib/product-analysis";
import { CONCERNS, SKIN_TYPES, STYLES } from "@/lib/catalog-data";
import { getSettings } from "@/lib/settings";
import type { Product } from "@/lib/types";

const STEPS = ["remove", "cleanse", "exfoliate", "tone", "serum", "eye", "moisturize", "spf", "mask"];
const TIMES = ["am", "pm", "both", "weekly"];
const FINISHES = ["matte", "satin", "gloss", "sheer", "natural", "dewy"];
const COVERAGES = ["sheer", "light", "medium", "full"];

// Admin yangi mahsulot kiritganda: AI (bo'lsa) yoki qoidalar mahsulot xususiyatlarini taklif qiladi. Saqlash — admin tasdig'i bilan.
export async function POST(req: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const p = (await req.json()) as Product;
  const base = heuristicAnalyze(p);
  const CATEGORIES = (await getSettings()).categories;
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ source: "qoidalar", suggestion: base });

  const system = `Sen kosmetika do'koni katalog mutaxassisisan. Mahsulot nomi, tavsifi va tarkibiga qarab uning xususiyatlarini aniqla. Faqat JSON qaytar, boshqa matn yozma. Bilmagan maydonni tashlab ket — taxmin qilib to'qima. Tibbiy da'volar yozma.
Ruxsat etilgan qiymatlar:
- finish: ${FINISHES.join(", ")}
- coverage: ${COVERAGES.join(", ")}
- styles: ${STYLES.map((s) => s.id).join(", ")}
- skinTypes: ${[...SKIN_TYPES, "barcha turlar"].join(", ")}
- concerns: ${CONCERNS.join(", ")}
- routine.step: ${STEPS.join(", ")}; routine.time: ${TIMES.join(", ")} (faqat teri parvarishi mahsulotlari uchun)
- tags: 2-5 ta qisqa o'zbekcha teg; kislota bo'lsa "AHA"/"BHA", retinol/retinal bo'lsa "retinoid", SPF bo'lsa "SPF 30"/"SPF 50" qo'sh
- description: mahsulot tavsifini o'zbek lotin tilida 1-2 jumlada chiroyli qilib qayta yoz (faqat berilgan faktlar asosida)
Format: {"finish":"","coverage":"","styles":[],"tags":[],"skinTypes":[],"concerns":[],"routine":{"step":"","time":""},"description":"","notes":["admin uchun eslatma, masalan noaniq joylar"]}
Kategoriyalar: ${CATEGORIES.map((c) => `${c.id}=${c.name}`).join("; ")}`;
  const user = JSON.stringify({ nomi: p.name, brend: p.brand, kategoriya: p.category, tavsif: p.description, tarkibi: p.ingredients, teglar: p.tags });
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: 800, system, messages: [{ role: "user", content: user }] })
    });
    const j = await r.json();
    const text = (j.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("");
    const raw = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "{}");
    const ok = <T extends string>(v: unknown, list: readonly T[]) => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined);
    const okArr = (v: unknown, list: readonly string[]) => (Array.isArray(v) ? v.filter((x) => list.includes(x)) : undefined);
    const s: Suggestion = {
      finish: ok(raw.finish, FINISHES) ?? base.finish,
      coverage: ok(raw.coverage, COVERAGES as ("sheer" | "light" | "medium" | "full")[]) ?? base.coverage,
      styles: (okArr(raw.styles, STYLES.map((x) => x.id)) as Suggestion["styles"]) ?? base.styles,
      tags: Array.isArray(raw.tags) ? raw.tags.filter((x: unknown) => typeof x === "string").slice(0, 6) : base.tags,
      skinTypes: okArr(raw.skinTypes, [...SKIN_TYPES, "barcha turlar"]) ?? base.skinTypes,
      concerns: okArr(raw.concerns, CONCERNS) ?? base.concerns,
      routine: raw.routine && STEPS.includes(raw.routine.step) && TIMES.includes(raw.routine.time) ? raw.routine : base.routine,
      description: typeof raw.description === "string" ? raw.description.slice(0, 600) : undefined,
      notes: Array.isArray(raw.notes) ? raw.notes.slice(0, 3) : undefined,
      shades: analyzeShades(p)
    };
    return NextResponse.json({ source: "ai", suggestion: s });
  } catch {
    return NextResponse.json({ source: "qoidalar", suggestion: base });
  }
}
