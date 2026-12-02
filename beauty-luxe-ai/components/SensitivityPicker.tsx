"use client";
import { useStore } from "@/lib/store";
import { SENSITIVITIES } from "@/lib/sensitivity";
import { useCatalog } from "./Providers";

/** “Menga to'g'ri kelmaydi” — profilga saqlanadi va barcha AI tavsiyalarida hisobga olinadi */
export function SensitivityPicker({ compact = false }: { compact?: boolean }) {
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const { byId } = useCatalog();
  const sel = profile.sensitivities ?? [];
  const toggle = (id: string) => setProfile({ sensitivities: sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id] });
  const preg = SENSITIVITIES.find((s) => s.id === "pregnancy");
  return (
    <div>
      {!compact && <p className="mb-2 text-[12px] leading-relaxed text-espresso-muted">Belgilaganlaringiz tarkibida bo‘lgan mahsulotlar AI tavsiyalariga kiritilmaydi, mahsulot sahifasida esa ogohlantirish chiqadi.</p>}
      <div className="flex flex-wrap gap-2">
        {SENSITIVITIES.map((s) => (
          <button key={s.id} type="button" onClick={() => toggle(s.id)} className={`chip ${sel.includes(s.id) ? "border-red-800 bg-red-800 text-ivory" : ""}`}>{s.label}</button>
        ))}
      </div>
      {sel.includes("pregnancy") && preg?.note && <p className="mt-2 rounded-2xl bg-cream p-3 text-[12px]">{preg.note}</p>}
      {!!profile.avoidProducts?.length && (
        <div className="mt-3">
          <div className="label">Sizga noqulaylik bergan mahsulotlar (qayta tavsiya qilinmaydi)</div>
          <div className="flex flex-wrap gap-2">
            {profile.avoidProducts.map((id) => (
              <button key={id} type="button" onClick={() => setProfile({ avoidProducts: profile.avoidProducts!.filter((x) => x !== id) })} className="chip" title="Ro‘yxatdan olib tashlash">
                {byId.get(id)?.name.split(" — ")[0] ?? id} ✕
              </button>
            ))}
          </div>
        </div>
      )}
      {!compact && <p className="mt-2 text-[11px] text-espresso-muted">Tekshiruv mahsulot tarkibi bo‘yicha qilinadi. Kuchli allergiyangiz bo‘lsa, xariddan oldin to‘liq tarkibni o‘zingiz ham o‘qing.</p>}
    </div>
  );
}
