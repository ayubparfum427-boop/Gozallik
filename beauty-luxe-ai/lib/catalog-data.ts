// NAMUNA KATALOG — brendlar va mahsulotlar o'ylab topilgan (demo uchun).
// Haqiqiy mahsulotlaringizni admin panel orqali yoki Supabase'dagi "products" jadvali orqali kiriting.
import { labToHex } from "./color";
import type { Product, Shade, Undertone } from "./types";
import { EXTRA_PRODUCTS } from "./catalog-extra";

export const CATEGORIES = [
  { id: "lab", name: "Lab bo‘yoqlari", short: "Lab", group: "makiyaj" },
  { id: "lab-qalam", name: "Lab qalamlari va balzamlar", short: "Lab qalami", group: "makiyaj" },
  { id: "tonal-krem", name: "Tonal kremlar (BB/CC)", short: "Tonal krem", group: "makiyaj" },
  { id: "foundation", name: "Tonal asos", short: "Foundation", group: "makiyaj" },
  { id: "praymer", name: "Praymerlar", short: "Praymer", group: "makiyaj" },
  { id: "konsiler", name: "Konsilerlar", short: "Konsiler", group: "makiyaj" },
  { id: "rumyana", name: "Rumyana va bronzer", short: "Rumyana", group: "makiyaj" },
  { id: "pudra", name: "Pudra va xaylayter", short: "Pudra", group: "makiyaj" },
  { id: "fiksator", name: "Makiyaj fiksatorlari", short: "Fiksator", group: "makiyaj" },
  { id: "soya", name: "Ko‘z soyalari", short: "Soyalar", group: "makiyaj" },
  { id: "layner", name: "Layner va ko‘z qalamlari", short: "Layner", group: "makiyaj" },
  { id: "tush", name: "Tushlar", short: "Tush", group: "makiyaj" },
  { id: "qosh", name: "Qosh uchun", short: "Qosh", group: "makiyaj" },
  { id: "tozalash", name: "Yuz tozalash", short: "Tozalash", group: "parvarish" },
  { id: "tonik", name: "Toniklar", short: "Tonik", group: "parvarish" },
  { id: "serum", name: "Serumlar", short: "Serum", group: "parvarish" },
  { id: "yuz-krem", name: "Yuz kremlari", short: "Yuz kremi", group: "parvarish" },
  { id: "koz-krem", name: "Ko‘z atrofi parvarishi", short: "Ko‘z kremi", group: "parvarish" },
  { id: "spf", name: "Quyoshdan himoya (SPF)", short: "SPF", group: "parvarish" },
  { id: "niqob", name: "Niqoblar va peelinglar", short: "Niqob", group: "parvarish" },
  { id: "parvarish", name: "Boshqa parvarish", short: "Parvarish", group: "parvarish" },
  { id: "tana", name: "Tana va qo‘l parvarishi", short: "Tana", group: "parvarish" },
  { id: "atir", name: "Atirlar", short: "Atirlar", group: "boshqa" },
  { id: "aksessuar", name: "Go‘zallik aksessuarlari", short: "Aksessuar", group: "boshqa" }
] as const;

export const SKIN_TYPES = ["quruq", "normal", "aralash", "yog‘li", "sezgir"];
export const CONCERNS = [
  "Quruqlik",
  "Porlash",
  "Kengaygan g‘ovaklar",
  "Notekis rang va dog‘lar",
  "Qizarish",
  "Ko‘z osti qorayishi",
  "Mayda ajinlar",
  "Husnbuzarga moyillik",
  "Xiralik"
];

export const STYLES = [
  { id: "natural", name: "Tabiiy kundalik" },
  { id: "softglam", name: "Soft glam" },
  { id: "evening", name: "Kechki" },
  { id: "bridal", name: "Kelinlar uchun" },
  { id: "nude", name: "Nude" },
  { id: "glam", name: "Glamur" },
  { id: "office", name: "Ofis uchun" }
] as const;

export const COLLECTIONS = [
  { id: "velvet-nude", name: "Velvet Nude", note: "Yumshoq nude ohanglar har kun uchun", tone: "#C99A86" },
  { id: "rouge-noir", name: "Rouge Noir", note: "Chuqur qizil va berry ranglar kechqurun uchun", tone: "#7A1F2B" },
  { id: "glow-ritual", name: "Glow Ritual", note: "Nurli teri: xaylayter, dewy tonal va parvarish", tone: "#E6C79A" },
  { id: "oq-libos", name: "Oq libos", note: "Kelinlar uchun bardoshli, nafis to‘plam", tone: "#EED9D2" }
];

// ——— Tonal mahsulotlar uchun shade generatori (CIELAB asosida) ———
const SKIN_NAMES = [
  "Chinni", "Fil suyagi", "Qaymoq", "Shaftoli", "Bodom", "Bug‘doy", "Asal", "Karamel",
  "Dolchin", "Yong‘oq", "Kakao", "Mokko", "Espresso"
];
const UT_CODE: Record<Undertone, string> = { warm: "W", cool: "C", neutral: "N", olive: "O" };
const UT_AB: Record<Undertone, [number, number]> = {
  warm: [9.5, 21],
  cool: [13, 12.5],
  neutral: [11, 16.5],
  olive: [6.5, 19]
};

function skinShade(prefix: string, depth: number, ut: Undertone, nameIdx: number, deeper = 0): Shade {
  const L = 82 - ((depth - 1) * 52) / 9 - deeper;
  const [a0, b0] = UT_AB[ut];
  const chromaBoost = 1 + (depth - 1) * 0.035;
  const hex = labToHex([L, a0 * chromaBoost, b0 * chromaBoost * (depth > 7 ? 0.9 : 1)]);
  const code = `${Math.round(depth * 10) / 10}${UT_CODE[ut]}`;
  return {
    id: `${prefix}-${code.replace(".", "")}`.toLowerCase(),
    name: `${code} ${SKIN_NAMES[Math.min(SKIN_NAMES.length - 1, nameIdx)]}`,
    hex,
    undertone: ut,
    depth: Math.round(depth * 10) / 10,
    stock: 20
  };
}

