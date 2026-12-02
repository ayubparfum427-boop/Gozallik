import { NextResponse } from "next/server";
import { adminContext } from "@/lib/admin-guard";

export async function GET() {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const { data, error } = await ctx.admin.from("promo_codes").select("*").order("code");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ promos: data ?? [] });
}

export async function PUT(req: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const p = await req.json();
  const code = String(p.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (code.length < 3) return NextResponse.json({ error: "Kod kamida 3 belgi (lotin harflari va raqamlar)" }, { status: 400 });
  if (!["percent", "fixed"].includes(p.type)) return NextResponse.json({ error: "Turi noto‘g‘ri" }, { status: 400 });
  const value = Math.max(1, Number(p.value) || 0);
  if (p.type === "percent" && value > 90) return NextResponse.json({ error: "Foiz 90 dan oshmasin" }, { status: 400 });
  const { error } = await ctx.admin.from("promo_codes").upsert({ code, type: p.type, value, min_total: Math.max(0, Number(p.min_total) || 0), note: String(p.note || "").slice(0, 120), active: p.active !== false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await adminContext();
  if ("error" in ctx) return ctx.error;
  const code = new URL(req.url).searchParams.get("code");
  if (code) await ctx.admin.from("promo_codes").delete().eq("code", code);
  return NextResponse.json({ ok: true });
}
