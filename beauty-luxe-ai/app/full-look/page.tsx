"use client";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCatalog, useToast } from "@/components/Providers";
import { TopBar } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { IBag, ICamera, IHeart } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { STYLES } from "@/lib/catalog-data";
import { buildFullLook } from "@/lib/match";
import { som } from "@/lib/format";
import { unitPrice } from "@/lib/pricing";
import type { StyleId } from "@/lib/types";
import { track } from "@/lib/analytics";

const STYLE_TONES: Record<StyleId, [string, string]> = {
  natural: ["#F3E1D3", "#D9A58E"],
  softglam: ["#F1D3CF", "#B9787F"],
  evening: ["#5A2630", "#1E1411"],
  bridal: ["#FBF3EE", "#E6C9BF"],
  nude: ["#EAD3C2", "#B98767"],
  glam: ["#7A1F2B", "#2A1C16"],
  office: ["#E8DDD3", "#9C8170"]
};
const STYLE_NOTES: Record<StyleId, string> = {
  natural: "Yengil qoplama, shaffof lab, yangi yuz",
  softglam: "Nurli teri, atirgul-mauve lablar",
  evening: "Mat teri, smoky ko‘z, chuqur lablar",
  bridal: "Bardoshli, fotosuratga mos, nafis",
  nude: "Teri toniga yaqin, monoxrom ohanglar",
  glam: "To‘liq qoplama, yorqin lab va nur",
  office: "Tartibli, mat, sokin ohanglar"
};

function FullLookInner() {
  const sp = useSearchParams();
  const { products } = useCatalog();
  const profile = useStore((s) => s.profile);
  const add = useStore((s) => s.addToCart);
  const saveLook = useStore((s) => s.saveLook);
  const toast = useToast();
  const [style, setStyle] = useState<StyleId | null>((sp.get("style") as StyleId) ?? null);
  const look = useMemo(() => (style ? buildFullLook(products, style, profile) : null), [style, products, profile]);
  const total = look?.slots.reduce((s, x) => s + unitPrice(x.product, x.product.sizes?.[0]?.id), 0) ?? 0;

  return (
    <main className="pb-nav">
      <TopBar title="Full Look" />
      <section className="px-5 pt-5">
        <div className="eyebrow">AI obraz konstruktori</div>
        <h1 className="h-display mt-2 text-[32px]">Bir bosishda to‘liq obraz</h1>
        <p className="mt-2 text-[13px] text-espresso-muted">Uslubni tanlang — AI katalogdagi mahsulotlardan uyg‘un to‘plam yig‘adi{profile.analysis || profile.depth ? " va teri toningizni hisobga oladi" : ""}.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {STYLES.map((s) => {
            const [a, b] = STYLE_TONES[s.id as StyleId];
            const dark = ["evening", "glam"].includes(s.id);
            return (
              <button key={s.id} onClick={() => { setStyle(s.id as StyleId); track("look_built", { style: s.id }); }} className={`relative h-[118px] overflow-hidden rounded-[22px] p-4 text-left transition ${style === s.id ? "ring-2 ring-espresso ring-offset-2 ring-offset-ivory" : ""}`} style={{ background: `linear-gradient(150deg, ${a}, ${b})` }}>
                <div className={`font-serif text-[21px] font-semibold leading-tight ${dark ? "text-ivory" : "text-espresso"}`}>{s.name}</div>
                <div className={`mt-1 text-[11px] leading-snug ${dark ? "text-ivory/75" : "text-espresso-soft"}`}>{STYLE_NOTES[s.id as StyleId]}</div>
              </button>
            );
          })}
        </div>
      </section>

      {look && style && (
        <section className="mt-8 px-5">
          <div className="flex items-end justify-between">
            <h2 className="h-display text-[26px]">Obraz tarkibi</h2>
            <span className="text-[13px] font-semibold">{som(total)}</span>
          </div>
          <div className="mt-3 space-y-2.5">
            {look.slots.map((s) => (
              <Link key={s.label + s.product.id} href={`/mahsulot/${s.product.slug}`} className="card flex items-center gap-3 p-3">
                <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-cream"><ProductVisual product={s.product} shadeHex={s.shade?.hex} className="h-full w-full" /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-champagne-deep">{s.label}</div>
                  <div className="truncate text-[13px] font-medium">{s.product.name}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-espresso-muted">
                    {s.shade?.hex && <span className="h-3 w-3 rounded-full" style={{ background: s.shade.hex }} />}
                    <span className="truncate">{s.shade ? `${s.shade.name} · ` : ""}{s.reasons[0]}</span>
                  </div>
                </div>
                <div className="shrink-0 text-[12.5px] font-semibold">{som(unitPrice(s.product))}</div>
              </Link>
            ))}
          </div>
          <p className="mt-3 text-[11.5px] text-espresso-muted">Kamerada lab, tonal, konsiler, rumyana, bronzer, xaylayter va pudra ko‘rsatiladi. Ko‘z soyasi va tush virtual ko‘rsatilmaydi.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Link href={`/kamera?style=${style}`} className="btn-gold"><ICamera size={18} /> Yuzimda ko‘rish</Link>
            <button onClick={() => { look.slots.forEach((s) => add({ productId: s.product.id, shadeId: s.shade?.id, sizeId: s.product.sizes?.[0]?.id })); toast(`${look.slots.length} ta mahsulot savatga qo‘shildi`, { label: "Savat", href: "/savat" }); }} className="btn-dark"><IBag size={18} /> To‘plamni savatga</button>
          </div>
          <button onClick={() => { saveLook({ name: `${STYLES.find((x) => x.id === style)?.name} obraz`, style, layers: look.layers, items: look.slots.map((s) => ({ productId: s.product.id, shadeId: s.shade?.id })) }); toast("Obraz garderobga saqlandi", { label: "Ko‘rish", href: "/sevimlilar?tab=looks" }); }} className="btn-ghost mt-2 w-full"><IHeart size={18} /> Obrazni saqlash</button>
        </section>
      )}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <FullLookInner />
    </Suspense>
  );
}
