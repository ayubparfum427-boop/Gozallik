// Deterministik moslashtirish qoidalari. AI faqat shu natijalar va katalog ichidan tanlaydi —
// narx, rang, mavjudlik hech qachon til modelidan olinmaydi.
import { deltaE, hexToLab, type Lab } from "./color";
import { STYLES } from "./catalog-data";
import { unitPrice } from "./pricing";
import { isSafe } from "./sensitivity";
import type {
  BeautyProfile, CategoryId, Coverage, FaceFinish, LipFamily, LipFinish, Product, Shade, StyleId, TryOnKind, TryOnLayers, Undertone
} from "./types";

export const FAMILY_UZ: Record<LipFamily, string> = {
  nude: "nude", pink: "pushti", rose: "atirgul", mauve: "mauve", coral: "marjon", red: "qizil", berry: "berry", plum: "olxo‘ri", brown: "jigarrang"
};
export const LIP_FINISH_UZ: Record<LipFinish, string> = { matte: "mat", satin: "atlas", gloss: "yaltiroq", sheer: "shaffof" };
export const FACE_FINISH_UZ: Record<FaceFinish, string> = { natural: "tabiiy", matte: "mat", dewy: "nurli (dewy)", satin: "atlas" };
export const COVERAGE_UZ: Record<Coverage, string> = { sheer: "juda yengil", light: "yengil", medium: "o‘rtacha", full: "to‘liq" };
export const UNDERTONE_UZ: Record<Undertone, string> = { warm: "iliq", cool: "sovuq", neutral: "neytral", olive: "zaytun" };
export const styleName = (s?: StyleId) => STYLES.find((x) => x.id === s)?.name ?? "";

const STYLE_FAMILIES: Record<StyleId, LipFamily[]> = {
  natural: ["nude", "rose", "pink", "coral"],
  softglam: ["rose", "mauve", "nude", "pink"],
  evening: ["red", "berry", "plum", "brown"],
  bridal: ["rose", "pink", "red", "nude"],
  nude: ["nude", "brown", "rose"],
  glam: ["red", "berry", "plum", "mauve"],
  office: ["nude", "rose", "mauve", "brown"]
};
const STYLE_LIP_FINISH: Record<StyleId, LipFinish[]> = {
  natural: ["sheer", "satin"],
  softglam: ["satin", "gloss"],
  evening: ["matte", "satin"],
  bridal: ["satin", "matte"],
  nude: ["satin", "matte", "sheer"],
  glam: ["matte", "gloss"],
  office: ["matte", "satin"]
};
const UNDERTONE_FAMILIES: Record<Undertone, LipFamily[]> = {
  warm: ["coral", "brown", "nude", "red"],
  cool: ["pink", "berry", "plum", "mauve", "red"],
  neutral: ["rose", "nude", "mauve", "red", "berry"],
  olive: ["brown", "berry", "rose", "red"]
};

export const skinLFromDepth = (d: number) => 82 - ((d - 1) * 52) / 9;

export interface Rec {
  product: Product;
  shade?: Shade;
  score: number;
  reasons: string[];
  confidence?: string;
}

interface Filters {
  budget?: number;
  brands?: string[];
}
const passes = (p: Product, f: Filters, sizeId?: string) =>
  (!f.budget || unitPrice(p, sizeId) <= f.budget) && (!f.brands || f.brands.length === 0 || f.brands.includes(p.brand)) && p.stock > 0;

