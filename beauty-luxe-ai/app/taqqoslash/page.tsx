"use client";
import Link from "next/link";
import { useState } from "react";
import { useCatalog, useToast } from "@/components/Providers";
import { Empty, Rating, TopBar } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { IBag, ICamera, IClose } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { bestSkinShade, COVERAGE_UZ, FACE_FINISH_UZ, LIP_FINISH_UZ } from "@/lib/match";
import { som } from "@/lib/format";
import { unitPrice } from "@/lib/pricing";
import type { FaceFinish, LipFinish, Product } from "@/lib/types";

export default function ComparePage() {
  const { byId } = useCatalog();
  const ids = useStore((s) => s.compare);
  const toggle = useStore((s) => s.toggleCompare);
  const clear = useStore((s) => s.clearCompare);
  const profile = useStore((s) => s.profile);
  const add = useStore((s) => s.addToCart);
  const hydrated = useStore((s) => s.hydrated);
  const toast = useToast();
  const items = ids.map((i) => byId.get(i)).filter(Boolean) as Product[];
  const [shadeSel, setShadeSel] = useState<Record<string, string>>({});
  const shadeOf = (p: Product) => p.shades.find((s) => s.id === shadeSel[p.id]) ?? (p.tryOn && ["foundation", "bb", "cc", "concealer"].includes(p.tryOn) ? bestSkinShade(p, profile)?.shade : undefined) ?? p.shades[0];

  if (!hydrated) return <TopBar title="Taqqoslash" />;
  if (items.length < 2)
    return (
      <main className="pb-nav">
        <TopBar title="Taqqoslash" />
        <Empty title="Kamida 2 ta mahsulot tanlang" text="Mahsulot sahifasida yoki Beauty Match kartalarida taqqoslash belgisini bosing." action={<Link href="/katalog" className="btn-dark">Katalog</Link>} />
        {items.length === 1 && <p className="text-center text-[12.5px] text-espresso-muted">Hozir tanlangan: {items[0].name}</p>}
      </main>
    );

  const lips = items.filter((p) => p.tryOn === "lip");
  const bases = items.filter((p) => p.tryOn && ["foundation", "bb", "cc"].includes(p.tryOn));
  const finishOf = (p: Product) => (p.finish ? LIP_FINISH_UZ[p.finish as LipFinish] ?? FACE_FINISH_UZ[p.finish as FaceFinish] : "—");
  const rows: [string, (p: Product) => React.ReactNode][] = [
    ["Narx", (p) => <b>{som(unitPrice(p))}</b>],
    ["Reyting", (p) => <Rating value={p.rating} count={p.reviews} />],
    ["Finish", (p) => <span className="capitalize">{finishOf(p)}</span>],
    ["Qoplama", (p) => (p.coverage ? COVERAGE_UZ[p.coverage] : "—")],
    ["Ranglar soni", (p) => p.shades.length || "—"],
    ...(bases.length ? ([["Sizga mos ton", (p: Product) => { const m = bestSkinShade(p, profile); return m ? <span className="text-[11.5px]">{m.shade.name}<br /><span className="text-espresso-muted">{m.confidence}</span></span> : <span className="text-[11px] text-espresso-muted">Profil yo‘q — <Link href="/tahlil" className="underline">tahlil</Link></span>; }]] as [string, (p: Product) => React.ReactNode][]) : []),
    ["Tavsif", (p) => <span className="text-[11.5px] leading-snug text-espresso-soft">{p.description}</span>],
    ["Tarkibi", (p) => <span className="text-[11.5px] leading-snug text-espresso-soft">{p.ingredients ?? "—"}</span>]
  ];

  return (
    <main className="pb-nav">
      <TopBar title="Taqqoslash" right={<button onClick={clear} className="px-2 text-[12px] font-semibold text-espresso-muted">Tozalash</button>} />
      <div className="no-scrollbar overflow-x-auto px-5 pt-4">
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(150px, 1fr))` }}>
          {items.map((p) => {
            const s = shadeOf(p);
            return (
              <div key={p.id} className="relative">
                <button onClick={() => toggle(p.id)} className="absolute right-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-full bg-white/90 shadow" aria-label="Olib tashlash"><IClose size={14} /></button>
                <div className="aspect-[4/5] overflow-hidden rounded-2xl bg-cream"><ProductVisual product={p} shadeHex={s?.hex} className="h-full w-full" /></div>
                <div className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-champagne-deep">{p.brand}</div>
                <Link href={`/mahsulot/${p.slug}`} className="line-clamp-2 min-h-[36px] text-[12.5px] font-medium leading-snug">{p.name}</Link>
                {p.shades.length > 1 && (
                  <select value={s?.id} onChange={(e) => setShadeSel((x) => ({ ...x, [p.id]: e.target.value }))} className="mt-1.5 w-full rounded-full border border-line bg-white px-2 py-1 text-[11px] outline-none">
                    {p.shades.map((sh) => (<option key={sh.id} value={sh.id}>{sh.name}</option>))}
                  </select>
                )}
                <div className="mt-2 flex gap-1.5">
                  {p.tryOn && <Link href={`/kamera?p=${p.slug}${s ? `&s=${s.id}` : ""}`} className="grid h-8 flex-1 place-items-center rounded-full border border-champagne/50 text-[11px] font-semibold"><ICamera size={14} /></Link>}
                  <button onClick={() => { add({ productId: p.id, shadeId: s?.id, sizeId: p.sizes?.[0]?.id }); toast("Savatga qo‘shildi"); }} className="grid h-8 flex-1 place-items-center rounded-full bg-espresso text-ivory" aria-label="Savatga"><IBag size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-5 overflow-hidden rounded-2xl bg-white">
          {rows.map(([label, fn]) => (
            <div key={label} className="border-b border-line/70 px-3 py-3 last:border-0">
              <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-espresso-muted">{label}</div>
              <div className="grid gap-3 text-[12.5px]" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(150px, 1fr))` }}>
                {items.map((p) => (<div key={p.id}>{fn(p)}</div>))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {lips.length >= 2 && (
        <section className="mx-5 mt-5 rounded-3xl bg-espresso p-5 text-ivory">
          <h2 className="h-display text-[24px]">Bir yuzda solishtiring</h2>
          <p className="mt-1 text-[12.5px] text-ivory/70">Kamera ekrani ikkiga bo‘linadi: chapda bir rang, o‘ngda ikkinchisi. Chiziqni surib solishtiring.</p>
          <Link href={`/kamera?p=${lips[0].slug}&s=${shadeOf(lips[0])?.id}&cmp=${lips[1].id}:${shadeOf(lips[1])?.id}`} className="btn-gold mt-4 w-full"><ICamera size={18} /> Kamerada taqqoslash</Link>
        </section>
      )}
    </main>
  );
}
