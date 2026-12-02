import { NextResponse } from "next/server";
import { getAdminSupabase } from "@/lib/supabase/server";
import { getCatalog } from "@/lib/catalog";

// Do'stlar ovozi uchun so'rovnoma yaratish. Yuz tasviri FAQAT foydalanuvchi aniq rozilik bergan bo'lsa yuklanadi.
export async function POST(req: Request) {
  const admin = getAdminSupabase();
  if (!admin) return NextResponse.json({ error: "Ovoz berish uchun ma’lumotlar bazasi ulanmagan" }, { status: 503 });
  const b = await req.json().catch(() => null);
  if (!b || !Array.isArray(b.options) || b.options.length !== 2) return NextResponse.json({ error: "Ikki variant kerak" }, { status: 400 });
  const { products } = await getCatalog();
  const options = [];
  for (const o of b.options) {
    const p = products.find((x) => x.id === o.productId);
    const s = p?.shades.find((x) => x.id === o.shadeId);
    if (!p || !s) return NextResponse.json({ error: "Rang katalogda topilmadi" }, { status: 400 });
    options.push({ productId: p.id, shadeId: s.id, label: s.name, product: p.name, brand: p.brand, hex: s.hex, slug: p.slug });
  }
  let image_url: string | null = null;
  if (b.consent === true && typeof b.image === "string" && b.image.startsWith("data:image/jpeg;base64,")) {
    const buf = Buffer.from(b.image.split(",")[1], "base64");
    if (buf.length > 900_000) return NextResponse.json({ error: "Rasm juda katta" }, { status: 413 });
    const path = `${crypto.randomUUID()}.jpg`;
    const up = await admin.storage.from("poll-images").upload(path, buf, { contentType: "image/jpeg" });
    if (!up.error) image_url = admin.storage.from("poll-images").getPublicUrl(path).data.publicUrl;
  }
  const owner_token = crypto.randomUUID();
  const { data, error } = await admin
    .from("polls")
    .insert({ title: String(b.title || "Qaysi rang menga ko‘proq yarashadi?").slice(0, 120), options, image_url, owner_token })
    .select("id")
    .single();
  if (error || !data) return NextResponse.json({ error: "So‘rovnomani saqlab bo‘lmadi" }, { status: 500 });
  return NextResponse.json({ id: data.id, ownerToken: owner_token });
}
