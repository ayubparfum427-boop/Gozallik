import { NextResponse } from "next/server";
import { adminContext } from "@/lib/admin-guard";

export async function GET() {
  const ctx = await adminContext("operator");
  if ("error" in ctx) return ctx.error;
  const { data, error } = await ctx.admin.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ orders: data ?? [] });
}

export async function PATCH(req: Request) {
  const ctx = await adminContext("operator");
  if ("error" in ctx) return ctx.error;
  const { id, status } = await req.json();
  if (!["yangi", "tasdiqlandi", "yolda", "yetkazildi", "bekor"].includes(status)) return NextResponse.json({ error: "Noto‘g‘ri holat" }, { status: 400 });
  await ctx.admin.from("orders").update({ status }).eq("id", id);
  return NextResponse.json({ ok: true });
}