// ——————————————————— LAB BO'YOG'I ———————————————————
export function lipstickMatches(
  products: Product[],
  profile: BeautyProfile,
  opts: { style?: StyleId; finish?: LipFinish; family?: LipFamily; limit?: number } & Filters = {}
): Rec[] {
  products = products.filter((p) => isSafe(p, profile.sensitivities, profile.avoidProducts));
  const style = opts.style ?? profile.style;
  const finish = opts.finish ?? profile.lipFinish;
  const ut = profile.analysis?.undertone ?? profile.undertone;
  const depth = profile.analysis?.depth ?? profile.depth;
  const budget = opts.budget ?? profile.budget;
  const brands = opts.brands ?? profile.brands;
  const recs: Rec[] = [];

  for (const p of products) {
    if (p.tryOn !== "lip" || !passes(p, { budget, brands })) continue;
    for (const s of p.shades) {
      if ((s.stock ?? 1) <= 0) continue;
      let score = p.rating / 5;
      const reasons: string[] = [];
      const fam = s.family;
      if (opts.family && fam !== opts.family) continue;
      if (style && fam && STYLE_FAMILIES[style].includes(fam)) {
        const rank = STYLE_FAMILIES[style].indexOf(fam);
        score += 3 - rank * 0.4;
        reasons.push(`“${styleName(style)}” uslubiga mos ${FAMILY_UZ[fam]} ohang`);
      }
      const pf = p.finish as LipFinish | undefined;
      if (finish && pf === finish) {
        score += 2.2;
        reasons.push(`Siz tanlagan ${LIP_FINISH_UZ[finish]} finish`);
      } else if (!finish && style && pf && STYLE_LIP_FINISH[style].includes(pf)) {
        score += 0.8;
      }
      if (ut && fam) {
        if (s.undertone === ut || UNDERTONE_FAMILIES[ut].includes(fam)) {
          score += s.undertone === ut ? 2 : 1.2;
          reasons.push(`${capitalize(UNDERTONE_UZ[ut])} tonli teriga odatda yaxshi uyg‘unlashadi`);
        } else if (s.undertone === "neutral") {
          score += 0.6;
        }
      }
      if (depth && fam === "nude") {
        const skinL = skinLFromDepth(depth);
        const L = hexToLab(s.hex)[0];
        const diff = skinL - L;
        if (diff > 6 && diff < 30) {
          score += 1.8;
          reasons.push("Teringiz tonidan biroz to‘qroq — nude “yo‘qolib” ketmaydi");
        } else if (diff <= 0) {
          score -= 1.5;
        }
      }
      recs.push({ product: p, shade: s, score, reasons });
    }
  }
  recs.sort((a, b) => b.score - a.score);
  // xilma-xillik: bitta mahsulotdan ko'pi bilan 2 ta, bir oiladan ko'pi bilan 2 ta
  const out: Rec[] = [];
  const perProduct = new Map<string, number>();
  const perFamily = new Map<string, number>();
  for (const r of recs) {
    const pc = perProduct.get(r.product.id) ?? 0;
    const fc = perFamily.get(r.shade?.family ?? "") ?? 0;
    if (pc >= 2 || fc >= 2) continue;
    perProduct.set(r.product.id, pc + 1);
    perFamily.set(r.shade?.family ?? "", fc + 1);
    if (r.reasons.length === 0) r.reasons.push("Katalogdagi yuqori baholangan ohang");
    out.push(r);
    if (out.length >= (opts.limit ?? 6)) break;
  }
  return out;
}

// ——————————————————— TONAL MAHSULOTLAR ———————————————————
export function bestSkinShade(p: Product, profile: BeautyProfile): { shade: Shade; dist: number; confidence: string } | null {
  const shades = p.shades.filter((s) => s.depth != null);
  if (!shades.length) return null;
  const a = profile.analysis;
  const ut = a?.undertone ?? profile.undertone;
  let best: { shade: Shade; dist: number } | null = null;
  for (const s of shades) {
    let dist: number;
    if (a) {
      dist = deltaE(a.lab as Lab, hexToLab(s.hex));
      if (ut && s.undertone && s.undertone !== ut) dist += 1.5;
    } else if (profile.depth) {
      dist = Math.abs((s.depth ?? 5) - profile.depth) * 3.2 + (ut && s.undertone !== ut ? 2 : 0);
    } else {
      return null;
    }
    if (!best || dist < best.dist) best = { shade: s, dist };
  }
  if (!best) return null;
  const confidence = a
    ? best.dist < 4
      ? "Yaqin moslik ehtimoli bor (taxminiy)"
      : best.dist < 8
        ? "Taxminiy moslik — kunduzgi yorug‘likda tekshiring"
        : "Katalogda juda yaqin ton topilmadi — namunada sinab ko‘ring"
    : "Siz tanlagan ton va chuqurlik bo‘yicha (taxminiy)";
  return { ...best, confidence };
}

