"use client";
// Admin: do'kon kontentini tahrirlash bo'limlari
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useCatalog, useToast } from "@/components/Providers";
import { IBack, ICheck, IChevron, IPlus, ITrash } from "@/components/Icons";
import { HOME_SECTIONS, type PublicSettings } from "@/lib/settings-shared";
import { som } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface TelegramState {
  hasToken: boolean;
  tokenHint: string;
  fromEnv: boolean;
  chatIds: string[];
  notify: { orders: boolean; reactions: boolean; lowStock: boolean; daily: boolean };
  lowStockThreshold: number;
}

export function useAdminSettings() {
  const [data, setData] = useState<{ settings: PublicSettings; telegram: TelegramState } | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await fetch("/api/admin/settings", { cache: "no-store" });
    const j = await r.json();
    if (r.ok) setData(j);
    else setErr(j.error);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const save = useCallback(
    async (key: string, value: unknown) => {
      const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Saqlanmadi");
      await load();
    },
    [load]
  );
  return { data, err, save, reload: load };
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’'`ʻʼ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

function SaveBar({ onSave, busy, dirty }: { onSave: () => void; busy: boolean; dirty: boolean }) {
  return (
    <div className="sticky bottom-[96px] z-30 mt-5 md:bottom-4">
      <button disabled={busy || !dirty} onClick={onSave} className="btn-dark w-full shadow-soft">{busy ? "Saqlanmoqda…" : dirty ? "Saqlash" : <><ICheck size={18} /> Saqlangan</>}</button>
    </div>
  );
}

function useDraft<T>(initial: T, key: string, save: (k: string, v: unknown) => Promise<void>) {
  const toast = useToast();
  const [draft, setDraft] = useState<T>(initial);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    setDraft(initial);
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(initial)]);
  const update = (v: T | ((d: T) => T)) => {
    setDraft((d) => (typeof v === "function" ? (v as (d: T) => T)(d) : v));
    setDirty(true);
  };
  const commit = async (k = key, v: unknown = draft) => {
    setBusy(true);
    try {
      await save(k, v);
      setDirty(false);
      toast("Saqlandi — do‘konda 1 daqiqa ichida yangilanadi");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBusy(false);
    }
  };
  return { draft, update, commit, busy, dirty, setDirty };
}

