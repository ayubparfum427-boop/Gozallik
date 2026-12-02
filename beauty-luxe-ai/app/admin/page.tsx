"use client";
// BOSHQARUV PANELI — alohida o'rnatiladigan ilova (telefon/planshet), yashil · oq · qora uslubda
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSettings, useToast } from "@/components/Providers";
import { Monogram } from "@/components/Logo";
import { Sheet } from "@/components/ui";
import { ProductVisual } from "@/components/ProductVisual";
import { StatsView } from "@/components/StatsView";
import { CategoriesEditor, CollectionsEditor, DeliveryEditor, HomeEditor, PromosEditor, SETTINGS_PAGES, SettingsMenu, StoreEditor, SubPage, useAdminSettings, type SettingsPage } from "@/components/admin/SettingsEditors";
import { TelegramSection } from "@/components/admin/TelegramSection";
import { Editor, blankProduct } from "@/components/admin/ProductEditor";
import { IBox, IChart, IChat, ICheck, IDownload, ILogout, IPhone, IPlus, IReceipt, ISearch, ISettings } from "@/components/Icons";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { som } from "@/lib/format";
import type { Product } from "@/lib/types";
import type { Stats } from "@/lib/stats";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Section = "stats" | "orders" | "products" | "telegram" | "settings";
type Role = "owner" | "operator";
interface Me {
  email: string;
  role: Role;
  integrations: { database: boolean; telegram: boolean; ai: boolean };
}