const BASE_KINDS: TryOnKind[] = ["foundation", "bb", "cc"];

export function foundationMatches(
  products: Product[],
  profile: BeautyProfile,
  opts: { coverage?: Coverage; finish?: FaceFinish; kinds?: TryOnKind[]; limit?: number } & Filters = {}
): Rec[] {
  products = products.filter((p) => isSafe(p, profile.sensitivities, profile.avoidProducts));
  const kinds = opts.kinds ?? BASE_KINDS;
  const coverage = opts.coverage ?? profile.coverage;
  const finish = opts.finish ?? profile.faceFinish;
  const budget = opts.budget ?? profile.budget;
  const brands = opts.brands ?? profile.brands;
  const covOrder: Coverage[] = ["sheer", "light", "medium", "full"];
  const recs: Rec[] = [];
  for (const p of products) {
    if (!p.tryOn || !kinds.includes(p.tryOn) || !passes(p, { budget, brands })) continue;
    const m = bestSkinShade(p, profile);
    let score = p.rating / 5;
    const reasons: string[] = [];
    if (m) {
      score += Math.max(0, 6 - m.dist * 0.6);
      reasons.push(`Tavsiya etilgan ton: ${m.shade.name}`);
    }
    if (coverage && p.coverage) {
      const d = Math.abs(covOrder.indexOf(coverage) - covOrder.indexOf(p.coverage));
      if (d === 0) {
        score += 2.2;
        reasons.push(`Siz xohlagan ${COVERAGE_UZ[coverage]} qoplama`);
      } else score -= d * 0.7;
    }
    if (finish && p.finish === finish) {
      score += 2;
      reasons.push(`${capitalize(FACE_FINISH_UZ[finish])} finish — siz tanlagandek`);
    }
    const st = profile.skinType;
    if (st) {
      if ((st === "yog‘li" || st === "aralash") && p.finish === "matte") {
        score += 1;
        reasons.push("Yog‘li/aralash teri uchun porlashni nazorat qiladi");
      }
      if (st === "quruq" && p.finish === "dewy") {
        score += 1;
        reasons.push("Quruq teri uchun namli, nurli finish");
      }
    }
    recs.push({ product: p, shade: m?.shade, score, reasons, confidence: m?.confidence });
  }
  return recs.sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 4);
}

function pickTint(products: Product[], kind: TryOnKind, profile: BeautyProfile, style: StyleId, prefer?: (s: Shade) => number): Rec | null {
  const ut = profile.analysis?.undertone ?? profile.undertone;
  let best: Rec | null = null;
  for (const p of products) {
    if (p.tryOn !== kind || p.stock <= 0 || !isSafe(p, profile.sensitivities, profile.avoidProducts)) continue;
    if (profile.brands?.length && !profile.brands.includes(p.brand)) continue;
    for (const s of p.shades) {
      let score = p.rating / 5 + (p.styles.includes(style) ? 1.5 : 0);
      const reasons: string[] = [];
      if (ut && s.undertone === ut) {
        score += 1.5;
        reasons.push(`${capitalize(UNDERTONE_UZ[ut])} tonga mos ${s.name.toLowerCase()} ohang`);
      }
      if (prefer) score += prefer(s);
      if (!best || score > best.score) best = { product: p, shade: s, score, reasons };
    }
  }
  if (best && best.reasons.length === 0) best.reasons.push(`“${styleName(style)}” obrazida ishlatiladi`);
  return best;
}

