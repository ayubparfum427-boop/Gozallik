// AI parvarish rejasi — deterministik qoidalar. Faqat katalogdagi, omborda bor mahsulotlar.
import { unitPrice } from "./pricing";
import type { Product, RoutineStep } from "./types";
import { isSafe } from "./sensitivity";

export const STEP_UZ: Record<RoutineStep, string> = {
  remove: "Makiyajni yechish",
  cleanse: "Yuvish",
  exfoliate: "Peeling",
  tone: "Tonik",
  serum: "Serum",
  eye: "Ko‘z atrofi",
  moisturize: "Namlantirish",
  spf: "Quyoshdan himoya",
  mask: "Niqob"
};

const ACTIVE_TAGS = ["BHA", "AHA", "retinoid"];
const isActive = (p: Product) => p.tags.some((t) => ACTIVE_TAGS.includes(t));

export interface RoutineOptions {
  skinType: string;
  concerns: string[];
  budget?: number;
  wearsMakeup: boolean;
  includeEye: boolean;
  includeWeekly: boolean;
  brands?: string[];
  sensitivities?: string[];
  avoidProducts?: string[];
}

export interface RoutineItem {
  step: RoutineStep;
  product: Product;
  reasons: string[];
  how?: string;
}

export interface Routine {
  am: RoutineItem[];
  pm: RoutineItem[];
  weekly: RoutineItem[];
  products: Product[];
  total: number;
  notes: string[];
}

function score(p: Product, o: RoutineOptions): { s: number; reasons: string[] } | null {
  const reasons: string[] = [];
  if (o.brands?.length && !o.brands.includes(p.brand)) return null;
  if (p.stock <= 0) return null;
  if (!isSafe(p, o.sensitivities, o.avoidProducts)) return null;
  if (o.skinType === "sezgir" && isActive(p)) return null; // sezgir teriga kuchli kislotalar/retinoid tavsiya qilinmaydi
  let s = p.rating / 5;
  const types = p.skinTypes ?? [];
  if (types.includes(o.skinType)) {
    s += 3;
    reasons.push(`“${o.skinType}” teri uchun mo‘ljallangan`);
  } else if (types.includes("barcha turlar")) {
    s += 1.5;
    reasons.push("Barcha teri turlariga mos");
  } else if (types.length) {
    s -= 2.5;
  }
  const hits = (p.concerns ?? []).filter((c) => o.concerns.includes(c));
  hits.forEach((c) => {
    s += 2;
    reasons.push(`“${c}” muammosiga qaratilgan`);
  });
  return { s, reasons };
}

function best(products: Product[], o: RoutineOptions, step: RoutineStep, times: string[], exclude: (p: Product) => boolean = () => false) {
  const cands = products
    .filter((p) => p.routine?.step === step && times.includes(p.routine.time) && !exclude(p))
    .map((p) => ({ p, r: score(p, o) }))
    .filter((x): x is { p: Product; r: { s: number; reasons: string[] } } => !!x.r)
    .sort((a, b) => b.r.s - a.r.s);
  return cands;
}

const HOW: Partial<Record<RoutineStep, string>> = {
  remove: "Paxta diskka olib, makiyajni ishqalamasdan yeching",
  cleanse: "Nam teriga 30–60 soniya massaj qilib, iliq suvda yuving",
  tone: "Kaftga olib, yuzga yengil shapatilab suring",
  serum: "2–3 tomchini yuz va bo‘yinga taqsimlang",
  eye: "Nomsiz barmoq bilan ko‘z atrofiga yengil urib suring",
  moisturize: "No‘xatdek miqdorda butun yuzga suring",
  spf: "Uydan chiqishdan 15 daqiqa oldin; har 2–3 soatda yangilang",
  mask: "Haftasiga 1–2 marta, toza teriga",
  exfoliate: "Haftasiga 1–2 marta kechqurun; ertasi kun SPF shart"
};

