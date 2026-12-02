"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth, useToast } from "@/components/Providers";
import { Logo } from "@/components/Logo";
import { Sheet } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { IPlus, ITrash } from "@/components/Icons";
import { CATEGORIES, CONCERNS, SKIN_TYPES, STYLES } from "@/lib/catalog-data";
import { useToast as useToast2 } from "@/components/Providers";
import { som, shortDate } from "@/lib/format";
import type { Product, Shade, StyleId } from "@/lib/types";
import type { Suggestion } from "@/lib/product-analysis";
import { StatsView } from "@/components/StatsView";
import type { Stats } from "@/lib/stats";
import { FAMILY_UZ, UNDERTONE_UZ } from "@/lib/match";

/* eslint-disable @typescript-eslint/no-explicit-any */
const STATUSES = [["yangi", "Yangi"], ["tasdiqlandi", "Tasdiqlandi"], ["yolda", "Yo‘lda"], ["yetkazildi", "Yetkazildi"], ["bekor", "Bekor"]];
const VISUALS = ["lipstick", "lipgloss", "foundation", "tube", "concealer", "compact", "palette", "mascara", "perfume", "jar", "serum", "brush", "sponge"];
const TRYON = ["", "lip", "foundation", "bb", "cc", "concealer", "blush", "bronzer", "highlighter", "powder"];

const blank = (): Product => ({ id: `p-${Date.now().toString(36)}`, slug: "", brand: "", name: "", category: "lab", price: 0, description: "", visual: "lipstick", shades: [], styles: [], tags: [], rating: 5, reviews: 0, stock: 10, active: true });

