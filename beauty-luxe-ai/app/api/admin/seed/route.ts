import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { adminContext } from "@/lib/admin-guard";
import { SAMPLE_PRODUCTS, SAMPLE_PROMOS } from "@/lib/catalog-data";
import { productToRow } from "@/lib/catalog";

// Namuna katalogni bazaga yuklash (mavjud id'lar yangilanadi)
export async function POST() {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const rows = SAMPLE_PRODUCTS.map((p, i) => productToRow(p, i));
  const { error } = await ctx.admin.from("products").upsert(rows, { onConflict: "id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await ctx.admin.from("promo_codes").upsert(SAMPLE_PROMOS.map((p) => ({ code: p.code, type: p.type, value: p.value, min_total: p.minTotal, note: p.note, active: true })), { onConflict: "code" });
  revalidateTag("catalog");
  return NextResponse.json({ ok: true, count: rows.length });
}