function skinRange(prefix: string, list: [number, Undertone][]): Shade[] {
  return list.map(([d, ut]) => skinShade(prefix, d, ut, Math.round(((d - 1) / 9) * 12)));
}

const lip = (id: string, name: string, hex: string, family: Shade["family"], undertone: Undertone): Shade => ({
  id,
  name,
  hex,
  family,
  undertone,
  stock: 25
});

const BASE_PRODUCTS: Product[] = [
  // ——————————————— LAB BO'YOQLARI ———————————————
  {
    id: "p-rouge-velours",
    slug: "rouge-velours-matte",
    brand: "Maison Aurelle",
    name: "Rouge Velours — mat lab bo‘yog‘i",
    category: "lab",
    price: 289000,
    oldPrice: 339000,
    description:
      "Baxmal-mat finishli, yengil formulali lab bo‘yog‘i. Bir qavatda to‘liq pigment beradi, lablarni quritmaydi va 8 soatgacha saqlanadi.",
    ingredients: "Jojoba moyi, shi yog‘i, gialuron mikrosferalari, E vitamini, mineral pigmentlar.",
    visual: "lipstick",
    accent: "#2A1C16",
    tryOn: "lip",
    finish: "matte",
    shades: [
      lip("rv-01", "01 Nude Kashmir", "#B97E6E", "nude", "warm"),
      lip("rv-02", "02 Pudrali atirgul", "#B4706F", "rose", "neutral"),
      lip("rv-03", "03 Mauve Parij", "#94585F", "mauve", "cool"),
      lip("rv-04", "04 Terrakota", "#A4513D", "brown", "warm"),
      lip("rv-05", "05 Klassik qizil", "#A3192A", "red", "cool"),
      lip("rv-06", "06 Olcha", "#7C1E2E", "berry", "cool"),
      lip("rv-07", "07 Qizg‘ish g‘isht", "#8E3A2E", "brown", "warm"),
      lip("rv-08", "08 Shokolad", "#6A3A31", "brown", "neutral")
    ],
    styles: ["office", "evening", "nude", "glam"],
    tags: ["uzoq saqlanadi", "mat", "bestseller"],
    collection: "velvet-nude",
    rating: 4.8,
    reviews: 412,
    stock: 160,
    isBestseller: true,
    featured: true,
    volume: "3.5 g"
  },
  {
    id: "p-satin-silk",
    slug: "satin-silk-lipstick",
    brand: "Velours Atelier",
    name: "Satin Silk — atlas lab bo‘yog‘i",
    category: "lab",
    price: 249000,
    description:
      "Atlasdek mayin yorqinlik va o‘rtacha-to‘liq qoplama. Lab chiziqlarini tekislab, tabiiy hajm hissini beradi.",
    ingredients: "Kameliya moyi, skvalan, kollagen peptidlari, pigmentlar.",
    visual: "lipstick",
    accent: "#B8955A",
    tryOn: "lip",
    finish: "satin",
    shades: [
      lip("ss-11", "11 Shaftoli gul", "#D08A7A", "coral", "warm"),
      lip("ss-12", "12 Rose Nude", "#C1817C", "rose", "neutral"),
      lip("ss-13", "13 Pion", "#C25B78", "pink", "cool"),
      lip("ss-14", "14 Marjon", "#D45F4C", "coral", "warm"),
      lip("ss-15", "15 Rubin", "#B2223B", "red", "cool"),
      lip("ss-16", "16 Qora o‘rik", "#6E2C3E", "plum", "cool"),
      lip("ss-17", "17 Karamel nude", "#A96B55", "nude", "warm"),
      lip("ss-18", "18 Lola", "#C33A3A", "red", "warm")
    ],
    styles: ["natural", "softglam", "office", "bridal", "evening"],
    tags: ["atlas", "namlantiruvchi"],
    collection: "velvet-nude",
    rating: 4.7,
    reviews: 268,
    stock: 140,
    isBestseller: true,
    volume: "3.8 g"
  },
  {
    id: "p-glass-gloss",
    slug: "glass-gloss-lip-lacquer",
    brand: "Lumière Kora",
    name: "Glass Gloss — yaltiroq lab laki",
    category: "lab",
    price: 219000,
    description:
      "Shishadek porloq, yopishqoq bo‘lmagan lab laki. Lablarga to‘liq va namli ko‘rinish beradi.",
    ingredients: "Gialuron kislotasi, avakado moyi, mentol hosilasi (yengil hajm effekti).",
    visual: "lipgloss",
    accent: "#E7C3BD",
    tryOn: "lip",
    finish: "gloss",
    shades: [
      lip("gg-01", "01 Kristall pushti", "#D9939A", "pink", "cool"),
      lip("gg-02", "02 Asal", "#C98A62", "nude", "warm"),
      lip("gg-03", "03 Malina", "#B8325A", "berry", "cool"),
      lip("gg-04", "04 Gilos", "#9E1C30", "red", "cool"),
      lip("gg-05", "05 Kakao glaz", "#8A5546", "brown", "neutral"),
      lip("gg-06", "06 Marjon nur", "#DB7058", "coral", "warm")
    ],
    styles: ["softglam", "glam", "evening", "natural"],
    tags: ["gloss", "hajm"],
    rating: 4.6,
    reviews: 197,
    stock: 120,
    isNew: true,
    volume: "6 ml"
  },
  {
    id: "p-sheer-balm",
    slug: "sheer-tint-balm",
    brand: "Sève Botanique",
    name: "Sheer Tint — rangli lab balzami",
    category: "lab",
    price: 159000,
    description: "Yengil shaffof rang va 24 soatlik namlik. Tabiiy, “o‘z lablaringiz, lekin yaxshiroq” effekti.",
    ingredients: "Shi yog‘i, na’matak moyi, asal mumi, E vitamini.",
    visual: "lipstick",
    accent: "#8FA38A",
    tryOn: "lip",
    finish: "sheer",
    shades: [
      lip("sb-01", "Atirgul choyi", "#C98584", "rose", "neutral"),
      lip("sb-02", "Shaftoli", "#D99178", "coral", "warm"),
      lip("sb-03", "Olcha bargi", "#A53D4C", "berry", "cool"),
      lip("sb-04", "Yalang‘och", "#C69584", "nude", "neutral")
    ],
    styles: ["natural", "nude", "office"],
    tags: ["balzam", "parvarish", "shaffof"],
    rating: 4.5,
    reviews: 143,
    stock: 200,
    volume: "3.2 g"
  },
  {
    id: "p-noir-liquid",
    slug: "nuit-dor-liquid-matte",
    brand: "Nuit d’Or",
    name: "Liquid Matte 16H — suyuq mat lab bo‘yog‘i",
    category: "lab",
    price: 239000,
    oldPrice: 279000,
    description: "16 soat bardoshli suyuq mat formula. Ko‘chmaydi, niqob ostida ham saqlanadi.",
    ingredients: "Plyonka hosil qiluvchi polimerlar, avakado moyi, pigmentlar.",
    visual: "lipgloss",
    accent: "#1E1512",
    tryOn: "lip",
    finish: "matte",
    shades: [
      lip("nd-01", "Ofis nude", "#A87262", "nude", "neutral"),
      lip("nd-02", "Dolchin", "#94503F", "brown", "warm"),
      lip("nd-03", "Burgundiya", "#6B1A2A", "berry", "cool"),
      lip("nd-04", "Qip-qizil", "#B0141F", "red", "neutral"),
      lip("nd-05", "Binafsha tun", "#5B2A45", "plum", "cool"),
      lip("nd-06", "Gulnor", "#B2566A", "mauve", "cool")
    ],
    styles: ["evening", "glam", "bridal", "office"],
    tags: ["uzoq saqlanadi", "mat", "ko‘chmaydi"],
    collection: "rouge-noir",
    rating: 4.7,
    reviews: 321,
    stock: 110,
    isBestseller: true,
    volume: "5 ml"
  },
  {
    id: "p-bridal-rouge",
    slug: "oq-libos-satin-rouge",
    brand: "Maison Aurelle",
    name: "Oq Libos — kelinlar uchun atlas rouj",
    category: "lab",
    price: 349000,
    description: "Fotosuratda nafis ko‘rinadigan atlas finish, 12 soat bardosh va namlik. Maxsus kunlar uchun.",
    ingredients: "Atirgul moyi, gialuron, shi yog‘i, pigmentlar.",
    visual: "lipstick",
    accent: "#EFE2C8",
    tryOn: "lip",
    finish: "satin",
    shades: [
      lip("ol-01", "Kelin atirguli", "#C47A7D", "rose", "neutral"),
      lip("ol-02", "Marvarid nude", "#C49080", "nude", "warm"),
      lip("ol-03", "Klassik kelin qizili", "#A82B3A", "red", "cool"),
      lip("ol-04", "Pushti pion", "#CF7389", "pink", "cool")
    ],
    styles: ["bridal", "softglam", "evening"],
    tags: ["kelinlar", "bardoshli", "atlas"],
    collection: "oq-libos",
    rating: 4.9,
    reviews: 88,
    stock: 60,
    isNew: true,
    featured: true,
    volume: "3.5 g"
  },

  // ——————————————— TONAL KREMLAR (BB/CC) ———————————————
  {
    id: "p-bb-veil",
    slug: "skin-veil-bb-cream",
    brand: "Sève Botanique",
    name: "Skin Veil BB krem SPF 30",
    category: "tonal-krem",
    price: 229000,
    description: "Yengil BB krem: terini tekislaydi, namlaydi va SPF 30 bilan himoya qiladi. Shaffof-yengil qoplama.",
    ingredients: "Niatsinamid, alyuminiy-erkin mineral filtrlar, aloe, gialuron.",
    visual: "tube",
    accent: "#8FA38A",
    tryOn: "bb",
    finish: "natural",
    coverage: "light",
    shades: skinRange("bb", [
      [1.6, "neutral"], [2.8, "warm"], [4, "neutral"], [5.2, "warm"], [6.6, "neutral"], [8.2, "warm"]
    ]),
    styles: ["natural", "nude", "office"],
    tags: ["SPF 30", "yengil", "namlantiruvchi"],
    collection: "glow-ritual",
    rating: 4.5,
    reviews: 174,
    stock: 90,
    volume: "40 ml"
  },
  {
    id: "p-cc-correct",
    slug: "cc-correct-glow",
    brand: "Lumière Kora",
    name: "CC Correct & Glow SPF 40",
    category: "tonal-krem",
    price: 279000,
    description: "Rang tuzatuvchi CC krem: qizarishni yumshatadi, o‘rtacha qoplama va nurli finish beradi.",
    ingredients: "Yashil korrektor pigmentlari, C vitamini, sentella, SPF 40.",
    visual: "tube",
    accent: "#E7C3BD",
    tryOn: "cc",
    finish: "dewy",
    coverage: "medium",
    shades: skinRange("cc", [
      [1.5, "cool"], [2.5, "neutral"], [3.6, "warm"], [4.8, "neutral"], [6, "warm"], [7.4, "neutral"], [8.8, "warm"]
    ]),
    styles: ["natural", "softglam", "bridal"],
    tags: ["SPF 40", "nurli", "korreksiya"],
    collection: "glow-ritual",
    rating: 4.6,
    reviews: 132,
    stock: 85,
    isNew: true,
    volume: "35 ml"
  },

  // ——————————————— FOUNDATION ———————————————
  {
    id: "p-second-skin",
    slug: "second-skin-foundation",
    brand: "Maison Aurelle",
    name: "Second Skin — tabiiy tonal asos",
    category: "foundation",
    price: 459000,
    description:
      "“Ikkinchi teri” effekti: o‘rtacha, qatlamlanadigan qoplama, tabiiy finish. Teri teksturasini yashirmaydi, tekislaydi.",
    ingredients: "Gialuron kislotasi, skvalan, niatsinamid, mineral pigmentlar.",
    visual: "foundation",
    accent: "#B8955A",
    tryOn: "foundation",
    finish: "natural",
    coverage: "medium",
    shades: skinRange("sk", [
      [1, "cool"], [1.5, "neutral"], [2, "warm"], [2.5, "cool"], [3, "neutral"], [3.5, "warm"], [4, "olive"],
      [4.5, "neutral"], [5, "warm"], [5.5, "cool"], [6, "neutral"], [6.5, "warm"], [7, "olive"], [7.5, "neutral"],
      [8, "warm"], [8.7, "neutral"], [9.4, "warm"], [10, "neutral"]
    ]),
    styles: ["natural", "softglam", "office", "bridal", "nude"],
    tags: ["tabiiy", "qatlamlanadi", "bestseller"],
    collection: "velvet-nude",
    rating: 4.8,
    reviews: 389,
    stock: 300,
    isBestseller: true,
    featured: true,
    volume: "30 ml"
  },
  {
    id: "p-matte-couture",
    slug: "matte-couture-24h",
    brand: "Nuit d’Or",
    name: "Matte Couture 24H — to‘liq qoplama",
    category: "foundation",
    price: 529000,
    description: "To‘liq qoplamali, 24 soat bardoshli mat tonal asos. Yog‘li va aralash teri uchun, porlashni nazorat qiladi.",
    ingredients: "Kremniy mikropudrasi, sink PCA, peptidlar, pigmentlar.",
    visual: "foundation",
    accent: "#1E1512",
    tryOn: "foundation",
    finish: "matte",
    coverage: "full",
    shades: skinRange("mc", [
      [1.2, "neutral"], [2, "cool"], [2.6, "warm"], [3.3, "neutral"], [4, "warm"], [4.6, "cool"], [5.3, "neutral"],
      [6, "warm"], [6.8, "olive"], [7.6, "neutral"], [8.4, "warm"], [9.2, "neutral"], [10, "warm"]
    ]),
    styles: ["evening", "glam", "bridal", "office"],
    tags: ["mat", "to‘liq qoplama", "bardoshli"],
    collection: "rouge-noir",
    rating: 4.7,
    reviews: 244,
    stock: 210,
    volume: "30 ml"
  },
  {
    id: "p-dew-serum-fdn",
    slug: "dew-serum-foundation",
    brand: "Lumière Kora",
    name: "Dew Serum — nurli serum-tonal",
    category: "foundation",
    price: 489000,
    description: "Serum va tonal asos birida: yengil-o‘rtacha qoplama, dewy (namli, nurli) finish. Quruq teri uchun ayniqsa yaxshi.",
    ingredients: "Gialuron (3 xil), skvalan, peptidlar, atirgul suvi.",
    visual: "serum",
    accent: "#E7C3BD",
    tryOn: "foundation",
    finish: "dewy",
    coverage: "light",
    shades: skinRange("ds", [
      [1.3, "cool"], [2.2, "neutral"], [3, "warm"], [3.8, "neutral"], [4.6, "warm"], [5.4, "olive"], [6.2, "neutral"],
      [7.2, "warm"], [8.2, "neutral"], [9.4, "warm"]
    ]),
    styles: ["natural", "softglam", "bridal"],
    tags: ["dewy", "serum", "nurli teri"],
    collection: "glow-ritual",
    rating: 4.6,
    reviews: 156,
    stock: 140,
    isNew: true,
    volume: "30 ml"
  },
  {
    id: "p-satin-fdn",
    slug: "satin-veil-foundation",
    brand: "Velours Atelier",
    name: "Satin Veil — atlas finishli tonal",
    category: "foundation",
    price: 399000,
    oldPrice: 459000,
    description: "O‘rtacha qoplama, atlas finish: na juda mat, na juda yaltiroq. Normal teri uchun universal tanlov.",
    ingredients: "Niatsinamid, E vitamini, gialuron, pigmentlar.",
    visual: "foundation",
    accent: "#B8955A",
    tryOn: "foundation",
    finish: "satin",
    coverage: "medium",
    shades: skinRange("sv", [
      [1.4, "neutral"], [2.2, "warm"], [3, "cool"], [3.8, "warm"], [4.6, "neutral"], [5.4, "warm"], [6.2, "neutral"],
      [7, "warm"], [8, "neutral"], [9, "warm"]
    ]),
    styles: ["office", "softglam", "natural"],
    tags: ["atlas", "universal"],
    rating: 4.5,
    reviews: 118,
    stock: 130,
    volume: "30 ml"
  },

  // ——————————————— KONSILER ———————————————
  {
    id: "p-bright-conc",
    slug: "bright-eyes-concealer",
    brand: "Maison Aurelle",
    name: "Bright Eyes — yorituvchi konsiler",
    category: "konsiler",
    price: 259000,
    description: "Ko‘z ostidagi qorayishni yoritadi, kremsimon tekstura qatlarga to‘planmaydi. Yuqori qoplama.",
    ingredients: "Kofein, gialuron, yorituvchi mineral zarralar.",
    visual: "concealer",
    accent: "#B8955A",
    tryOn: "concealer",
    finish: "natural",
    coverage: "full",
    shades: skinRange("be", [
      [1, "neutral"], [1.8, "warm"], [2.6, "neutral"], [3.4, "warm"], [4.2, "neutral"], [5, "warm"], [6, "neutral"],
      [7, "warm"], [8.2, "neutral"], [9.4, "warm"]
    ]).map((s) => ({ ...s, hex: labToHexLighten(s.hex) })),
    styles: ["natural", "softglam", "evening", "bridal", "glam", "office"],
    tags: ["ko‘z osti", "yoritish"],
    rating: 4.7,
    reviews: 207,
    stock: 180,
    isBestseller: true,
    volume: "6 ml"
  },

  // ——————————————— RUMYANA / BRONZER ———————————————
  {
    id: "p-flush-blush",
    slug: "silk-flush-blush",
    brand: "Velours Atelier",
    name: "Silk Flush — ipakdek rumyana",
    category: "rumyana",
    price: 219000,
    description: "Mayin, osongina qatlamlanadigan pudra rumyana. Tabiiy “yonoqlardagi qizillik” effekti.",
    ingredients: "Mika, ipak oqsillari, jojoba moyi.",
    visual: "compact",
    accent: "#B8955A",
    tryOn: "blush",
    shades: [
      { id: "fb-01", name: "Shaftoli", hex: "#E59A80", undertone: "warm", stock: 30 },
      { id: "fb-02", name: "Atirgul", hex: "#D9858C", undertone: "cool", stock: 30 },
      { id: "fb-03", name: "Marjon", hex: "#E07A63", undertone: "warm", stock: 30 },
      { id: "fb-04", name: "Mauve", hex: "#B77583", undertone: "cool", stock: 30 },
      { id: "fb-05", name: "Terrakota", hex: "#C06A50", undertone: "warm", stock: 30 }
    ],
    styles: ["natural", "softglam", "bridal", "office", "nude"],
    tags: ["rumyana", "pudra"],
    rating: 4.7,
    reviews: 176,
    stock: 150,
    volume: "5 g"
  },
  {
    id: "p-cream-blush",
    slug: "dew-cheek-cream-blush",
    brand: "Lumière Kora",
    name: "Dew Cheek — kremli rumyana",
    category: "rumyana",
    price: 199000,
    description: "Kremli rumyana teriga singib ketadi, tabiiy nurli finish beradi. Lablarga ham mos.",
    ingredients: "Skvalan, shi yog‘i, pigmentlar.",
    visual: "jar",
    accent: "#E7C3BD",
    tryOn: "blush",
    shades: [
      { id: "dc-01", name: "Pushti nur", hex: "#E58D98", undertone: "cool", stock: 30 },
      { id: "dc-02", name: "Shaftoli nur", hex: "#EE9F86", undertone: "warm", stock: 30 },
      { id: "dc-03", name: "Berry", hex: "#B9566E", undertone: "cool", stock: 30 }
    ],
    styles: ["natural", "softglam", "bridal"],
    tags: ["kremli", "dewy"],
    collection: "glow-ritual",
    rating: 4.5,
    reviews: 94,
    stock: 80,
    isNew: true,
    volume: "8 g"
  },
  {
    id: "p-soleil-bronzer",
    slug: "soleil-bronzer",
    brand: "Maison Aurelle",
    name: "Soleil — mat bronzer",
    category: "rumyana",
    price: 269000,
    description: "Yuz shaklini yumshoq modellash uchun mat bronzer. To‘q sariq tus bermaydi.",
    ingredients: "Mika, kaolin, E vitamini.",
    visual: "compact",
    accent: "#2A1C16",
    tryOn: "bronzer",
    shades: [
      { id: "sb-11", name: "Och quyosh", hex: "#B9876A", undertone: "neutral", stock: 30 },
      { id: "sb-12", name: "Iliq qum", hex: "#A87452", undertone: "warm", stock: 30 },
      { id: "sb-13", name: "Bronza", hex: "#8B5A3E", undertone: "warm", stock: 30 },
      { id: "sb-14", name: "Chuqur kakao", hex: "#6B4330", undertone: "neutral", stock: 30 }
    ],
    styles: ["softglam", "evening", "glam", "bridal"],
    tags: ["bronzer", "kontur", "mat"],
    rating: 4.6,
    reviews: 141,
    stock: 120,
    volume: "9 g"
  },

  // ——————————————— PUDRA / XAYLAYTER ———————————————
  {
    id: "p-lumiere-hl",
    slug: "lumiere-highlighter",
    brand: "Lumière Kora",
    name: "Lumière — pudra xaylayter",
    category: "pudra",
    price: 249000,
    description: "Nozik, yaltiroq zarrachalarsiz “ichdan nur” effekti. Yonoq suyagi, burun va ko‘z burchagi uchun.",
    ingredients: "Sintetik ftorflogopit, marvarid ekstrakti.",
    visual: "compact",
    accent: "#E7C3BD",
    tryOn: "highlighter",
    shades: [
      { id: "lh-01", name: "Shampan", hex: "#F1D9B5", undertone: "warm", stock: 30 },
      { id: "lh-02", name: "Marvarid", hex: "#F4E4E1", undertone: "cool", stock: 30 },
      { id: "lh-03", name: "Oltin", hex: "#E2B87C", undertone: "warm", stock: 30 },
      { id: "lh-04", name: "Atirgul oltin", hex: "#EBC0AE", undertone: "neutral", stock: 30 }
    ],
    styles: ["softglam", "evening", "glam", "bridal"],
    tags: ["xaylayter", "nur"],
    collection: "glow-ritual",
    rating: 4.8,
    reviews: 233,
    stock: 140,
    isBestseller: true,
    featured: true,
    volume: "8 g"
  },
  {
    id: "p-blur-powder",
    slug: "blur-silk-powder",
    brand: "Velours Atelier",
    name: "Blur Silk — fiksatsiyalovchi pudra",
    category: "pudra",
    price: 279000,
    description: "Shaffof, porlashni yo‘qotadigan fiksatsiyalovchi pudra. G‘ovaklarni optik jihatdan yumshatadi.",
    ingredients: "Kremniy mikrosferalari, guruch kraxmali.",
    visual: "compact",
    accent: "#B8955A",
    tryOn: "powder",
    shades: [
      { id: "bp-01", name: "Shaffof", hex: "#F2E6DC", undertone: "neutral", stock: 40 },
      { id: "bp-02", name: "Och iliq", hex: "#E7CDB2", undertone: "warm", stock: 40 },
      { id: "bp-03", name: "O‘rta", hex: "#C9A27F", undertone: "neutral", stock: 40 },
      { id: "bp-04", name: "To‘q", hex: "#8F6547", undertone: "warm", stock: 40 }
    ],
    styles: ["office", "evening", "glam", "bridal", "softglam"],
    tags: ["pudra", "mat", "fiksatsiya"],
    rating: 4.6,
    reviews: 162,
    stock: 160,
    volume: "10 g"
  },

  // ——————————————— KO'Z SOYALARI ———————————————
  {
    id: "p-nude-palette",
    slug: "velvet-nude-palette",
    brand: "Maison Aurelle",
    name: "Velvet Nude — 9 rangli palitra",
    category: "soya",
    price: 489000,
    description: "Kundalikdan kechkigacha: mat va shimmer nude ranglardan iborat 9 rangli palitra.",
    ingredients: "Mika, talkdan xoli formula, E vitamini.",
    visual: "palette",
    accent: "#2A1C16",
    shades: [
      { id: "vp-1", name: "Qaymoq", hex: "#EAD5C2" },
      { id: "vp-2", name: "Shampan", hex: "#E3C49A" },
      { id: "vp-3", name: "Karamel", hex: "#B98762" },
      { id: "vp-4", name: "Pushti nude", hex: "#C89A8D" },
      { id: "vp-5", name: "Bronza", hex: "#9A6A48" },
      { id: "vp-6", name: "Mokko", hex: "#6E4A39" },
      { id: "vp-7", name: "Mauve", hex: "#8F6670" },
      { id: "vp-8", name: "Oltin", hex: "#C9A15C" },
      { id: "vp-9", name: "Espresso", hex: "#3B2620" }
    ],
    styles: ["natural", "softglam", "office", "nude", "bridal"],
    tags: ["palitra", "nude"],
    collection: "velvet-nude",
    rating: 4.8,
    reviews: 301,
    stock: 70,
    isBestseller: true
  },
  {
    id: "p-smoky-palette",
    slug: "nuit-smoky-palette",
    brand: "Nuit d’Or",
    name: "Nuit Smoky — kechki palitra",
    category: "soya",
    price: 529000,
    description: "Smoky-eye uchun chuqur rangdagi 6 soya: mat qora-jigarrang va metallik oltin.",
    ingredients: "Mika, pigmentlar, metallik zarralar.",
    visual: "palette",
    accent: "#1E1512",
    shades: [
      { id: "np-1", name: "Oltin tun", hex: "#B8955A" },
      { id: "np-2", name: "Mis", hex: "#9C5B3B" },
      { id: "np-3", name: "Olxo‘ri", hex: "#5B2F3E" },
      { id: "np-4", name: "Grafit", hex: "#3A3436" },
      { id: "np-5", name: "Espresso", hex: "#2E1E19" },
      { id: "np-6", name: "Shampan", hex: "#E2C9A3" }
    ],
    styles: ["evening", "glam"],
    tags: ["smoky", "kechki"],
    collection: "rouge-noir",
    rating: 4.7,
    reviews: 129,
    stock: 50
  },

  // ——————————————— TUSH ———————————————
  {
    id: "p-volume-mascara",
    slug: "grand-volume-mascara",
    brand: "Nuit d’Or",
    name: "Grand Volume — hajmli tush",
    category: "tush",
    price: 229000,
    description: "Kipriklarga dramatik hajm va uzunlik beradi, to‘kilmaydi.",
    ingredients: "Karnauba mumi, panthenol, keratin.",
    visual: "mascara",
    accent: "#1E1512",
    shades: [{ id: "gv-1", name: "Qora", hex: "#111111" }],
    styles: ["evening", "glam", "softglam", "bridal"],
    tags: ["hajm", "suvga chidamli"],
    rating: 4.6,
    reviews: 288,
    stock: 200,
    isBestseller: true,
    volume: "10 ml"
  },
  {
    id: "p-natural-mascara",
    slug: "soft-lash-mascara",
    brand: "Sève Botanique",
    name: "Soft Lash — tabiiy uzaytiruvchi tush",
    category: "tush",
    price: 179000,
    description: "Kipriklarni ajratib, tabiiy uzunlik beradi. Iliq suv bilan oson yuviladi.",
    ingredients: "Kastor moyi, panthenol, o‘simlik mumlari.",
    visual: "mascara",
    accent: "#8FA38A",
    shades: [
      { id: "sl-1", name: "Qora-jigarrang", hex: "#2B1D16" },
      { id: "sl-2", name: "Qora", hex: "#111111" }
    ],
    styles: ["natural", "office", "nude"],
    tags: ["tabiiy", "uzaytirish"],
    rating: 4.4,
    reviews: 112,
    stock: 160,
    volume: "8 ml"
  },

  // ——————————————— YUZ KREMLARI ———————————————
  {
    id: "p-hydra-cream",
    slug: "hydra-cloud-cream",
    sizes: [{ id: "full", label: "50 ml", price: 329000 }, { id: "mini", label: "Probnik 10 ml", price: 69000 }],
    concerns: ["Quruqlik", "Xiralik"],
    routine: { step: "moisturize", time: "both" },
    brand: "Sève Botanique",
    name: "Hydra Cloud — namlantiruvchi krem",
    category: "yuz-krem",
    price: 329000,
    description: "Bulutdek yengil gel-krem: 72 soatlik namlik, quruqlik va tortilish hissini kamaytiradi.",
    ingredients: "Gialuron (5 xil), seramidlar, skvalan, aloe.",
    visual: "jar",
    accent: "#8FA38A",
    shades: [],
    skinTypes: ["quruq", "normal", "aralash", "sezgir"],
    styles: ["natural"],
    tags: ["namlantirish", "seramid"],
    rating: 4.7,
    reviews: 254,
    stock: 120,
    isBestseller: true,
    volume: "50 ml"
  },
  {
    id: "p-matte-gel",
    slug: "balance-matte-gel",
    concerns: ["Porlash", "Kengaygan g‘ovaklar", "Husnbuzarga moyillik"],
    routine: { step: "moisturize", time: "both" },
    brand: "Lumière Kora",
    name: "Balance — matlovchi gel-krem",
    category: "yuz-krem",
    price: 289000,
    description: "Yog‘li va aralash teri uchun: porlashni kamaytiradi, g‘ovaklarni optik toraytiradi.",
    ingredients: "Niatsinamid 5%, sink PCA, yashil choy ekstrakti.",
    visual: "jar",
    accent: "#E7C3BD",
    shades: [],
    skinTypes: ["yog‘li", "aralash"],
    styles: ["office"],
    tags: ["matlash", "niatsinamid"],
    rating: 4.5,
    reviews: 146,
    stock: 110,
    volume: "50 ml"
  },
  {
    id: "p-rich-night",
    slug: "velvet-night-cream",
    concerns: ["Mayda ajinlar", "Quruqlik"],
    routine: { step: "moisturize", time: "pm" },
    brand: "Maison Aurelle",
    name: "Velvet Night — tungi tiklovchi krem",
    category: "yuz-krem",
    price: 549000,
    oldPrice: 629000,
    description: "Boy teksturali tungi krem: peptidlar va seramidlar teri to‘sig‘ini qo‘llab-quvvatlaydi.",
    ingredients: "Peptidlar, seramidlar, bakuchiol, shi yog‘i.",
    visual: "jar",
    accent: "#2A1C16",
    shades: [],
    skinTypes: ["quruq", "normal", "yetuk teri"],
    styles: ["natural"],
    tags: ["tungi", "peptid"],
    rating: 4.8,
    reviews: 98,
    stock: 60,
    featured: true,
    volume: "50 ml"
  },

  // ——————————————— PARVARISH ———————————————
  {
    id: "p-vitc-serum",
    slug: "radiance-c-serum",
    sizes: [{ id: "full", label: "30 ml", price: 389000 }, { id: "mini", label: "Probnik 5 ml", price: 79000 }],
    brand: "Lumière Kora",
    name: "Radiance C — vitamin C serum",
    category: "serum",
    concerns: ["Notekis rang va dog‘lar", "Xiralik"],
    routine: { step: "serum", time: "am" },
    price: 389000,
    description: "Barqaror C vitamini hosilasi bilan teri rangini bir xillashtiradi va nur beradi.",
    ingredients: "Etil askorbin kislotasi 15%, ferul kislotasi, E vitamini.",
    visual: "serum",
    accent: "#E6C79A",
    shades: [],
    skinTypes: ["normal", "aralash", "quruq"],
    styles: ["natural"],
    tags: ["C vitamini", "nur"],
    collection: "glow-ritual",
    rating: 4.7,
    reviews: 187,
    stock: 90,
    isNew: true,
    volume: "30 ml"
  },
  {
    id: "p-gentle-cleanser",
    slug: "gentle-milk-cleanser",
    brand: "Sève Botanique",
    name: "Gentle Milk — yumshoq yuvish suti",
    category: "tozalash",
    concerns: ["Quruqlik", "Qizarish"],
    routine: { step: "cleanse", time: "both" },
    price: 189000,
    description: "Terini quritmasdan makiyaj va iflosliklarni tozalaydi. Sezgir teri uchun.",
    ingredients: "Suli ekstrakti, glitserin, pantenol.",
    visual: "tube",
    accent: "#8FA38A",
    shades: [],
    skinTypes: ["sezgir", "quruq", "normal"],
    styles: ["natural"],
    tags: ["tozalash", "sezgir teri"],
    rating: 4.6,
    reviews: 140,
    stock: 150,
    volume: "150 ml"
  },
  {
    id: "p-spf-fluid",
    slug: "invisible-spf50-fluid",
    brand: "Velours Atelier",
    name: "Invisible SPF 50 — quyoshdan himoya flyuidi",
    category: "spf",
    concerns: ["Notekis rang va dog‘lar", "Mayda ajinlar"],
    routine: { step: "spf", time: "am" },
    price: 259000,
    description: "Ko‘rinmas, oq iz qoldirmaydigan SPF 50 PA++++ flyuid. Makiyaj ostiga mos.",
    ingredients: "Zamonaviy UV filtrlar, niatsinamid, E vitamini.",
    visual: "tube",
    accent: "#B8955A",
    shades: [],
    skinTypes: ["barcha turlar"],
    styles: ["natural", "office"],
    tags: ["SPF 50", "har kuni"],
    rating: 4.8,
    reviews: 276,
    stock: 200,
    isBestseller: true,
    volume: "50 ml"
  },

  // ——————————————— ATIRLAR ———————————————
  {
    id: "p-rose-oud",
    slug: "rose-oud-elixir",
    brand: "Maison Aurelle",
    name: "Rose Oud Élixir — Eau de Parfum",
    category: "atir",
    price: 1290000,
    description: "Damashq atirguli, oud va zaʼfaron. Chuqur, qimmatbaho va iliq kechki hid.",
    ingredients: "Yuqori notalar: za’faron, malina. Yurak: Damashq atirguli. Asos: oud, amber, mushk.",
    visual: "perfume",
    accent: "#7A1F2B",
    shades: [],
    sizes: [
      { id: "30", label: "30 ml", price: 890000 },
      { id: "50", label: "50 ml", price: 1290000 },
      { id: "100", label: "100 ml", price: 1890000 }
    ],
    styles: ["evening", "glam"],
    tags: ["oud", "atirgul", "kechki"],
    collection: "rouge-noir",
    rating: 4.9,
    reviews: 154,
    stock: 40,
    featured: true,
    isBestseller: true
  },
  {
    id: "p-white-musk",
    slug: "white-silk-musk",
    brand: "Velours Atelier",
    name: "White Silk Musk — Eau de Parfum",
    category: "atir",
    price: 990000,
    description: "Toza mushk, oq gullar va kashmir yog‘ochi. Har kunlik, nafis va “toza teri” hidi.",
    ingredients: "Yuqori: bergamot. Yurak: oq choy, neroli. Asos: oq mushk, kashmir yog‘ochi.",
    visual: "perfume",
    accent: "#EFE2C8",
    shades: [],
    sizes: [
      { id: "30", label: "30 ml", price: 690000 },
      { id: "50", label: "50 ml", price: 990000 },
      { id: "100", label: "100 ml", price: 1490000 }
    ],
    styles: ["natural", "office", "bridal"],
    tags: ["mushk", "toza", "kundalik"],
    rating: 4.7,
    reviews: 203,
    stock: 55,
    isNew: true,
    featured: true
  },
  {
    id: "p-amber-vanille",
    slug: "nuit-amber-vanille",
    brand: "Nuit d’Or",
    name: "Ambre Vanille — Extrait de Parfum",
    category: "atir",
    price: 1490000,
    oldPrice: 1690000,
    description: "Burbon vanili, amber va tonka. Issiq, quyuq, uzoq saqlanadigan qishki hid.",
    ingredients: "Yuqori: pushti qalampir. Yurak: vanil orxideyasi. Asos: amber, tonka, benzoin.",
    visual: "perfume",
    accent: "#B8955A",
    shades: [],
    sizes: [
      { id: "50", label: "50 ml", price: 1490000 },
      { id: "100", label: "100 ml", price: 2190000 }
    ],
    styles: ["evening", "glam"],
    tags: ["vanil", "amber", "qishki"],
    rating: 4.8,
    reviews: 117,
    stock: 30
  },
  {
    id: "p-fleur-blanche",
    slug: "fleur-blanche-edt",
    brand: "Lumière Kora",
    name: "Fleur Blanche — Eau de Toilette",
    category: "atir",
    price: 790000,
    description: "Jasmin, apelsin guli va nok. Yengil, quvnoq bahor hidi.",
    ingredients: "Yuqori: nok, mandarin. Yurak: jasmin, apelsin guli. Asos: oq mushk.",
    visual: "perfume",
    accent: "#E7C3BD",
    shades: [],
    sizes: [
      { id: "50", label: "50 ml", price: 790000 },
      { id: "100", label: "100 ml", price: 1190000 }
    ],
    styles: ["natural", "bridal", "office"],
    tags: ["gulli", "yengil"],
    collection: "oq-libos",
    rating: 4.6,
    reviews: 96,
    stock: 45
  },

  // ——————————————— AKSESSUARLAR ———————————————
  {
    id: "p-brush-set",
    slug: "atelier-brush-set",
    brand: "Velours Atelier",
    name: "Atelier — 7 ta mo‘yqalam to‘plami",
    category: "aksessuar",
    price: 459000,
    description: "Vegan tolali 7 ta professional mo‘yqalam: tonal, pudra, rumyana, soya va lab uchun. Charm g‘ilof bilan.",
    ingredients: "Vegan sintetik tola, yong‘oq yog‘ochi dastasi, champagne-oltin halqa.",
    visual: "brush",
    accent: "#B8955A",
    shades: [],
    styles: ["natural", "softglam", "evening", "bridal", "glam", "office", "nude"],
    tags: ["mo‘yqalam", "to‘plam"],
    rating: 4.8,
    reviews: 134,
    stock: 40,
    featured: true
  },
  {
    id: "p-blend-sponge",
    slug: "silk-blend-sponge",
    brand: "Lumière Kora",
    name: "Silk Blend — makiyaj gubkasi (2 dona)",
    category: "aksessuar",
    price: 89000,
    description: "Tonal va konsilerni teriga tekis singdirish uchun lateksiz gubka.",
    ingredients: "Lateksiz poliuretan.",
    visual: "sponge",
    accent: "#E7C3BD",
    shades: [{ id: "sp-1", name: "Pushti", hex: "#E7B7B0" }],
    styles: ["natural", "softglam", "evening", "bridal", "glam", "office", "nude"],
    tags: ["gubka"],
    rating: 4.5,
    reviews: 208,
    stock: 300
  },
  {
    id: "p-lip-brush",
    slug: "precision-lip-brush",
    brand: "Maison Aurelle",
    name: "Precision — lab mo‘yqalami",
    category: "aksessuar",
    price: 99000,
    description: "Lab chizig‘ini aniq chizish uchun qopqoqli ixcham mo‘yqalam.",
    ingredients: "Sintetik tola, metall korpus.",
    visual: "brush",
    accent: "#2A1C16",
    shades: [],
    styles: ["evening", "glam", "bridal", "office"],
    tags: ["lab", "aniqlik"],
    rating: 4.4,
    reviews: 61,
    stock: 120
  }
];