// ——————————————————— FULL LOOK ———————————————————
interface Recipe {
  base: { kinds: TryOnKind[]; coverage: Coverage; finish?: FaceFinish; intensity: number };
  concealer: boolean;
  blush: number;
  bronzer: number;
  highlighter: number;
  powder: number;
  eyes?: "nude" | "smoky";
  mascara: "natural" | "volume";
  lip: { intensity: number };
}
const RECIPES: Record<StyleId, Recipe> = {
  natural: { base: { kinds: ["bb", "cc", "foundation"], coverage: "light", intensity: 0.55 }, concealer: true, blush: 0.35, bronzer: 0, highlighter: 0.2, powder: 0, mascara: "natural", lip: { intensity: 0.6 } },
  softglam: { base: { kinds: ["foundation", "cc"], coverage: "medium", intensity: 0.75 }, concealer: true, blush: 0.45, bronzer: 0.3, highlighter: 0.45, powder: 0.3, eyes: "nude", mascara: "volume", lip: { intensity: 0.8 } },
  evening: { base: { kinds: ["foundation"], coverage: "full", finish: "matte", intensity: 0.85 }, concealer: true, blush: 0.3, bronzer: 0.45, highlighter: 0.55, powder: 0.5, eyes: "smoky", mascara: "volume", lip: { intensity: 0.92 } },
  bridal: { base: { kinds: ["foundation"], coverage: "medium", finish: "satin", intensity: 0.8 }, concealer: true, blush: 0.4, bronzer: 0.2, highlighter: 0.5, powder: 0.45, eyes: "nude", mascara: "volume", lip: { intensity: 0.85 } },
  nude: { base: { kinds: ["foundation", "bb"], coverage: "light", intensity: 0.6 }, concealer: true, blush: 0.25, bronzer: 0.25, highlighter: 0.2, powder: 0.2, eyes: "nude", mascara: "natural", lip: { intensity: 0.75 } },
  glam: { base: { kinds: ["foundation"], coverage: "full", intensity: 0.9 }, concealer: true, blush: 0.4, bronzer: 0.5, highlighter: 0.65, powder: 0.5, eyes: "smoky", mascara: "volume", lip: { intensity: 0.95 } },
  office: { base: { kinds: ["foundation", "bb"], coverage: "medium", finish: "matte", intensity: 0.65 }, concealer: true, blush: 0.25, bronzer: 0, highlighter: 0, powder: 0.45, eyes: "nude", mascara: "natural", lip: { intensity: 0.7 } }
};

export interface LookSlot extends Rec {
  label: string;
}

