"use client";
import Link from "next/link";
import { useState } from "react";
import { useCatalog, useSettings, useToast } from "@/components/Providers";
import { TopBar } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { IBag, IGift, ITrash } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { STYLES } from "@/lib/catalog-data";
import { buildBeautyBox, type BoxOptions, type Rec } from "@/lib/match";
import { som } from "@/lib/format";
import { unitPrice } from "@/lib/pricing";
import type { CategoryId, StyleId } from "@/lib/types";
import { track } from "@/lib/analytics";

const OCCASIONS = [
  { id: "kundalik", name: "Har kuni" },
  { id: "ish", name: "Ish / ofis" },
  { id: "kechki", name: "Kechki tadbir" },
  { id: "toy", name: "To‘y" },
  { id: "sovga", name: "Sovg‘a" }
];

interface BoxItem {
  cat: CategoryId;
  rec: Rec;
  alternatives: Rec[];
}

export default function BeautyBoxPage() {
  const { products, brands } = useCatalog();
  const CATEGORIES = useSettings().categories.filter((c) => c.active);
  const profile = useStore((s) => s.profile);
  const add = useStore((s) => s.addToCart);
  const toast = useToast();
  const [o, setO] = useState<BoxOptions>({ budget: 1000000, style: (profile.style as StyleId) ?? "natural", categories: ["lab", "foundation", "rumyana", "tush"], brands: [], occasion: "kundalik", allowOver: false });
  const [items, setItems] = useState<BoxItem[] | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const price = (r: Rec) => unitPrice(r.product, r.product.sizes?.[0]?.id);
  const total = items?.reduce((s, i) => s + price(i.rec), 0) ?? 0;
  const over = total > o.budget;

  function build() {
    const res = buildBeautyBox(products, o, profile);
    setItems(res.items);
    setNotes(res.notes);
    track("box_built", { budget: o.budget, items: res.items.length, total: res.total });
  }
  function replace(idx: number, recIdx: number) {
    if (!items) return;
    const next = items.map((it, i) => (i === idx ? { ...it, rec: it.alternatives[recIdx] } : it));
    const t = next.reduce((s, i) => s + price(i.rec), 0);
    if (t > o.budget && !o.allowOver) {
      toast("Bu almashtirish byudjetdan oshiradi");
      return;
    }
    setItems(next);
  }

  return (
    <main className="pb-nav">
      <TopBar title="Beauty Box" />
      <section className="px-5 pt-5">
        <div className="eyebrow">Shaxsiy to‘plam</div>
        <h1 className="h-display mt-2 text-[32px]">Byudjetingizga mos go‘zallik qutisi</h1>
        <div className="card mt-5 space-y-5 p-4">
          <div>
            <div className="label">Byudjet: <span className="text-espresso">{som(o.budget)}</span></div>
            <input type="range" min={200000} max={4000000} step={50000} value={o.budget} onChange={(e) => setO({ ...o, budget: Number(e.target.value) })} className="range range-light w-full" />
          </div>
          <div>
            <div className="label">Uslub</div>
            <div className="flex flex-wrap gap-2">{STYLES.map((s) => (<button key={s.id} onClick={() => setO({ ...o, style: s.id as StyleId })} className={`chip ${o.style === s.id ? "chip-active" : ""}`}>{s.name}</button>))}</div>
          </div>
          <div>
            <div className="label">Kategoriyalar</div>
            <div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => (<button key={c.id} onClick={() => setO({ ...o, categories: o.categories.includes(c.id as CategoryId) ? o.categories.filter((x) => x !== c.id) : [...o.categories, c.id as CategoryId] })} className={`chip ${o.categories.includes(c.id as CategoryId) ? "chip-active" : ""}`}>{c.short}</button>))}</div>
          </div>
          <div>
            <div className="label">Brendlar (ixtiyoriy)</div>
            <div className="flex flex-wrap gap-2">{brands.map((b) => (<button key={b} onClick={() => setO({ ...o, brands: o.brands.includes(b) ? o.brands.filter((x) => x !== b) : [...o.brands, b] })} className={`chip ${o.brands.includes(b) ? "chip-active" : ""}`}>{b}</button>))}</div>
          </div>
          <div>
            <div className="label">Qaysi tadbir uchun?</div>
            <div className="flex flex-wrap gap-2">{OCCASIONS.map((x) => (<button key={x.id} onClick={() => setO({ ...o, occasion: x.id })} className={`chip ${o.occasion === x.id ? "chip-active" : ""}`}>{x.name}</button>))}</div>
          </div>
          <label className="flex items-center justify-between rounded-2xl bg-ivory p-3 text-[13px]">
            <span>Byudjetdan oshishiga ruxsat beraman</span>
            <input type="checkbox" checked={o.allowOver} onChange={(e) => setO({ ...o, allowOver: e.target.checked })} className="h-5 w-5 accent-[#B8955A]" />
          </label>
          <button disabled={o.categories.length === 0} onClick={build} className="btn-dark w-full"><IGift size={18} /> Qutini yig‘ish</button>
        </div>
      </section>

      {items && (
        <section className="mt-8 px-5">
          <div className="card p-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-[12px] text-espresso-muted">Jami</div>
                <div className="text-[22px] font-semibold">{som(total)}</div>
              </div>
              <div className={`text-right text-[12px] ${over ? "text-red-700" : "text-emerald-700"}`}>{over ? `Byudjetdan ${som(total - o.budget)} ortiq` : `Qoldiq: ${som(o.budget - total)}`}</div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-beige">
              <div className={`h-full rounded-full ${over ? "bg-red-400" : "bg-champagne"}`} style={{ width: `${Math.min(100, (total / o.budget) * 100)}%` }} />
            </div>
            {notes.map((n) => (<p key={n} className="mt-2 text-[12px] text-espresso-muted">{n}</p>))}
          </div>
          <div className="mt-3 space-y-3">
            {items.map((it, idx) => (
              <div key={it.cat} className="card p-3">
                <div className="flex items-center gap-3">
                  <Link href={`/mahsulot/${it.rec.product.slug}`} className="h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-cream"><ProductVisual product={it.rec.product} shadeHex={it.rec.shade?.hex} className="h-full w-full" /></Link>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-champagne-deep">{CATEGORIES.find((c) => c.id === it.cat)?.short}</div>
                    <div className="truncate text-[13px] font-medium">{it.rec.product.name}</div>
                    <div className="truncate text-[11.5px] text-espresso-muted">{it.rec.shade ? `${it.rec.shade.name} · ` : ""}{it.rec.reasons[0]}</div>
                  </div>
                  <div className="text-[12.5px] font-semibold">{som(price(it.rec))}</div>
                </div>
                <div className="mt-2.5 flex gap-2">
                  {it.alternatives.length > 1 && (
                    <select value={it.alternatives.findIndex((a) => a.product.id === it.rec.product.id)} onChange={(e) => replace(idx, Number(e.target.value))} className="h-9 w-0 min-w-0 flex-1 rounded-full border border-line bg-white px-3 text-[12px] outline-none">
                      {it.alternatives.map((a, i) => (<option key={a.product.id} value={i}>Almashtirish: {a.product.name.split(" — ")[0]} · {som(price(a))}</option>))}
                    </select>
                  )}
                  <button onClick={() => setItems(items.filter((_, i) => i !== idx))} className="flex h-9 items-center gap-1 rounded-full border border-line px-3 text-[12px]"><ITrash size={14} /> Olib tashlash</button>
                </div>
              </div>
            ))}
          </div>
          {items.length > 0 && (
            <button onClick={() => { items.forEach((i) => add({ productId: i.rec.product.id, shadeId: i.rec.shade?.id, sizeId: i.rec.product.sizes?.[0]?.id })); toast(`${items.length} ta mahsulot savatga qo‘shildi`, { label: "Savat", href: "/savat" }); }} className="btn-gold mt-5 w-full"><IBag size={18} /> Qutini savatga qo‘shish · {som(total)}</button>
          )}
        </section>
      )}
    </main>
  );
}
