export type CategoryId =
  | "lab"
  | "tonal-krem"
  | "foundation"
  | "konsiler"
  | "rumyana"
  | "pudra"
  | "soya"
  | "tush"
  | "yuz-krem"
  | "parvarish"
  | "tozalash"
  | "tonik"
  | "serum"
  | "spf"
  | "niqob"
  | "koz-krem"
  | "praymer"
  | "qosh"
  | "layner"
  | "lab-qalam"
  | "fiksator"
  | "tana"
  | "atir"
  | "aksessuar";

/** Parvarish tartibidagi qadam */
export type RoutineStep = "remove" | "cleanse" | "exfoliate" | "tone" | "serum" | "eye" | "moisturize" | "spf" | "mask";
export type RoutineTime = "am" | "pm" | "both" | "weekly";

export type Undertone = "warm" | "cool" | "neutral" | "olive";
export type LipFinish = "matte" | "satin" | "gloss" | "sheer";
export type FaceFinish = "natural" | "matte" | "dewy" | "satin";
export type Coverage = "sheer" | "light" | "medium" | "full";
export type StyleId = "natural" | "softglam" | "evening" | "bridal" | "nude" | "glam" | "office";

/** Virtual try-on qaysi qatlamga tegishli */
export type TryOnKind =
  | "lip"
  | "foundation"
  | "bb"
  | "cc"
  | "concealer"
  | "blush"
  | "bronzer"
  | "highlighter"
  | "powder";

export type LipFamily = "nude" | "pink" | "rose" | "mauve" | "coral" | "red" | "berry" | "plum" | "brown";

export interface Shade {
  id: string;
  name: string;
  hex: string;
  undertone?: Undertone;
  /** 1 (juda och) … 10 (juda to'q) — tonal mahsulotlar uchun */
  depth?: number;
  family?: LipFamily;
  stock?: number;
}

export interface SizeOption {
  id: string;
  label: string;
  price: number;
}

export type VisualKind =
  | "lipstick"
  | "lipgloss"
  | "foundation"
  | "tube"
  | "concealer"
  | "compact"
  | "palette"
  | "mascara"
  | "perfume"
  | "jar"
  | "serum"
  | "brush"
  | "sponge"
  | "pencil"
  | "spray";

export interface Product {
  id: string;
  slug: string;
  brand: string;
  name: string;
  category: CategoryId;
  price: number;
  oldPrice?: number;
  description: string;
  ingredients?: string;
  /** Mahsulot rasmi (admin yuklaydi). Bo'lmasa chiroyli vektor render ko'rsatiladi */
  image?: string;
  visual: VisualKind;
  accent?: string;
  tryOn?: TryOnKind;
  finish?: LipFinish | FaceFinish;
  coverage?: Coverage;
  shades: Shade[];
  sizes?: SizeOption[];
  styles: StyleId[];
  tags: string[];
  collection?: string;
  rating: number;
  reviews: number;
  stock: number;
  isNew?: boolean;
  isBestseller?: boolean;
  featured?: boolean;
  active?: boolean;
  /** Teri turi (parvarish) */
  skinTypes?: string[];
  /** Qaysi kosmetik muammolarga qaratilgan */
  concerns?: string[];
  /** Parvarish tartibidagi o'rni */
  routine?: { step: RoutineStep; time: RoutineTime };
  volume?: string;
}

export interface CartLine {
  key: string;
  productId: string;
  shadeId?: string;
  sizeId?: string;
  qty: number;
}

export interface LipLayer {
  hex: string;
  finish: LipFinish;
  intensity: number;
  productId?: string;
  shadeId?: string;
}
export interface FaceLayer {
  hex: string;
  coverage: number;
  finish: FaceFinish;
  intensity: number;
  productId?: string;
  shadeId?: string;
}
export interface TintLayer {
  hex: string;
  intensity: number;
  productId?: string;
  shadeId?: string;
}

export interface TryOnLayers {
  lip?: LipLayer;
  foundation?: FaceLayer;
  concealer?: FaceLayer;
  blush?: TintLayer;
  bronzer?: TintLayer;
  highlighter?: TintLayer;
  powder?: { intensity: number; productId?: string; shadeId?: string; hex?: string };
}

export interface SavedLook {
  id: string;
  name: string;
  style?: StyleId;
  layers: TryOnLayers;
  items: { productId: string; shadeId?: string }[];
  snapshotId?: string;
  createdAt: number;
}

export interface FavShade {
  productId: string;
  shadeId: string;
  savedAt: number;
}

export interface SkinAnalysis {
  lab: [number, number, number];
  hex: string;
  ita: number;
  toneRange: string;
  depth: number;
  undertone: Undertone;
  undertoneConfidence: "past" | "o‘rtacha" | "yuqori";
  variation: number;
  warnings: string[];
  createdAt: number;
}

export interface BeautyProfile {
  style?: StyleId;
  undertone?: Undertone;
  depth?: number;
  lipFinish?: LipFinish;
  faceFinish?: FaceFinish;
  coverage?: Coverage;
  budget?: number;
  brands?: string[];
  skinType?: string;
  concerns?: string[];
  analysis?: SkinAnalysis;
  /** “Menga to'g'ri kelmaydi” — sezgirlik id'lari (lib/sensitivity.ts) */
  sensitivities?: string[];
  /** Mijozga noqulaylik bergan mahsulotlar — qayta tavsiya qilinmaydi */
  avoidProducts?: string[];
}

export interface LocalOrder {
  id: string;
  number: string;
  createdAt: number;
  total: number;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  status: string;
  items: { productId: string; shadeId?: string; sizeId?: string; qty: number; price: number; name: string }[];
  customer: { name: string; phone: string; city: string; address: string };
  delivery: string;
  payment: string;
  demo?: boolean;
}
