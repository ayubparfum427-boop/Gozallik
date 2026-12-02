"use client";
// Admin: mahsulot tahrirlash oynasi (AI tahlil bilan)
import { useState } from "react";
import { useSettings, useToast } from "@/components/Providers";
import { ProductVisual } from "@/components/ProductVisual";
import { ITrash } from "@/components/Icons";
import { CONCERNS, SKIN_TYPES, STYLES } from "@/lib/catalog-data";
import { FAMILY_UZ, UNDERTONE_UZ } from "@/lib/match";
import type { Suggestion } from "@/lib/product-analysis";
import type { Product, Shade, StyleId } from "@/lib/types";

const VISUALS = ["lipstick", "lipgloss", "foundation", "tube", "concealer", "compact", "palette", "mascara", "perfume", "jar", "serum", "brush", "sponge", "pencil", "spray"];
const TRYON = ["", "lip", "foundation", "bb", "cc", "concealer", "blush", "bronzer", "highlighter", "powder"];

export const blankProduct = (): Product => ({ id: `p-${Date.now().toString(36)}`, slug: "", brand: "", name: "", category: "lab", price: 0, description: "", visual: "lipstick", shades: [], styles: [], tags: [], rating: 5, reviews: 0, stock: 10, active: true });

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (<div><label className="label">{label}</label>{children}</div>);
}