export function buildFullLook(products: Product[], style: StyleId, profile: BeautyProfile) {
  products = products.filter((p) => isSafe(p, profile.sensitivities, profile.avoidProducts));
  const r = RECIPES[style];
  const slots: LookSlot[] = [];
  const layers: TryOnLayers = {};

  const base = foundationMatches(products, profile, { kinds: r.base.kinds, coverage: r.base.coverage, finish: r.base.finish ?? profile.faceFinish, limit: 1, budget: undefined })[0];
  if (base) {
    slots.push({ ...base, label: "Tonal asos" });
    if (base.shade) {
      const covMap: Record<string, number> = { sheer: 0.25, light: 0.4, medium: 0.6, full: 0.85 };
      layers.foundation = {
        hex: base.shade.hex, coverage: covMap[base.product.coverage ?? "medium"], finish: (base.product.finish as FaceFinish) ?? "natural",
        intensity: r.base.intensity, productId: base.product.id, shadeId: base.shade.id
      };
    }
  }
  if (r.concealer) {
    const c = foundationMatches(products, profile, { kinds: ["concealer"], limit: 1, budget: undefined })[0];
    if (c) {
      slots.push({ ...c, label: "Konsiler" });
      if (c.shade) layers.concealer = { hex: c.shade.hex, coverage: 0.7, finish: "natural", intensity: 0.6, productId: c.product.id, shadeId: c.shade.id };
    }
  }
  if (r.powder > 0) {
    const p = pickTint(products, "powder", profile, style, (s) => (s.name === "Shaffof" ? 1 : 0));
    if (p) {
      slots.push({ ...p, label: "Pudra" });
      layers.powder = { intensity: r.powder, productId: p.product.id, shadeId: p.shade?.id, hex: p.shade?.hex };
    }
  }
  if (r.bronzer > 0) {
    const depth = profile.analysis?.depth ?? profile.depth ?? 5;
    const b = pickTint(products, "bronzer", profile, style, (s) => -Math.abs(hexToLab(s.hex)[0] - (skinLFromDepth(depth) - 14)) / 8);
    if (b?.shade) {
      slots.push({ ...b, label: "Bronzer" });
      layers.bronzer = { hex: b.shade.hex, intensity: r.bronzer, productId: b.product.id, shadeId: b.shade.id };
    }
  }
  if (r.blush > 0) {
    const pref = style === "evening" || style === "glam" ? ["Mauve", "Berry", "Terrakota"] : ["Shaftoli", "Atirgul", "Pushti nur"];
    const b = pickTint(products, "blush", profile, style, (s) => (pref.includes(s.name) ? 1 : 0));
    if (b?.shade) {
      slots.push({ ...b, label: "Rumyana" });
      layers.blush = { hex: b.shade.hex, intensity: r.blush, productId: b.product.id, shadeId: b.shade.id };
    }
  }
  if (r.highlighter > 0) {
    const h = pickTint(products, "highlighter", profile, style);
    if (h?.shade) {
      slots.push({ ...h, label: "Xaylayter" });
      layers.highlighter = { hex: h.shade.hex, intensity: r.highlighter, productId: h.product.id, shadeId: h.shade.id };
    }
  }
  if (r.eyes) {
    const id = r.eyes === "smoky" ? products.find((p) => p.category === "soya" && p.tags.includes("smoky")) : products.find((p) => p.category === "soya" && p.tags.includes("nude"));
    const eye = id ?? products.find((p) => p.category === "soya");
    if (eye) slots.push({ product: eye, score: 0, reasons: [r.eyes === "smoky" ? "Kechki smoky ko‘z uchun chuqur ranglar" : "Yumshoq nude ko‘z makiyaji uchun"], label: "Ko‘z soyasi" });
  }
  const mascara = products.find((p) => p.category === "tush" && (r.mascara === "volume" ? p.tags.includes("hajm") : p.tags.includes("tabiiy"))) ?? products.find((p) => p.category === "tush");
  if (mascara) slots.push({ product: mascara, shade: mascara.shades[0], score: 0, reasons: [r.mascara === "volume" ? "Hajmli kipriklar obrazni yakunlaydi" : "Tabiiy, toza kipriklar"], label: "Tush" });

  const lip = lipstickMatches(products, profile, { style, limit: 1, budget: undefined })[0];
  if (lip?.shade) {
    slots.push({ ...lip, label: "Lab" });
    layers.lip = { hex: lip.shade.hex, finish: (lip.product.finish as LipFinish) ?? "satin", intensity: r.lip.intensity, productId: lip.product.id, shadeId: lip.shade.id };
  }
  return { slots, layers };
}

// ——————————————————— BEAUTY BOX ———————————————————
export interface BoxOptions {
  budget: number;
  style: StyleId;
  categories: CategoryId[];
  brands: string[];
  occasion: string;
  allowOver: boolean;
}

