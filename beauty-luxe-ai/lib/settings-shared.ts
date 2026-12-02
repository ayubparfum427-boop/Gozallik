// Do'kon sozlamalari (admin paneldan tahrirlanadi). Bu fayl klient va serverda ishlatiladi — maxfiy ma'lumot yo'q.
import { CATEGORIES, COLLECTIONS, DELIVERY_METHODS, PAYMENT_METHODS } from "./catalog-data";

export type CategoryGroup = "makiyaj" | "parvarish" | "boshqa";
export interface CategoryItem { id: string; name: string; short: string; group: CategoryGroup; active: boolean }
export interface CollectionItem { id: string; name: string; note: string; tone: string; active: boolean }
export interface DeliveryItem { id: string; name: string; note: string; fee: number; freeFrom: number; active: boolean }
export interface PaymentItem { id: string; name: string; active: boolean }
export interface StoreInfo { name: string; phone: string; address: string; hours: string; instagram: string; telegram: string; policy: string }
export interface HeroInfo { eyebrow: string; title: string; subtitle: string; cta: string }

export const HOME_SECTIONS = [
  { id: "lips", name: "Mashhur lab ranglari" },
  { id: "ai", name: "Beauty AI vositalari" },
  { id: "personal", name: "Siz uchun tanlandi (profil bo‘yicha)" },
  { id: "featured", name: "Kosmetika va atirlar (tanlangan)" },
  { id: "skincare", name: "Teri parvarishi" },
  { id: "collections", name: "Kolleksiyalar" },
  { id: "new", name: "Yangi kelganlar" },
  { id: "offers", name: "Maxsus takliflar" },
  { id: "best", name: "Eng ko‘p sotilganlar" },
  { id: "recommended", name: "Tavsiya etamiz" },
  { id: "recent", name: "Yaqinda ko‘rilganlar" },
  { id: "social", name: "Obuna bo‘ling (Instagram, Telegram)" }
] as const;
export type HomeSectionId = (typeof HOME_SECTIONS)[number]["id"];

export interface PublicSettings {
  store: StoreInfo;
  hero: HeroInfo;
  categories: CategoryItem[];
  collections: CollectionItem[];
  delivery: DeliveryItem[];
  payments: PaymentItem[];
  home: { id: HomeSectionId; visible: boolean }[];
  offerText: string;
}

export const DEFAULT_SETTINGS: PublicSettings = {
  store: {
    name: "Beauty Luxe",
    phone: "",
    address: "",
    hours: "Har kuni 10:00 — 21:00",
    instagram: "",
    telegram: "",
    policy: ""
  },
  hero: {
    eyebrow: "Virtual makiyaj studiyasi",
    title: "Rangni o‘z yuzingizda sinab ko‘ring",
    subtitle: "Kamera lablaringizni real vaqtda kuzatadi — tekstura, yaltirash va lab chiziqlari saqlanadi.",
    cta: "Beauty Kamera"
  },
  categories: CATEGORIES.map((c) => ({ id: c.id, name: c.name, short: c.short, group: c.group as CategoryGroup, active: true })),
  collections: COLLECTIONS.map((c) => ({ ...c, active: true })),
  delivery: DELIVERY_METHODS.map((d) => ({ ...d, active: true })),
  payments: PAYMENT_METHODS.map((p) => ({ ...p, active: true })),
  home: HOME_SECTIONS.map((s) => ({ id: s.id, visible: true })),
  offerText: "Promo-kod: LUXE10 — butun xaridga 10%"
};

/** Bazadan kelgan qiymatlarni standart qiymatlar bilan to'ldirish (yangi maydonlar qo'shilsa ham buzilmasin) */
export function mergeSettings(raw: Partial<Record<keyof PublicSettings, unknown>>): PublicSettings {
  const d = DEFAULT_SETTINGS;
  const arr = <T,>(v: unknown, def: T[]) => (Array.isArray(v) && v.length ? (v as T[]) : def);
  const home = arr(raw.home, d.home);
  // yangi qo'shilgan bo'limlar ro'yxat oxiriga
  HOME_SECTIONS.forEach((s) => !home.some((h) => h.id === s.id) && home.push({ id: s.id, visible: true }));
  return {
    store: { ...d.store, ...((raw.store as object) ?? {}) },
    hero: { ...d.hero, ...((raw.hero as object) ?? {}) },
    categories: arr(raw.categories, d.categories),
    collections: arr(raw.collections, d.collections),
    delivery: arr(raw.delivery, d.delivery),
    payments: arr(raw.payments, d.payments),
    home,
    offerText: typeof raw.offerText === "string" ? raw.offerText : d.offerText
  };
}

export const SETTING_KEYS: (keyof PublicSettings)[] = ["store", "hero", "categories", "collections", "delivery", "payments", "home", "offerText"];
