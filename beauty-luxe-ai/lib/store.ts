"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { BeautyProfile, CartLine, FavShade, LocalOrder, SavedLook } from "./types";
import { uid } from "./format";
import { track } from "./analytics";

export interface OwnedPoll {
  id: string;
  ownerToken: string;
  title: string;
  createdAt: number;
}

export type FeedbackResult = "liked" | "neutral" | "reaction";
export interface Purchase {
  id: string;
  orderNumber: string;
  productId: string;
  shadeId?: string;
  sizeId?: string;
  boughtAt: number;
  feedback?: { result: FeedbackResult; symptoms?: string[]; at: number };
  /** “farq sezilmadi” bo'lsa — keyinroq yana so'raymiz */
  askAgainAt?: number;
  asked?: number;
}

export interface Consent {
  /** Kamera nima uchun kerakligi tushuntirilgan va foydalanuvchi o'qigan */
  cameraExplained: boolean;
  /** Try-on suratlarini faqat shu qurilmada saqlashga ruxsat */
  saveSnapshots: boolean;
  /** Go'zallik profilini (rasm emas, faqat parametrlar) akkauntga sinxronlash */
  cloudSync: boolean;
}

interface State {
  cart: CartLine[];
  later: CartLine[];
  favorites: string[];
  favShades: FavShade[];
  looks: SavedLook[];
  compare: string[];
  recent: string[];
  profile: BeautyProfile;
  orders: LocalOrder[];
  polls: OwnedPoll[];
  purchases: Purchase[];
  consent: Consent;
  promo: string;
  hydrated: boolean;

  addToCart: (l: Omit<CartLine, "key" | "qty"> & { qty?: number }) => void;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  changeLineVariant: (key: string, patch: { shadeId?: string; sizeId?: string }) => void;
  saveForLater: (key: string) => void;
  moveToCart: (key: string) => void;
  removeLater: (key: string) => void;
  clearCart: () => void;
  setPromo: (c: string) => void;

  toggleFavorite: (id: string) => void;
  toggleFavShade: (productId: string, shadeId: string) => void;
  isFavShade: (productId: string, shadeId: string) => boolean;
  saveLook: (look: Omit<SavedLook, "id" | "createdAt">) => SavedLook;
  removeLook: (id: string) => void;
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  pushRecent: (id: string) => void;
  setProfile: (p: Partial<BeautyProfile>) => void;
  clearProfile: () => void;
  addOrder: (o: LocalOrder) => void;
  addPurchases: (o: LocalOrder, skip: (productId: string) => boolean) => void;
  setFeedback: (id: string, result: FeedbackResult, symptoms?: string[]) => void;
  addPoll: (p: OwnedPoll) => void;
  removePoll: (id: string) => void;
  setConsent: (c: Partial<Consent>) => void;
  mergeRemote: (data: Partial<Pick<State, "favorites" | "favShades" | "looks" | "profile">>) => void;
}