export const SAMPLE_PRODUCTS: Product[] = [...BASE_PRODUCTS, ...EXTRA_PRODUCTS];

function labToHexLighten(hex: string) {
  // konsiler tonal rangidan biroz ochroq bo'ladi
  const h = hex.replace("#", "");
  const n = parseInt(h, 16);
  const r = Math.min(255, ((n >> 16) & 255) + 10);
  const g = Math.min(255, ((n >> 8) & 255) + 9);
  const b = Math.min(255, (n & 255) + 7);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

export const SAMPLE_PROMOS = [
  { code: "LUXE10", type: "percent" as const, value: 10, minTotal: 0, note: "10% chegirma" },
  { code: "BEAUTY50", type: "fixed" as const, value: 50000, minTotal: 400000, note: "400 000 so‘mdan yuqori xaridga 50 000 so‘m" }
];

export const DELIVERY_METHODS = [
  { id: "courier-tashkent", name: "Kuryer — Toshkent shahri", note: "1 kun ichida", fee: 25000, freeFrom: 500000 },
  { id: "regions", name: "Viloyatlarga yetkazish", note: "2–4 kun", fee: 45000, freeFrom: 900000 },
  { id: "pickup", name: "Do‘kondan olib ketish", note: "Bugunoq tayyor", fee: 0, freeFrom: 0 }
];

export const PAYMENT_METHODS = [
  { id: "cash", name: "Naqd pul — qabul qilganda" },
  { id: "card-on-delivery", name: "Karta orqali — qabul qilganda (terminal)" }
];