export default function AdminPage() {
  const { user, ready, enabled } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<"stats" | "products" | "orders">("stats");
  const [stats, setStats] = useState<Stats | null>(null);
  const [days, setDays] = useState(7);
  const [statsBusy, setStatsBusy] = useState(false);
  const loadStats = useCallback(async (d: number) => {
    setStatsBusy(true);
    const r = await fetch(`/api/admin/stats?days=${d}`);
    const j = await r.json();
    setStatsBusy(false);
    if (r.ok) setStats(j.stats);
  }, []);
  useEffect(() => {
    if (ready && user && tab === "stats") loadStats(days);
  }, [ready, user, tab, days, loadStats]);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setErr("");
    const r = await fetch("/api/admin/products");
    const j = await r.json();
    if (!r.ok) return setErr(j.error);
    setProducts(j.products);
    const o = await fetch("/api/admin/orders").then((x) => x.json());
    setOrders(o.orders ?? []);
  }, []);
  useEffect(() => {
    if (ready && user) load();
  }, [ready, user, load]);

  async function seed() {
    setBusy(true);
    const r = await fetch("/api/admin/seed", { method: "POST" });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return toast(j.error);
    toast(`${j.count} ta namuna mahsulot bazaga yuklandi`);
    load();
  }
  async function save(p: Product) {
    setBusy(true);
    const r = await fetch("/api/admin/products", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return toast(j.error);
    toast("Saqlandi");
    setEdit(null);
    load();
  }
  async function setStatus(id: string, status: string) {
    await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    setOrders((o) => o.map((x) => (x.id === id ? { ...x, status } : x)));
  }

  if (!enabled) return <Shell><p className="rounded-2xl bg-cream p-4 text-[13px]">Admin panel uchun Supabase ulanishi kerak. README faylidagi “Supabase sozlash” bo‘limini bajaring.</p></Shell>;
  if (ready && !user) return <Shell><p className="text-[13px]">Admin panelga kirish uchun <Link href="/kirish?next=/admin" className="font-semibold underline">tizimga kiring</Link>.</p></Shell>;

  return (
    <Shell>
      {err && <p className="mb-4 rounded-2xl bg-red-50 p-3 text-[13px] text-red-800">{err}</p>}
      <div className="flex rounded-full bg-cream p-1">
        {(["stats", "products", "orders"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-full py-2 text-[12.5px] font-semibold ${tab === t ? "bg-white shadow-sm" : "text-espresso-muted"}`}>{t === "stats" ? "Statistika" : t === "products" ? `Mahsulotlar (${products?.length ?? 0})` : `Buyurtmalar (${orders.length})`}</button>
        ))}
      </div>

      {tab === "stats" && (
        <div className="mt-4">
          <div className="mb-3 flex items-center gap-2">
            {[1, 7, 30].map((d) => (
              <button key={d} onClick={() => setDays(d)} className={`chip ${days === d ? "chip-active" : ""}`}>{d === 1 ? "Bugun" : `${d} kun`}</button>
            ))}
            <button onClick={() => loadStats(days)} className="ml-auto text-[12px] font-semibold text-champagne-deep">{statsBusy ? "Yuklanmoqda…" : "Yangilash"}</button>
          </div>
          {stats ? <StatsView stats={stats} days={days} /> : <p className="text-[13px] text-espresso-muted">{statsBusy ? "Yuklanmoqda…" : "Statistika hali yo‘q"}</p>}
        </div>
      )}

      {tab === "products" && products && (
        <div className="mt-4 space-y-2">
          {products.length === 0 && (
            <div className="card p-4 text-[13px]">
              Bazada mahsulot yo‘q — hozir saytda namuna katalog ko‘rsatilmoqda.
              <button disabled={busy} onClick={seed} className="btn-dark mt-3 w-full">Namuna katalogni bazaga yuklash</button>
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={() => setEdit(blank())} className="btn-gold btn-sm flex-1"><IPlus size={16} /> Yangi mahsulot</button>
            {products.length > 0 && <button disabled={busy} onClick={seed} className="btn-ghost btn-sm">Namunani qayta yuklash</button>}
          </div>
          {products.map((p) => (
            <button key={p.id} onClick={() => setEdit(JSON.parse(JSON.stringify(p)))} className={`flex w-full items-center gap-3 rounded-2xl bg-white p-2.5 text-left ${p.active === false ? "opacity-50" : ""}`}>
              <div className="h-12 w-12 overflow-hidden rounded-xl bg-cream"><ProductVisual product={p} className="h-full w-full" /></div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium">{p.name}</div>
                <div className="text-[11px] text-espresso-muted">{p.brand} · {CATEGORIES.find((c) => c.id === p.category)?.short} · ombor {p.stock}</div>
              </div>
              <div className="text-[12.5px] font-semibold">{som(p.price)}</div>
            </button>
          ))}
        </div>
      )}

      {tab === "orders" && (
        <div className="mt-4 space-y-3">
          {orders.length === 0 && <p className="text-[13px] text-espresso-muted">Buyurtmalar hali yo‘q.</p>}
          {orders.map((o) => (
            <div key={o.id} className="card p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[14px] font-semibold">{o.number}</div>
                  <div className="text-[11.5px] text-espresso-muted">{shortDate(o.created_at)} · {o.customer?.name} · {o.customer?.phone}</div>
                  <div className="text-[11.5px] text-espresso-muted">{o.customer?.city} {o.customer?.address} {o.note ? `· “${o.note}”` : ""}</div>
                </div>
                <div className="text-[14px] font-semibold">{som(o.total)}</div>
              </div>
              <ul className="mt-2 space-y-0.5 text-[12px] text-espresso-soft">
                {o.order_items?.map((i: any) => (<li key={i.id}>• {i.name} × {i.qty} — {som(i.price * i.qty)}</li>))}
              </ul>
              <div className="mt-2 text-[11.5px] text-espresso-muted">{o.delivery} · {o.payment}{o.promo ? ` · promo ${o.promo}` : ""}</div>
              <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value)} className="mt-3 w-full rounded-full border border-line bg-white px-3 py-2 text-[12.5px] outline-none">
                {STATUSES.map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
              </select>
            </div>
          ))}
        </div>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.name || "Yangi mahsulot"}>
        {edit && <Editor p={edit} onChange={setEdit} onSave={() => save(edit)} busy={busy} onHide={async () => { await fetch(`/api/admin/products?id=${edit.id}`, { method: "DELETE" }); setEdit(null); load(); }} />}
      </Sheet>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="px-5 pb-16 pt-5">
      <div className="mb-5 flex items-center justify-between">
        <Logo compact />
        <span className="rounded-full bg-espresso px-3 py-1 text-[11px] font-bold tracking-wider text-ivory">ADMIN</span>
      </div>
      {children}
    </main>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (<div><label className="label">{label}</label>{children}</div>);
}

function Editor({ p, onChange, onSave, onHide, busy }: { p: Product; onChange: (p: Product) => void; onSave: () => void; onHide: () => void; busy: boolean }) {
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
        <F label="Hajm (masalan 30 ml)"><input className="input" value={p.volume ?? ""} onChange={(e) => set("volume", e.target.value || undefined)} /></F>
        <F label="Teglar (vergul bilan)"><input className="input" value={p.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} /></F>
      </div>
      <ChipSet label="Uslublar" all={STYLES.map((x) => [x.id, x.name])} value={p.styles} onChange={(v) => set("styles", v as StyleId[])} />
      <ChipSet label="Teri turlari" all={[...SKIN_TYPES, "barcha turlar"].map((x) => [x, x])} value={p.skinTypes ?? []} onChange={(v) => set("skinTypes", v.length ? v : undefined)} />
      <ChipSet label="Muammolar" all={CONCERNS.map((x) => [x, x])} value={p.concerns ?? []} onChange={(v) => set("concerns", v.length ? v : undefined)} />
      <div className="flex flex-wrap gap-3 text-[13px]">
        {([["active", "Faol"], ["featured", "Tanlangan"], ["isNew", "Yangi"], ["isBestseller", "Bestseller"]] as [keyof Product, string][]).map(([k, l]) => (
          <label key={k} className="flex items-center gap-1.5"><input type="checkbox" checked={k === "active" ? p.active !== false : !!p[k]} onChange={(e) => set(k, e.target.checked)} className="accent-[#B8955A]" /> {l}</label>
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
  const toast = useToast2();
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
