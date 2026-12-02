"use client";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useToast } from "./Providers";
import { ProductVisual } from "./ProductVisual";
import { IBag, ICamera, ICompare } from "./Icons";
import { som } from "@/lib/format";
import { unitPrice } from "@/lib/pricing";
import { COVERAGE_UZ, FACE_FINISH_UZ, LIP_FINISH_UZ, type Rec } from "@/lib/match";
import type { FaceFinish, LipFinish } from "@/lib/types";

/** Beauty Match / AI tavsiyalari uchun premium karta — barcha ma'lumot katalogdan */
export function RecCard({ rec, extraReason }: { rec: Rec; extraReason?: string }) {
  const { product: p, shade } = rec;
  const add = useStore((s) => s.addToCart);
  const inCompare = useStore((s) => s.compare.includes(p.id));
  const toggleCompare = useStore((s) => s.toggleCompare);
  const toast = useToast();
  const finish = p.finish ? LIP_FINISH_UZ[p.finish as LipFinish] ?? FACE_FINISH_UZ[p.finish as FaceFinish] : null;
  const reasons = extraReason ? [extraReason] : rec.reasons;
  return (
    <div className="card overflow-hidden">
      <div className="flex gap-4 p-4">
        <Link href={`/mahsulot/${p.slug}`} className="relative h-[124px] w-[100px] shrink-0 overflow-hidden rounded-2xl bg-cream">
          <ProductVisual product={p} shadeHex={shade?.hex} className="h-full w-full" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-champagne-deep">{p.brand}</div>
          <Link href={`/mahsulot/${p.slug}`} className="mt-0.5 line-clamp-2 text-[14px] font-semibold leading-snug">{p.name}</Link>
          {shade?.hex && (
            <div className="mt-2 flex items-center gap-2 text-[12.5px]">
              <span className="h-5 w-5 rounded-full ring-2 ring-white shadow" style={{ background: shade.hex }} />
              <span className="font-medium">{shade.name}</span>
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10.5px]">
            {finish && <span className="rounded-full bg-cream px-2 py-0.5">Finish: {finish}</span>}
            {p.coverage && <span className="rounded-full bg-cream px-2 py-0.5">Qoplama: {COVERAGE_UZ[p.coverage]}</span>}
          </div>
          <div className="mt-2 text-[15px] font-semibold">{som(unitPrice(p))}</div>
        </div>
      </div>
      <div className="mx-4 rounded-2xl bg-ivory p-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-espresso-muted">Nega tanlandi</div>
        <ul className="mt-1 space-y-0.5">
          {reasons.slice(0, 3).map((r) => (
            <li key={r} className="text-[12.5px] leading-snug text-espresso-soft">• {r}</li>
          ))}
        </ul>
        {rec.confidence && <p className="mt-1.5 text-[11px] text-espresso-muted">{rec.confidence}</p>}
      </div>
      <div className="flex gap-2 p-4">
        {p.tryOn && (
          <Link href={`/kamera?p=${p.slug}${shade ? `&s=${shade.id}` : ""}`} className="btn-gold btn-sm h-10 flex-1">
            <ICamera size={16} /> Sinab ko‘rish
          </Link>
        )}
        <button
          onClick={() => {
            add({ productId: p.id, shadeId: shade?.id, sizeId: p.sizes?.[0]?.id });
            toast("Savatga qo‘shildi", { label: "Savat", href: "/savat" });
          }}
          className="btn-dark btn-sm h-10 flex-1"
        >
          <IBag size={16} /> Savatga
        </button>
        <button onClick={() => toggleCompare(p.id)} className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border ${inCompare ? "border-espresso bg-espresso text-ivory" : "border-line"}`} aria-label="Taqqoslash">
          <ICompare size={17} />
        </button>
      </div>
    </div>
  );
}
