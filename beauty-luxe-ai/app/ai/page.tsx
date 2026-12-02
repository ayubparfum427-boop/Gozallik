"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCatalog } from "@/components/Providers";
import { TopBar } from "@/components/ui";
import { RecCard } from "@/components/RecCard";
import { ICamera, IChat, ISpark, IWand } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { STYLES } from "@/lib/catalog-data";
import { foundationMatches, lipstickMatches, LIP_FINISH_UZ, UNDERTONE_UZ, type Rec } from "@/lib/match";
import { track } from "@/lib/analytics";
import type { BeautyProfile, LipFinish, StyleId, Undertone } from "@/lib/types";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  recs?: { productId: string; shadeId?: string; reason: string }[];
  questions?: string[];
}

const QUICK = ["Har kuni uchun tabiiy lab bo‘yog‘i kerak", "Yog‘li terim uchun parvarish tartibi kerak", "Tonal krem tanlashga yordam bering", "Qanday SPF tanlay?", "Kechki tadbir uchun obraz", "Quruq teri uchun nurli tonal"];

// ——— Yo'naltiruvchi savollar (AI kalitisiz ham ishlaydi) ———
type Need = "lab" | "tonal" | "obraz";
function Guided() {
  const { products } = useCatalog();
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const [step, setStep] = useState(0);
  const [need, setNeed] = useState<Need | null>(null);
  const [local, setLocal] = useState<BeautyProfile>({});
  const merged = { ...profile, ...local };
  const recs: Rec[] = useMemo(() => {
    if (step < 5 || !need) return [];
    if (need === "lab") return lipstickMatches(products, merged, { limit: 3 });
    if (need === "tonal") return foundationMatches(products, merged, { limit: 3 });
    return [...lipstickMatches(products, merged, { limit: 2 }), ...foundationMatches(products, merged, { limit: 1 })];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, need, products, JSON.stringify(merged)]);

  const Q = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="animate-fadeUp">
      <div className="mb-3 flex items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-espresso text-champagne-light"><ISpark size={15} /></span>
        <p className="rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-[14px] shadow-sm">{title}</p>
      </div>
      <div className="flex flex-wrap gap-2 pl-10">{children}</div>
    </div>
  );
  const next = (patch: BeautyProfile = {}) => {
    setLocal((l) => ({ ...l, ...patch }));
    setStep((s) => s + 1);
  };

  return (
    <div className="space-y-6">
      <Q title="Salom! Bugun sizga nima topib beray?">
        {([["lab", "Lab bo‘yog‘i"], ["tonal", "Tonal / BB / CC"], ["obraz", "Ikkalasi — obraz uchun"]] as [Need, string][]).map(([k, v]) => (
          <button key={k} onClick={() => { setNeed(k); setStep(1); }} className={`chip ${need === k ? "chip-active" : ""}`}>{v}</button>
        ))}
        <Link href="/parvarish" className="chip border-champagne">Teri parvarishi (krem, serum, SPF)</Link>
      </Q>
      {step >= 1 && (
        <Q title="Qaysi uslubdagi makiyajni yoqtirasiz?">
          {STYLES.map((s) => (<button key={s.id} onClick={() => next({ style: s.id as StyleId })} className={`chip ${local.style === s.id ? "chip-active" : ""}`}>{s.name}</button>))}
        </Q>
      )}
      {step >= 2 && (
        <Q title={profile.analysis ? `Kamera tahlilingiz bo‘yicha undertone taxminan “${UNDERTONE_UZ[profile.analysis.undertone]}”. Shundan foydalanaymi?` : "Teri toningiz issiq, sovuq yoki neytralmi? Bilmasangiz, kamera bilan taxminan aniqlab beraman."}>
          {profile.analysis && <button onClick={() => next({ undertone: profile.analysis!.undertone })} className="chip">Ha, foydalaning</button>}
          {(["warm", "cool", "neutral", "olive"] as Undertone[]).map((u) => (<button key={u} onClick={() => next({ undertone: u })} className={`chip ${local.undertone === u ? "chip-active" : ""}`}>{UNDERTONE_UZ[u]}</button>))}
          <button onClick={() => next({})} className="chip">Bilmayman</button>
          <Link href="/tahlil" className="chip border-champagne"><IWand size={14} /> Kamera bilan aniqlash</Link>
        </Q>
      )}
      {step >= 3 && (
        <Q title={need === "tonal" ? "Qanday qoplama yoqadi?" : "Qaysi finish yoqadi?"}>
          {need === "tonal"
            ? ([["light", "Yengil"], ["medium", "O‘rtacha"], ["full", "To‘liq"]] as const).map(([k, v]) => (<button key={k} onClick={() => next({ coverage: k })} className={`chip ${local.coverage === k ? "chip-active" : ""}`}>{v}</button>))
            : (Object.keys(LIP_FINISH_UZ) as LipFinish[]).map((f) => (<button key={f} onClick={() => next({ lipFinish: f })} className={`chip ${local.lipFinish === f ? "chip-active" : ""}`}>{LIP_FINISH_UZ[f]}</button>))}
          <button onClick={() => next({})} className="chip">Farqi yo‘q</button>
        </Q>
      )}
      {step >= 4 && (
        <Q title="Bitta mahsulot uchun byudjetingiz qancha?">
          {[200000, 300000, 500000, 0].map((b) => (<button key={b} onClick={() => next({ budget: b || undefined })} className={`chip ${(local.budget ?? -1) === b ? "chip-active" : ""}`}>{b ? `${b / 1000} ming so‘mgacha` : "Farqi yo‘q"}</button>))}
        </Q>
      )}
      {step >= 5 && (
        <div className="animate-fadeUp space-y-4">
          <div className="flex items-start gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-espresso text-champagne-light"><ISpark size={15} /></span>
            <p className="rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-[14px] shadow-sm">
              {recs.length ? "Katalogimizdan siz uchun tanladim. Har birini kamerada sinab ko‘ring — rang mosligi taxminiy, yakuniy qarorni o‘z ko‘zingiz bilan qiling." : "Afsus, bu shartlarga mos mahsulot topilmadi. Byudjetni oshirib yoki “Farqi yo‘q”ni tanlab ko‘ring."}
            </p>
          </div>
          {recs.map((r) => (<RecCard key={r.product.id + r.shade?.id} rec={r} />))}
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={() => { setStep(0); setNeed(null); setLocal({}); }}>Qaytadan</button>
            <button className="btn-dark flex-1" onClick={() => setProfile(local)}>Profilga saqlash</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AIPage() {
  const { byId } = useCatalog();
  const profile = useStore((s) => s.profile);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [tab, setTab] = useState<"guided" | "chat">("guided");
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/ai").then((r) => r.json()).then((j) => { setEnabled(!!j.enabled); if (j.enabled) setTab("chat"); }).catch(() => setEnabled(false));
  }, []);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [msgs, busy]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setErr("");
    const next: ChatMsg[] = [...msgs, { role: "user", content: text.trim() }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    track("ai_message", { n: next.length });
    try {
      const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })), profile }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Xatolik");
      setMsgs((m) => [...m, { role: "assistant", content: j.reply, recs: j.recommendations, questions: j.questions }]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pb-[170px]">
      <TopBar title="AI maslahatchi" />
      <section className="px-5 pt-4">
        <div className="flex rounded-full bg-cream p-1">
          <button onClick={() => setTab("guided")} className={`flex-1 rounded-full py-2 text-[13px] font-semibold ${tab === "guided" ? "bg-white shadow-sm" : "text-espresso-muted"}`}>Savol-javob</button>
          <button onClick={() => setTab("chat")} className={`flex-1 rounded-full py-2 text-[13px] font-semibold ${tab === "chat" ? "bg-white shadow-sm" : "text-espresso-muted"}`}>Erkin suhbat</button>
        </div>
        <Link href="/tahlil" className="mt-3 flex items-center gap-3 rounded-2xl border border-champagne/30 bg-champagne-soft/30 p-3 text-[12.5px]">
          <ICamera size={18} className="text-champagne-deep" />
          <span className="flex-1">{profile.analysis ? `Tahlil natijangiz hisobga olinadi: ${profile.analysis.toneRange}, ${UNDERTONE_UZ[profile.analysis.undertone]} (taxminiy)` : "Ixtiyoriy: kamera yoki rasm orqali teri toningizni taxminan aniqlang"}</span>
        </Link>
      </section>

      <section className="mt-5 px-5">
        {tab === "guided" ? (
          <Guided />
        ) : enabled === false ? (
          <div className="card p-5 text-center">
            <IChat size={28} className="mx-auto text-champagne-deep" />
            <h3 className="h-display mt-2 text-[22px]">Erkin suhbat hali ulanmagan</h3>
            <p className="mt-2 text-[13px] text-espresso-muted">Do‘kon administratori AI kalitini ulaganidan so‘ng bu yerda erkin yozishingiz mumkin bo‘ladi. Hozircha “Savol-javob” rejimi orqali to‘liq tavsiya oling.</p>
            <button className="btn-dark mt-4" onClick={() => setTab("guided")}>Savol-javobga o‘tish</button>
          </div>
        ) : (
          <div className="space-y-4">
            {msgs.length === 0 && (
              <div className="flex items-start gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-espresso text-champagne-light"><ISpark size={15} /></span>
                <p className="rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-[14px] shadow-sm">Assalomu alaykum! Men Beauty Luxe go‘zallik maslahatchisiman. Qanday mahsulot qidiryapsiz? Uslub, teri toni, finish va byudjetingizni aytsangiz, katalogimizdan aniq tanlab beraman.</p>
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end"><p className="max-w-[80%] rounded-2xl rounded-tr-sm bg-espresso px-4 py-3 text-[14px] text-ivory">{m.content}</p></div>
              ) : (
                <div key={i} className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-espresso text-champagne-light"><ISpark size={15} /></span>
                    <p className="whitespace-pre-line rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-[14px] shadow-sm">{m.content}</p>
                  </div>
                  {m.recs?.map((r) => {
                    const p = byId.get(r.productId);
                    if (!p) return null;
                    return <RecCard key={r.productId + r.shadeId} rec={{ product: p, shade: p.shades.find((s) => s.id === r.shadeId), score: 0, reasons: [] }} extraReason={r.reason} />;
                  })}
                  {m.questions && m.questions.length > 0 && i === msgs.length - 1 && (
                    <div className="flex flex-wrap gap-2 pl-10">{m.questions.map((q) => (<button key={q} onClick={() => setInput(q + " ")} className="chip text-left">{q}</button>))}</div>
                  )}
                </div>
              )
            )}
            {busy && <div className="flex items-center gap-2 pl-10 text-[13px] text-espresso-muted"><span className="h-2 w-2 animate-pulse rounded-full bg-champagne" /> Katalogdan tanlanmoqda…</div>}
            {err && <p className="rounded-2xl bg-red-50 p-3 text-[13px] text-red-800">{err}</p>}
            <div ref={endRef} />
          </div>
        )}
      </section>

      {tab === "chat" && enabled && (
        <div className="fixed inset-x-0 bottom-[92px] z-40 mx-auto max-w-[520px] px-4">
          {msgs.length === 0 && (
            <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto">{QUICK.map((q) => (<button key={q} onClick={() => send(q)} className="chip shrink-0 bg-white">{q}</button>))}</div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-center gap-2 rounded-full border border-line bg-white p-1.5 pl-4 shadow-soft">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Savolingizni yozing…" className="h-10 flex-1 bg-transparent text-[14px] outline-none" />
            <button disabled={busy || !input.trim()} className="btn-dark h-10 px-4 text-[13px]">Yuborish</button>
          </form>
        </div>
      )}
    </main>
  );
}
