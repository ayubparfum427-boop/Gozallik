"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useCatalog, useToast } from "@/components/Providers";
import { TopBar } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { IBag, ISpark, ISun, IWand } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { CONCERNS, SKIN_TYPES } from "@/lib/catalog-data";
import { buildRoutine, guessSkinType, hasMini, startPlan, STEP_UZ, type Routine, type RoutineItem } from "@/lib/routine";
import { som } from "@/lib/format";
import { track } from "@/lib/analytics";
import { SensitivityPicker } from "@/components/SensitivityPicker";
import { unitPrice } from "@/lib/pricing";

const BUDGETS = [500000, 800000, 1200000, 2000000, 0];

export default function RoutinePage() {
  const { products, brands } = useCatalog();
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const add = useStore((s) => s.addToCart);
  const toast = useToast();
  const [skinType, setSkinType] = useState(profile.skinType ?? "");
  const [concerns, setConcerns] = useState<string[]>(profile.concerns?.filter((c) => CONCERNS.includes(c)) ?? []);
  const [budget, setBudget] = useState(1200000);
  const [wearsMakeup, setWearsMakeup] = useState(true);
  const [includeEye, setIncludeEye] = useState(true);
  const [includeWeekly, setIncludeWeekly] = useState(true);
  const [selBrands, setSelBrands] = useState<string[]>([]);
  const [quiz, setQuiz] = useState(false);
  const [midday, setMidday] = useState<"porlaydi" | "tortiladi" | "tzona" | "normal" | "">("");
  const [reacts, setReacts] = useState<boolean | null>(null);
  const [routine, setRoutine] = useState<Routine | null>(null);

  const canBuild = !!skinType;
  function build() {
    const r = buildRoutine(products, { skinType, concerns, budget: budget || undefined, wearsMakeup, includeEye, includeWeekly, brands: selBrands, sensitivities: profile.sensitivities, avoidProducts: profile.avoidProducts });
    setRoutine(r);
    track("routine_built", { skinType, concerns, products: r.products.length, total: r.total });
    setProfile({ skinType, concerns });
    setTimeout(() => document.getElementById("natija")?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  const summary = useMemo(() => {
    if (!routine) return "";
    const c = concerns.length ? `, asosiy e’tibor: ${concerns.map((x) => x.toLowerCase()).join(", ")}` : "";
    return `“${skinType}” teri uchun${c}. Reja ${routine.products.length} ta mahsulotdan iborat — hammasi do‘konimizda bor.`;
  }, [routine, skinType, concerns]);

  return (
    <main className="pb-nav">
      <TopBar title="AI parvarish rejasi" />
      <section className="px-5 pt-5">
        <div className="eyebrow">Shaxsiy parvarish</div>
        <h1 className="h-display mt-2 text-[32px]">Teringiz uchun ertalabki va kechki tartib</h1>
        <p className="mt-2 text-[13px] text-espresso-muted">Teri turingiz va muammolaringizni ayting — AI do‘kon katalogidan qadam-baqadam parvarish rejasini tuzadi. Bu tibbiy maslahat emas.</p>

        <div className="card mt-5 space-y-5 p-4">
          <div>
            <div className="label flex items-center justify-between">
              <span>Teri turingiz</span>
              <button onClick={() => setQuiz(!quiz)} className="text-champagne-deep">Bilmayman — aniqlashga yordam bering</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {SKIN_TYPES.map((t) => (<button key={t} onClick={() => setSkinType(t)} className={`chip capitalize ${skinType === t ? "chip-active" : ""}`}>{t}</button>))}
            </div>
            {quiz && (
              <div className="mt-3 space-y-3 rounded-2xl bg-ivory p-3">
                <div>
                  <div className="text-[12.5px] font-semibold">Yuvganingizdan 3–4 soat o‘tib yuzingiz qanday bo‘ladi?</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {([["porlaydi", "Butun yuz porlaydi"], ["tzona", "Faqat peshona-burun porlaydi"], ["tortiladi", "Tortiladi, po‘st tashlaydi"], ["normal", "Qulay, o‘zgarmaydi"]] as const).map(([k, v]) => (<button key={k} onClick={() => setMidday(k)} className={`chip ${midday === k ? "chip-active" : ""}`}>{v}</button>))}
                  </div>
                </div>
                <div>
                  <div className="text-[12.5px] font-semibold">Yangi kremdan tez-tez qizarish yoki achishish bo‘ladimi?</div>
                  <div className="mt-2 flex gap-2">
                    <button onClick={() => setReacts(true)} className={`chip ${reacts === true ? "chip-active" : ""}`}>Ha, ko‘pincha</button>
                    <button onClick={() => setReacts(false)} className={`chip ${reacts === false ? "chip-active" : ""}`}>Yo‘q</button>
                  </div>
                </div>
                <button disabled={!midday || reacts === null} onClick={() => { setSkinType(guessSkinType({ midday: midday as "normal", reacts: !!reacts })); setQuiz(false); }} className="btn-dark btn-sm w-full">Teri turimni aniqlash</button>
              </div>
            )}
          </div>
          <div>
            <div className="label">Nimalar bezovta qiladi? (3 tagacha)</div>
            <div className="flex flex-wrap gap-2">
              {CONCERNS.map((c) => (
                <button key={c} onClick={() => setConcerns((x) => (x.includes(c) ? x.filter((y) => y !== c) : x.length >= 3 ? x : [...x, c]))} className={`chip ${concerns.includes(c) ? "chip-active" : ""}`}>{c}</button>
              ))}
            </div>
          </div>
          <div>
            <div className="label">Menga to‘g‘ri kelmaydi (allergiya, sezgirlik)</div>
            <SensitivityPicker />
          </div>
          <div>
            <div className="label">Butun reja uchun byudjet</div>
            <div className="flex flex-wrap gap-2">
              {BUDGETS.map((b) => (<button key={b} onClick={() => setBudget(b)} className={`chip ${budget === b ? "chip-active" : ""}`}>{b ? `${(b / 1000).toLocaleString("ru-RU")} ming` : "Cheklovsiz"}</button>))}
            </div>
          </div>
          <div className="space-y-2">
            {([["Har kuni makiyaj qilaman", wearsMakeup, setWearsMakeup], ["Ko‘z atrofi kremi kerak", includeEye, setIncludeEye], ["Haftalik niqob va peeling qo‘shilsin", includeWeekly, setIncludeWeekly]] as const).map(([t, v, fn]) => (
              <label key={t} className="flex items-center justify-between rounded-2xl bg-ivory px-3 py-2.5 text-[13px]">
                {t}
                <input type="checkbox" checked={v} onChange={(e) => fn(e.target.checked)} className="h-5 w-5 accent-[#B8955A]" />
              </label>
            ))}
          </div>
          <div>
            <div className="label">Brendlar (ixtiyoriy)</div>
            <div className="flex flex-wrap gap-2">
              {brands.map((b) => (<button key={b} onClick={() => setSelBrands((x) => (x.includes(b) ? x.filter((y) => y !== b) : [...x, b]))} className={`chip ${selBrands.includes(b) ? "chip-active" : ""}`}>{b}</button>))}
            </div>
          </div>
          <button disabled={!canBuild} onClick={build} className="btn-dark w-full"><ISpark size={18} /> Parvarish rejasini tuzish</button>
          {!canBuild && <p className="text-center text-[11.5px] text-espresso-muted">Avval teri turingizni tanlang</p>}
        </div>
      </section>

      {routine && (
        <section id="natija" className="mt-8 px-5">
          <p className="rounded-3xl bg-champagne-soft/40 p-4 font-serif text-[19px] leading-snug">{summary}</p>
          <Block title="Ertalab" icon={<ISun size={18} />} items={routine.am} />
          <Block title="Kechqurun" icon={<span className="text-[15px]">☾</span>} items={routine.pm} />
          {routine.weekly.length > 0 && <Block title="Haftada 1–2 marta" icon={<IWand size={17} />} items={routine.weekly} />}

          <div className="card mt-6 p-4">
            <h2 className="font-serif text-[22px] font-semibold">Qanday boshlash kerak</h2>
            <p className="mt-1 text-[12.5px] text-espresso-muted">Hammasini birdaniga boshlamang: noqulaylik bo‘lsa, qaysi mahsulotdan ekanini darhol bilasiz.</p>
            <ol className="mt-3 space-y-3">
              {startPlan(routine).map((w) => (
                <li key={w.week} className="flex gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-espresso text-[11px] font-bold text-champagne-light">{w.week}-h</span>
                  <div>
                    <div className="text-[13.5px] font-semibold">{w.week}-hafta · {w.title}</div>
                    <div className="text-[12px] text-espresso-soft">{w.products.map((p) => p.name.split(" — ")[0]).join(", ")}</div>
                    <div className="mt-0.5 text-[11.5px] text-espresso-muted">{w.tip}</div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4 rounded-2xl bg-champagne-soft/40 p-3 text-[12px] leading-relaxed">
              <b>Sinov (patch-test):</b> har yangi vositani avval 48 soat davomida quloq orqasiga yoki iyak ostiga ozgina surib ko‘ring. Qizarish, qichishish yoki toshma bo‘lsa — ishlatmang. Belgilar kuchli bo‘lsa yoki yuz shishsa, shifokorga murojaat qiling.
            </div>
          </div>

          {routine.notes.length > 0 && (
            <div className="mt-5 space-y-1.5 rounded-2xl bg-cream p-4">
              {routine.notes.map((n) => (<p key={n} className="text-[12.5px] leading-relaxed text-espresso-soft">• {n}</p>))}
            </div>
          )}

          <div className="card mt-5 p-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-[12px] text-espresso-muted">{routine.products.length} ta mahsulot</div>
                <div className="text-[22px] font-semibold">{som(routine.total)}</div>
              </div>
              {budget > 0 && <div className="text-[12px] text-emerald-700">Byudjet: {som(budget)}</div>}
            </div>
            <button onClick={() => { routine.products.forEach((p) => add({ productId: p.id, shadeId: p.shades[0]?.id, sizeId: p.sizes?.find((s) => s.id !== "mini")?.id })); toast(`${routine.products.length} ta mahsulot savatga qo‘shildi`, { label: "Savat", href: "/savat" }); }} className="btn-gold mt-3 w-full"><IBag size={18} /> Butun rejani savatga qo‘shish</button>
            {routine.products.some(hasMini) && (
              <button onClick={() => { const minis = routine.products.filter(hasMini); minis.forEach((p) => add({ productId: p.id, sizeId: "mini" })); toast(`${minis.length} ta probnik savatga qo‘shildi`, { label: "Savat", href: "/savat" }); }} className="btn-ghost mt-2 w-full">Avval probniklarni sinab ko‘rish ({routine.products.filter(hasMini).length} ta)</button>
            )}
            <Link href="/ai" className="btn-ghost mt-2 w-full">AI maslahatchiga savol berish</Link>
          </div>
        </section>
      )}
    </main>
  );
}

function Block({ title, icon, items }: { title: string; icon: React.ReactNode; items: RoutineItem[] }) {
  return (
    <div className="mt-6">
      <h2 className="flex items-center gap-2 font-serif text-[24px] font-semibold">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-espresso text-champagne-light">{icon}</span>
        {title}
      </h2>
      <ol className="mt-3 space-y-2.5">
        {items.map((it, i) => (
          <li key={it.step + it.product.id} className="card flex gap-3 p-3">
            <div className="flex flex-col items-center">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-champagne-soft text-[11px] font-bold text-champagne-deep">{i + 1}</span>
              {i < items.length - 1 && <span className="mt-1 w-px flex-1 bg-line" />}
            </div>
            <Link href={`/mahsulot/${it.product.slug}`} className="h-[72px] w-[60px] shrink-0 overflow-hidden rounded-xl bg-cream"><ProductVisual product={it.product} className="h-full w-full" /></Link>
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-champagne-deep">{STEP_UZ[it.step]}</div>
              <Link href={`/mahsulot/${it.product.slug}`} className="line-clamp-2 text-[13.5px] font-medium leading-snug">{it.product.name}</Link>
              <div className="mt-0.5 text-[11.5px] text-espresso-soft">{it.reasons.slice(0, 2).join(" · ")}</div>
              {it.how && <div className="mt-1 text-[11px] text-espresso-muted">{it.how}</div>}
              <div className="mt-1 flex items-center gap-2 text-[12.5px] font-semibold">{som(unitPrice(it.product))}{hasMini(it.product) && <span className="rounded-full bg-champagne-soft px-2 py-0.5 text-[10.5px] font-semibold text-champagne-deep">probnik bor</span>}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
