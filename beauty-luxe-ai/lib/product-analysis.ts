// Yangi mahsulotni avtomatik tahlil qilish (admin uchun).
// Ranglar — rang ilmi bo'yicha aniq hisoblanadi; matn xususiyatlari — kalit so'zlar (yoki Claude AI) orqali.
import { depthFromLab, hexToLab, undertoneFromLab } from "./color";
import { CONCERNS, SKIN_TYPES } from "./catalog-data";
import type { Coverage, LipFamily, Product, RoutineStep, RoutineTime, Shade, StyleId, Undertone } from "./types";

const SKIN_PRODUCT = (p: Product) => ["foundation", "bb", "cc", "concealer"].includes(p.tryOn ?? "") || ["foundation", "tonal-krem", "konsiler"].includes(p.category);
const LIP_PRODUCT = (p: Product) => p.tryOn === "lip" || p.category === "lab" || p.category === "lab-qalam";

export function analyzeLipShade(hex: string): { family: LipFamily; undertone: Undertone } {
  const [L, a, b] = hexToLab(hex);
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  const chroma = Math.hypot(a, b);
  let family: LipFamily;
  if (hue >= 35) family = chroma < 45 ? (L >= 48 ? "nude" : "brown") : "coral";
  else if (hue >= 15) family = L >= 58 ? (chroma > 38 ? "coral" : "nude") : L < 36 ? (hue < 25 ? "berry" : chroma < 40 ? "brown" : "red") : "red";
  else if (L < 33) family = hue < 2 ? "plum" : "berry";
  else if (L >= 55) family = "pink";
  else if (chroma < 35) family = "mauve";
  else family = L < 45 ? "berry" : "rose";
  const undertone: Undertone = hue >= 28 ? "warm" : hue <= 12 ? "cool" : "neutral";
  return { family, undertone };
}

