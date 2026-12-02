import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { SAMPLE_PRODUCTS, SAMPLE_PROMOS } from "./catalog-data";
import { SUPABASE_ANON, SUPABASE_URL, hasSupabase } from "./supabase/env";
import type { Product } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
export function rowToProduct(r: any): Product {
  return {
    id: r.id,
    slug: r.slug,
    brand: r.brand,
    name: r.name,
    category: r.category,
    price: Number(r.price),
    oldPrice: r.old_price ? Number(r.old_price) : undefined,
    description: r.description ?? "",
    ingredients: r.ingredients ?? undefined,
    image: r.image || undefined,
    visual: r.visual,
    accent: r.accent ?? undefined,
    tryOn: r.try_on ?? undefined,
    finish: r.finish ?? undefined,
    coverage: r.coverage ?? undefined,
    shades: r.shades ?? [],
    sizes: r.sizes ?? undefined,
    styles: r.styles ?? [],
    tags: r.tags ?? [],
    collection: r.collection ?? undefined,
    rating: Number(r.rating ?? 0),
    reviews: Number(r.reviews ?? 0),
    stock: Number(r.stock ?? 0),
    isNew: !!r.is_new,
    isBestseller: !!r.is_bestseller,
    featured: !!r.featured,
    active: r.active !== false,
    skinTypes: r.skin_types ?? undefined,
    concerns: r.concerns ?? undefined,
    routine: r.routine ?? undefined,
    volume: r.volume ?? undefined
  };
}

export function productToRow(p: Product, sort = 0) {
  return {
    id: p.id,
    slug: p.slug,
    brand: p.brand,
    name: p.name,
    category: p.category,
    price: p.price,
    old_price: p.oldPrice ?? null,
    description: p.description,
    ingredients: p.ingredients ?? null,
    image: p.image ?? null,
    visual: p.visual,
    accent: p.accent ?? null,
    try_on: p.tryOn ?? null,
    finish: p.finish ?? null,
    coverage: p.coverage ?? null,
    shades: p.shades,
    sizes: p.sizes ?? null,
    styles: p.styles,
    tags: p.tags,
    collection: p.collection ?? null,
    rating: p.rating,
    reviews: p.reviews,
    stock: p.stock,
    is_new: !!p.isNew,
    is_bestseller: !!p.isBestseller,
    featured: !!p.featured,
    active: p.active !== false,
    skin_types: p.skinTypes ?? null,
    concerns: p.concerns ?? null,
    routine: p.routine ?? null,
    volume: p.volume ?? null,
    sort
  };
}

export type CatalogSource = "database" | "sample";

async function loadCatalog(): Promise<{ products: Product[]; source: CatalogSource }> {
  if (hasSupabase()) {
    try {
      const sb = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
      const { data, error } = await sb.from("products").select("*").eq("active", true).order("sort");
      if (!error && data && data.length > 0) return { products: data.map(rowToProduct), source: "database" };
    } catch {
      /* bazaga ulanib bo'lmasa — namuna katalog */
    }
  }
  return { products: SAMPLE_PRODUCTS, source: "sample" };
}

export const getCatalog = unstable_cache(loadCatalog, ["catalog-v1"], { revalidate: 60, tags: ["catalog"] });

export async function getPromo(code: string) {
  const c = code.trim().toUpperCase();
  if (!c) return null;
  if (hasSupabase()) {
    try {
      const sb = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false } });
      const { data } = await sb.from("promo_codes").select("*").eq("code", c).eq("active", true).maybeSingle();
      if (data) return { code: data.code as string, type: data.type as "percent" | "fixed", value: Number(data.value), minTotal: Number(data.min_total ?? 0), note: data.note as string };
    } catch {
      /* ignore */
    }
  }
  return SAMPLE_PROMOS.find((p) => p.code === c) ?? null;
}
