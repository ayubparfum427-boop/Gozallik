import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { adminContext } from "@/lib/admin-guard";
import { productToRow, rowToProduct } from "@/lib/catalog";
import type { Product } from "@/lib/types";

export async function GET() {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const { data, error } = await ctx.admin.from("products").select("*").order("sort");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ products: (data ?? []).map(rowToProduct) });
}

// Yangi mahsulot yoki to'liq yangilash
export async function PUT(req: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const p = (await req.json()) as Product & { sort?: number };
  if (!p.id || !p.slug || !p.name || !p.brand || !p.category || !(p.price > 0)) return NextResponse.json({ error: "Majburiy maydonlar: id, slug, nom, brend, kategoriya, narx" }, { status: 400 });
  const { error } = await ctx.admin.from("products").upsert(productToRow(p, p.sort ?? 999), { onConflict: "id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateTag("catalog");
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id kerak" }, { status: 400 });
  // o'chirish o'rniga yashiramiz — eski buyurtmalar buzilmasligi uchun
  await ctx.admin.from("products").update({ active: false }).eq("id", id);
  revalidateTag("catalog");
  return NextResponse.json({ ok: true });
}