const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <div>
    <label className="label">{label}</label>
    {children}
    {hint && <p className="mt-1 text-[11px] text-espresso-muted">{hint}</p>}
  </div>
);
const Toggle = ({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) => (
  <button type="button" onClick={() => onChange(!on)} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-champagne" : "bg-sand"}`} aria-pressed={on}>
    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-6" : "left-1"}`} />
  </button>
);
const Arrows = ({ onUp, onDown }: { onUp?: () => void; onDown?: () => void }) => (
  <div className="flex shrink-0 flex-col">
    <button type="button" disabled={!onUp} onClick={onUp} className="h-5 px-1 text-[12px] text-espresso-muted disabled:opacity-20" aria-label="Yuqoriga">▲</button>
    <button type="button" disabled={!onDown} onClick={onDown} className="h-5 px-1 text-[12px] text-espresso-muted disabled:opacity-20" aria-label="Pastga">▼</button>
  </div>
);
function move<T>(arr: T[], i: number, d: number) {
  const a = [...arr];
  const j = i + d;
  if (j < 0 || j >= a.length) return a;
  [a[i], a[j]] = [a[j], a[i]];
  return a;
}

// ——————————————— Menyu ———————————————
export const SETTINGS_PAGES = [
  { id: "store", title: "Do‘kon ma’lumotlari", sub: "Nomi, telefon, manzil, ish vaqti, qaytarish shartlari" },
  { id: "home", title: "Bosh sahifa", sub: "Banner matnlari, bo‘limlar tartibi va ko‘rinishi" },
  { id: "categories", title: "Kategoriyalar", sub: "Qo‘shish, nomini o‘zgartirish, yashirish, tartib" },
  { id: "collections", title: "Kolleksiyalar", sub: "To‘plamlar: nomi, tavsifi, rangi" },
  { id: "promos", title: "Promo-kodlar", sub: "Chegirma kodlari" },
  { id: "delivery", title: "Yetkazish va to‘lov", sub: "Usullar, narxlar, bepul yetkazish chegarasi" }
] as const;
export type SettingsPage = (typeof SETTINGS_PAGES)[number]["id"];

export function SettingsMenu({ onOpen }: { onOpen: (p: SettingsPage) => void }) {
  return (
    <div className="card divide-y divide-line">
      {SETTINGS_PAGES.map((p) => (
        <button key={p.id} onClick={() => onOpen(p.id)} className="flex w-full items-center gap-3 px-4 py-4 text-left">
          <span className="flex-1">
            <span className="block text-[14.5px] font-semibold">{p.title}</span>
            <span className="text-[12px] text-espresso-muted">{p.sub}</span>
          </span>
          <IChevron size={18} className="text-espresso-muted" />
        </button>
      ))}
    </div>
  );
}

export function SubPage({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="max-w-[760px]">
      <button onClick={onBack} className="mb-3 flex items-center gap-1 text-[13px] font-semibold text-champagne"><IBack size={16} /> Sozlamalar</button>
      <h3 className="h-display mb-4 text-[26px]">{title}</h3>
      {children}
    </div>
  );
}

// ——————————————— Do'kon ma'lumotlari ———————————————
export function StoreEditor({ s, save }: { s: PublicSettings; save: (k: string, v: unknown) => Promise<void> }) {
  const { draft, update, commit, busy, dirty } = useDraft(s.store, "store", save);
  const set = (k: keyof typeof draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update((d) => ({ ...d, [k]: e.target.value }));
  return (
    <div className="card space-y-3 p-4">
      <Field label="Do‘kon nomi"><input className="input" value={draft.name} onChange={set("name")} /></Field>
      <Field label="Telefon"><input className="input" value={draft.phone} onChange={set("phone")} placeholder="+998 90 123 45 67" inputMode="tel" /></Field>
      <Field label="Manzil"><input className="input" value={draft.address} onChange={set("address")} placeholder="Toshkent, Chilonzor…" /></Field>
      <Field label="Ish vaqti"><input className="input" value={draft.hours} onChange={set("hours")} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Instagram"><input className="input" value={draft.instagram} onChange={set("instagram")} placeholder="@beautyluxe" /></Field>
        <Field label="Telegram kanal"><input className="input" value={draft.telegram} onChange={set("telegram")} placeholder="@beautyluxe" /></Field>
      </div>
      <Field label="Qaytarish va almashtirish shartlari" hint="Bo‘sh qoldirsangiz, saytda ko‘rsatilmaydi. Mahsulot sahifasi va rasmiylashtirishda chiqadi.">
        <textarea className="input h-28 py-3" value={draft.policy} onChange={set("policy")} placeholder="Masalan: ochilmagan mahsulotni 7 kun ichida almashtirish mumkin…" />
      </Field>
      <SaveBar onSave={() => commit()} busy={busy} dirty={dirty} />
    </div>
  );
}

// ——————————————— Bosh sahifa ———————————————
export function HomeEditor({ s, save }: { s: PublicSettings; save: (k: string, v: unknown) => Promise<void> }) {
  const hero = useDraft(s.hero, "hero", save);
  const home = useDraft(s.home, "home", save);
  const offer = useDraft(s.offerText, "offerText", save);
  const set = (k: keyof typeof hero.draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => hero.update((d) => ({ ...d, [k]: e.target.value }));
  const dirty = hero.dirty || home.dirty || offer.dirty;
  const busy = hero.busy || home.busy || offer.busy;
  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <div className="text-[14px] font-semibold">Asosiy banner</div>
        <Field label="Kichik sarlavha"><input className="input" value={hero.draft.eyebrow} onChange={set("eyebrow")} /></Field>
        <Field label="Katta sarlavha"><input className="input" value={hero.draft.title} onChange={set("title")} /></Field>
        <Field label="Matn"><textarea className="input h-20 py-3" value={hero.draft.subtitle} onChange={set("subtitle")} /></Field>
        <Field label="Tugma matni"><input className="input" value={hero.draft.cta} onChange={set("cta")} /></Field>
        <Field label="“Maxsus taklif” bloki matni" hint="Masalan, aksiya yoki promo-kod haqida"><input className="input" value={offer.draft} onChange={(e) => offer.update(e.target.value)} /></Field>
      </div>
      <div className="card p-4">
        <div className="text-[14px] font-semibold">Bo‘limlar</div>
        <p className="text-[12px] text-espresso-muted">Ko‘rinishini yoqing/o‘chiring va ▲▼ bilan tartibini o‘zgartiring</p>
        <div className="mt-3 divide-y divide-line">
          {home.draft.map((h, i) => (
            <div key={h.id} className="flex items-center gap-3 py-2.5">
              <Arrows onUp={i ? () => home.update((d) => move(d, i, -1)) : undefined} onDown={i < home.draft.length - 1 ? () => home.update((d) => move(d, i, 1)) : undefined} />
              <span className={`flex-1 text-[13.5px] ${h.visible ? "" : "text-espresso-muted line-through"}`}>{HOME_SECTIONS.find((x) => x.id === h.id)?.name}</span>
              <Toggle on={h.visible} onChange={(v) => home.update((d) => d.map((x) => (x.id === h.id ? { ...x, visible: v } : x)))} />
            </div>
          ))}
        </div>
      </div>
      <SaveBar
        busy={busy}
        dirty={dirty}
        onSave={async () => {
          if (hero.dirty) await hero.commit();
          if (home.dirty) await home.commit();
          if (offer.dirty) await offer.commit();
        }}
      />
    </div>
  );
}

// ——————————————— Kategoriyalar ———————————————
export function CategoriesEditor({ s, save }: { s: PublicSettings; save: (k: string, v: unknown) => Promise<void> }) {
  const { products } = useCatalog();
  const toast = useToast();
  const { draft, update, commit, busy, dirty } = useDraft(s.categories, "categories", save);
  const [newName, setNewName] = useState("");
  const [newGroup, setNewGroup] = useState<"makiyaj" | "parvarish" | "boshqa">("makiyaj");
  const used = (id: string) => products.filter((p) => p.category === id).length;
  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="text-[14px] font-semibold">Yangi kategoriya</div>
        <div className="mt-2 flex gap-2">
          <input className="input h-11" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Masalan: Soch parvarishi" />
          <select className="h-11 rounded-2xl border border-line bg-white px-2 text-[13px]" value={newGroup} onChange={(e) => setNewGroup(e.target.value as typeof newGroup)}>
            <option value="makiyaj">Makiyaj</option>
            <option value="parvarish">Parvarish</option>
            <option value="boshqa">Boshqa</option>
          </select>
          <button
            onClick={() => {
              const id = slugify(newName);
              if (!id) return toast("Nomini kiriting");
              if (draft.some((c) => c.id === id)) return toast("Bunday kategoriya bor");
              update((d) => [...d, { id, name: newName.trim(), short: newName.trim().split(" ")[0], group: newGroup, active: true }]);
              setNewName("");
            }}
            className="btn-gold h-11 shrink-0 px-4"
            aria-label="Qo‘shish"
          ><IPlus size={18} /></button>
        </div>
      </div>
      <div className="card divide-y divide-line">
        {draft.map((c, i) => (
          <div key={c.id} className="flex items-start gap-2 p-3">
            <Arrows onUp={i ? () => update((d) => move(d, i, -1)) : undefined} onDown={i < draft.length - 1 ? () => update((d) => move(d, i, 1)) : undefined} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <input className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13.5px] font-medium outline-none focus:border-champagne" value={c.name} onChange={(e) => update((d) => d.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))} />
              <div className="flex gap-1.5">
                <input className="w-28 rounded-xl border border-line bg-white px-3 py-1.5 text-[12px] outline-none" value={c.short} onChange={(e) => update((d) => d.map((x) => (x.id === c.id ? { ...x, short: e.target.value } : x)))} title="Qisqa nomi (filtrlarda)" />
                <select className="rounded-xl border border-line bg-white px-2 text-[12px]" value={c.group} onChange={(e) => update((d) => d.map((x) => (x.id === c.id ? { ...x, group: e.target.value as typeof c.group } : x)))}>
                  <option value="makiyaj">Makiyaj</option>
                  <option value="parvarish">Parvarish</option>
                  <option value="boshqa">Boshqa</option>
                </select>
                <span className="self-center text-[11px] text-espresso-muted">{used(c.id)} mahsulot</span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Toggle on={c.active} onChange={(v) => update((d) => d.map((x) => (x.id === c.id ? { ...x, active: v } : x)))} />
              {used(c.id) === 0 && <button onClick={() => update((d) => d.filter((x) => x.id !== c.id))} className="text-red-700" aria-label="O‘chirish"><ITrash size={16} /></button>}
            </div>
          </div>
        ))}
      </div>
      <p className="text-[11.5px] text-espresso-muted">O‘chirilgan (yashirilgan) kategoriya va undagi mahsulotlar do‘konda ko‘rinmaydi. Mahsulotlari bor kategoriyani o‘chirib bo‘lmaydi — avval yashiring yoki mahsulotlarni boshqa kategoriyaga o‘tkazing.</p>
      <SaveBar onSave={() => commit()} busy={busy} dirty={dirty} />
    </div>
  );
}