const lineKey = (productId: string, shadeId?: string, sizeId?: string) => `${productId}|${shadeId ?? ""}|${sizeId ?? ""}`;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      cart: [],
      later: [],
      favorites: [],
      favShades: [],
      looks: [],
      compare: [],
      recent: [],
      profile: {},
      orders: [],
      polls: [],
      purchases: [],
      consent: { cameraExplained: false, saveSnapshots: true, cloudSync: false },
      promo: "",
      hydrated: false,

      addToCart: ({ productId, shadeId, sizeId, qty = 1 }) => {
        track("add_to_cart", { productId, shadeId, qty });
        set((s) => {
          const key = lineKey(productId, shadeId, sizeId);
          const ex = s.cart.find((l) => l.key === key);
          if (ex) return { cart: s.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(20, l.qty + qty) } : l)) };
          return { cart: [...s.cart, { key, productId, shadeId, sizeId, qty }] };
        });
      },
      setQty: (key, qty) =>
        set((s) => ({ cart: qty <= 0 ? s.cart.filter((l) => l.key !== key) : s.cart.map((l) => (l.key === key ? { ...l, qty: Math.min(20, qty) } : l)) })),
      removeLine: (key) => set((s) => ({ cart: s.cart.filter((l) => l.key !== key) })),
      changeLineVariant: (key, patch) =>
        set((s) => {
          const line = s.cart.find((l) => l.key === key);
          if (!line) return {};
          const shadeId = patch.shadeId ?? line.shadeId;
          const sizeId = patch.sizeId ?? line.sizeId;
          const nk = lineKey(line.productId, shadeId, sizeId);
          const others = s.cart.filter((l) => l.key !== key);
          const dup = others.find((l) => l.key === nk);
          if (dup) return { cart: others.map((l) => (l.key === nk ? { ...l, qty: Math.min(20, l.qty + line.qty) } : l)) };
          return { cart: s.cart.map((l) => (l.key === key ? { ...l, key: nk, shadeId, sizeId } : l)) };
        }),
      saveForLater: (key) =>
        set((s) => {
          const l = s.cart.find((x) => x.key === key);
          if (!l) return {};
          return { cart: s.cart.filter((x) => x.key !== key), later: [...s.later.filter((x) => x.key !== key), l] };
        }),
      moveToCart: (key) =>
        set((s) => {
          const l = s.later.find((x) => x.key === key);
          if (!l) return {};
          const ex = s.cart.find((x) => x.key === key);
          return {
            later: s.later.filter((x) => x.key !== key),
            cart: ex ? s.cart.map((x) => (x.key === key ? { ...x, qty: x.qty + l.qty } : x)) : [...s.cart, l]
          };
        }),
      removeLater: (key) => set((s) => ({ later: s.later.filter((x) => x.key !== key) })),
      clearCart: () => set({ cart: [], promo: "" }),
      setPromo: (promo) => set({ promo }),

      toggleFavorite: (id) =>
        set((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [id, ...s.favorites] })),
      toggleFavShade: (productId, shadeId) =>
        set((s) => {
          const exists = s.favShades.some((f) => f.productId === productId && f.shadeId === shadeId);
          return {
            favShades: exists
              ? s.favShades.filter((f) => !(f.productId === productId && f.shadeId === shadeId))
              : [{ productId, shadeId, savedAt: Date.now() }, ...s.favShades]
          };
        }),
      isFavShade: (productId, shadeId) => get().favShades.some((f) => f.productId === productId && f.shadeId === shadeId),
      saveLook: (look) => {
        const full: SavedLook = { ...look, id: uid("look_"), createdAt: Date.now() };
        set((s) => ({ looks: [full, ...s.looks] }));
        return full;
      },
      removeLook: (id) => set((s) => ({ looks: s.looks.filter((l) => l.id !== id) })),
      toggleCompare: (id) =>
        set((s) => ({ compare: s.compare.includes(id) ? s.compare.filter((x) => x !== id) : [...s.compare, id].slice(-4) })),
      clearCompare: () => set({ compare: [] }),
      pushRecent: (id) => set((s) => ({ recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 12) })),
      setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      clearProfile: () => set({ profile: {} }),
      addOrder: (o) => set((s) => ({ orders: [o, ...s.orders].slice(0, 50) })),
      addPurchases: (o, skip) =>
        set((s) => ({
          purchases: [
            ...o.items.filter((i) => !skip(i.productId)).map((i) => ({ id: uid("pur_"), orderNumber: o.number, productId: i.productId, shadeId: i.shadeId, sizeId: i.sizeId, boughtAt: o.createdAt })),
            ...s.purchases
          ].slice(0, 100)
        })),
      setFeedback: (id, result, symptoms) =>
        set((s) => ({
          purchases: s.purchases.map((p) =>
            p.id === id
              ? { ...p, feedback: { result, symptoms, at: Date.now() }, asked: (p.asked ?? 0) + 1, askAgainAt: result === "neutral" && !(p.asked ?? 0) ? Date.now() + 14 * 86400000 : undefined }
              : p
          )
        })),
      addPoll: (p) => set((s) => ({ polls: [p, ...s.polls] })),
      removePoll: (id) => set((s) => ({ polls: s.polls.filter((p) => p.id !== id) })),
      setConsent: (c) => set((s) => ({ consent: { ...s.consent, ...c } })),
      mergeRemote: (d) =>
        set((s) => ({
          favorites: Array.from(new Set([...(s.favorites || []), ...(d.favorites || [])])),
          favShades: [...s.favShades, ...(d.favShades || []).filter((r) => !s.favShades.some((f) => f.productId === r.productId && f.shadeId === r.shadeId))],
          looks: [...s.looks, ...(d.looks || []).filter((r) => !s.looks.some((l) => l.id === r.id))],
          profile: { ...(d.profile || {}), ...s.profile }
        }))
    }),
    {
      name: "beauty-luxe-store",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // SSR bilan mos kelishi uchun localStorage'dan o'qish Providers ichida (useEffect) bajariladi
      skipHydration: true,
      partialize: ({ hydrated: _h, ...rest }) => rest as unknown as State,
      onRehydrateStorage: () => () => {
        setTimeout(() => useStore.setState({ hydrated: true }), 0);
      }
    }
  )
);
