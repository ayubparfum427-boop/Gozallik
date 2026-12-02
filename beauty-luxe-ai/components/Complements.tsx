"use client";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useToast } from "./Providers";
import { ProductVisual } from "./ProductVisual";
import { IPlus, ISpark } from "./Icons";
import { som } from "@/lib/format";
import { unitPrice } from "@/lib/pricing";
import type { Complement } from "@/lib/complements";

/** “AI tavsiyasi: bunga mos keladi” bloki */
export function Complements({ items, title = "AI tavsiyasi: bunga mos keladi" }: { items: Complement[]; title?: string }) {
  const add = useStore((s) => s.addToCart);
  const toast = useToast();
  if (!items.length) return null;
  return (
    <div className="rounded-3xl border border-champagne/30 bg-gradient-to-br from-champagne-soft/50 to-blush-soft/40 p-4">
      <div className="flex items-center gap-2 text-[13.5px] font-semibold">
        <ISpark size={17} className="text-champagne-deep" /> {title}
      </div>
      <div className="mt-3 space-y-2">
        {items.map((c) => (
          <div key={c.product.id} className="flex items-center gap-3 rounded-2xl bg-white/85 p-2.5">
            <Link href={`/mahsulot/${c.product.slug}`} className="h-14 w-12 shrink-0 overflow-hidden rounded-xl bg-cream">
              <ProductVisual product={c.product} shadeHex={c.shade?.hex} className="h-full w-full" />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/mahsulot/${c.product.slug}`} className="line-clamp-1 text-[13px] font-medium">
                {c.product.name}
              </Link>
              <p className="line-clamp-2 text-[11.5px] leading-snug text-espresso-muted">{c.shade && c.product.shades.length > 1 ? `${c.shade.name} · ` : ""}{c.reason}</p>
              <div className="mt-0.5 text-[12px] font-semibold">{som(unitPrice(c.product))}</div>
            </div>
            <button
              onClick={() => {
                add({ productId: c.product.id, shadeId: c.shade?.id ?? c.product.shades[0]?.id, sizeId: c.product.sizes?.[0]?.id });
                toast("Savatga qo‘shildi", { label: "Savat", href: "/savat" });
              }}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-espresso text-ivory"
              aria-label="Savatga qo‘shish"
            >
              <IPlus size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
