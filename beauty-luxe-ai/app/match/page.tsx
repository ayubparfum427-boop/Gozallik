"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useCatalog } from "@/components/Providers";
import { TopBar } from "@/components/ui";
import { RecCard } from "@/components/RecCard";
import { ICompare, ISpark, IWand } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { STYLES } from "@/lib/catalog-data";
import { COVERAGE_UZ, FACE_FINISH_UZ, FAMILY_UZ, LIP_FINISH_UZ, UNDERTONE_UZ, foundationMatches, lipstickMatches, styleName } from "@/lib/match";
import { track } from "@/lib/analytics";
import type { Coverage, FaceFinish, LipFinish, StyleId, Undertone } from "@/lib/types";

type Need = "lab" | "tonal" | "ikkalasi";
const BUDGETS = [0, 200000, 300000, 500000];

export default function MatchPage() {
  const { products, brands } = useCatalog();
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const compareCount = useStore((s) => s.compare.length);
  const [need, setNeed] = useState<Need>("lab");
  const [shown, setShown] = useState(false);

  const p = profile;
  const ut = p.analysis?.undertone ?? p.undertone;
  const depth = p.analysis?.depth ?? p.depth;

  const lips = useMemo(() => (shown && need !== "tonal" ? lipstickMatches(products, p, { limit: 4 }) : []), [shown, need, products, p]);
  const bases = useMemo(() => (shown && need !== "lab" ? foundationMatches(products, p, { limit: 3 }) : []), [shown, need, products, p]);

  const summary = useMemo(() => {
    if (!lips.length) return "";
    const fam = lips[0].shade?.family;
    const parts = [ut ? UNDERTONE_UZ[ut] : "", fam ? FAMILY_UZ[fam] : "", "lab bo‘yog‘i"].filter(Boolean).join(" ");
    const fin = p.lipFinish ? `, ${LIP_FINISH_UZ[p.lipFinish]} finish` : "";
    return `Tanlovlaringizga ko‘ra ${parts}${fin} mos keladi. Mana sinab ko‘rishingiz mumkin bo‘lgan ${Math.min(3, lips.length)} ta variant.`;
  }, [lips, ut, p.lipFinish]);

  const Chip = ({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) => (
    <button onClick={onClick} className={`chip ${on ? "chip-active" : ""}`}>{children}</button>
  );

  return (
    <main className="pb-nav">
      <TopBar title="Beauty Match" />
      <section className="px-5 pt-5">
        <div className="eyebrow">Shaxsiy moslashtirish</div>
        <h1 className="h-display mt-2 text-[32px]">Sizga mos mahsulotlar</h1>
        <p className="mt-2 text-[13px] text-espresso-muted">Faqat do‘kon katalogidagi, omborda bor mahsulotlar tavsiya etiladi. Narx va ranglar bazadan olinadi.</p>

        <div className="card mt-5 space-y-5 p-4">
          <div>
            <div className="label">Nima kerak?</div>
            <div className="flex flex-wrap gap-2">
              <Chip on={need === "lab"} onClick={() => setNeed("lab")}>Lab bo‘yog‘i</Chip>
              <Chip on={need === "tonal"} onClick={() => setNeed("tonal")}>Tonal / BB / CC</Chip>
              <Chip on={need === "ikkalasi"} onClick={() => setNeed("ikkalasi")}>Ikkalasi</Chip>
            </div>
          </div>
          <div>
            <div className="label">Makiyaj uslubi</div>
            <div className="flex flex-wrap gap-2">
              {STYLES.map((s) => (<Chip key={s.id} on={p.style === s.id} onClick={() => setProfile({ style: p.style === s.id ? undefined : (s.id as StyleId) })}>{s.name}</Chip>))}
            </div>
          </div>
          <div>
            <div className="label flex items-center justify-between">
              <span>Teri toni (undertone)</span>
              <Link href="/tahlil" className="flex items-center gap-1 text-champagne-deep"><IWand size={14} /> Kamera bilan aniqlash</Link>
            </div>
            {p.analysis ? (
              <div className="flex items-center gap-3 rounded-2xl bg-cream p-3 text-[12.5px]">
                <span className="h-8 w-8 rounded-full" style={{ background: p.analysis.hex }} />
                <span className="flex-1">Tahlil: <b>{p.analysis.toneRange}</b>, ehtimoliy undertone — <b>{UNDERTONE_UZ[p.analysis.undertone]}</b></span>
                <button className="text-[11.5px] underline" onClick={() => setProfile({ analysis: undefined })}>O‘chirish</button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {(["warm", "cool", "neutral", "olive"] as Undertone[]).map((u) => (<Chip key={u} on={p.undertone === u} onClick={() => setProfile({ undertone: p.undertone === u ? undefined : u })}>{UNDERTONE_UZ[u][0].toUpperCase() + UNDERTONE_UZ[u].slice(1)}</Chip>))}
                </div>
                <p className="mt-2 text-[11px] text-espresso-muted">Bilmasangiz: bilakdagi tomirlar yashilroq ko‘rinsa — odatda iliq, ko‘kimtir/binafsha — sovuq, ikkalasi ham — neytral.</p>
                <div className="mt-3">
                  <div className="label">Teri chuqurligi: {depth ? depth : "tanlanmagan"}</div>
                  <input type="range" min={1} max={10} step={0.5} value={depth ?? 4} onChange={(e) => setProfile({ depth: Number(e.target.value) })} className="range range-light w-full" />
                  <div className="mt-1 h-3 rounded-full" style={{ background: "linear-gradient(90deg,#F3D9C6,#E2B996,#C99572,#A06E4E,#6E4630,#3F271B)" }} />
                </div>
              </>
            )}
          </div>
          {need !== "tonal" && (
            <div>
              <div className="label">Lab finishi</div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(LIP_FINISH_UZ) as LipFinish[]).map((f) => (<Chip key={f} on={p.lipFinish === f} onClick={() => setProfile({ lipFinish: p.lipFinish === f ? undefined : f })}>{LIP_FINISH_UZ[f]}</Chip>))}
              </div>
            </div>
          )}
          {need !== "lab" && (
            <>
              <div>
                <div className="label">Tonal finishi</div>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(FACE_FINISH_UZ) as FaceFinish[]).map((f) => (<Chip key={f} on={p.faceFinish === f} onClick={() => setProfile({ faceFinish: p.faceFinish === f ? undefined : f })}>{FACE_FINISH_UZ[f]}</Chip>))}
                </div>
              </div>
              <div>
                <div className="label">Qoplama</div>
                <div className="flex flex-wrap gap-2">
                  {(["light", "medium", "full"] as Coverage[]).map((c) => (<Chip key={c} on={p.coverage === c} onClick={() => setProfile({ coverage: p.coverage === c ? undefined : c })}>{COVERAGE_UZ[c]}</Chip>))}
                </div>
              </div>
            </>
          )}
          <div>
            <div className="label">Bir mahsulot uchun byudjet</div>
            <div className="flex flex-wrap gap-2">
              {BUDGETS.map((b) => (<Chip key={b} on={(p.budget ?? 0) === b} onClick={() => setProfile({ budget: b || undefined })}>{b ? `${b / 1000} ming so‘mgacha` : "Farqi yo‘q"}</Chip>))}
            </div>
          </div>
          <div>
            <div className="label">Brendlar (ixtiyoriy)</div>
            <div className="flex flex-wrap gap-2">
              {brands.map((b) => (<Chip key={b} on={!!p.brands?.includes(b)} onClick={() => setProfile({ brands: p.brands?.includes(b) ? p.brands.filter((x) => x !== b) : [...(p.brands ?? []), b] })}>{b}</Chip>))}
            </div>
          </div>
          <button onClick={() => { setShown(true); track("match_built", { need, style: p.style }); }} className="btn-dark w-full"><ISpark size={18} /> Mos mahsulotlarni topish</button>
        </div>
      </section>

      {shown && (
        <section className="mt-8 px-5">
          {summary && <p className="mb-4 rounded-3xl bg-champagne-soft/40 p-4 font-serif text-[19px] leading-snug">{summary}</p>}
          {lips.length === 0 && bases.length === 0 && (
            <p className="rounded-2xl bg-cream p-4 text-[13px]">Tanlangan shartlarga (byudjet, brend) mos mahsulot katalogda topilmadi. Byudjet yoki brend filtrini yumshatib ko‘ring.</p>
          )}
          {need !== "tonal" && lips.length > 0 && <h2 className="h-display mb-3 text-[24px]">Lab bo‘yoqlari</h2>}
          <div className="space-y-4">
            {lips.map((r) => (<RecCard key={r.product.id + r.shade?.id} rec={r} />))}
          </div>
          {bases.length > 0 && <h2 className="h-display mb-3 mt-8 text-[24px]">Tonal mahsulotlar</h2>}
          {bases.length > 0 && !depth && !p.analysis && <p className="mb-3 text-[12px] text-espresso-muted">Ton tavsiyasi uchun teri chuqurligini tanlang yoki kamera tahlilidan o‘ting.</p>}
          <div className="space-y-4">
            {bases.map((r) => (<RecCard key={r.product.id} rec={r} />))}
          </div>
          {p.style && <p className="mt-5 text-center text-[12px] text-espresso-muted">To‘liq “{styleName(p.style)}” obrazi kerakmi? <Link href={`/full-look?style=${p.style}`} className="font-semibold underline">Full Look</Link></p>}
        </section>
      )}

      {compareCount > 1 && (
        <Link href="/taqqoslash" className="btn-gold fixed bottom-[104px] left-1/2 z-40 -translate-x-1/2 shadow-glow">
          <ICompare size={18} /> Taqqoslash ({compareCount})
        </Link>
      )}
    </main>
  );
}