export function analyzeShades(p: Product): Shade[] {
  return p.shades.map((s) => {
    if (!/^#[0-9a-f]{6}$/i.test(s.hex)) return s;
    // admin allaqachon kiritgan qiymatlar saqlanadi — faqat bo'sh maydonlar to'ldiriladi
    if (SKIN_PRODUCT(p)) {
      const lab = hexToLab(s.hex);
      return { ...s, depth: s.depth ?? depthFromLab(lab), undertone: s.undertone ?? undertoneFromLab(lab).undertone };
    }
    if (LIP_PRODUCT(p)) {
      const a = analyzeLipShade(s.hex);
      return { ...s, family: s.family ?? a.family, undertone: s.undertone ?? a.undertone };
    }
    const [, a, b] = hexToLab(s.hex);
    const hue = (Math.atan2(b, a) * 180) / Math.PI;
    return { ...s, undertone: s.undertone ?? (hue >= 30 ? "warm" : hue <= 15 ? "cool" : "neutral") };
  });
}

const norm = (t: string) => t.toLowerCase().replace(/[‘’'`ʻʼ]/g, "'");
const has = (t: string, ...words: string[]) => words.some((w) => t.includes(norm(w)));

export interface Suggestion {
  finish?: string;
  coverage?: Coverage;
  styles?: StyleId[];
  tags?: string[];
  skinTypes?: string[];
  concerns?: string[];
  routine?: { step: RoutineStep; time: RoutineTime };
  shades?: Shade[];
  description?: string;
  notes?: string[];
}

/** Kalit so'zlar bo'yicha tahlil (AI kaliti bo'lmasa ham ishlaydi) */
export function heuristicAnalyze(p: Product): Suggestion {
  const t = norm(`${p.name} ${p.description} ${p.ingredients ?? ""} ${p.tags.join(" ")}`);
  const skin = new Set<string>();
  const concerns = new Set<string>();
  const tags = new Set<string>(p.tags);
  const styles = new Set<StyleId>(p.styles);
  let routine: Suggestion["routine"];
  let finish: string | undefined;
  let coverage: Coverage | undefined;

  if (has(t, "quruq")) { skin.add("quruq"); concerns.add("Quruqlik"); }
  if (has(t, "yog'li", "porlash", "matla")) { skin.add("yog‘li"); concerns.add("Porlash"); }
  if (has(t, "aralash")) skin.add("aralash");
  if (has(t, "sezgir", "atirsiz", "sentella", "cica")) { skin.add("sezgir"); concerns.add("Qizarish"); }
  if (has(t, "barcha teri", "barcha turlar")) skin.add("barcha turlar");
  if (has(t, "gialuron", "namla")) concerns.add("Quruqlik");
  if (has(t, "niatsinamid", "niacinamide")) { concerns.add("Porlash"); concerns.add("Kengaygan g‘ovaklar"); }
  if (has(t, "g'ovak", "pore")) concerns.add("Kengaygan g‘ovaklar");
  if (has(t, "c vitamini", "askorbin", "vitamin c")) { concerns.add("Notekis rang va dog‘lar"); concerns.add("Xiralik"); tags.add("C vitamini"); }
  if (has(t, "dog'", "pigment")) concerns.add("Notekis rang va dog‘lar");
  if (has(t, "ajin", "peptid", "retinol", "retinal", "bakuchiol")) concerns.add("Mayda ajinlar");
  if (has(t, "husnbuzar", "salitsil", "bha")) { concerns.add("Husnbuzarga moyillik"); tags.add("BHA"); }
  if (has(t, "glikol", "aha", "sut kislota")) tags.add("AHA");
  if (has(t, "retinol", "retinal")) tags.add("retinoid");
  if (has(t, "kofein", "ko'z atrofi", "ko'z osti")) concerns.add("Ko‘z osti qorayishi");
  if (has(t, "xira", "nur ", "yorqin")) concerns.add("Xiralik");

  const pm = has(t, "tungi", "kechqurun", "tunda");
  if (has(t, "mitsellyar", "gidrofil", "makiyaj yech", "makiyajni yech")) routine = { step: "remove", time: "pm" };
  else if (has(t, "spf", "quyosh")) { routine = { step: "spf", time: "am" }; tags.add("SPF"); }
  else if (has(t, "peeling", "eksfol")) routine = { step: "exfoliate", time: "weekly" };
  else if (has(t, "niqob", "maska")) routine = { step: "mask", time: "weekly" };
  else if (has(t, "tonik", "toner")) routine = { step: "tone", time: pm || tags.has("BHA") ? "pm" : "both" };
  else if (has(t, "yuvish", "ko'pik", "tozalovchi", "cleanser")) routine = { step: "cleanse", time: "both" };
  else if (has(t, "ko'z atrofi", "eye cream")) routine = { step: "eye", time: "both" };
  else if (has(t, "serum")) routine = { step: "serum", time: pm || tags.has("retinoid") ? "pm" : "both" };
  else if (has(t, "krem", "losion", "gel-krem") && ["yuz-krem", "parvarish"].includes(p.category)) routine = { step: "moisturize", time: pm ? "pm" : "both" };

  if (has(t, "mat ", "mat-", "matt", "mat finish", "baxmal")) finish = "matte";
  if (has(t, "yaltiroq", "gloss", "shishadek")) finish = "gloss";
  if (has(t, "atlas", "satin")) finish = "satin";
  if (has(t, "shaffof", "sheer")) finish = finish ?? "sheer";
  if (has(t, "dewy", "nurli")) finish = SKIN_PRODUCT(p) ? "dewy" : finish;
  if (has(t, "to'liq qoplama", "full coverage")) coverage = "full";
  else if (has(t, "o'rtacha qoplama")) coverage = "medium";
  else if (has(t, "yengil qoplama", "yengil")) coverage = SKIN_PRODUCT(p) ? "light" : undefined;

  if (has(t, "bardoshli", "uzoq saqlan", "soat")) { tags.add("uzoq saqlanadi"); styles.add("office"); styles.add("evening"); }
  if (has(t, "kelin", "to'y")) styles.add("bridal");
  if (has(t, "kechki", "smoky")) styles.add("evening");
  if (has(t, "kundalik", "har kun", "tabiiy")) styles.add("natural");
  if (has(t, "nude")) styles.add("nude");
  if (routine && styles.size === 0) styles.add("natural");

  return {
    finish,
    coverage,
    styles: Array.from(styles),
    tags: Array.from(tags),
    skinTypes: Array.from(skin).filter((s) => SKIN_TYPES.includes(s) || s === "barcha turlar"),
    concerns: Array.from(concerns).filter((c) => CONCERNS.includes(c)),
    routine,
    shades: analyzeShades(p)
  };
}
