"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth, useCatalog, useSettings } from "@/components/Providers";
import { Empty, TopBar } from "@/components/ui";
import { IShield } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { computeTotals, type Promo } from "@/lib/pricing";
import { som } from "@/lib/format";
import type { LocalOrder } from "@/lib/types";
import { track } from "@/lib/analytics";

const REGIONS = [
  "Toshkent shahri", "Toshkent viloyati", "Andijon", "Buxoro", "Farg‘ona", "Jizzax", "Xorazm", "Namangan", "Navoiy",
  "Qashqadaryo", "Qoraqalpog‘iston", "Samarqand", "Sirdaryo", "Surxondaryo"
];

function formatPhone(v: string) {
  const d = v.replace(/\D/g, "").replace(/^998/, "").slice(0, 9);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return "+998 " + parts.join(" ");
}

export default function Checkout() {
  const { byId } = useCatalog();
  const settings = useSettings();
  const DELIVERY_METHODS = settings.delivery.filter((d) => d.active);
  const PAYMENT_METHODS = settings.payments.filter((p) => p.active);
  const { user } = useAuth();
  const router = useRouter();
  const s = useStore();
  const [promo, setPromo] = useState<Promo | null>(null);
  const [form, setForm] = useState({ name: "", phone: "+998 ", city: "Toshkent shahri", address: "", note: "" });
  const [delivery, setDelivery] = useState(settings.delivery.find((d) => d.active)?.id ?? "");
  const [payment, setPayment] = useState(settings.payments.find((p) => p.active)?.id ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!s.promo) return;
    fetch("/api/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: s.promo }) })
      .then((r) => r.json())
      .then((j) => setPromo(j.promo ?? null));
  }, [s.promo]);
  useEffect(() => {
    if (form.city !== "Toshkent shahri" && delivery === "courier-tashkent" && DELIVERY_METHODS.some((d) => d.id === "regions")) setDelivery("regions");
  }, [form.city, delivery, DELIVERY_METHODS]);

  const totals = useMemo(() => computeTotals(s.cart, byId, promo, delivery, settings.delivery), [s.cart, byId, promo, delivery, settings.delivery]);
  useEffect(() => {
    if (s.hydrated && s.cart.length) track("checkout_start", { items: s.cart.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.hydrated]);

  if (!s.hydrated) return <TopBar title="Rasmiylashtirish" />;
  if (s.cart.length === 0) return (<main><TopBar title="Rasmiylashtirish" /><Empty title="Savat bo‘sh" text="Buyurtma berish uchun avval mahsulot qo‘shing." action={<Link href="/katalog" className="btn-dark">Katalog</Link>} /></main>);

  async function submit() {
    setErr("");
    const digits = form.phone.replace(/\D/g, "");
    if (form.name.trim().length < 2) return setErr("Ismingizni kiriting.");
    if (digits.length !== 12) return setErr("Telefon raqamni to‘liq kiriting (+998 XX XXX XX XX).");
    if (delivery !== "pickup" && form.address.trim().length < 5) return setErr("Yetkazish manzilini kiriting.");
    setBusy(true);
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: s.cart.map(({ productId, shadeId, sizeId, qty }) => ({ productId, shadeId, sizeId, qty })), promo: s.promo, customer: form, delivery, payment })
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Buyurtma yuborilmadi");
      const order: LocalOrder = j.order;
      s.addOrder(order);
      // keyinchalik “mahsulot sizga qanday ta'sir qildi?” deb so'rash uchun (atir va aksessuarlardan tashqari)
      s.addPurchases(order, (pid) => ["atir", "aksessuar"].includes(byId.get(pid)?.category ?? ""));
      track("order_placed", { number: order.number, orderId: order.id, total: order.total, items: order.items.length });
      s.clearCart();
      router.replace(`/buyurtma/${order.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: k === "phone" ? formatPhone(e.target.value) : e.target.value }));

  return (
    <main className="pb-[200px]">
      <TopBar title="Rasmiylashtirish" right={<span />} />
      <div className="space-y-5 px-5 pt-5">
        {!user && (
          <div className="rounded-2xl bg-cream p-3.5 text-[12.5px] text-espresso-soft">
            Mehmon sifatida buyurtma berishingiz mumkin. <Link href="/kirish?next=/rasmiylashtirish" className="font-semibold underline">Kirsangiz</Link>, buyurtmalar tarixi profilingizda saqlanadi.
          </div>
        )}
        <section className="card space-y-3 p-4">
          <h2 className="font-serif text-[21px] font-semibold">Qabul qiluvchi</h2>
          <div><label className="label">Ism va familiya</label><input className="input" value={form.name} onChange={set("name")} placeholder="Ismingiz" autoComplete="name" /></div>
          <div><label className="label">Telefon</label><input className="input" value={form.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" /></div>
        </section>

        <section className="card space-y-3 p-4">
          <h2 className="font-serif text-[21px] font-semibold">Yetkazib berish</h2>
          <div className="space-y-2">
            {DELIVERY_METHODS.map((d) => {
              const disabled = d.id === "courier-tashkent" && form.city !== "Toshkent shahri";
              const fee = d.freeFrom && totals.subtotal - totals.discount >= d.freeFrom ? 0 : d.fee;
              return (
                <label key={d.id} className={`flex items-center gap-3 rounded-2xl border p-3.5 ${delivery === d.id ? "border-espresso bg-white" : "border-line"} ${disabled ? "opacity-40" : ""}`}>
                  <input type="radio" name="d" disabled={disabled} checked={delivery === d.id} onChange={() => setDelivery(d.id)} className="h-4 w-4 accent-[#2A1C16]" />
                  <span className="flex-1">
                    <span className="block text-[14px] font-medium">{d.name}</span>
                    <span className="text-[12px] text-espresso-muted">{d.note}{d.freeFrom ? ` · ${som(d.freeFrom)}dan bepul` : ""}</span>
                  </span>
                  <span className="text-[13px] font-semibold">{fee === 0 ? "Bepul" : som(fee)}</span>
                </label>
              );
            })}
          </div>
          {delivery !== "pickup" && (
            <>
              <div>
                <label className="label">Viloyat / shahar</label>
                <select className="input" value={form.city} onChange={set("city")}>{REGIONS.map((r) => (<option key={r}>{r}</option>))}</select>
              </div>
              <div><label className="label">Manzil</label><input className="input" value={form.address} onChange={set("address")} placeholder="Ko‘cha, uy, xonadon, mo‘ljal" autoComplete="street-address" /></div>
            </>
          )}
          {delivery === "pickup" && <p className="rounded-2xl bg-cream p-3 text-[12.5px]">Do‘kon manzili buyurtma tasdiqlangach SMS orqali yuboriladi.</p>}
          <div><label className="label">Izoh (ixtiyoriy)</label><textarea className="input h-20 py-3" value={form.note} onChange={set("note")} placeholder="Masalan, qo‘ng‘iroq qilmang, sovg‘a qadoqlash" /></div>
        </section>

        <section className="card space-y-2 p-4">
          <h2 className="font-serif text-[21px] font-semibold">To‘lov usuli</h2>
          {PAYMENT_METHODS.map((m) => (
            <label key={m.id} className={`flex items-center gap-3 rounded-2xl border p-3.5 ${payment === m.id ? "border-espresso bg-white" : "border-line"}`}>
              <input type="radio" name="p" checked={payment === m.id} onChange={() => setPayment(m.id)} className="h-4 w-4 accent-[#2A1C16]" />
              <span className="text-[14px]">{m.name}</span>
            </label>
          ))}
          <p className="flex items-center gap-1.5 pt-1 text-[11.5px] text-espresso-muted"><IShield size={14} /> Onlayn to‘lov (Click/Payme) merchant ulanganidan so‘ng qo‘shiladi.</p>
        </section>

        <section className="card space-y-1.5 p-4 text-[13.5px]">
          {totals.priced.map(({ line, product, price }) => (
            <div key={line.key} className="flex justify-between gap-3">
              <span className="truncate text-espresso-soft">{product.name}{line.shadeId ? ` · ${product.shades.find((x) => x.id === line.shadeId)?.name}` : ""} × {line.qty}</span>
              <span className="shrink-0">{som(price * line.qty)}</span>
            </div>
          ))}
          <div className="divider my-2" />
          <div className="flex justify-between"><span className="text-espresso-muted">Mahsulotlar</span><span>{som(totals.subtotal)}</span></div>
          {totals.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Chegirma</span><span>−{som(totals.discount)}</span></div>}
          <div className="flex justify-between"><span className="text-espresso-muted">Yetkazish</span><span>{totals.deliveryFee ? som(totals.deliveryFee) : "Bepul"}</span></div>
        </section>
        {settings.store.policy && (
          <details className="rounded-2xl bg-cream p-3.5 text-[12.5px]">
            <summary className="cursor-pointer font-semibold">Qaytarish va almashtirish shartlari</summary>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-espresso-soft">{settings.store.policy}</p>
          </details>
        )}
        {err && <p className="rounded-2xl bg-red-50 p-3 text-[13px] text-red-800">{err}</p>}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-[520px] border-t border-line bg-ivory/95 px-5 pb-[calc(16px+var(--safe-bottom))] pt-3 backdrop-blur-xl">
        <div className="mb-2 flex justify-between text-[16px] font-semibold"><span>Jami to‘lov</span><span>{som(totals.total)}</span></div>
        <button className="btn-dark w-full" disabled={busy} onClick={submit}>{busy ? "Yuborilmoqda…" : "Buyurtmani tasdiqlash"}</button>
      </div>
    </main>
  );
}
