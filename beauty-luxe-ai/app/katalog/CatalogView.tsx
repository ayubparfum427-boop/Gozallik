"use client";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCatalog, useSettings } from "@/components/Providers";
import { Empty, ProductCard, Sheet, TopBar } from "@/components/ui";
import { IClose, IFilter, ISearch } from "@/components/Icons";
import { LIP_FINISH_UZ, FACE_FINISH_UZ } from "@/lib/match";
import { unitPrice } from "@/lib/pricing";

const SORTS = [
  { id: "popular", name: "Mashhurlik" },
  { id: "new", name: "Yangilari" },
  { id: "best", name: "Eng ko‘p sotilgan" },
  { id: "rating", name: "Reyting" },
  { id: "cheap", name: "Arzonroq" },
  { id: "expensive", name: "Qimmatroq" }
];

import { track } from "@/lib/analytics";
import { useEffect } from "react";

const norm = (s: string) => s.toLowerCase().replace(/[‘’'`ʻʼ]/g, "");

export default function CatalogView() {
  const { products: allProducts, brands } = useCatalog();
  const settings = useSettings();
  const CATEGORIES = settings.categories.filter((c) => c.active);
  const COLLECTIONS = settings.collections;
  // yashirilgan kategoriyadagi mahsulotlar katalogda ko'rinmaydi
  const products = useMemo(() => allProducts.filter((p) => !settings.categories.some((c) => c.id === p.category && !c.active)), [allProducts, settings.categories]);
  const sp = useSearchParams();
  const router = useRouter();
  const cat = sp.get("cat") ?? "";
  const grp = sp.get("g") ?? (cat ? (CATEGORIES.find((c) => c.id === cat)?.group ?? "") : "");
  const col = sp.get("col") ?? "";
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [sort, setSort] = useState(sp.get("sort") ?? "popular");
  const [open, setOpen] = useState(false);
  const [selBrands, setSelBrands] = useState<string[]>([]);
  const [finishes, setFinishes] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState(0);
  const [tryOnly, setTryOnly] = useState(false);

  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`/katalog?${p.toString()}`, { scroll: false });
  };

  const list = useMemo(() => {
    const nq = norm(q.trim());
    let l = products.filter((p) => {
      if (cat && p.category !== cat) return false;
      if (!cat && grp && CATEGORIES.find((c) => c.id === p.category)?.group !== grp) return false;
      if (col && p.collection !== col) return false;
      if (tryOnly && !p.tryOn) return false;
      if (selBrands.length && !selBrands.includes(p.brand)) return false;
      if (finishes.length && !finishes.includes(p.finish ?? "")) return false;
      if (maxPrice && unitPrice(p) > maxPrice) return false;
      if (nq) {
        const cName = CATEGORIES.find((c) => c.id === p.category)?.name ?? "";
        const hay = norm([p.name, p.brand, cName, p.tags.join(" "), p.shades.map((s) => s.name).join(" ")].join(" "));
        return nq.split(/\s+/).every((w) => hay.includes(w));
      }
      return true;
    });
    const by: Record<string, (a: (typeof l)[0], b: (typeof l)[0]) => number> = {
      popular: (a, b) => b.reviews * b.rating - a.reviews * a.rating,
      new: (a, b) => Number(!!b.isNew) - Number(!!a.isNew),
      best: (a, b) => Number(!!b.isBestseller) - Number(!!a.isBestseller) || b.reviews - a.reviews,
      rating: (a, b) => b.rating - a.rating,
      cheap: (a, b) => unitPrice(a) - unitPrice(b),
      expensive: (a, b) => unitPrice(b) - unitPrice(a)
    };
    l = [...l].sort(by[sort] ?? by.popular);
    return l;
  }, [products, cat, grp, col, q, sort, selBrands, finishes, maxPrice, tryOnly]);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => track("search", { q: q.trim().slice(0, 60), results: list.length }), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const title = CATEGORIES.find((c) => c.id === cat)?.name ?? COLLECTIONS.find((c) => c.id === col)?.name ?? (grp === "parvarish" ? "Teri parvarishi" : grp === "makiyaj" ? "Makiyaj" : "Katalog");
  const activeFilters = selBrands.length + finishes.length + (maxPrice ? 1 : 0) + (tryOnly ? 1 : 0);

  return (
    <main className="pb-nav">
      <TopBar title={title} back={!!(cat || col)} />
      <div className="sticky top-14 z-30 bg-ivory/90 px-5 pb-3 pt-3 backdrop-blur-xl">
        <div className="flex gap-2">
          <div className="flex h-11 flex-1 items-center gap-2.5 rounded-full border border-line bg-white px-4">
            <ISearch size={18} className="text-espresso-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish…" className="h-full flex-1 bg-transparent text-[14px] outline-none" />
            {q && (
              <button onClick={() => setQ("")} aria-label="Tozalash">
                <IClose size={16} />
              </button>
            )}
          </div>
          <button onClick={() => setOpen(true)} className="relative grid h-11 w-11 place-items-center rounded-full border border-line bg-white" aria-label="Filtr">
            <IFilter size={19} />
            {activeFilters > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 w-5 place-items-center rounded-full bg-champagne text-[10px] font-bold">{activeFilters}</span>}
          </button>
        </div>
        <div className="mt-3 flex rounded-full bg-cream p-1">
          {([["", "Barchasi"], ["makiyaj", "Makiyaj"], ["parvarish", "Parvarish"], ["boshqa", "Atir va boshqa"]] as const).map(([k, v]) => (
            <button key={k} onClick={() => { const pr = new URLSearchParams(sp.toString()); pr.delete("cat"); if (k) pr.set("g", k); else pr.delete("g"); router.replace(`/katalog?${pr.toString()}`, { scroll: false }); }} className={`flex-1 rounded-full py-1.5 text-[12.5px] font-semibold ${grp === k ? "bg-white shadow-sm" : "text-espresso-muted"}`}>{v}</button>
          ))}
        </div>
        <div className="rail mt-3">
          <button onClick={() => setParam("cat", "")} className={`chip ${!cat ? "chip-active" : ""}`}>
            Barchasi
          </button>
          {CATEGORIES.filter((c) => !grp || c.group === grp).map((c) => (
            <button key={c.id} onClick={() => setParam("cat", c.id)} className={`chip ${cat === c.id ? "chip-active" : ""}`}>
              {c.short}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-5 pb-3 pt-1">
        <span className="text-[12.5px] text-espresso-muted">{list.length} ta mahsulot</span>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-full border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium outline-none">
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {list.length === 0 ? (
        <Empty title="Hech narsa topilmadi" text="Boshqa so‘z bilan qidirib ko‘ring yoki filtrlarni tozalang." action={<button className="btn-ghost btn-sm" onClick={() => { setQ(""); setSelBrands([]); setFinishes([]); setMaxPrice(0); setTryOnly(false); }}>Filtrlarni tozalash</button>} />
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-7 px-5">
          {list.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="Filtrlar">
        <label className="flex items-center justify-between rounded-2xl bg-white p-4">
          <span className="text-[14px] font-medium">Faqat virtual sinab ko‘rish mumkinlari</span>
          <input type="checkbox" checked={tryOnly} onChange={(e) => setTryOnly(e.target.checked)} className="h-5 w-5 accent-[#B8955A]" />
        </label>
        <div className="mt-5">
          <div className="label">Brendlar</div>
          <div className="flex flex-wrap gap-2">
            {brands.map((b) => (
              <button key={b} onClick={() => setSelBrands((s) => (s.includes(b) ? s.filter((x) => x !== b) : [...s, b]))} className={`chip ${selBrands.includes(b) ? "chip-active" : ""}`}>
                {b}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5">
          <div className="label">Finish</div>
          <div className="flex flex-wrap gap-2">
            {[...Object.entries(LIP_FINISH_UZ), ...Object.entries(FACE_FINISH_UZ).filter(([k]) => k !== "matte" && k !== "satin")].map(([k, v]) => (
              <button key={k} onClick={() => setFinishes((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))} className={`chip ${finishes.includes(k) ? "chip-active" : ""}`}>
                {v}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5">
          <div className="label">Narx (gacha)</div>
          <div className="flex flex-wrap gap-2">
            {[0, 200000, 300000, 500000, 1000000].map((v) => (
              <button key={v} onClick={() => setMaxPrice(v)} className={`chip ${maxPrice === v ? "chip-active" : ""}`}>
                {v === 0 ? "Har qanday" : `${(v / 1000).toLocaleString("ru-RU")} ming`}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-7 flex gap-3">
          <button className="btn-ghost flex-1" onClick={() => { setSelBrands([]); setFinishes([]); setMaxPrice(0); setTryOnly(false); }}>
            Tozalash
          </button>
          <button className="btn-dark flex-1" onClick={() => setOpen(false)}>
            {list.length} ta ko‘rsatish
          </button>
        </div>
      </Sheet>
    </main>
  );
}