export function candidatesFor(products: Product[], cat: CategoryId, o: BoxOptions, profile: BeautyProfile): Rec[] {
  const occasionTags: Record<string, string[]> = {
    kundalik: ["kundalik", "tabiiy", "yengil"],
    toy: ["kelinlar", "bardoshli", "uzoq saqlanadi"],
    kechki: ["kechki", "smoky", "uzoq saqlanadi"],
    sovga: ["bestseller", "to‘plam"],
    ish: ["mat", "universal", "uzoq saqlanadi"]
  };
  const occ = occasionTags[o.occasion] ?? [];
  return products
    .filter((p) => p.category === cat && p.stock > 0 && (o.brands.length === 0 || o.brands.includes(p.brand)) && isSafe(p, profile.sensitivities, profile.avoidProducts))
    .map((p) => {
      let shade: Shade | undefined;
      const reasons: string[] = [];
      let score = p.rating;
      if (p.styles.includes(o.style)) {
        score += 2;
        reasons.push(`“${styleName(o.style)}” uslubiga mos`);
      }
      const occHit = p.tags.filter((t) => occ.includes(t));
      if (occHit.length) {
        score += 1;
        reasons.push(`Tadbir uchun: ${occHit[0]}`);
      }
      if (p.tryOn === "lip") {
        const r = lipstickMatches([p], profile, { style: o.style, limit: 1 })[0];
        shade = r?.shade;
        if (r) score += r.score / 3;
      } else if (p.tryOn && ["foundation", "bb", "cc", "concealer"].includes(p.tryOn)) {
        const m = bestSkinShade(p, profile);
        shade = m?.shade;
        if (m) reasons.push(`Ton: ${m.shade.name} (taxminiy)`);
      } else if (p.shades.length) {
        shade = p.shades[0];
      }
      if (reasons.length === 0) reasons.push("Yuqori reyting");
      return { product: p, shade, score, reasons };
    })
    .sort((a, b) => b.score - a.score);
}

export function buildBeautyBox(products: Product[], o: BoxOptions, profile: BeautyProfile) {
  const priceOf = (r: Rec) => unitPrice(r.product, r.product.sizes?.[0]?.id);
  const cands = o.categories.map((c) => ({ cat: c, list: candidatesFor(products, c, o, profile) })).filter((c) => c.list.length);
  const chosen = cands.map((c) => ({ cat: c.cat, idx: 0, list: c.list }));
  const total = () => chosen.reduce((s, c) => s + priceOf(c.list[c.idx]), 0);
  const notes: string[] = [];
  if (!o.allowOver) {
    // arzonroq muqobilga almashtirish: eng kam “ball yo'qotish / tejash” nisbati bo'yicha
    let guard = 0;
    while (total() > o.budget && guard++ < 60) {
      let bestMove: { ci: number; ni: number; ratio: number } | null = null;
      chosen.forEach((c, ci) => {
        const cur = c.list[c.idx];
        c.list.forEach((alt, ni) => {
          const save = priceOf(cur) - priceOf(alt);
          if (save <= 0) return;
          const ratio = (cur.score - alt.score) / save;
          if (!bestMove || ratio < bestMove.ratio) bestMove = { ci, ni, ratio };
        });
      });
      if (!bestMove) break;
      const m = bestMove as { ci: number; ni: number };
      chosen[m.ci].idx = m.ni;
    }
    while (total() > o.budget && chosen.length) {
      // hali ham oshsa — eng qimmat bo'limni olib tashlaymiz va bu haqida aytamiz
      let maxI = 0;
      chosen.forEach((c, i) => {
        if (priceOf(c.list[c.idx]) > priceOf(chosen[maxI].list[chosen[maxI].idx])) maxI = i;
      });
      notes.push(`Byudjetga sig‘maganligi uchun “${chosen[maxI].list[chosen[maxI].idx].product.name}” qo‘shilmadi.`);
      chosen.splice(maxI, 1);
    }
  }
  return {
    items: chosen.map((c) => ({ cat: c.cat, rec: c.list[c.idx], alternatives: c.list })),
    total: total(),
    notes
  };
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
