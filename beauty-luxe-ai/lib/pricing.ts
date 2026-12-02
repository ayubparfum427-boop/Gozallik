import { DELIVERY_METHODS } from "./catalog-data";

type Method = { id: string; fee: number; freeFrom: number };
import type { CartLine, Product } from "./types";

export interface Promo {
  code: string;
  type: "percent" | "fixed";
  value: number;
  minTotal: number;
  note?: string;
}

export function unitPrice(p: Product, sizeId?: string): number {
  if (p.sizes && p.sizes.length) {
    const s = p.sizes.find((x) => x.id === sizeId) ?? p.sizes.find((x) => x.price === p.price) ?? p.sizes[0];
    return s.price;
  }
  return p.price;
}

export function promoDiscount(subtotal: number, promo: Promo | null): number {
  if (!promo) return 0;
  if (subtotal < promo.minTotal) return 0;
  if (promo.type === "percent") return Math.round((subtotal * promo.value) / 100 / 100) * 100;
  return Math.min(promo.value, subtotal);
}

export function deliveryFee(methodId: string, afterDiscount: number, methods: Method[] = DELIVERY_METHODS): number {
  const m = methods.find((d) => d.id === methodId);
  if (!m) return 0;
  if (m.freeFrom && afterDiscount >= m.freeFrom) return 0;
  return m.fee;
}

export function computeTotals(lines: CartLine[], byId: Map<string, Product>, promo: Promo | null, methodId?: string, methods?: Method[]) {
  let subtotal = 0;
  const priced = lines
    .map((l) => {
      const p = byId.get(l.productId);
      if (!p) return null;
      const price = unitPrice(p, l.sizeId);
      subtotal += price * l.qty;
      return { line: l, product: p, price };
    })
    .filter(Boolean) as { line: CartLine; product: Product; price: number }[];
  const discount = promoDiscount(subtotal, promo);
  const fee = methodId ? deliveryFee(methodId, subtotal - discount, methods) : 0;
  return { priced, subtotal, discount, deliveryFee: fee, total: subtotal - discount + fee };
}
