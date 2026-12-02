import { NextResponse } from "next/server";
import { getCatalog, getPromo } from "@/lib/catalog";
import { computeTotals } from "@/lib/pricing";
import { DELIVERY_METHODS, PAYMENT_METHODS } from "@/lib/catalog-data";
import { getAdminSupabase, getCurrentUser } from "@/lib/supabase/server";
import type { CartLine, LocalOrder } from "@/lib/types";
import { notifyOrder } from "@/lib/telegram";

interface Body {
  items: { productId: string; shadeId?: string; sizeId?: string; qty: number }[];
  promo?: string;
  customer: { name: string; phone: string; city: string; address: string; note?: string };
  delivery: string;
  payment: string;
}

export async function POST(req: Request) {
  let b: Body;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Noto‘g‘ri so‘rov" }, { status: 400 });
  }
  if (!Array.isArray(b.items) || b.items.length === 0 || b.items.length > 50) return NextResponse.json({ error: "Savat bo‘sh" }, { status: 400 });
  if (!DELIVERY_METHODS.some((d) => d.id === b.delivery) || !PAYMENT_METHODS.some((p) => p.id === b.payment))
    return NextResponse.json({ error: "Yetkazish yoki to‘lov usuli noto‘g‘ri" }, { status: 400 });
  const phone = String(b.customer?.phone ?? "").replace(/\D/g, "");
  if (String(b.customer?.name ?? "").trim().length < 2 || phone.length !== 12) return NextResponse.json({ error: "Ism yoki telefon noto‘g‘ri" }, { status: 400 });

  // Narxlar va mavjudlik faqat katalogdan (bazadan) olinadi — mijozdan kelgan narxga ishonilmaydi
  const { products } = await getCatalog();
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines: CartLine[] = [];
  for (const it of b.items) {
    const p = byId.get(it.productId);
    if (!p) return NextResponse.json({ error: "Mahsulot katalogda topilmadi" }, { status: 409 });
    const qty = Math.max(1, Math.min(20, Math.floor(Number(it.qty) || 1)));
    if (it.shadeId) {
      const sh = p.shades.find((s) => s.id === it.shadeId);
      if (!sh) return NextResponse.json({ error: `${p.name}: rang topilmadi` }, { status: 409 });
      if ((sh.stock ?? p.stock) < qty) return NextResponse.json({ error: `${p.name} (${sh.name}) omborda yetarli emas` }, { status: 409 });
    } else if (p.stock < qty) return NextResponse.json({ error: `${p.name} omborda yetarli emas` }, { status: 409 });
    if (it.sizeId && !p.sizes?.some((s) => s.id === it.sizeId)) return NextResponse.json({ error: `${p.name}: hajm topilmadi` }, { status: 409 });
    lines.push({ key: `${p.id}|${it.shadeId ?? ""}|${it.sizeId ?? ""}`, productId: p.id, shadeId: it.shadeId, sizeId: it.sizeId, qty });
  }
  const promo = b.promo ? await getPromo(b.promo) : null;
  const t = computeTotals(lines, byId, promo, b.delivery);
  const now = new Date();
  const number = `BL-${now.toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
  const items = t.priced.map(({ line, product, price }) => {
    const sh = product.shades.find((s) => s.id === line.shadeId);
    const sz = product.sizes?.find((s) => s.id === line.sizeId);
    return {
      productId: product.id,
      shadeId: line.shadeId,
      sizeId: line.sizeId,
      qty: line.qty,
      price,
      name: `${product.name}${sh ? ` · ${sh.name}` : ""}${sz ? ` · ${sz.label}` : ""}`
    };
  });
  const customer = { name: b.customer.name.trim().slice(0, 80), phone: `+${phone}`, city: String(b.customer.city || "").slice(0, 60), address: String(b.customer.address || "").slice(0, 200) };

  const admin = getAdminSupabase();
  if (!admin) {
    // Baza ulanmagan — demo rejim (buyurtma faqat mijoz qurilmasida saqlanadi)
    const order: LocalOrder = { id: `local-${Date.now().toString(36)}`, number, createdAt: now.getTime(), total: t.total, subtotal: t.subtotal, discount: t.discount, deliveryFee: t.deliveryFee, status: "yangi", items, customer, delivery: b.delivery, payment: b.payment, demo: true };
    await notifyOrder(order, b.customer.note);
    return NextResponse.json({ order });
  }

  const user = await getCurrentUser();
  const { data, error } = await admin
    .from("orders")
    .insert({
      number,
      user_id: user?.id ?? null,
      customer,
      note: String(b.customer.note || "").slice(0, 300),
      delivery: b.delivery,
      payment: b.payment,
      subtotal: t.subtotal,
      discount: t.discount,
      delivery_fee: t.deliveryFee,
      total: t.total,
      promo: promo?.code ?? null,
      status: "yangi"
    })
    .select("id, created_at")
    .single();
  if (error || !data) return NextResponse.json({ error: "Buyurtmani saqlab bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring." }, { status: 500 });
  await admin.from("order_items").insert(items.map((i) => ({ order_id: data.id, product_id: i.productId, shade_id: i.shadeId ?? null, size_id: i.sizeId ?? null, name: i.name, qty: i.qty, price: i.price })));

  const order: LocalOrder = { id: data.id, number, createdAt: new Date(data.created_at).getTime(), total: t.total, subtotal: t.subtotal, discount: t.discount, deliveryFee: t.deliveryFee, status: "yangi", items, customer, delivery: b.delivery, payment: b.payment };
  await notifyOrder(order, b.customer.note);
  return NextResponse.json({ order });
}
