"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCatalog, useSettings, useToast } from "@/components/Providers";
import { ProductCard, Price, Rating, TopBar } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { IBag, ICamera, ICompare, IHeart, IMinus, IPlus, ISpark } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { COVERAGE_UZ, FACE_FINISH_UZ, LIP_FINISH_UZ, bestSkinShade, lipstickMatches } from "@/lib/match";
import { unitPrice } from "@/lib/pricing";
import { som } from "@/lib/format";
import { complementsFor } from "@/lib/complements";
import { Complements } from "@/components/Complements";
import { conflicts } from "@/lib/sensitivity";
import type { FaceFinish, LipFinish } from "@/lib/types";

export default function ProductView({ id }: { id: string }) {
  const { byId, products } = useCatalog();
  const settings = useSettings();
  const CATEGORIES = settings.categories;
  const p = byId.get(id)!;
  const toast = useToast();
  const [shadeId, setShadeId] = useState(p.shades[0]?.id);
  const [sizeId, setSizeId] = useState(p.sizes?.find((s) => s.price === p.price)?.id ?? p.sizes?.[0]?.id);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState<"about" | "ingredients">("about");
  const add = useStore((s) => s.addToCart);
  const fav = useStore((s) => s.favorites.includes(p.id));
  const toggleFav = useStore((s) => s.toggleFavorite);
  const favShades = useStore((s) => s.favShades);
  const toggleFavShade = useStore((s) => s.toggleFavShade);
  const inCompare = useStore((s) => s.compare.includes(p.id));
  const toggleCompare = useStore((s) => s.toggleCompare);
  const pushRecent = useStore((s) => s.pushRecent);
  const profile = useStore((s) => s.profile);

  useEffect(() => pushRecent(p.id), [p.id, pushRecent]);

  const shade = p.shades.find((s) => s.id === shadeId);
  const price = unitPrice(p, sizeId);
  const isFavShade = !!shade && favShades.some((f) => f.productId === p.id && f.shadeId === shade.id);
  const catName = CATEGORIES.find((c) => c.id === p.category)?.name;
  const related = products.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 6);

  const advice = useMemo(() => {
    if (!(profile.analysis || profile.depth || profile.undertone || profile.style)) return null;
    if (p.tryOn === "lip") {
      const top = lipstickMatches([p], profile, { limit: 2 });
      if (!top.length) return null;
      return { title: "Profilingiz bo‘yicha", lines: top.map((r) => `${r.shade?.name}: ${r.reasons.slice(0, 2).join(", ").toLowerCase()}`), shadeId: top[0].shade?.id };
    }
    if (p.tryOn && ["foundation", "bb", "cc", "concealer"].includes(p.tryOn)) {
      const m = bestSkinShade(p, profile);
      if (!m) return null;
      return { title: "Taxminiy ton tavsiyasi", lines: [`${m.shade.name} — ${m.confidence.toLowerCase()}`], shadeId: m.shade.id };
    }
    return null;
  }, [p, profile]);

  const warn = useMemo(() => conflicts(p, profile.sensitivities), [p, profile.sensitivities]);
  const avoided = !!profile.avoidProducts?.includes(p.id);
  const complements = useMemo(() => complementsFor(p, products, profile, shade), [p, products, profile, shade]);
  const finishLabel = p.finish ? (LIP_FINISH_UZ[p.finish as LipFinish] ?? FACE_FINISH_UZ[p.finish as FaceFinish]) : null;
  const shadeStock = shade?.stock ?? p.stock;

  return (
    <main className="pb-[150px]">
      <TopBar title={catName} />
      <div className="relative mx-5 mt-2 aspect-square overflow-hidden rounded-[30px] bg-cream shadow-card">
        <ProductVisual product={p} shadeHex={shade?.hex} className="h-full w-full" />
        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <button onClick={() => { toggleFav(p.id); toast(fav ? "Sevimlilardan olindi" : "Sevimlilarga qo‘shildi"); }} className="grid h-11 w-11 place-items-center rounded-full bg-white/90 shadow" aria-label="Sevimli">
            <IHeart filled={fav} className={fav ? "text-blush-deep" : ""} />
          </button>
          <button onClick={() => { toggleCompare(p.id); toast(inCompare ? "Taqqoslashdan olindi" : "Taqqoslashga qo‘shildi", inCompare ? undefined : { label: "Ko‘rish", href: "/taqqoslash" }); }} className={`grid h-11 w-11 place-items-center rounded-full shadow ${inCompare ? "bg-espresso text-ivory" : "bg-white/90"}`} aria-label="Taqqoslash">
            <ICompare />
          </button>
        </div>
        {p.tryOn && (
          <Link href={`/kamera?p=${p.slug}${shade ? `&s=${shade.id}` : ""}`} className="btn-gold absolute bottom-4 left-1/2 h-11 -translate-x-1/2 whitespace-nowrap px-5 text-[13.5px]">
            <ICamera size={18} /> Yuzimda sinab ko‘rish
          </Link>
        )}
      </div>

      <section className="px-5 pt-6">
        {(warn.length > 0 || avoided) && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-[12.5px] leading-relaxed text-red-900">
            <b>Diqqat:</b> {avoided ? "siz bu mahsulotdan noqulaylik bo‘lganini belgilagansiz." : `tarkibida siz “to‘g‘ri kelmaydi” deb belgilagan narsa bor — ${warn.join(", ")}.`} Boshqa muqobilni tanlash tavsiya etiladi.
          </div>
        )}
        <div className="eyebrow">{p.brand}</div>
        <h1 className="h-display mt-2 text-[31px]">{p.name}</h1>
        <div className="mt-3 flex items-center gap-3">
          <Rating value={p.rating} count={p.reviews} />
          {p.volume && <span className="text-[12px] text-espresso-muted">· {p.volume}</span>}
        </div>
        <div className="mt-4">
          <Price value={price} old={p.sizes ? undefined : p.oldPrice} size="lg" />
        </div>

        {p.shades.length > 0 && p.shades[0].hex && (
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-semibold">
                Rang: <span className="font-normal text-espresso-muted">{shade?.name}</span>
              </span>
              {shade && (
                <button onClick={() => { toggleFavShade(p.id, shade.id); toast(isFavShade ? "Rang olib tashlandi" : "Rang saqlandi — Sevimlilar"); }} className="flex items-center gap-1 text-[12px] font-semibold text-espresso-muted">
                  <IHeart size={16} filled={isFavShade} className={isFavShade ? "text-blush-deep" : ""} /> {isFavShade ? "Saqlangan" : "Rangni saqlash"}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5">
              {p.shades.map((s) => (
                <button key={s.id} onClick={() => setShadeId(s.id)} title={s.name} className={`relative h-11 w-11 rounded-full transition ${s.id === shadeId ? "ring-2 ring-espresso ring-offset-2 ring-offset-ivory" : "ring-1 ring-black/10"} ${(s.stock ?? 1) <= 0 ? "opacity-40" : ""}`} style={{ background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,.4), transparent 45%), ${s.hex}` }}>
                  {advice?.shadeId === s.id && <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-champagne text-[8px] text-white">★</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {p.sizes && p.sizes.length > 0 && (
          <div className="mt-6">
            <div className="mb-3 text-[13px] font-semibold">Hajm</div>
            <div className="flex gap-2">
              {p.sizes.map((s) => (
                <button key={s.id} onClick={() => setSizeId(s.id)} className={`flex flex-col items-start rounded-2xl border px-4 py-2.5 ${s.id === sizeId ? "border-espresso bg-espresso text-ivory" : "border-line bg-white"}`}>
                  <span className="text-[14px] font-semibold">{s.label}</span>
                  <span className={`text-[11.5px] ${s.id === sizeId ? "text-ivory/70" : "text-espresso-muted"}`}>{(s.price / 1000).toLocaleString("ru-RU")} ming</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {p.routine && (
          <p className="mt-4 rounded-2xl bg-cream p-3 text-[12px] leading-relaxed text-espresso-soft">
            {p.sizes?.some((s) => s.id === "mini") ? "Birinchi marta olayotgan bo‘lsangiz, avval probnikni sinab ko‘ring. " : ""}Ishlatishdan oldin 48 soat quloq orqasida ozgina surib sinang; qizarish yoki qichishish bo‘lsa — ishlatmang.
          </p>
        )}

        {advice && (
          <div className="mt-6 rounded-3xl border border-champagne/30 bg-champagne-soft/30 p-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <ISpark size={17} className="text-champagne-deep" /> {advice.title}
            </div>
            {advice.lines.map((l) => (
              <p key={l} className="mt-1.5 text-[12.5px] leading-relaxed text-espresso-soft">{l}</p>
            ))}
            <p className="mt-2 text-[11px] text-espresso-muted">Tavsiyalar taxminiy — virtual sinov va kunduzgi yorug‘likda tekshirish eng ishonchli yo‘l.</p>
          </div>
        )}

        {complements.length > 0 && (
          <div className="mt-6">
            <Complements items={complements} />
          </div>
        )}

        <div className="mt-7 grid grid-cols-3 gap-2 text-center">
          {[
            ["Finish", finishLabel ?? "—"],
            ["Qoplama", p.coverage ? COVERAGE_UZ[p.coverage] : "—"],
            ["Omborda", shadeStock > 0 ? `${shadeStock} dona` : "Tugagan"]
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white p-3 shadow-sm">
              <div className="text-[10.5px] uppercase tracking-wider text-espresso-muted">{k}</div>
              <div className="mt-1 text-[13px] font-semibold capitalize">{v}</div>
            </div>
          ))}
        </div>

        <div className="mt-7 flex gap-5 border-b border-line">
          {(["about", "ingredients"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 pb-2.5 text-[13.5px] font-semibold ${tab === t ? "border-espresso" : "border-transparent text-espresso-muted"}`}>
              {t === "about" ? "Tavsif" : "Tarkibi"}
            </button>
          ))}
        </div>
        <p className="mt-4 text-[14px] leading-relaxed text-espresso-soft">{tab === "about" ? p.description : p.ingredients ?? "Ma’lumot kiritilmagan."}</p>
        {p.skinTypes && <p className="mt-3 text-[12.5px] text-espresso-muted">Teri turi: {p.skinTypes.join(", ")}</p>}
        {settings.store.policy && (
          <details className="mt-4 rounded-2xl bg-cream p-3.5 text-[12.5px]">
            <summary className="cursor-pointer font-semibold">Qaytarish va almashtirish shartlari</summary>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-espresso-soft">{settings.store.policy}</p>
          </details>
        )}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {p.tags.map((t) => (
            <span key={t} className="rounded-full bg-cream px-3 py-1 text-[11.5px] text-espresso-soft">#{t}</span>
          ))}
        </div>
      </section>

      {related.length > 0 && (
        <section className="mt-10 px-5">
          <h2 className="h-display mb-4 text-[25px]">O‘xshash mahsulotlar</h2>
          <div className="rail">
            {related.map((r) => (
              <ProductCard key={r.id} product={r} wide />
            ))}
          </div>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-[520px] border-t border-line bg-ivory/95 px-5 pb-[calc(14px+var(--safe-bottom))] pt-3 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-12 items-center rounded-full border border-line bg-white">
            <button className="grid h-12 w-11 place-items-center" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Kamaytirish">
              <IMinus size={16} />
            </button>
            <span className="w-6 text-center text-[15px] font-semibold">{qty}</span>
            <button className="grid h-12 w-11 place-items-center" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="Ko‘paytirish">
              <IPlus size={16} />
            </button>
          </div>
          <button
            disabled={shadeStock <= 0}
            className="btn-dark flex-1"
            onClick={() => {
              add({ productId: p.id, shadeId: shade?.id, sizeId, qty });
              toast("Savatga qo‘shildi", { label: "Savat", href: "/savat" });
            }}
          >
            <IBag size={18} /> {shadeStock <= 0 ? "Tugagan" : `Savatga · ${som(price * qty)}`}
          </button>
        </div>
      </div>
    </main>
  );
}