// ——————————————— Kolleksiyalar ———————————————
export function CollectionsEditor({ s, save }: { s: PublicSettings; save: (k: string, v: unknown) => Promise<void> }) {
  const { products } = useCatalog();
  const { draft, update, commit, busy, dirty } = useDraft(s.collections, "collections", save);
  return (
    <div className="space-y-3">
      {draft.map((c, i) => (
        <div key={c.id} className="card flex gap-3 p-3">
          <Arrows onUp={i ? () => update((d) => move(d, i, -1)) : undefined} onDown={i < draft.length - 1 ? () => update((d) => move(d, i, 1)) : undefined} />
          <input type="color" value={c.tone} onChange={(e) => update((d) => d.map((x) => (x.id === c.id ? { ...x, tone: e.target.value.toUpperCase() } : x)))} className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border-0 bg-transparent" title="Rang" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <input className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13.5px] font-medium outline-none" value={c.name} onChange={(e) => update((d) => d.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))} />
            <input className="w-full rounded-xl border border-line bg-white px-3 py-1.5 text-[12px] outline-none" value={c.note} onChange={(e) => update((d) => d.map((x) => (x.id === c.id ? { ...x, note: e.target.value } : x)))} placeholder="Qisqa tavsif" />
            <div className="text-[11px] text-espresso-muted">{products.filter((p) => p.collection === c.id).length} mahsulot · mahsulotni kolleksiyaga mahsulot oynasida qo‘shasiz</div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Toggle on={c.active} onChange={(v) => update((d) => d.map((x) => (x.id === c.id ? { ...x, active: v } : x)))} />
            <button onClick={() => update((d) => d.filter((x) => x.id !== c.id))} className="text-red-700" aria-label="O‘chirish"><ITrash size={16} /></button>
          </div>
        </div>
      ))}
      <button onClick={() => update((d) => [...d, { id: `kol-${Date.now().toString(36)}`, name: "Yangi kolleksiya", note: "", tone: "#C99A86", active: true }])} className="btn-ghost w-full"><IPlus size={18} /> Kolleksiya qo‘shish</button>
      <SaveBar onSave={() => commit()} busy={busy} dirty={dirty} />
    </div>
  );
}

