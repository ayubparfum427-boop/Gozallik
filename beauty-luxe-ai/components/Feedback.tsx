"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore, type FeedbackResult, type Purchase } from "@/lib/store";
import { useCatalog, useToast } from "./Providers";
import { ProductVisual } from "./ProductVisual";
import { Sheet } from "./ui";
import { Complements } from "./Complements";
import { conflicts, isSafe, SENSITIVITIES } from "@/lib/sensitivity";
import { shortDate } from "@/lib/format";
import type { Complement } from "@/lib/complements";

const DAY = 86400000;
const SYMPTOMS = ["Qizarish", "Qichishish", "Achishish", "Toshma yoki husnbuzar", "Quruqlik yoki po‘st tashlash", "Shishish"];
const ALL_IDS = SENSITIVITIES.filter((s) => s.id !== "pregnancy").map((s) => s.id);

export function isDue(p: Purchase, now = Date.now()) {
  if (!p.feedback) return now >= p.boughtAt + 7 * DAY;
  return p.feedback.result === "neutral" && !!p.askAgainAt && now >= p.askAgainAt;
}

/** Bosh sahifa va profil uchun: vaqti kelgan xaridlar bo'yicha savol */
export function FeedbackPrompt() {
  const purchases = useStore((s) => s.purchases);
  const hydrated = useStore((s) => s.hydrated);
  const { byId } = useCatalog();
  const [open, setOpen] = useState<{ p: Purchase; r: FeedbackResult } | null>(null);
  const due = hydrated ? purchases.filter((p) => isDue(p) && byId.has(p.productId)) : [];
  if (!due.length && !open) return null;
  const cur = due[0];
  const prod = cur ? byId.get(cur.productId) : undefined;
  return (
    <>
      {cur && prod && (
        <div className="card mx-5 mt-5 flex gap-3 p-4">
          <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-cream"><ProductVisual product={prod} className="h-full w-full" /></div>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold">{prod.name.split(" — ")[0]} sizga qanday ta’sir qildi?</div>
            <div className="text-[11.5px] text-espresso-muted">{shortDate(cur.boughtAt)} xarid qilingan{due.length > 1 ? ` · yana ${due.length - 1} ta savol` : ""}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button onClick={() => setOpen({ p: cur, r: "liked" })} className="chip h-8 px-3 text-[12px]">Yoqdi</button>
              <button onClick={() => setOpen({ p: cur, r: "neutral" })} className="chip h-8 px-3 text-[12px]">Farq sezilmadi</button>
              <button onClick={() => setOpen({ p: cur, r: "reaction" })} className="chip h-8 border-red-300 px-3 text-[12px] text-red-800">Noqulaylik bo‘ldi</button>
            </div>
          </div>
        </div>
      )}
      {open && <FeedbackFlow purchase={open.p} initial={open.r} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Profil sahifasi: barcha xaridlar va istalgan vaqtda fikr bildirish */
export function PurchasesList() {
  const purchases = useStore((s) => s.purchases);
  const { byId } = useCatalog();
  const [open, setOpen] = useState<{ p: Purchase; r: FeedbackResult } | null>(null);
  if (!purchases.length) return <p className="mt-2 text-[13px] text-espresso-muted">Xarid qilgan mahsulotlaringiz shu yerda chiqadi — ular haqida fikr bildirishingiz mumkin.</p>;
  const label: Record<FeedbackResult, string> = { liked: "Yoqdi", neutral: "Farq sezilmadi", reaction: "Noqulaylik" };
  return (
    <div className="mt-2 divide-y divide-line">
      {purchases.slice(0, 12).map((pu) => {
        const p = byId.get(pu.productId);
        if (!p) return null;
        return (
          <div key={pu.id} className="flex items-center gap-3 py-2.5">
            <div className="h-11 w-10 shrink-0 overflow-hidden rounded-lg bg-cream"><ProductVisual product={p} className="h-full w-full" /></div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium">{p.name.split(" — ")[0]}</div>
              <div className="text-[11px] text-espresso-muted">{shortDate(pu.boughtAt)}{pu.feedback ? ` · ${label[pu.feedback.result]}` : ""}</div>
            </div>
            <select value="" onChange={(e) => e.target.value && setOpen({ p: pu, r: e.target.value as FeedbackResult })} className="rounded-full border border-line bg-white px-2.5 py-1.5 text-[11.5px] outline-none">
              <option value="">Fikr bildirish</option>
              <option value="liked">Yoqdi</option>
              <option value="neutral">Farq sezilmadi</option>
              <option value="reaction">Noqulaylik bo‘ldi</option>
            </select>
          </div>
        );
      })}
      {open && <FeedbackFlow purchase={open.p} initial={open.r} onClose={() => setOpen(null)} />}
    </div>
  );
}

export function FeedbackFlow({ purchase, initial, onClose }: { purchase: Purchase; initial: FeedbackResult; onClose: () => void }) {
  const { byId, products } = useCatalog();
  const toast = useToast();
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const setFeedback = useStore((s) => s.setFeedback);
  const p = byId.get(purchase.productId)!;
  const [step, setStep] = useState<"symptoms" | "done">(initial === "reaction" ? "symptoms" : "done");
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const suspects = useMemo(() => SENSITIVITIES.filter((s) => ALL_IDS.includes(s.id) && conflicts(p, [s.id]).length > 0), [p]);
  const [chosen, setChosen] = useState<string[]>(() => suspects.map((s) => s.id).filter((id) => !profile.sensitivities?.includes(id)));

  function submit() {
    if (sent) return;
    setSent(true);
    setFeedback(purchase.id, initial, symptoms);
    if (initial === "reaction") setProfile({ avoidProducts: Array.from(new Set([...(profile.avoidProducts ?? []), p.id])) });
    let vid = "";
    try {
      vid = localStorage.getItem("bl-vid") ?? "";
    } catch {
      /* ignore */
    }
    fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: p.id, orderNumber: purchase.orderNumber, result: initial, symptoms, visitorId: vid }) }).catch(() => {});
  }

  // muqobillar: shu qadam/kategoriyadan, tanlangan ingrediyentlarsiz
  const alternatives: Complement[] = useMemo(() => {
    if (initial !== "reaction") return [];
    const sens = Array.from(new Set([...(profile.sensitivities ?? []), ...chosen]));
    const avoid = [...(profile.avoidProducts ?? []), p.id];
    const st = profile.skinType;
    return products
      .filter((x) => x.id !== p.id && x.stock > 0 && (p.routine ? x.routine?.step === p.routine.step : x.category === p.category) && isSafe(x, sens, avoid))
      .sort((a, b) => Number(!!b.skinTypes?.includes(st ?? "-") || !!b.skinTypes?.includes("sezgir")) - Number(!!a.skinTypes?.includes(st ?? "-") || !!a.skinTypes?.includes("sezgir")) || b.rating - a.rating)
      .slice(0, 2)
      .map((x) => ({ product: x, reason: chosen.length ? `Muqobil — tarkibida ${chosen.map((id) => SENSITIVITIES.find((s) => s.id === id)?.label.toLowerCase()).join(", ")} yo‘q` : "Muqobil variant", shade: x.shades[0] }));
  }, [initial, profile, chosen, products, p]);

  const severe = symptoms.includes("Shishish");

  return (
    <Sheet open onClose={() => { if (!sent && step === "done") submit(); onClose(); }} title={p.name.split(" — ")[0]}>
      {step === "symptoms" && (
        <div>
          <p className="text-[13.5px]">Qanday noqulaylik bo‘ldi? (bir nechtasini tanlash mumkin)</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {SYMPTOMS.map((s) => (
              <button key={s} onClick={() => setSymptoms((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))} className={`chip ${symptoms.includes(s) ? "border-red-800 bg-red-800 text-ivory" : ""}`}>{s}</button>
            ))}
          </div>
          <button onClick={() => { setStep("done"); submit(); }} className="btn-dark mt-5 w-full">Davom etish</button>
        </div>
      )}

      {step === "done" && initial === "liked" && (
        <div>
          <p className="text-[14px] leading-relaxed">Ajoyib! Mahsulot sizga mos kelganidan xursandmiz. Fikringiz boshqa mijozlarga to‘g‘ri tanlashda yordam beradi.</p>
          <button onClick={() => { if (!sent) submit(); toast("Rahmat!"); onClose(); }} className="btn-dark mt-5 w-full">Yopish</button>
        </div>
      )}

      {step === "done" && initial === "neutral" && (
        <div>
          <p className="text-[14px] leading-relaxed">Ko‘p parvarish vositalari (ayniqsa serumlar) aniq natija berishi uchun 3–4 hafta muntazam ishlatish kerak. Ertalab SPF ishlatishni unutmang. 2 haftadan so‘ng yana so‘raymiz.</p>
          <Link href="/ai" onClick={() => !sent && submit()} className="btn-ghost mt-4 w-full">AI maslahatchidan so‘rash</Link>
          <button onClick={() => { if (!sent) submit(); onClose(); }} className="btn-dark mt-2 w-full">Yopish</button>
        </div>
      )}

      {step === "done" && initial === "reaction" && (
        <div className="space-y-4">
          {severe ? (
            <div className="rounded-2xl border border-red-300 bg-red-50 p-3.5 text-[13px] leading-relaxed text-red-900">
              <b>Mahsulotni darhol yuvib tashlang va boshqa ishlatmang.</b> Yuz yoki ko‘z atrofi shishgan bo‘lsa, shifokorga murojaat qiling. Nafas olish qiyinlashsa yoki tomoq shishsa — zudlik bilan <b>103</b> ga qo‘ng‘iroq qiling.
            </div>
          ) : (
            <div className="rounded-2xl bg-cream p-3.5 text-[13px] leading-relaxed">
              <b>Mahsulotni ishlatishni to‘xtating.</b> Yuzni iliq suv bilan yuving, bir necha kun faqat yumshoq tozalash vositasi va oddiy namlovchi krem ishlating, yangi vosita qo‘shmang. Belgilar 2–3 kunda o‘tmasa yoki kuchaysa — dermatologga murojaat qiling.
            </div>
          )}
          <p className="text-[12px] text-espresso-muted">Bu mahsulot endi sizga tavsiya qilinmaydi. Fikringiz do‘konga yuborildi.</p>

          {suspects.length > 0 && (
            <div className="rounded-2xl border border-line bg-white p-3.5">
              <div className="text-[13px] font-semibold">Ehtimoliy sabab — tarkibidagi:</div>
              <p className="mt-0.5 text-[11.5px] text-espresso-muted">Aniq sababni faqat shifokor aniqlay oladi. Belgilaganlaringizni “Menga to‘g‘ri kelmaydi” ro‘yxatiga qo‘shamiz — AI ular bor mahsulotlarni boshqa tavsiya qilmaydi.</p>
              <div className="mt-2 space-y-1.5">
                {suspects.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-[13px]">
                    <input type="checkbox" checked={chosen.includes(s.id) || !!profile.sensitivities?.includes(s.id)} disabled={!!profile.sensitivities?.includes(s.id)} onChange={(e) => setChosen((x) => (e.target.checked ? [...x, s.id] : x.filter((y) => y !== s.id)))} className="h-4 w-4 accent-[#7f1d1d]" />
                    {s.label}{profile.sensitivities?.includes(s.id) ? " (ro‘yxatda bor)" : ""}
                  </label>
                ))}
              </div>
              <button onClick={() => { setProfile({ sensitivities: Array.from(new Set([...(profile.sensitivities ?? []), ...chosen])) }); toast("“Menga to‘g‘ri kelmaydi” ro‘yxati yangilandi"); }} disabled={!chosen.length} className="btn-dark btn-sm mt-3 w-full">Ro‘yxatimga qo‘shish</button>
            </div>
          )}

          {alternatives.length > 0 && !severe && <Complements items={alternatives} title="Teringiz tinchlangach — muqobil variantlar" />}
          <button onClick={onClose} className="btn-ghost w-full">Yopish</button>
        </div>
      )}
    </Sheet>
  );
}
