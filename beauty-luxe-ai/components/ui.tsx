"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { som } from "@/lib/format";
import type { Product, Shade } from "@/lib/types";
import { useStore } from "@/lib/store";
import { IBack, IBag, ICamera, IHeart, IStar } from "./Icons";
import { ProductVisual } from "./ProductVisual";
import { useToast } from "./Providers";

export function Price({ value, old, size = "md" }: { value: number; old?: number; size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "text-[22px]" : size === "sm" ? "text-[13px]" : "text-[15px]";
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={`${cls} whitespace-nowrap font-semibold text-espresso`}>{som(value)}</span>
      {old && old > value && <span className="whitespace-nowrap text-[11.5px] text-espresso-muted line-through">{som(old)}</span>}
    </div>
  );
}

export function ShadeDots({ shades, max = 5, size = 14 }: { shades: Shade[]; max?: number; size?: number }) {
  if (!shades.length) return null;
  return (
    <div className="flex items-center">
      {shades.slice(0, max).map((s, i) => (
        <span key={s.id} className="rounded-full ring-2 ring-white" style={{ width: size, height: size, background: s.hex, marginLeft: i ? -4 : 0 }} title={s.name} />
      ))}
      {shades.length > max && <span className="ml-1.5 text-[11px] font-medium text-espresso-muted">+{shades.length - max}</span>}
    </div>
  );
}

export function Rating({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] text-espresso-muted">
      <IStar size={12} className="text-champagne" />
      <span className="font-semibold text-espresso">{value.toFixed(1)}</span>
      {count != null && <span>({count})</span>}
    </span>
  );
}

export function SectionHeader({ eyebrow, title, href, linkLabel = "Barchasi" }: { eyebrow?: string; title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <div>
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h2 className="h-display text-[27px]">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="pb-1 text-[12.5px] font-semibold text-espresso-muted underline-offset-4 hover:text-espresso hover:underline">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

export function TopBar({ title, right, back = true, transparent = false }: { title?: string; right?: ReactNode; back?: boolean; transparent?: boolean }) {
  const router = useRouter();
  const count = useStore((s) => s.cart.reduce((a, l) => a + l.qty, 0));
  return (
    <header className={`sticky top-0 z-40 flex h-14 items-center justify-between px-4 ${transparent ? "" : "border-b border-line/70 bg-ivory/85 backdrop-blur-xl"}`}>
      <div className="flex w-20 items-center">
        {back && (
          <button onClick={() => (history.length > 1 ? router.back() : router.push("/"))} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white" aria-label="Orqaga">
            <IBack />
          </button>
        )}
      </div>
      <div className="truncate text-center font-serif text-[20px] font-semibold">{title}</div>
      <div className="flex w-20 items-center justify-end gap-1">
        {right ?? (
          <Link href="/savat" className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-white" aria-label="Savat">
            <IBag />
            {count > 0 && <span className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-espresso px-1 text-[10px] font-bold text-ivory">{count}</span>}
          </Link>
        )}
      </div>
    </header>
  );
}

export function ProductCard({ product, wide = false, reason }: { product: Product; wide?: boolean; reason?: string }) {
  const fav = useStore((s) => s.favorites.includes(product.id));
  const toggleFav = useStore((s) => s.toggleFavorite);
  const add = useStore((s) => s.addToCart);
  const toast = useToast();
  const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;
  const needsChoice = product.shades.length > 1 || (product.sizes?.length ?? 0) > 1;

  return (
    <div className={`group relative ${wide ? "w-[172px] shrink-0" : ""}`}>
      <Link href={`/mahsulot/${product.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] bg-cream shadow-card">
          <ProductVisual product={product} className="h-full w-full transition duration-500 group-hover:scale-[1.04]" />
          <div className="absolute left-2.5 top-2.5 flex flex-col gap-1">
            {product.isNew && <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold tracking-wider text-espresso">YANGI</span>}
            {discount > 0 && <span className="rounded-full bg-espresso px-2 py-0.5 text-[10px] font-bold text-ivory">−{discount}%</span>}
          </div>
        </div>
      </Link>
      <button
        onClick={() => {
          toggleFav(product.id);
          toast(fav ? "Sevimlilardan olib tashlandi" : "Sevimlilarga qo‘shildi");
        }}
        className="absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full bg-white/85 text-espresso shadow-sm backdrop-blur transition hover:scale-105"
        aria-label="Sevimlilar"
      >
        <IHeart size={18} filled={fav} className={fav ? "text-blush-deep" : ""} />
      </button>
      <div className="px-1 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="truncate text-[10.5px] font-semibold uppercase tracking-[0.16em] text-champagne-deep">{product.brand}</div>
          <ShadeDots shades={product.shades.filter((s) => s.hex)} max={3} size={11} />
        </div>
        <Link href={`/mahsulot/${product.slug}`} className="mt-1 line-clamp-2 min-h-[38px] text-[13.5px] font-medium leading-snug text-espresso">
          {product.name}
        </Link>
        {reason && <p className="mt-1 line-clamp-2 text-[11.5px] text-espresso-muted">{reason}</p>}
        <div className="mt-1.5">
          <Price value={product.sizes?.find((s) => s.price === product.price)?.price ?? product.price} old={product.oldPrice} size="sm" />
        </div>
        <div className="mt-2.5 flex gap-1.5">
          {product.tryOn ? (
            <Link
              href={`/kamera?p=${product.slug}${product.shades[0] ? `&s=${product.shades[0].id}` : ""}`}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-champagne/50 bg-champagne-soft/40 text-[12px] font-semibold text-espresso transition hover:bg-champagne-soft"
            >
              <ICamera size={15} /> Sinab ko‘rish
            </Link>
          ) : (
            <Link href={`/mahsulot/${product.slug}`} className="flex h-9 flex-1 items-center justify-center rounded-full border border-line bg-white text-[12px] font-semibold text-espresso">
              Batafsil
            </Link>
          )}
          <button
            onClick={() => {
              if (needsChoice) {
                location.href = `/mahsulot/${product.slug}`;
                return;
              }
              add({ productId: product.id, shadeId: product.shades[0]?.id, sizeId: product.sizes?.[0]?.id });
              toast("Savatga qo‘shildi", { label: "Savat", href: "/savat" });
            }}
            className="grid h-9 w-9 place-items-center rounded-full bg-espresso text-ivory transition hover:bg-espresso-soft"
            aria-label={needsChoice ? "Rang tanlash" : "Savatga qo‘shish"}
          >
            <IBag size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-cream">
        <span className="h-6 w-6 rounded-full" style={{ background: "linear-gradient(135deg,#E9D3A6,#B08A4E)" }} />
      </div>
      <h3 className="h-display text-[24px]">{title}</h3>
      <p className="mt-2 max-w-[280px] text-[13.5px] leading-relaxed text-espresso-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center">
      <button className="absolute inset-0 bg-espresso/40 backdrop-blur-[2px]" onClick={onClose} aria-label="Yopish" />
      <div className="relative max-h-[88dvh] w-full max-w-[520px] animate-fadeUp overflow-y-auto rounded-t-[28px] bg-ivory p-5 pb-8 shadow-soft">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-sand" />
        {title && <h3 className="h-display mb-3 text-[24px]">{title}</h3>}
        {children}
      </div>
    </div>
  );
}