// ——————————————— Promo-kodlar ———————————————
export function PromosEditor() {
  const toast = useToast();
  const [list, setList] = useState<any[] | null>(null);
  const [form, setForm] = useState({ code: "", type: "percent", value: 10, min_total: 0, note: "", active: true });
  const load = useCallback(async () => {
    const r = await fetch("/api/admin/promos", { cache: "no-store" });
    const j = await r.json();
    if (r.ok) setList(j.promos);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  async function put(p: any) {
    const r = await fetch("/api/admin/promos", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
    const j = await r.json();
    if (!r.ok) return toast(j.error);
    toast("Saqlandi");
    load();
  }
  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <div className="text-[14px] font-semibold">Yangi promo-kod</div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Kod"><input className="input uppercase" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="YANGIYIL" /></Field>
          <Field label="Turi"><select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="percent">Foiz (%)</option><option value="fixed">Summa (so‘m)</option></select></Field>
          <Field label={form.type === "percent" ? "Chegirma, %" : "Chegirma, so‘m"}><input className="input" type="number" value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} /></Field>
          <Field label="Minimal xarid, so‘m"><input className="input" type="number" value={form.min_total} onChange={(e) => setForm({ ...form, min_total: Number(e.target.value) })} /></Field>
        </div>
        <Field label="Izoh (mijozga ko‘rinadi)"><input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Yangi yil aksiyasi — 15%" /></Field>
        <button onClick={() => put(form).then(() => setForm({ code: "", type: "percent", value: 10, min_total: 0, note: "", active: true }))} className="btn-dark w-full"><IPlus size={18} /> Qo‘shish</button>
      </div>
      <div className="card divide-y divide-line">
        {list === null && <p className="p-4 text-[13px] text-espresso-muted">Yuklanmoqda…</p>}
        {list?.length === 0 && <p className="p-4 text-[13px] text-espresso-muted">Promo-kodlar yo‘q</p>}
        {list?.map((p) => (
          <div key={p.code} className="flex items-center gap-3 p-3.5">
            <div className="min-w-0 flex-1">
              <div className={`text-[14px] font-bold tracking-wider ${p.active ? "" : "text-espresso-muted line-through"}`}>{p.code}</div>
              <div className="text-[12px] text-espresso-muted">{p.type === "percent" ? `${p.value}%` : som(p.value)}{p.min_total ? ` · ${som(p.min_total)}dan` : ""}{p.note ? ` · ${p.note}` : ""}</div>
            </div>
            <Toggle on={p.active} onChange={(v) => put({ ...p, active: v })} />
            <button onClick={async () => { await fetch(`/api/admin/promos?code=${encodeURIComponent(p.code)}`, { method: "DELETE" }); load(); }} className="text-red-700" aria-label="O‘chirish"><ITrash size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ——————————————— Yetkazish va to'lov ———————————————
export function DeliveryEditor({ s, save }: { s: PublicSettings; save: (k: string, v: unknown) => Promise<void> }) {
  const toast = useToast();
  const del = useDraft(s.delivery, "delivery", save);
  const pay = useDraft(s.payments, "payments", save);
  return (
    <div className="space-y-4">
      <div className="text-[14px] font-semibold">Yetkazish usullari</div>
      {del.draft.map((d) => (
        <div key={d.id} className="card space-y-2 p-3.5">
          <div className="flex items-center gap-2">
            <input className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-[13.5px] font-medium outline-none" value={d.name} onChange={(e) => del.update((x) => x.map((y) => (y.id === d.id ? { ...y, name: e.target.value } : y)))} />
            <Toggle on={d.active} onChange={(v) => del.update((x) => x.map((y) => (y.id === d.id ? { ...y, active: v } : y)))} />
            <button onClick={() => del.update((x) => x.filter((y) => y.id !== d.id))} className="text-red-700" aria-label="O‘chirish"><ITrash size={16} /></button>
          </div>
          <input className="w-full rounded-xl border border-line bg-white px-3 py-1.5 text-[12px] outline-none" value={d.note} onChange={(e) => del.update((x) => x.map((y) => (y.id === d.id ? { ...y, note: e.target.value } : y)))} placeholder="Masalan: 1 kun ichida" />
          <div className="grid grid-cols-2 gap-2">
            <Field label="Narxi, so‘m"><input className="input h-10" type="number" value={d.fee} onChange={(e) => del.update((x) => x.map((y) => (y.id === d.id ? { ...y, fee: Math.max(0, Number(e.target.value)) } : y)))} /></Field>
            <Field label="Bepul (… so‘mdan)" hint="0 — har doim pullik"><input className="input h-10" type="number" value={d.freeFrom} onChange={(e) => del.update((x) => x.map((y) => (y.id === d.id ? { ...y, freeFrom: Math.max(0, Number(e.target.value)) } : y)))} /></Field>
          </div>
        </div>
      ))}
      <button onClick={() => del.update((x) => [...x, { id: `yet-${Date.now().toString(36)}`, name: "Yangi usul", note: "", fee: 0, freeFrom: 0, active: true }])} className="btn-ghost w-full"><IPlus size={18} /> Yetkazish usuli qo‘shish</button>

      <div className="pt-2 text-[14px] font-semibold">To‘lov usullari</div>
      <div className="card divide-y divide-line">
        {pay.draft.map((p) => (
          <div key={p.id} className="flex items-center gap-2 p-3">
            <input className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-[13.5px] outline-none" value={p.name} onChange={(e) => pay.update((x) => x.map((y) => (y.id === p.id ? { ...y, name: e.target.value } : y)))} />
            <Toggle on={p.active} onChange={(v) => pay.update((x) => x.map((y) => (y.id === p.id ? { ...y, active: v } : y)))} />
            <button onClick={() => pay.update((x) => x.filter((y) => y.id !== p.id))} className="text-red-700" aria-label="O‘chirish"><ITrash size={16} /></button>
          </div>
        ))}
      </div>
      <button onClick={() => pay.update((x) => [...x, { id: `tol-${Date.now().toString(36)}`, name: "Yangi to‘lov usuli", active: true }])} className="btn-ghost w-full"><IPlus size={18} /> To‘lov usuli qo‘shish</button>
      <p className="text-[11.5px] text-espresso-muted">Click/Payme orqali onlayn to‘lov uchun merchant ulash kerak — hozircha to‘lov usullari mijozga ma’lumot sifatida ko‘rsatiladi.</p>
      <SaveBar
        busy={del.busy || pay.busy}
        dirty={del.dirty || pay.dirty}
        onSave={async () => {
          if (!del.draft.some((d) => d.active) || !pay.draft.some((p) => p.active)) return toast("Kamida bitta faol yetkazish va to‘lov usuli bo‘lsin");
          if (del.dirty) await del.commit();
          if (pay.dirty) await pay.commit();
        }}
      />
    </div>
  );
}