export function Editor({ p, onChange, onSave, onHide, busy }: { p: Product; onChange: (p: Product) => void; onSave: () => void; onHide: () => void; busy: boolean }) {
  const { categories: CATEGORIES, collections: COLLECTIONS } = useSettings();
  const set = (k: keyof Product, v: unknown) => onChange({ ...p, [k]: v } as Product);
  const setShade = (i: number, patch: Partial<Shade>) => onChange({ ...p, shades: p.shades.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  return (
    <div className="space-y-3">
      <div className="mx-auto h-36 w-36 overflow-hidden rounded-3xl bg-cream"><ProductVisual product={p} className="h-full w-full" /></div>
      <F label="Nomi"><input className="input" value={p.name} onChange={(e) => set("name", e.target.value)} /></F>
      <div className="grid grid-cols-2 gap-2">
        <F label="Brend"><input className="input" value={p.brand} onChange={(e) => set("brand", e.target.value)} /></F>
        <F label="Slug (URL)"><input className="input" value={p.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} /></F>
        <F label="Narx (so‘m)"><input className="input" type="number" value={p.price} onChange={(e) => set("price", Number(e.target.value))} /></F>
        <F label="Eski narx"><input className="input" type="number" value={p.oldPrice ?? ""} onChange={(e) => set("oldPrice", e.target.value ? Number(e.target.value) : undefined)} /></F>
        <F label="Ombordagi soni"><input className="input" type="number" value={p.stock} onChange={(e) => set("stock", Number(e.target.value))} /></F>
        <F label="Kategoriya"><select className="input" value={p.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}</select></F>
        <F label="Ko‘rinish (render)"><select className="input" value={p.visual} onChange={(e) => set("visual", e.target.value)}>{VISUALS.map((v) => (<option key={v}>{v}</option>))}</select></F>
        <F label="Virtual sinov"><select className="input" value={p.tryOn ?? ""} onChange={(e) => set("tryOn", e.target.value || undefined)}>{TRYON.map((v) => (<option key={v} value={v}>{v || "yo‘q"}</option>))}</select></F>
      </div>
      <F label="Rasm URL (haqiqiy mahsulot fotosurati)"><input className="input" value={p.image ?? ""} onChange={(e) => set("image", e.target.value || undefined)} placeholder="https://…" /></F>
      <F label="Tavsif"><textarea className="input h-24 py-3" value={p.description} onChange={(e) => set("description", e.target.value)} /></F>
      <F label="Tarkibi"><textarea className="input h-20 py-3" value={p.ingredients ?? ""} onChange={(e) => set("ingredients", e.target.value)} /></F>
      <AIAnalyze p={p} onChange={onChange} />
      <div className="grid grid-cols-2 gap-2">
        <F label="Finish"><select className="input" value={p.finish ?? ""} onChange={(e) => set("finish", e.target.value || undefined)}>{["", "matte", "satin", "gloss", "sheer", "natural", "dewy"].map((v) => (<option key={v} value={v}>{v || "—"}</option>))}</select></F>
        <F label="Qoplama"><select className="input" value={p.coverage ?? ""} onChange={(e) => set("coverage", e.target.value || undefined)}>{["", "sheer", "light", "medium", "full"].map((v) => (<option key={v} value={v}>{v || "—"}</option>))}</select></F>
        <F label="Parvarish qadami"><select className="input" value={p.routine?.step ?? ""} onChange={(e) => set("routine", e.target.value ? { step: e.target.value, time: p.routine?.time ?? "both" } : undefined)}>{["", "remove", "cleanse", "exfoliate", "tone", "serum", "eye", "moisturize", "spf", "mask"].map((v) => (<option key={v} value={v}>{v || "—"}</option>))}</select></F>
        <F label="Vaqti"><select className="input" value={p.routine?.time ?? ""} disabled={!p.routine} onChange={(e) => set("routine", { step: p.routine!.step, time: e.target.value })}>{["am", "pm", "both", "weekly"].map((v) => (<option key={v} value={v}>{v}</option>))}</select></F>
        <F label="Kolleksiya"><select className="input" value={p.collection ?? ""} onChange={(e) => set("collection", e.target.value || undefined)}><option value="">—</option>{COLLECTIONS.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}</select></F>
        <F label="Hajm (masalan 30 ml)"><input className="input" value={p.volume ?? ""} onChange={(e) => set("volume", e.target.value || undefined)} /></F>
        <F label="Teglar (vergul bilan)"><input className="input" value={p.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} /></F>
      </div>
      <ChipSet label="Uslublar" all={STYLES.map((x) => [x.id, x.name])} value={p.styles} onChange={(v) => set("styles", v as StyleId[])} />
      <ChipSet label="Teri turlari" all={[...SKIN_TYPES, "barcha turlar"].map((x) => [x, x])} value={p.skinTypes ?? []} onChange={(v) => set("skinTypes", v.length ? v : undefined)} />
      <ChipSet label="Muammolar" all={CONCERNS.map((x) => [x, x])} value={p.concerns ?? []} onChange={(v) => set("concerns", v.length ? v : undefined)} />
      <div className="flex flex-wrap gap-3 text-[13px]">
        {([["active", "Faol"], ["featured", "Tanlangan"], ["isNew", "Yangi"], ["isBestseller", "Bestseller"]] as [keyof Product, string][]).map(([k, l]) => (
          <label key={k} className="flex items-center gap-1.5"><input type="checkbox" checked={k === "active" ? p.active !== false : !!p[k]} onChange={(e) => set(k, e.target.checked)} className="accent-champagne" /> {l}</label>
        ))}
      </div>
      <div>
        <div className="label flex items-center justify-between">Ranglar ({p.shades.length}) <button onClick={() => onChange({ ...p, shades: [...p.shades, { id: `${p.id}-s${p.shades.length + 1}`, name: "Yangi rang", hex: "#B97E6E", stock: 10 }] })} className="text-champagne-deep">+ Qo‘shish</button></div>
        <div className="space-y-1.5">
          {p.shades.map((s, i) => (
            <div key={s.id} className="flex items-center gap-2 rounded-2xl bg-white p-2">
              <input type="color" value={s.hex} onChange={(e) => setShade(i, { hex: e.target.value.toUpperCase() })} className="h-9 w-9 shrink-0 cursor-pointer rounded-full border-0 bg-transparent" />
              <input className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" value={s.name} onChange={(e) => setShade(i, { name: e.target.value })} />
              <span className="hidden text-[10px] text-espresso-muted sm:inline">{[s.family && FAMILY_UZ[s.family], s.undertone && UNDERTONE_UZ[s.undertone], s.depth && `chuq. ${s.depth}`].filter(Boolean).join(" · ")}</span>
              <input type="number" className="w-14 rounded-lg bg-cream px-2 py-1 text-[12px]" value={s.stock ?? 0} onChange={(e) => setShade(i, { stock: Number(e.target.value) })} />
              <button onClick={() => onChange({ ...p, shades: p.shades.filter((_, j) => j !== i) })} aria-label="O‘chirish"><ITrash size={15} /></button>
            </div>
          ))}
        </div>
      </div>
      <button disabled={busy} onClick={onSave} className="btn-dark w-full">{busy ? "Saqlanmoqda…" : "Saqlash"}</button>
      <button onClick={onHide} className="w-full py-2 text-[12.5px] text-red-700">Saytdan yashirish</button>
    </div>
  );
}

function ChipSet({ label, all, value, onChange }: { label: string; all: string[][]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {all.map(([k, v]) => (
          <button key={k} type="button" onClick={() => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])} className={`chip h-8 px-3 text-[12px] ${value.includes(k) ? "chip-active" : ""}`}>{v}</button>
        ))}
      </div>
    </div>
  );
}

