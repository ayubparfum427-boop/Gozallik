"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCatalog, useSettings } from "@/components/Providers";
import { Logo } from "@/components/Logo";
import { ProductCard, SectionHeader } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { IBag, ICamera, IChat, IGift, ILayers, ISearch, ISpark, ISun, IWand } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { lipstickMatches, foundationMatches } from "@/lib/match";
import { FeedbackPrompt } from "@/components/Feedback";
import { FollowUs } from "@/components/Social";

export default function Home() {
  const { products, byId, source } = useCatalog();
  const settings = useSettings();
  const vis = (id: string) => settings.home.some((h) => h.id === id && h.visible);
  const ord = (id: string) => settings.home.findIndex((h) => h.id === id);
  const heroLip = byId.get("p-rouge-velours") ?? products.find((p) => p.visual === "lipstick");
  const cats = settings.categories.filter((c) => c.active);
  const cols = settings.collections.filter((c) => c.active);
  const router = useRouter();
  const [q, setQ] = useState("");
  const cartCount = useStore((s) => s.cart.reduce((a, l) => a + l.qty, 0));
  const recent = useStore((s) => s.recent);
  const profile = useStore((s) => s.profile);
  const hydrated = useStore((s) => s.hydrated);

  const featured = products.filter((p) => p.featured && (p.category === "atir" || p.category === "lab" || p.category === "foundation" || p.category === "pudra"));
  const lipShades = useMemo(
    () => products.filter((p) => p.tryOn === "lip").flatMap((p) => p.shades.slice(0, 3).map((s) => ({ p, s }))).slice(0, 14),
    [products]
  );
  const newArrivals = products.filter((p) => p.isNew);
  const skincare = products.filter((p) => p.routine && p.routine.time !== "weekly").sort((a, b) => b.reviews - a.reviews).slice(0, 10);
  const best = products.filter((p) => p.isBestseller);
  const offers = products.filter((p) => p.oldPrice && p.oldPrice > p.price);
  const hasProfile = !!(profile.style || profile.undertone || profile.analysis || profile.depth);
  const personal = useMemo(() => {
    if (!hasProfile) return [];
    const lips = lipstickMatches(products, profile, { limit: 3 });
    const base = foundationMatches(products, profile, { limit: 2 });
    return [...lips, ...base];
  }, [products, profile, hasProfile]);
  const recommended = products.filter((p) => p.rating >= 4.7 && !p.isBestseller).slice(0, 8);

  return (
    <main className="pb-nav">
      {/* ——— Sarlavha ——— */}
      <header className="sticky top-0 z-40 bg-ivory/85 px-5 pb-3 pt-4 backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <Logo />
          <Link href="/savat" className="relative grid h-11 w-11 place-items-center rounded-full border border-line bg-white" aria-label="Savat">
            <IBag />
            {cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-espresso px-1 text-[10px] font-bold text-ivory">{cartCount}</span>}
          </Link>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/katalog?q=${encodeURIComponent(q)}`);
          }}
          className="mt-4 flex h-12 items-center gap-3 rounded-full border border-line bg-white px-4 shadow-sm focus-within:border-champagne"
        >
          <ISearch size={19} className="text-espresso-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lab bo‘yog‘i, tonal krem, atir…" className="h-full flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-espresso-muted/70" />
          <Link href="/kamera" className="grid h-8 w-8 place-items-center rounded-full bg-cream text-espresso" aria-label="Beauty Kamera">
            <ICamera size={17} />
          </Link>
        </form>
      </header>

      {/* ——— Hero ——— */}
      <section className="px-5 pt-2">
        <div className="grain relative overflow-hidden rounded-[30px] p-6 pb-7 text-ivory shadow-soft" style={{ background: "radial-gradient(120% 90% at 85% 15%, #6B4A3A 0%, #3A2620 45%, #1E1411 100%)" }}>
          <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full opacity-40 blur-3xl" style={{ background: "#C9A56A" }} />
          {heroLip && (
            <div className="absolute -right-4 bottom-0 flex items-end">
              <ProductVisual product={heroLip} shadeHex="#A3192A" bg={false} className="h-[190px] w-[120px] -rotate-6 drop-shadow-2xl" />
              <ProductVisual product={heroLip} shadeHex="#B97E6E" bg={false} className="-ml-12 mb-2 h-[150px] w-[100px] rotate-[8deg] drop-shadow-2xl" />
            </div>
          )}
          <div className="relative max-w-[62%]">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.3em] text-champagne-light">{settings.hero.eyebrow}</div>
            <h1 className="h-display mt-3 text-[38px]">{settings.hero.title}</h1>
            <p className="mt-3 text-[13px] leading-relaxed text-ivory/75">{settings.hero.subtitle}</p>
            <Link href="/kamera" className="btn-gold mt-5 h-11 px-5 text-[13.5px]">
              <ICamera size={18} /> {settings.hero.cta}
            </Link>
          </div>
        </div>
      </section>

      <FeedbackPrompt />

      {/* ——— Kategoriyalar ——— */}
      <section className="mt-6 px-5">
        <div className="rail">
          {cats.map((c) => (
            <Link key={c.id} href={`/katalog?cat=${c.id}`} className="chip hover:border-champagne">
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <div className="flex flex-col">
      {vis("lips") && (
        <div style={{ order: ord("lips") }}>
        {/* ——— Mashhur lab ranglari ——— */}
        <section className="mt-9 px-5">
          <SectionHeader eyebrow="Bir teginishda sinab ko‘ring" title="Mashhur lab ranglari" href="/katalog?cat=lab" />
          <div className="rail">
            {lipShades.map(({ p, s }) => (
              <Link key={p.id + s.id} href={`/kamera?p=${p.slug}&s=${s.id}`} className="flex w-[78px] shrink-0 flex-col items-center gap-2 text-center">
                <span className="relative h-[66px] w-[66px] rounded-full shadow-card ring-1 ring-black/5" style={{ background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,.45), transparent 42%), ${s.hex}` }}>
                  <span className="absolute bottom-0 right-0 grid h-6 w-6 place-items-center rounded-full bg-white text-espresso shadow">
                    <ICamera size={13} />
                  </span>
                </span>
                <span className="line-clamp-2 text-[11px] font-medium leading-tight text-espresso-soft">{s.name.replace(/^\d+\s/, "")}</span>
              </Link>
            ))}
          </div>
        </section>
        </div>
      )}

      {vis("ai") && (
        <div style={{ order: ord("ai") }}>
        {/* ——— AI vositalari ——— */}
        <section className="mt-9 px-5">
          <SectionHeader eyebrow="Shaxsiy AI maslahatchi" title="Beauty AI" />
          <div className="grid grid-cols-2 gap-3">
            <Link href="/match" className="col-span-2 flex items-center gap-4 overflow-hidden rounded-[26px] border border-champagne/30 p-5" style={{ background: "linear-gradient(120deg,#F5E3DF 0%,#F4ECE2 55%,#EFE2C8 100%)" }}>
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/80 text-champagne-deep shadow-sm">
                <ISpark size={26} />
              </div>
              <div className="flex-1">
                <div className="font-serif text-[22px] font-semibold leading-tight">Beauty Match</div>
                <p className="mt-1 text-[12.5px] leading-snug text-espresso-muted">Uslub, teri toni va byudjetingizga mos mahsulotlar — faqat do‘kon katalogidan.</p>
              </div>
            </Link>
            <Link href="/parvarish" className="col-span-2 flex items-center gap-4 overflow-hidden rounded-[26px] border border-[#8FA38A]/30 p-5" style={{ background: "linear-gradient(120deg,#EEF2EA 0%,#F4ECE2 60%,#F5E3DF 100%)" }}>
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/80 text-[#5E7A5A] shadow-sm">
                <ISun size={26} />
              </div>
              <div className="flex-1">
                <div className="font-serif text-[22px] font-semibold leading-tight">AI parvarish rejasi</div>
                <p className="mt-1 text-[12.5px] leading-snug text-espresso-muted">Teri turingizga ertalabki va kechki tartib: yuvish, serum, krem, SPF — katalogdan.</p>
              </div>
            </Link>
            {[
              { href: "/tahlil", t: "Yuz ranglari tahlili", d: "Taxminiy ton va undertone", I: IWand },
              { href: "/ai", t: "AI maslahatchi", d: "Savol bering, tanlab beradi", I: IChat },
              { href: "/full-look", t: "Full Look", d: "To‘liq obraz bir bosishda", I: ILayers },
              { href: "/beauty-box", t: "Beauty Box", d: "Byudjetingizga to‘plam", I: IGift }
            ].map(({ href, t, d, I }) => (
              <Link key={href} href={href} className="card flex flex-col gap-3 p-4 transition hover:-translate-y-0.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-cream text-champagne-deep">
                  <I size={21} />
                </span>
                <span>
                  <span className="block text-[14px] font-semibold">{t}</span>
                  <span className="mt-0.5 block text-[11.5px] text-espresso-muted">{d}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
        </div>
      )}

      {vis("personal") && (
        <div style={{ order: ord("personal") }}>
        {/* ——— Shaxsiy tavsiyalar ——— */}
        {hydrated && personal.length > 0 && (
          <section className="mt-9 px-5">
            <SectionHeader eyebrow="Profilingiz asosida" title="Siz uchun tanlandi" href="/match" />
            <div className="rail">
              {personal.map((r) => (
                <ProductCard key={r.product.id + (r.shade?.id ?? "")} product={r.product} wide reason={r.shade ? `${r.shade.name} — ${r.reasons[0] ?? ""}` : r.reasons[0]} />
              ))}
            </div>
          </section>
        )}
        </div>
      )}

      {vis("featured") && (
        <div style={{ order: ord("featured") }}>
        {/* ——— Tanlangan ——— */}
        <section className="mt-9 px-5">
          <SectionHeader eyebrow="Muharrir tanlovi" title="Kosmetika va atirlar" href="/katalog" />
          <div className="rail">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} wide />
            ))}
          </div>
        </section>
        </div>
      )}

      {vis("skincare") && (
        <div style={{ order: ord("skincare") }}>
        {/* ——— Teri parvarishi ——— */}
        <section className="mt-9 px-5">
          <SectionHeader eyebrow="Yuvish · serum · krem · SPF" title="Teri parvarishi" href="/parvarish" linkLabel="AI reja" />
          <div className="rail">
            {skincare.map((p) => (
              <ProductCard key={p.id} product={p} wide />
            ))}
          </div>
        </section>
        </div>
      )}

      {vis("collections") && (
        <div style={{ order: ord("collections") }}>
        {/* ——— Kolleksiyalar ——— */}
        <section className="mt-9 px-5">
          <SectionHeader eyebrow="Kolleksiyalar" title="Go‘zallik to‘plamlari" />
          <div className="grid grid-cols-2 gap-3">
            {cols.map((c) => (
              <Link key={c.id} href={`/katalog?col=${c.id}`} className="relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-[24px] p-4 text-ivory shadow-card" style={{ background: `linear-gradient(170deg, ${c.tone}AA 0%, ${c.tone} 45%, #1E1411 100%)` }}>
                <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/20 blur-2xl" />
                <div className="font-serif text-[23px] font-semibold leading-none">{c.name}</div>
                <p className="mt-1.5 text-[11.5px] leading-snug text-ivory/80">{c.note}</p>
              </Link>
            ))}
          </div>
        </section>
        </div>
      )}

      {vis("new") && (
        <div style={{ order: ord("new") }}>
        {/* ——— Yangi kelganlar ——— */}
        <section className="mt-9 px-5">
          <SectionHeader eyebrow="Yangi" title="Yangi kelganlar" href="/katalog?sort=new" />
          <div className="rail">
            {newArrivals.map((p) => (
              <ProductCard key={p.id} product={p} wide />
            ))}
          </div>
        </section>
        </div>
      )}

      {vis("offers") && (
        <div style={{ order: ord("offers") }}>
        {/* ——— Maxsus takliflar ——— */}
        {offers.length > 0 && (
          <section className="mt-9 px-5">
            <div className="relative overflow-hidden rounded-[28px] bg-espresso p-5 text-ivory">
              <div className="absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-champagne/30 blur-3xl" />
              <div className="relative flex items-end justify-between">
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.3em] text-champagne-light">Maxsus taklif</div>
                  <h2 className="h-display mt-2 text-[30px]">Cheklangan chegirmalar</h2>
                  <p className="mt-1 text-[12.5px] text-ivory/70">
                    {settings.offerText}
                  </p>
                </div>
              </div>
              <div className="rail relative mt-5">
                {offers.map((p) => (
                  <Link key={p.id} href={`/mahsulot/${p.slug}`} className="w-[136px] shrink-0">
                    <div className="aspect-square overflow-hidden rounded-2xl bg-cream">
                      <ProductVisual product={p} className="h-full w-full" />
                    </div>
                    <div className="mt-2 line-clamp-1 text-[12px] text-ivory/90">{p.name}</div>
                    <div className="text-[12.5px] font-semibold text-champagne-light">−{Math.round((1 - p.price / (p.oldPrice ?? p.price)) * 100)}%</div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
        </div>
      )}

      {vis("best") && (
        <div style={{ order: ord("best") }}>
        {/* ——— Eng ko'p sotilganlar ——— */}
        <section className="mt-9 px-5">
          <SectionHeader eyebrow="Mijozlar sevgan" title="Eng ko‘p sotilganlar" href="/katalog?sort=best" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-6">
            {best.slice(0, 6).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
        </div>
      )}

      {vis("recommended") && (
        <div style={{ order: ord("recommended") }}>
        {/* ——— Tavsiya etilgan ——— */}
        <section className="mt-9 px-5">
          <SectionHeader eyebrow="Yuqori baholangan" title="Tavsiya etamiz" href="/katalog?sort=rating" />
          <div className="rail">
            {recommended.map((p) => (
              <ProductCard key={p.id} product={p} wide />
            ))}
          </div>
        </section>
        </div>
      )}

      {vis("recent") && (
        <div style={{ order: ord("recent") }}>
        {/* ——— Yaqinda ko'rilgan ——— */}
        {hydrated && recent.length > 0 && (
          <section className="mt-9 px-5">
            <SectionHeader title="Yaqinda ko‘rilganlar" />
            <div className="rail">
              {recent
                .map((id) => byId.get(id))
                .filter(Boolean)
                .map((p) => (
                  <ProductCard key={p!.id} product={p!} wide />
                ))}
            </div>
          </section>
        )}
        </div>
      )}

        {vis("social") && (
          <div style={{ order: ord("social") }}>
            <section className="mt-9 px-5">
              <FollowUs />
            </section>
          </div>
        )}
      </div>

      <footer className="mt-12 px-5 pb-6 text-center">
        <div className="divider mb-6" />
        <Logo compact />
        {(settings.store.phone || settings.store.address || settings.store.hours) && (
          <div className="mt-4 space-y-1 text-[12.5px] text-espresso-soft">
            {settings.store.address && <div>{settings.store.address}</div>}
            {settings.store.hours && <div>{settings.store.hours}</div>}
            {settings.store.phone && <a href={`tel:${settings.store.phone.replace(/\s/g, "")}`} className="block font-semibold">{settings.store.phone}</a>}
          </div>
        )}
        <div className="mt-4"><FollowUs variant="icons" where="footer" /></div>
        <p className="mx-auto mt-3 max-w-[300px] text-[11.5px] leading-relaxed text-espresso-muted">
          Yuz tasvirlari qurilmangizning o‘zida qayta ishlanadi va ruxsatingizsiz saqlanmaydi.{" "}
          <Link href="/maxfiylik" className="underline">
            Maxfiylik
          </Link>
        </p>
        {source === "sample" && <p className="mt-2 text-[10.5px] text-espresso-muted/70">Namuna katalog ko‘rsatilmoqda</p>}
      </footer>
    </main>
  );
}