export function buildRoutine(products: Product[], o: RoutineOptions): Routine {
  const notes: string[] = [];
  const pick = (step: RoutineStep, times: string[], exclude?: (p: Product) => boolean) => {
    const c = best(products, o, step, times, exclude)[0];
    return c ? { step, product: c.p, reasons: c.r.reasons.length ? c.r.reasons : ["Katalogdagi yuqori baholangan mahsulot"], how: HOW[step] } : null;
  };

  const amCleanse = pick("cleanse", ["both", "am"]);
  const amTone = pick("tone", ["both", "am"]);
  const amSerum = pick("serum", ["both", "am"]);
  const eye = o.includeEye ? pick("eye", ["both", "am", "pm"]) : null;
  const amMoist = pick("moisturize", ["both", "am"]);
  const spf = pick("spf", ["am", "both"]);

  const remove = o.wearsMakeup ? pick("remove", ["pm", "both"]) : null;
  const pmCleanse = pick("cleanse", ["both", "pm"]);
  const pmSerum = pick("serum", ["pm", "both"]);
  const pmHasRetinoid = !!pmSerum && pmSerum.product.tags.includes("retinoid");
  // retinoid bilan bir kechada kislotali tonik ishlatilmaydi
  const pmTone = pick("tone", ["pm", "both"], (p) => pmHasRetinoid && isActive(p));
  const pmMoist = pick("moisturize", ["pm", "both"]);

  const mask = o.includeWeekly ? pick("mask", ["weekly"]) : null;
  const peel = o.includeWeekly ? pick("exfoliate", ["weekly"]) : null;

  let am = [amCleanse, amTone, amSerum, eye, amMoist, spf].filter(Boolean) as RoutineItem[];
  let pm = [remove, pmCleanse, pmTone, pmSerum, eye, pmMoist].filter(Boolean) as RoutineItem[];
  let weekly = [peel, mask].filter(Boolean) as RoutineItem[];

  const uniq = () => Array.from(new Map([...am, ...pm, ...weekly].map((i) => [i.product.id, i.product])).values());
  const total = () => uniq().reduce((s, p) => s + unitPrice(p), 0);

  // Byudjet: avval ixtiyoriy qadamlarni olib tashlaymiz (hech qachon byudjetdan oshirmaymiz)
  if (o.budget) {
    const dropOrder: [string, () => void][] = [
      ["peeling", () => (weekly = weekly.filter((i) => i.step !== "exfoliate"))],
      ["niqob", () => (weekly = weekly.filter((i) => i.step !== "mask"))],
      ["ko‘z kremi", () => { am = am.filter((i) => i.step !== "eye"); pm = pm.filter((i) => i.step !== "eye"); }],
      ["alohida tungi serum", () => { if (amSerum && pmSerum && amSerum.product.id !== pmSerum.product.id) pm = pm.map((i) => (i.step === "serum" ? amSerum : i)); }],
      ["tonik", () => { am = am.filter((i) => i.step !== "tone"); pm = pm.filter((i) => i.step !== "tone"); }],
      ["alohida krem", () => { if (amMoist && pmMoist && amMoist.product.id !== pmMoist.product.id) pm = pm.map((i) => (i.step === "moisturize" ? amMoist : i)); }],
      ["makiyaj yechish vositasi", () => (pm = pm.filter((i) => i.step !== "remove"))],
      ["serum", () => { am = am.filter((i) => i.step !== "serum"); pm = pm.filter((i) => i.step !== "serum"); }]
    ];
    const dropped: string[] = [];
    for (const [name, fn] of dropOrder) {
      if (total() <= o.budget) break;
      const before = total();
      fn();
      if (total() < before) dropped.push(name);
    }
    if (dropped.length) notes.push(`Byudjetga sig‘ishi uchun quyidagilar kiritilmadi: ${dropped.join(", ")}.`);
    if (total() > o.budget) notes.push("Asosiy qadamlar (yuvish, namlantirish, SPF) ham byudjetdan oshmoqda — byudjetni biroz oshirib ko‘ring.");
  }

  const all = uniq();
  if (all.some((p) => p.tags.includes("retinoid") || p.tags.includes("AHA") || p.tags.includes("BHA")))
    notes.push("Rejada faol ingrediyentlar (kislota yoki retinoid) bor: ularni asta-sekin kiriting va ertalab albatta SPF ishlating.");
  if (all.some((p) => p.tags.includes("retinoid"))) notes.push("Homiladorlik yoki emizish davrida retinoidlardan oldin shifokor bilan maslahatlashing.");
  if (o.concerns.includes("Husnbuzarga moyillik")) notes.push("Husnbuzar kuchli, og‘riqli yoki yallig‘langan bo‘lsa, kosmetika o‘rniga dermatologga murojaat qiling.");
  if (o.skinType === "sezgir") notes.push("Sezgir teri uchun kuchli kislotalar va retinoidlar rejaga qo‘shilmadi. Har bir yangi mahsulotni avval quloq orqasida sinab ko‘ring.");
  if (!spf) notes.push("Katalogda mos SPF topilmadi.");
  return { am, pm, weekly, products: all, total: total(), notes };
}