const STATUSES: [string, string, string][] = [
  ["yangi", "Yangi", "bg-champagne text-white"],
  ["tasdiqlandi", "Tasdiqlandi", "bg-espresso text-white"],
  ["yolda", "Yo‘lda", "bg-champagne-soft text-champagne-deep"],
  ["yetkazildi", "Yetkazildi", "bg-cream text-espresso-muted"],
  ["bekor", "Bekor", "bg-red-50 text-red-700"]
];
const NAV: { id: Section; label: string; Icon: (p: { size?: number }) => React.ReactElement; owner?: boolean }[] = [
  { id: "stats", label: "Statistika", Icon: IChart, owner: true },
  { id: "orders", label: "Buyurtmalar", Icon: IReceipt },
  { id: "products", label: "Mahsulotlar", Icon: IBox, owner: true },
  { id: "telegram", label: "Telegram", Icon: IChat, owner: true },
  { id: "settings", label: "Sozlamalar", Icon: ISettings }
];
const time = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function AdminApp() {
  const [state, setState] = useState<"loading" | "nodb" | "login" | "ok">("loading");
  const [me, setMe] = useState<Me | null>(null);
  const [section, setSection] = useState<Section>("orders");
  const [newCount, setNewCount] = useState(0);

  const check = useCallback(async () => {
    const r = await fetch("/api/admin/me", { cache: "no-store" });
    if (r.status === 503) return setState("nodb");
    if (!r.ok) return setState("login");
    const j = await r.json();
    setMe(j);
    setState("ok");
    setSection((s) => (j.role === "operator" && NAV.find((n) => n.id === s)?.owner ? "orders" : s));
  }, []);
  useEffect(() => {
    check();
  }, [check]);
  useEffect(() => {
    if (me?.role === "owner") setSection("stats");
  }, [me?.role]);

  if (state === "loading") return <Splash />;
  if (state === "nodb") return <NoDb />;
  if (state === "login" || !me) return <AdminLogin onDone={check} />;

  const nav = NAV.filter((n) => !n.owner || me.role === "owner");
  const logout = async () => {
    await getBrowserSupabase()?.auth.signOut();
    setMe(null);
    setState("login");
  };

  return (
    <div className="overflow-x-clip md:flex">
      {/* planshet / kompyuter: chap menyu */}
      <aside className="sticky top-0 hidden h-[100dvh] w-[250px] shrink-0 flex-col border-r border-line bg-white px-4 py-6 md:flex">
        <AdminBrand />
        <nav className="mt-8 space-y-1">
          {nav.map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setSection(id)} className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-[14px] font-semibold transition ${section === id ? "bg-espresso text-white" : "text-espresso-soft hover:bg-cream"}`}>
              <Icon size={20} /> <span className="flex-1">{label}</span>
              {id === "orders" && newCount > 0 && <span className="rounded-full bg-champagne px-2 py-0.5 text-[11px] text-white">{newCount}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-cream p-3 text-[12px]">
          <div className="truncate font-semibold">{me.email}</div>
          <div className="text-espresso-muted">{me.role === "owner" ? "Do‘kon egasi" : "Operator"}</div>
          <button onClick={logout} className="mt-2 flex items-center gap-1.5 font-semibold text-red-700"><ILogout size={15} /> Chiqish</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* telefon: yuqori panel */}
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-white/90 px-5 backdrop-blur-xl md:px-8">
          <div className="md:hidden"><AdminBrand compact /></div>
          <h1 className="hidden font-serif text-[26px] font-semibold md:block">{NAV.find((n) => n.id === section)?.label}</h1>
          <span className={`rounded-full px-3 py-1 text-[11px] font-bold tracking-wider ${me.role === "owner" ? "bg-espresso text-white" : "bg-champagne-soft text-champagne-deep"}`}>{me.role === "owner" ? "EGASI" : "OPERATOR"}</span>
        </header>

        <main className="mx-auto w-full max-w-[1100px] px-4 pb-[calc(110px+var(--safe-bottom))] pt-5 md:px-8 md:pb-10">
          <h2 className="h-display mb-4 text-[30px] md:hidden">{NAV.find((n) => n.id === section)?.label}</h2>
          {section === "stats" && <StatsSection />}
          {section === "orders" && <OrdersSection onNewCount={setNewCount} />}
          {section === "products" && <ProductsSection />}
          {section === "telegram" && <TelegramPage />}
          {section === "settings" && <SettingsSection me={me} onLogout={logout} />}
        </main>
      </div>

      {/* telefon: pastki menyu */}
      <nav className="fixed inset-x-0 bottom-0 z-50 md:hidden" style={{ paddingBottom: "var(--safe-bottom)" }}>
        <div className="mx-3 mb-3 flex justify-between rounded-[26px] border border-line bg-white/95 px-2 py-2 shadow-soft backdrop-blur-xl">
          {nav.map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setSection(id)} className="relative flex flex-1 flex-col items-center gap-1 py-1">
              <span className={`grid h-9 w-12 place-items-center rounded-full transition ${section === id ? "bg-espresso text-white" : "text-espresso-muted"}`}><Icon size={20} /></span>
              <span className={`text-[10.5px] ${section === id ? "font-semibold text-espresso" : "text-espresso-muted"}`}>{label}</span>
              {id === "orders" && newCount > 0 && <span className="absolute right-2 top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-champagne px-1 text-[10px] font-bold text-white">{newCount}</span>}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function AdminBrand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Monogram size={compact ? 34 : 40} tone="green" />
      <div className="leading-none">
        <div className="font-serif text-[17px] font-semibold tracking-[0.14em]">BEAUTY LUXE</div>
        <div className="mt-1 text-[9px] font-bold tracking-[0.36em] text-champagne">BOSHQARUV</div>
      </div>
    </div>
  );
}

function Splash() {
  return (
    <div className="grid min-h-[100dvh] place-items-center">
      <div className="flex flex-col items-center gap-4"><Monogram size={64} tone="green" /><div className="h-8 w-8 animate-spin rounded-full border-2 border-champagne/20 border-t-champagne" /></div>
    </div>
  );
}

function NoDb() {
  return (
    <div className="mx-auto grid min-h-[100dvh] max-w-[440px] place-items-center px-6">
      <div className="text-center">
        <div className="flex justify-center"><Monogram size={64} tone="green" /></div>
        <h1 className="h-display mt-6 text-[30px]">Boshqaruv paneli hali ulanmagan</h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-espresso-muted">Panel ishlashi uchun Supabase ma’lumotlar bazasi kerak. README faylidagi “Supabase sozlash” bo‘limini bajaring va Vercel’da kalitlarni qo‘shing.</p>
        <Link href="/" className="btn-ghost mt-6">Do‘konni ochish</Link>
      </div>
    </div>
  );
}

// ——————————————— KIRISH ———————————————
const LOCK_KEY = "bl-admin-lock";
function AdminLogin({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(0);
  useEffect(() => {
    try {
      const l = JSON.parse(localStorage.getItem(LOCK_KEY) || "{}");
      if (l.until > Date.now()) setLockedUntil(l.until);
    } catch {
      /* ignore */
    }
  }, []);
  const fail = () => {
    try {
      const l = JSON.parse(localStorage.getItem(LOCK_KEY) || "{}");
      const n = (l.n ?? 0) + 1;
      const until = n >= 5 ? Date.now() + 5 * 60000 : 0;
      localStorage.setItem(LOCK_KEY, JSON.stringify({ n: until ? 0 : n, until }));
      if (until) setLockedUntil(until);
    } catch {
      /* ignore */
    }
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (lockedUntil > Date.now()) return;
    const sb = getBrowserSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg("");
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      fail();
      setBusy(false);
      return setMsg("Email yoki parol noto‘g‘ri");
    }
    const r = await fetch("/api/admin/me", { cache: "no-store" });
    if (!r.ok) {
      await sb.auth.signOut();
      fail();
      setBusy(false);
      return setMsg("Bu email boshqaruv paneliga ruxsatga ega emas");
    }
    localStorage.removeItem(LOCK_KEY);
    setBusy(false);
    onDone();
  }
  const locked = lockedUntil > Date.now();
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-white px-6 py-10 md:bg-ivory">
      <div className="w-full max-w-[400px] md:rounded-[32px] md:bg-white md:p-10 md:shadow-card">
        <div className="flex flex-col items-center text-center">
          <Monogram size={76} tone="green" />
          <div className="mt-5 font-serif text-[22px] font-semibold tracking-[0.16em]">BEAUTY LUXE</div>
          <div className="mt-1 text-[10px] font-bold tracking-[0.4em] text-champagne">BOSHQARUV PANELI</div>
        </div>
        <form onSubmit={submit} className="mt-9 space-y-3">
          <div><label className="label">Email</label><input className="input" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><label className="label">Parol</label><input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          {msg && <p className="rounded-2xl bg-red-50 p-3 text-[13px] text-red-800">{msg}</p>}
          {locked && <p className="rounded-2xl bg-cream p-3 text-[13px]">Juda ko‘p noto‘g‘ri urinish. {Math.ceil((lockedUntil - Date.now()) / 60000)} daqiqadan so‘ng qayta urinib ko‘ring.</p>}
          <button disabled={busy || locked} className="btn-dark w-full">{busy ? "Tekshirilmoqda…" : "Kirish"}</button>
        </form>
        <p className="mt-6 text-center text-[11.5px] leading-relaxed text-espresso-muted">Faqat do‘kon egasi va operatorlar uchun. Akkaunt mijozlar ilovasidagi “Kirish” sahifasida ro‘yxatdan o‘tish orqali yaratiladi.</p>
      </div>
    </div>
  );
}

// ——————————————— STATISTIKA ———————————————
function useStats(days: number) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    const r = await fetch(`/api/admin/stats?days=${days}`, { cache: "no-store" });
    const j = await r.json();
    setBusy(false);
    if (r.ok) setStats(j.stats);
  }, [days]);
  useEffect(() => {
    load();
  }, [load]);
  return { stats, busy, load };
}

function StatsSection() {
  const [days, setDays] = useState(7);
  const { stats, busy, load } = useStats(days);
  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        {[1, 7, 30].map((d) => (<button key={d} onClick={() => setDays(d)} className={`chip ${days === d ? "chip-active" : ""}`}>{d === 1 ? "Bugun" : `${d} kun`}</button>))}
        <button onClick={load} className="ml-auto text-[12.5px] font-semibold text-champagne">{busy ? "Yuklanmoqda…" : "Yangilash"}</button>
      </div>
      {stats ? <div className="max-w-[760px]"><StatsView stats={stats} days={days} /></div> : <p className="text-[13px] text-espresso-muted">{busy ? "Yuklanmoqda…" : "Statistika hali yo‘q"}</p>}
    </div>
  );
}

// ——————————————— BUYURTMALAR ———————————————
function OrdersSection({ onNewCount }: { onNewCount: (n: number) => void }) {
  const { delivery: DELIVERY_METHODS, payments: PAYMENT_METHODS } = useSettings();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const toast = useToast();
  const load = useCallback(async () => {
    const r = await fetch("/api/admin/orders", { cache: "no-store" });
    const j = await r.json();
    if (r.ok) {
      setOrders(j.orders);
      onNewCount(j.orders.filter((o: any) => o.status === "yangi").length);
    }
  }, [onNewCount]);
  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => clearInterval(t);
  }, [load]);
  async function setStatus(id: string, status: string) {
    const r = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    if (!r.ok) return toast("Holat saqlanmadi");
    setOrders((o) => {
      const next = (o ?? []).map((x) => (x.id === id ? { ...x, status } : x));
      onNewCount(next.filter((x) => x.status === "yangi").length);
      return next;
    });
  }
  const counts = useMemo(() => Object.fromEntries(STATUSES.map(([k]) => [k, (orders ?? []).filter((o) => o.status === k).length])), [orders]);
  const list = useMemo(() => {
    const nq = q.trim().toLowerCase();
    return (orders ?? []).filter((o) => (filter === "all" || o.status === filter) && (!nq || [o.number, o.customer?.name, o.customer?.phone].join(" ").toLowerCase().includes(nq)));
  }, [orders, filter, q]);

  if (!orders) return <p className="text-[13px] text-espresso-muted">Yuklanmoqda…</p>;
  return (
    <div>
      <div className="flex h-11 items-center gap-2.5 rounded-full border border-line bg-white px-4">
        <ISearch size={18} className="text-espresso-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Raqam, ism yoki telefon" className="h-full flex-1 bg-transparent text-[14px] outline-none" />
      </div>
      <div className="rail mt-3">
        <button onClick={() => setFilter("all")} className={`chip ${filter === "all" ? "chip-active" : ""}`}>Hammasi ({orders.length})</button>
        {STATUSES.map(([k, v]) => (<button key={k} onClick={() => setFilter(k)} className={`chip ${filter === k ? "chip-active" : ""}`}>{v} ({counts[k]})</button>))}
      </div>
      {list.length === 0 && <p className="mt-6 text-center text-[13px] text-espresso-muted">Buyurtma yo‘q</p>}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        {list.map((o) => {
          const st = STATUSES.find(([k]) => k === o.status) ?? STATUSES[0];
          return (
            <div key={o.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold">{o.number}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st[2]}`}>{st[1]}</span>
                  </div>
                  <div className="mt-0.5 text-[12px] text-espresso-muted">{time(o.created_at)}</div>
                </div>
                <div className="text-right text-[16px] font-semibold">{som(o.total)}</div>
              </div>
              <div className="mt-3 rounded-2xl bg-ivory p-3 text-[13px]">
                <div className="font-semibold">{o.customer?.name}</div>
                <a href={`tel:${o.customer?.phone}`} className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-champagne"><IPhone size={15} /> {o.customer?.phone}</a>
                <div className="mt-1 text-[12px] text-espresso-muted">{[o.customer?.city, o.customer?.address].filter(Boolean).join(", ")}</div>
                {o.note && <div className="mt-1 text-[12px]">“{o.note}”</div>}
              </div>
              <ul className="mt-3 space-y-0.5 text-[12.5px] text-espresso-soft">
                {o.order_items?.map((i: any) => (<li key={i.id} className="flex justify-between gap-3"><span>{i.name} × {i.qty}</span><span className="shrink-0">{som(i.price * i.qty)}</span></li>))}
              </ul>
              <div className="mt-2 text-[11.5px] text-espresso-muted">
                {DELIVERY_METHODS.find((d) => d.id === o.delivery)?.name ?? o.delivery} · {PAYMENT_METHODS.find((p) => p.id === o.payment)?.name ?? o.payment}{o.promo ? ` · promo ${o.promo}` : ""}{o.discount ? ` · chegirma ${som(o.discount)}` : ""}
              </div>
              <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1">
                {STATUSES.map(([k, v]) => (
                  <button key={k} onClick={() => setStatus(o.id, k)} className={`chip h-8 shrink-0 px-3 text-[12px] ${o.status === k ? "chip-active" : ""}`}>{o.status === k && <ICheck size={13} />}{v}</button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ——————————————— MAHSULOTLAR ———————————————
function ProductsSection() {
  const toast = useToast();
  const CATEGORIES = useSettings().categories;
  const [products, setProducts] = useState<Product[] | null>(null);
  const [edit, setEdit] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const load = useCallback(async () => {
    const r = await fetch("/api/admin/products", { cache: "no-store" });
    const j = await r.json();
    if (r.ok) setProducts(j.products);
    else toast(j.error);
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);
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
    toast("Saqlandi — do‘konda 1 daqiqa ichida yangilanadi");
    setEdit(null);
    load();
  }
  const list = (products ?? []).filter((p) => (!cat || p.category === cat) && (!q.trim() || `${p.name} ${p.brand}`.toLowerCase().includes(q.trim().toLowerCase())));
  const lowStock = (products ?? []).filter((p) => p.active !== false && p.stock <= 5).length;

  if (!products) return <p className="text-[13px] text-espresso-muted">Yuklanmoqda…</p>;
  return (
    <div>
      {products.length === 0 && (
        <div className="card mb-4 p-5">
          <h3 className="font-serif text-[21px] font-semibold">Katalog bo‘sh</h3>
          <p className="mt-1 text-[13px] text-espresso-muted">Do‘konda hozir namuna katalog ko‘rsatilmoqda. Uni bazaga yuklab, so‘ng o‘z mahsulotlaringiz bilan almashtiring.</p>
          <button disabled={busy} onClick={seed} className="btn-dark mt-4 w-full">Namuna katalogni bazaga yuklash</button>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-white p-3 shadow-sm"><div className="text-[11px] text-espresso-muted">Jami</div><div className="text-[20px] font-semibold">{products.length}</div></div>
        <div className="rounded-2xl bg-white p-3 shadow-sm"><div className="text-[11px] text-espresso-muted">Faol</div><div className="text-[20px] font-semibold">{products.filter((p) => p.active !== false).length}</div></div>
        <div className="rounded-2xl bg-white p-3 shadow-sm"><div className="text-[11px] text-espresso-muted">Kam qolgan</div><div className={`text-[20px] font-semibold ${lowStock ? "text-red-700" : ""}`}>{lowStock}</div></div>
      </div>
      <div className="mt-3 flex gap-2">
        <div className="flex h-11 flex-1 items-center gap-2.5 rounded-full border border-line bg-white px-4">
          <ISearch size={18} className="text-espresso-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish" className="h-full flex-1 bg-transparent text-[14px] outline-none" />
        </div>
        <button onClick={() => setEdit(blankProduct())} className="btn-gold h-11 shrink-0 px-4"><IPlus size={18} /> Yangi</button>
      </div>
      <select value={cat} onChange={(e) => setCat(e.target.value)} className="mt-2 h-10 w-full rounded-full border border-line bg-white px-4 text-[13px] outline-none">
        <option value="">Barcha kategoriyalar</option>
        {CATEGORIES.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
      </select>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        {list.map((p) => (
          <button key={p.id} onClick={() => setEdit(JSON.parse(JSON.stringify(p)))} className={`flex w-full items-center gap-3 rounded-2xl bg-white p-2.5 text-left shadow-sm ${p.active === false ? "opacity-50" : ""}`}>
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-cream"><ProductVisual product={p} className="h-full w-full" /></div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-medium">{p.name}</div>
              <div className="text-[11.5px] text-espresso-muted">{p.brand} · {CATEGORIES.find((c) => c.id === p.category)?.short}</div>
              <div className={`text-[11.5px] ${p.stock <= 5 ? "font-semibold text-red-700" : "text-espresso-muted"}`}>Omborda: {p.stock}{p.active === false ? " · yashirilgan" : ""}</div>
            </div>
            <div className="shrink-0 text-[13px] font-semibold">{som(p.price)}</div>
          </button>
        ))}
      </div>
      {products.length > 0 && <button disabled={busy} onClick={seed} className="mt-6 w-full text-center text-[12px] text-espresso-muted underline">Namuna katalogni qayta yuklash</button>}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.name || "Yangi mahsulot"}>
        {edit && <Editor p={edit} onChange={setEdit} onSave={() => save(edit)} busy={busy} onHide={async () => { await fetch(`/api/admin/products?id=${edit.id}`, { method: "DELETE" }); setEdit(null); load(); }} />}
      </Sheet>
    </div>
  );
}

// ——————————————— SOZLAMALAR ———————————————
function TelegramPage() {
  const { data, err, save } = useAdminSettings();
  if (err) return <p className="text-[13px] text-red-700">{err}</p>;
  if (!data) return <p className="text-[13px] text-espresso-muted">Yuklanmoqda…</p>;
  return <TelegramSection tg={data.telegram} save={save} />;
}

function SettingsSection({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const [page, setPage] = useState<SettingsPage | null>(null);
  const { data, save } = useAdminSettings();
  if (page && me.role === "owner") {
    const title = SETTINGS_PAGES.find((p) => p.id === page)!.title;
    if (!data && page !== "promos") return <SubPage title={title} onBack={() => setPage(null)}><p className="text-[13px] text-espresso-muted">Yuklanmoqda…</p></SubPage>;
    return (
      <SubPage title={title} onBack={() => setPage(null)}>
        {page === "store" && <StoreEditor s={data!.settings} save={save} />}
        {page === "home" && <HomeEditor s={data!.settings} save={save} />}
        {page === "categories" && <CategoriesEditor s={data!.settings} save={save} />}
        {page === "collections" && <CollectionsEditor s={data!.settings} save={save} />}
        {page === "promos" && <PromosEditor />}
        {page === "delivery" && <DeliveryEditor s={data!.settings} save={save} />}
      </SubPage>
    );
  }
  const Row = ({ label, ok, hint }: { label: string; ok: boolean; hint: string }) => (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className={`grid h-8 w-8 place-items-center rounded-full ${ok ? "bg-champagne-soft text-champagne-deep" : "bg-cream text-espresso-muted"}`}>{ok ? <ICheck size={16} /> : "–"}</span>
      <span className="flex-1"><span className="block text-[14px] font-medium">{label}</span><span className="text-[11.5px] text-espresso-muted">{ok ? "Ulangan" : hint}</span></span>
    </div>
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
      {me.role === "owner" && (
        <div className="lg:col-span-2">
          <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-espresso-muted">Do‘konni tahrirlash</div>
          <SettingsMenu onOpen={setPage} />
        </div>
      )}
      <div className="card p-4">
        <div className="flex items-center gap-3">
          <Monogram size={48} tone="green" />
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold">{me.email}</div>
            <div className="text-[12px] text-espresso-muted">{me.role === "owner" ? "Do‘kon egasi — barcha bo‘limlar" : "Operator — faqat buyurtmalar"}</div>
          </div>
        </div>
        <button onClick={onLogout} className="btn-ghost mt-4 w-full text-red-700"><ILogout size={18} /> Chiqish</button>
      </div>
      <InstallCard />
      <div className="card divide-y divide-line">
        <Row label="Ma’lumotlar bazasi" ok={me.integrations.database} hint="SUPABASE_SERVICE_ROLE_KEY kerak" />
        <Row label="Telegram xabarlari" ok={me.integrations.telegram || !!data?.telegram.hasToken} hint="Telegram bo‘limida ulang" />
        <Row label="AI (Claude)" ok={me.integrations.ai} hint="ANTHROPIC_API_KEY kerak — usiz qoidalar rejimi ishlaydi" />
      </div>
      {me.role === "owner" && (
        <div className="card p-4 text-[12.5px] leading-relaxed text-espresso-soft">
          <div className="text-[14px] font-semibold text-espresso">Operator qo‘shish</div>
          Vercel → Settings → Environment Variables bo‘limida <b>OPERATOR_EMAILS</b> ga operator emailini yozing (bir nechta bo‘lsa vergul bilan) va Redeploy qiling. Operator mijozlar ilovasida shu email bilan ro‘yxatdan o‘tadi — u faqat buyurtmalarni ko‘radi va holatini o‘zgartiradi.
        </div>
      )}
      <Link href="/" className="btn-ghost lg:col-span-2">Do‘konni ochish</Link>
    </div>
  );
}

function InstallCard() {
  const [deferred, setDeferred] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setInstalled(matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
    setIos(/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    const h = (e: Event) => {
      e.preventDefault();
      setDeferred(e);
    };
    window.addEventListener("beforeinstallprompt", h);
    window.addEventListener("appinstalled", () => setInstalled(true));
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-[15px] font-semibold"><IDownload size={18} className="text-champagne" /> Telefon / planshetga o‘rnatish</div>
      {installed ? (
        <p className="mt-2 text-[13px] text-champagne-deep">Boshqaruv paneli ilova sifatida o‘rnatilgan ✓</p>
      ) : deferred ? (
        <>
          <p className="mt-2 text-[12.5px] text-espresso-muted">Panel ish stolingizda alohida “BL Boshqaruv” ilovasi bo‘lib turadi. Kirish saqlanib qoladi.</p>
          <button onClick={async () => { deferred.prompt(); const r = await deferred.userChoice; if (r.outcome === "accepted") setInstalled(true); setDeferred(null); }} className="btn-dark mt-3 w-full">O‘rnatish</button>
        </>
      ) : ios ? (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[12.5px] text-espresso-soft">
          <li>Shu sahifani <b>Safari</b>’da oching</li>
          <li>Pastdagi <b>Ulashish</b> (kvadrat va strelka) tugmasini bosing</li>
          <li><b>“Bosh ekranga qo‘shish”</b> (Add to Home Screen) ni tanlang</li>
        </ol>
      ) : (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[12.5px] text-espresso-soft">
          <li>Chrome’da brauzer menyusini (⋮) oching</li>
          <li><b>“Ilovani o‘rnatish”</b> yoki <b>“Bosh ekranga qo‘shish”</b> ni tanlang</li>
        </ol>
      )}
    </div>
  );
}
