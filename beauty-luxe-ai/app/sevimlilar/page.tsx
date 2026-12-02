"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCatalog, useToast } from "@/components/Providers";
import { Empty, ProductCard, TopBar } from "@/components/ui";
import { IBag, ICamera, IDownload, ITrash, IVote } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { deleteSnapshot, listSnapshots, type Snapshot } from "@/lib/snapshots";
import { shortDate, som } from "@/lib/format";
import { styleName } from "@/lib/match";

const TABS = [
  { id: "products", name: "Mahsulotlar" },
  { id: "shades", name: "Ranglar" },
  { id: "looks", name: "Obrazlar" },
  { id: "photos", name: "Suratlar" },
  { id: "polls", name: "Ovozlar" }
];

function Wardrobe() {
  const sp = useSearchParams();
  const [tab, setTab] = useState(sp.get("tab") ?? "products");
  const { byId } = useCatalog();
  const toast = useToast();
  const s = useStore();
  const [snaps, setSnaps] = useState<Snapshot[]>([]);
  useEffect(() => {
    listSnapshots().then(setSnaps).catch(() => setSnaps([]));
  }, [tab]);
  const snapById = new Map(snaps.map((x) => [x.id, x]));

  if (!s.hydrated) return <TopBar title="Mening garderobim" back={false} />;

  return (
    <main className="pb-nav">
      <TopBar title="Mening garderobim" back={false} />
      <div className="sticky top-14 z-30 bg-ivory/90 px-5 py-3 backdrop-blur-xl">
        <div className="rail">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`chip ${tab === t.id ? "chip-active" : ""}`}>{t.name}</button>
          ))}
        </div>
      </div>

      {tab === "products" &&
        (s.favorites.length === 0 ? (
          <Empty title="Sevimlilar bo‘sh" text="Mahsulot kartasidagi yurakcha belgisini bosing — u shu yerda saqlanadi." action={<Link href="/katalog" className="btn-dark">Katalog</Link>} />
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 px-5 pt-2">
            {s.favorites.map((id) => byId.get(id)).filter(Boolean).map((p) => (<ProductCard key={p!.id} product={p!} />))}
          </div>
        ))}

      {tab === "shades" &&
        (s.favShades.length === 0 ? (
          <Empty title="Saqlangan ranglar yo‘q" text="Beauty Kamerada yoqqan rangni yurakcha bilan saqlang." action={<Link href="/kamera" className="btn-dark"><ICamera size={18} /> Beauty Kamera</Link>} />
        ) : (
          <div className="grid grid-cols-2 gap-3 px-5 pt-2">
            {s.favShades.map((f) => {
              const p = byId.get(f.productId);
              const sh = p?.shades.find((x) => x.id === f.shadeId);
              if (!p || !sh) return null;
              return (
                <div key={f.productId + f.shadeId} className="card overflow-hidden">
                  <div className="h-24" style={{ background: `radial-gradient(circle at 30% 30%, rgba(255,255,255,.35), transparent 50%), ${sh.hex}` }} />
                  <div className="p-3">
                    <div className="text-[13px] font-semibold">{sh.name}</div>
                    <div className="truncate text-[11px] text-espresso-muted">{p.brand} · {p.name.split(" — ")[0]}</div>
                    <div className="mt-0.5 text-[12px] font-semibold">{som(p.price)}</div>
                    <div className="mt-2.5 flex gap-1.5">
                      {p.tryOn && <Link href={`/kamera?p=${p.slug}&s=${sh.id}`} className="grid h-8 flex-1 place-items-center rounded-full border border-champagne/50" aria-label="Sinab ko‘rish"><ICamera size={15} /></Link>}
                      <button onClick={() => { s.addToCart({ productId: p.id, shadeId: sh.id }); toast("Savatga qo‘shildi"); }} className="grid h-8 flex-1 place-items-center rounded-full bg-espresso text-ivory" aria-label="Savatga"><IBag size={15} /></button>
                      <button onClick={() => s.toggleFavShade(p.id, sh.id)} className="grid h-8 w-8 place-items-center rounded-full border border-line" aria-label="O‘chirish"><ITrash size={14} /></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {tab === "looks" &&
        (s.looks.length === 0 ? (
          <Empty title="Saqlangan obrazlar yo‘q" text="Full Look yoki Beauty Kamerada obraz yarating va saqlang." action={<Link href="/full-look" className="btn-dark">Full Look</Link>} />
        ) : (
          <div className="space-y-3 px-5 pt-2">
            {s.looks.map((l) => {
              const snap = l.snapshotId ? snapById.get(l.snapshotId) : undefined;
              const total = l.items.reduce((a, i) => a + (byId.get(i.productId)?.price ?? 0), 0);
              return (
                <div key={l.id} className="card flex gap-3 p-3">
                  <div className="h-28 w-24 shrink-0 overflow-hidden rounded-2xl bg-cream">
                    {snap ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={snap.dataUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full w-full grid-cols-2 gap-1 p-2">
                        {l.items.slice(0, 4).map((i) => (<span key={i.productId} className="rounded-lg" style={{ background: byId.get(i.productId)?.shades.find((x) => x.id === i.shadeId)?.hex ?? "#E8DDD0" }} />))}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-semibold">{l.name}</div>
                    <div className="text-[11.5px] text-espresso-muted">{l.style ? `${styleName(l.style)} · ` : ""}{shortDate(l.createdAt)}</div>
                    <div className="mt-1 text-[11.5px] text-espresso-soft">{l.items.length} ta mahsulot · {som(total)}</div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <Link href={`/kamera?look=${l.id}`} className="btn-gold btn-sm h-8 px-3 text-[12px]"><ICamera size={14} /> Qayta sinash</Link>
                      <button onClick={() => { l.items.forEach((i) => s.addToCart(i)); toast("Obraz mahsulotlari savatga qo‘shildi"); }} className="btn-dark btn-sm h-8 px-3 text-[12px]"><IBag size={14} /></button>
                      <button onClick={async () => { if (l.snapshotId) await deleteSnapshot(l.snapshotId); s.removeLook(l.id); setSnaps(await listSnapshots()); }} className="grid h-8 w-8 place-items-center rounded-full border border-line" aria-label="O‘chirish"><ITrash size={14} /></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {tab === "photos" && (
        <>
          <p className="mx-5 mb-3 rounded-2xl bg-cream p-3 text-[11.5px] text-espresso-soft">Suratlar faqat shu qurilmada saqlanadi va hech qayerga yuborilmaydi. Istalgan vaqtda o‘chirishingiz mumkin.</p>
          {snaps.length === 0 ? (
            <Empty title="Suratlar yo‘q" text="Beauty Kamerada suratga olib, “Garderobga” tugmasini bosing." />
          ) : (
            <div className="grid grid-cols-2 gap-3 px-5">
              {snaps.map((x) => (
                <div key={x.id} className="relative overflow-hidden rounded-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.dataUrl} alt={x.title} className="aspect-[3/4] w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 p-2 text-[11px] text-white">
                    <span className="truncate">{x.title}</span>
                    <span className="flex gap-1">
                      <a href={x.dataUrl} download={`${x.id}.jpg`} className="grid h-7 w-7 place-items-center rounded-full bg-white/20" aria-label="Yuklab olish"><IDownload size={14} /></a>
                      <button onClick={async () => { await deleteSnapshot(x.id); setSnaps(await listSnapshots()); }} className="grid h-7 w-7 place-items-center rounded-full bg-white/20" aria-label="O‘chirish"><ITrash size={14} /></button>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "polls" &&
        (s.polls.length === 0 ? (
          <Empty title="Ovoz berishlar yo‘q" text="Kamerada ikki rangni taqqoslang va do‘stlaringizdan qaysi biri yaxshiroq ekanini so‘rang." action={<Link href="/kamera" className="btn-dark"><IVote size={18} /> Boshlash</Link>} />
        ) : (
          <div className="space-y-2 px-5 pt-2">
            {s.polls.map((p) => (
              <Link key={p.id} href={`/ovoz/${p.id}?owner=${p.ownerToken}`} className="card flex items-center justify-between p-4">
                <div>
                  <div className="text-[14px] font-semibold">{p.title}</div>
                  <div className="text-[11.5px] text-espresso-muted">{shortDate(p.createdAt)}</div>
                </div>
                <span className="text-[12px] font-semibold text-champagne-deep">Natijalar →</span>
              </Link>
            ))}
          </div>
        ))}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Wardrobe />
    </Suspense>
  );
}
