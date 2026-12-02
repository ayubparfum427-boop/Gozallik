// AI qo'shimcha taklif: tanlangan mahsulotga katalogdan nima mos kelishini qoidalar asosida topadi.
import { deltaE, hexToLab } from "./color";
import type { BeautyProfile, Product, Shade } from "./types";
import { isSafe } from "./sensitivity";

export interface Complement {
  product: Product;
  shade?: Shade;
  reason: string;
}

const find = (products: Product[], pred: (p: Product) => boolean) => products.filter((p) => p.stock > 0 && pred(p)).sort((a, b) => b.rating - a.rating);

function closestShade(p: Product, hex: string, family?: string): Shade | undefined {
  const lab = hexToLab(hex);
  let best: Shade | undefined;
  let bd = Infinity;
  for (const s of p.shades) {
    const d = deltaE(lab, hexToLab(s.hex)) - (family && s.family === family ? 8 : 0);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

export function complementsFor(product: Product, products: Product[], profile: BeautyProfile, shade?: Shade, limit = 3): Complement[] {
  products = products.filter((p) => isSafe(p, profile.sensitivities, profile.avoidProducts));
  const out: Complement[] = [];
  const push = (p: Product | undefined, reason: string, s?: Shade) => {
    if (p && p.id !== product.id && !out.some((o) => o.product.id === p.id)) out.push({ product: p, reason, shade: s ?? (p.shades.length === 1 ? p.shades[0] : undefined) });
  };
  const st = profile.skinType;
  const oily = st === "yog‘li" || st === "aralash";
  const dry = st === "quruq";
  const cat = product.category;

  if (product.tryOn === "lip") {
    const liner = find(products, (p) => p.category === "lab-qalam" && p.shades.length > 1)[0];
    if (liner && shade) push(liner, `“${shade.name}” rangiga eng yaqin lab qalami — chiziq aniq bo‘ladi, bo‘yoq yoyilmaydi`, closestShade(liner, shade.hex, shade.family));
    if (product.finish === "matte") push(find(products, (p) => p.category === "lab-qalam" && p.tags.includes("balzam"))[0], "Mat bo‘yoqdan oldin lablarni yumshatadi va quritmaydi");
    if (product.tags.includes("uzoq saqlanadi") || product.tags.includes("ko‘chmaydi")) push(find(products, (p) => p.routine?.step === "remove")[0], "Bardoshli bo‘yoqni ishqalamasdan yechish uchun");
    push(find(products, (p) => p.category === "aksessuar" && p.tags.includes("lab"))[0], "Aniq chiziq uchun lab mo‘yqalami");
  } else if (product.tryOn && ["foundation", "bb", "cc"].includes(product.tryOn)) {
    const primer = find(products, (p) => p.category === "praymer" && (oily ? p.tags.includes("mat") : dry ? p.tags.includes("nur") : product.finish === "matte" ? p.tags.includes("mat") : p.tags.includes("nur")))[0];
    push(primer, oily || product.finish === "matte" ? "Tonal ostidan: g‘ovaklarni silliqlaydi va porlashni ushlaydi" : "Tonal ostidan: teriga ichdan nur beradi");
    if (!product.tags.some((t) => t.startsWith("SPF"))) push(find(products, (p) => p.category === "spf" && (oily ? p.tags.includes("mat") : true))[0], "Tonal ostidan kunduzgi himoya — SPF hech qachon ortiqcha emas");
    push(find(products, (p) => p.tryOn === "concealer")[0], "Ko‘z osti va kichik notekisliklar uchun konsiler");
    push(find(products, (p) => p.category === "fiksator")[0], "Tonalni kun bo‘yi joyida ushlab turadi");
    push(find(products, (p) => p.visual === "sponge")[0], "Tonalni tekis va tabiiy surish uchun");
  } else if (product.tryOn === "concealer") {
    push(find(products, (p) => p.tryOn === "powder")[0], "Konsilerni fiksatsiya qiladi, qatlarga to‘planmaydi");
    push(find(products, (p) => p.category === "koz-krem")[0], "Ko‘z atrofi namlangan bo‘lsa, konsiler silliq yotadi");
  } else if (["tush", "layner", "soya"].includes(cat)) {
    push(find(products, (p) => p.routine?.step === "remove")[0], "Ko‘z makiyajini ishqalamasdan yechish uchun");
    push(find(products, (p) => p.category === "qosh")[0], "Ko‘z makiyajini qosh bilan yakunlang");
    if (cat !== "layner") push(find(products, (p) => p.category === "layner")[0], "Kiprik chizig‘ini ta’kidlash uchun");
  } else if (product.routine) {
    const step = product.routine.step;
    const fit = (p: Product) => !st || !p.skinTypes || p.skinTypes.includes(st) || p.skinTypes.includes("barcha turlar");
    const next = (s: string) => find(products, (p) => p.routine?.step === s && fit(p))[0];
    if (step === "remove") push(next("cleanse"), "Ikkinchi bosqich: yuvish vositasi teridagi qoldiqlarni tozalaydi");
    if (step === "cleanse") push(next("tone"), "Yuvishdan keyin terini tinchlantiradi va keyingi qadamga tayyorlaydi");
    if (step === "cleanse" || step === "tone") push(next("serum"), "Asosiy faol qadam — muammoga qaratilgan serum");
    if (step === "serum" || step === "tone") push(next("moisturize"), "Serumdan keyin namlikni “qulflaydi”");
    if (product.tags.some((t) => ["retinoid", "AHA", "BHA", "C vitamini"].includes(t)) || step === "moisturize" || step === "serum")
      push(find(products, (p) => p.category === "spf" && fit(p))[0], product.tags.some((t) => ["retinoid", "AHA", "BHA"].includes(t)) ? "Bu faol ingrediyent bilan kunduzi SPF shart" : "Ertalabki tartibning yakuniy qadami — SPF");
    if (product.tags.includes("retinoid")) push(find(products, (p) => p.tags.includes("seramid"))[0], "Retinoid paytida teri to‘sig‘ini qo‘llab-quvvatlaydi");
    if (step === "spf") push(find(products, (p) => p.routine?.step === "remove")[0], "Kechqurun SPF'ni to‘liq yechish uchun");
  } else if (cat === "atir") {
    push(find(products, (p) => p.category === "tana" && p.brand === product.brand)[0] ?? find(products, (p) => p.category === "tana")[0], "Namlangan teri hidni uzoqroq saqlaydi");
    push(find(products, (p) => p.category === "tana" && p.tags.includes("qo‘l"))[0], "Sovg‘a to‘plami uchun yoqimli qo‘shimcha");
  } else if (cat === "praymer") {
    push(find(products, (p) => p.category === "foundation")[0], "Praymer ustidan tonal asos");
  } else if (cat === "qosh") {
    push(find(products, (p) => p.category === "qosh" && p.id !== product.id)[0], "Qosh shaklini kun bo‘yi saqlash uchun");
  }

  if (out.length < limit) {
    // zaxira: shu brend yoki shu kolleksiyadan eng mashhur mahsulot
    find(products, (p) => p.id !== product.id && p.category !== cat && (p.brand === product.brand || (!!product.collection && p.collection === product.collection)) && !!p.isBestseller)
      .slice(0, limit - out.length)
      .forEach((p) => push(p, `${product.brand} mijozlari ko‘p birga oladi`));
  }
  return out.slice(0, limit);
}