/** “AI tahlil”: mahsulot nomi, tavsifi va ranglaridan xususiyatlarni taklif qiladi — admin ko‘rib, qo‘llaydi */
function AIAnalyze({ p, onChange }: { p: Product; onChange: (p: Product) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ source: string; suggestion: Suggestion } | null>(null);
  async function run() {
    if (!p.name.trim()) return toast("Avval mahsulot nomi va tavsifini kiriting");
    setBusy(true);
    try {
      const r = await fetch("/api/admin/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRes(j);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBusy(false);
    }
  }
  function apply() {
    if (!res) return;
    const s = res.suggestion;
    onChange({
      ...p,
      finish: (s.finish as Product["finish"]) ?? p.finish,
      coverage: s.coverage ?? p.coverage,
      styles: s.styles?.length ? s.styles : p.styles,
      tags: s.tags?.length ? s.tags : p.tags,
      skinTypes: s.skinTypes?.length ? s.skinTypes : p.skinTypes,
      concerns: s.concerns?.length ? s.concerns : p.concerns,
      routine: s.routine ?? p.routine,
      shades: s.shades ?? p.shades,
      description: s.description || p.description
    });
    setRes(null);
    toast("Taklif qo‘llandi — tekshirib, “Saqlash”ni bosing");
  }
  const s = res?.suggestion;
  return (
    <div className="rounded-2xl border border-champagne/40 bg-champagne-soft/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12.5px]"><b>AI tahlil</b> — teri turi, muammolar, parvarish qadami, finish va rang xususiyatlarini avtomatik aniqlaydi</div>
        <button type="button" disabled={busy} onClick={run} className="btn-gold btn-sm h-9 shrink-0">{busy ? "…" : "Tahlil"}</button>
      </div>
      {s && (
        <div className="mt-3 space-y-1 text-[12px]">
          <div className="text-espresso-muted">Manba: {res!.source === "ai" ? "Claude AI" : "kalit so‘zlar qoidalari (AI kaliti ulanmagan)"}</div>
          {s.description && <div><b>Tavsif:</b> {s.description}</div>}
          {s.finish && <div><b>Finish:</b> {s.finish}</div>}
          {s.coverage && <div><b>Qoplama:</b> {s.coverage}</div>}
          {s.routine && <div><b>Parvarish qadami:</b> {s.routine.step} / {s.routine.time}</div>}
          {!!s.skinTypes?.length && <div><b>Teri turi:</b> {s.skinTypes.join(", ")}</div>}
          {!!s.concerns?.length && <div><b>Muammolar:</b> {s.concerns.join(", ")}</div>}
          {!!s.styles?.length && <div><b>Uslublar:</b> {s.styles.join(", ")}</div>}
          {!!s.tags?.length && <div><b>Teglar:</b> {s.tags.join(", ")}</div>}
          {!!s.shades?.length && <div><b>Ranglar:</b> {s.shades.map((x) => `${x.name} (${[x.family && FAMILY_UZ[x.family], x.undertone && UNDERTONE_UZ[x.undertone], x.depth && `chuqurlik ${x.depth}`].filter(Boolean).join(", ")})`).join("; ")}</div>}
          {s.notes?.map((n) => (<div key={n} className="text-espresso-muted">• {n}</div>))}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={apply} className="btn-dark btn-sm h-9 flex-1">Qo‘llash</button>
            <button type="button" onClick={() => setRes(null)} className="btn-ghost btn-sm h-9">Bekor</button>
          </div>
        </div>
      )}
    </div>
  );
}
