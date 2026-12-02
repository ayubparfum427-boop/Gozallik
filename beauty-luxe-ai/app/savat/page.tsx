"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useCatalog, useToast } from "@/components/Providers";
import { Empty, Price, TopBar } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { IMinus, IPlus, ITrash } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { computeTotals, type Promo } from "@/lib/pricing";
import { som } from "@/lib/format";
import { complementsFor, type Complement } from "@/lib/complements";
import { Complements } from "@/components/Complements";

export default function CartPage() {
  const { byId, products } = useCatalog();
  const profile = useStore((x) => x.profile);
  const toast = useToast();
  const s = useStore();
  const [code, setCode] = useState(s.promo);
  const [promo, setPromo] = useState<Promo | null>(null);
  const [promoMsg, setPromoMsg] = useState("");
  const [checking, setChecking] = useState(false);

  const totals = useMemo(() => computeTotals(s.cart, byId, promo), [s.cart, byId, promo]);
  // savatdagi mahsulotlarga mos, hali savatda yo'q mahsulotlar
  const suggestions = useMemo(() => {
    const inCart = new Set(s.cart.map((l) => l.productId));
    // savatda allaqachon bor turdagi mahsulotni (masalan, ikkinchi SPF) taklif qilmaymiz
    const cats = new Set(s.cart.map((l) => byId.get(l.productId)?.category));
    const out: Complement[] = [];
    for (const l of s.cart) {
      const p = byId.get(l.productId);
      if (!p) continue;
      for (const c of complementsFor(p, products, profile, p.shades.find((x) => x.id === l.shadeId), 3)) {
        if (!inCart.has(c.product.id) && !cats.has(c.product.category) && !out.some((o) => o.product.id === c.product.id)) out.push(c);
      }
    }
    return out.slice(0, 4);
  }, [s.cart, byId, products, profile]);

  async function applyPromo() {
    if (!code.trim()) return;
    setChecking(true);
    setPromoMsg("");
    try {
      const r = await fetch("/api/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const j = await r.json();
      if (j.promo) {
        setPromo(j.promo);
        s.setPromo(j.promo.code);
        setPromoMsg(j.promo.note ? `Qo‘llandi: ${j.promo.note}` : "Promo-kod qo‘llandi");
      } else {
        setPromo(null);
        s.setPromo("");
        setPromoMsg("Bunday promo-kod topilmadi");
      }
    } finally {
      setChecking(false);
    }
  }

  if (!s.hydrated) return <TopBar title="Savat" />;

  return (
    <main className="pb-[220px]">
      <TopBar title="Savat" right={<span />} />
      {s.cart.length === 0 ? (
        <Empty title="Savatingiz bo‘sh" text="Sevimli ranglaringizni avval yuzingizda sinab ko‘ring, keyin savatga qo‘shing." action={<Link href="/katalog" className="btn-dark">Katalogga o‘tish</Link>} />
      ) : (
        <div className="space-y-3 px-5 pt-4">
          {totals.priced.map(({ line, product: p, price }) => (
            <div key={line.key} className="card flex gap-3 p-3">
              <Link href={`/mahsulot/${p.slug}`} className="h-[104px] w-[88px] shrink-0 overflow-hidden rounded-2xl bg-cream">
                <ProductVisual product={p} shadeHex={p.shades.find((x) => x.id === line.shadeId)?.hex} className="h-full w-full" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-champagne-deep">{p.brand}</div>
                <div className="line-clamp-2 text-[13.5px] font-medium leading-snug">{p.name}</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {p.shades.length > 1 && (
                    <select value={line.shadeId} onChange={(e) => s.changeLineVariant(line.key, { shadeId: e.target.value })} className="max-w-[150px] rounded-full border border-line bg-white px-2.5 py-1 text-[11.5px] outline-none">
                      {p.shades.map((sh) => (
                        <option key={sh.id} value={sh.id}>{sh.name}</option>
                      ))}
                    </select>
                  )}
                  {p.sizes && p.sizes.length > 1 && (
                    <select value={line.sizeId} onChange={(e) => s.changeLineVariant(line.key, { sizeId: e.target.value })} className="rounded-full border border-line bg-white px-2.5 py-1 text-[11.5px] outline-none">
                      {p.sizes.map((sz) => (
                        <option key={sz.id} value={sz.id}>{sz.label}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <Price value={price * line.qty} size="sm" />
                  <div className="flex items-center rounded-full border border-line">
                    <button className="grid h-8 w-8 place-items-center" onClick={() => s.setQty(line.key, line.qty - 1)} aria-label="Kamaytirish"><IMinus size={14} /></button>
                    <span className="w-5 text-center text-[13px] font-semibold">{line.qty}</span>
                    <button className="grid h-8 w-8 place-items-center" onClick={() => s.setQty(line.key, line.qty + 1)} aria-label="Ko‘paytirish"><IPlus size={14} /></button>
                  </div>
                </div>
                <div className="mt-2 flex gap-4 text-[11.5px] font-semibold text-espresso-muted">
                  <button onClick={() => { s.saveForLater(line.key); toast("Keyinroq uchun saqlandi"); }}>Keyinroqqa saqlash</button>
                  <button onClick={() => s.removeLine(line.key)} className="flex items-center gap-1"><ITrash size={14} /> O‘chirish</button>
                </div>
              </div>
            </div>
          ))}

          {suggestions.length > 0 && <Complements items={suggestions} title="AI maslahati: buni ham qo‘shasizmi?" />}

          <div className="card p-4">
            <div className="label">Promo-kod</div>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Masalan, LUXE10" className="input h-11" />
              <button onClick={applyPromo} disabled={checking} className="btn-ghost h-11 shrink-0">{checking ? "…" : "Qo‘llash"}</button>
            </div>
            {promoMsg && <p className={`mt-2 text-[12px] ${promo ? "text-emerald-700" : "text-red-700"}`}>{promoMsg}</p>}
            {promo && totals.discount === 0 && <p className="mt-1 text-[12px] text-espresso-muted">Chegirma uchun minimal summa: {som(promo.minTotal)}</p>}
          </div>
        </div>
      )}

      {s.later.length > 0 && (
        <section className="mt-8 px-5">
          <h2 className="h-display mb-3 text-[22px]">Keyinroq uchun saqlanganlar</h2>
          <div className="space-y-2">
            {s.later.map((l) => {
              const p = byId.get(l.productId);
              if (!p) return null;
              return (
                <div key={l.key} className="flex items-center gap-3 rounded-2xl bg-white p-2.5">
                  <div className="h-14 w-14 overflow-hidden rounded-xl bg-cream"><ProductVisual product={p} shadeHex={p.shades.find((x) => x.id === l.shadeId)?.hex} className="h-full w-full" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium">{p.name}</div>
                    <div className="text-[11.5px] text-espresso-muted">{p.shades.find((x) => x.id === l.shadeId)?.name}</div>
                  </div>
                  <button className="btn-ghost btn-sm" onClick={() => s.moveToCart(l.key)}>Savatga</button>
                  <button className="p-2 text-espresso-muted" onClick={() => s.removeLater(l.key)} aria-label="O‘chirish"><ITrash size={16} /></button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {s.cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-[520px] rounded-t-[28px] border-t border-line bg-ivory/95 px-5 pb-[calc(16px+var(--safe-bottom))] pt-4 shadow-soft backdrop-blur-xl">
          <div className="space-y-1.5 text-[13.5px]">
            <div className="flex justify-between"><span className="text-espresso-muted">Mahsulotlar</span><span>{som(totals.subtotal)}</span></div>
            {totals.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Chegirma ({promo?.code})</span><span>−{som(totals.discount)}</span></div>}
            <div className="flex justify-between text-[16px] font-semibold"><span>Jami</span><span>{som(totals.subtotal - totals.discount)}</span></div>
            <p className="text-[11px] text-espresso-muted">Yetkazib berish narxi keyingi qadamda hisoblanadi.</p>
          </div>
          <Link href="/rasmiylashtirish" className="btn-dark mt-3 w-full">Rasmiylashtirish</Link>
        </div>
      )}
    </main>
  );
}