/** "Teri turingizni bilmaysizmi?" — 3 ta savoldan oddiy aniqlash */
export function guessSkinType(a: { midday: "porlaydi" | "tortiladi" | "tzona" | "normal"; reacts: boolean }) {
  if (a.reacts) return "sezgir";
  if (a.midday === "porlaydi") return "yog‘li";
  if (a.midday === "tortiladi") return "quruq";
  if (a.midday === "tzona") return "aralash";
  return "normal";
}

export const hasMini = (p: Product) => !!p.sizes?.some((s) => s.id === "mini");
const activeLike = (p: Product) => p.tags.some((t) => ["AHA", "BHA", "retinoid", "C vitamini"].includes(t));

export interface StartWeek {
  week: number;
  title: string;
  products: Product[];
  tip: string;
}

/** Yangi vositalarni birdaniga emas, haftama-hafta kiritish rejasi — noqulaylik bo'lsa, sababini topish oson bo'ladi */
export function startPlan(r: Routine): StartWeek[] {
  const all = [...r.am, ...r.pm, ...r.weekly];
  const uniq = (items: RoutineItem[]) => Array.from(new Map(items.map((i) => [i.product.id, i.product])).values());
  const placed = new Set<string>();
  const take = (pred: (i: RoutineItem) => boolean) => {
    const list = uniq(all.filter((i) => pred(i) && !placed.has(i.product.id)));
    list.forEach((p) => placed.add(p.id));
    return list;
  };
  const w1 = take((i) => ["remove", "cleanse", "moisturize", "spf"].includes(i.step) && !activeLike(i.product));
  const w2 = take((i) => ["tone", "serum", "eye"].includes(i.step) && !activeLike(i.product));
  const w3 = take((i) => activeLike(i.product) && i.step !== "exfoliate" && i.step !== "mask");
  const w4 = take(() => true);
  const weeks: StartWeek[] = [
    { week: 1, title: "Asos", products: w1, tip: "Faqat yuvish, namlantirish va SPF. Teringiz yangi vositalarga ko‘niksin." },
    { week: 2, title: "Parvarishni kuchaytirish", products: w2, tip: "Bitta yangi vosita qo‘shing; teri tinch bo‘lsa — keyingisini 3–4 kundan so‘ng." },
    { week: 3, title: "Faol ingrediyentlar", products: w3, tip: "Haftasiga 2–3 kechadan boshlang, asta-sekin ko‘paytiring. Ertalab SPF shart." },
    { week: 4, title: "Haftalik parvarish", products: w4, tip: "Niqob yoki peeling — haftasiga 1–2 marta, faol serum ishlatmagan kechada." }
  ];
  return weeks.filter((w) => w.products.length);
}
