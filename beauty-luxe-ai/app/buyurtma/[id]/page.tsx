"use client";
import Link from "next/link";
import { use } from "react";
import { useStore } from "@/lib/store";
import { som, shortDate } from "@/lib/format";
import { ICheck } from "@/components/Icons";
import { TopBar } from "@/components/ui";
import { useSettings } from "@/components/Providers";
import { FollowUs } from "@/components/Social";

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const order = useStore((s) => s.orders.find((o) => o.id === id));
  const hydrated = useStore((s) => s.hydrated);
  const { delivery: DELIVERY_METHODS, payments: PAYMENT_METHODS, store } = useSettings();
  if (!hydrated) return null;
  if (!order)
    return (
      <main>
        <TopBar title="Buyurtma" />
        <p className="p-8 text-center text-espresso-muted">Buyurtma topilmadi. <Link className="underline" href="/profil">Profil</Link> sahifasida buyurtmalar tarixini ko‘ring.</p>
      </main>
    );
  return (
    <main className="pb-nav">
      <TopBar title="Buyurtma" back={false} />
      <div className="px-5 pt-8 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full text-espresso shadow-glow" style={{ background: "linear-gradient(140deg,#F0DDB6,#C9A56A 50%,#9C7A43)" }}>
          <ICheck size={36} strokeWidth={2} />
        </div>
        <div className="eyebrow mt-6">Rahmat!</div>
        <h1 className="h-display mt-2 text-[34px]">Buyurtmangiz qabul qilindi</h1>
        <p className="mt-2 text-[13.5px] text-espresso-muted">Raqam: <b className="text-espresso">{order.number}</b> · {shortDate(order.createdAt)}</p>
        <p className="mt-1 text-[13px] text-espresso-muted">Operatorimiz tez orada {order.customer.phone} raqamiga qo‘ng‘iroq qiladi.</p>
        {store.phone && <p className="mt-1 text-[12.5px] text-espresso-muted">Savollar bo‘lsa: <a href={`tel:${store.phone.replace(/\s/g, "")}`} className="font-semibold text-espresso">{store.phone}</a></p>}
        {order.demo && <p className="mx-auto mt-3 max-w-[320px] rounded-2xl bg-cream p-3 text-[11.5px] text-espresso-soft">Demo rejim: ma’lumotlar bazasi hali ulanmagan, shuning uchun buyurtma faqat shu qurilmada saqlandi.</p>}
      </div>
      <section className="card mx-5 mt-7 space-y-2 p-4 text-[13.5px]">
        {order.items.map((i, k) => (
          <div key={k} className="flex justify-between gap-3"><span className="text-espresso-soft">{i.name} × {i.qty}</span><span className="shrink-0">{som(i.price * i.qty)}</span></div>
        ))}
        <div className="divider my-2" />
        {order.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Chegirma</span><span>−{som(order.discount)}</span></div>}
        <div className="flex justify-between"><span className="text-espresso-muted">Yetkazish</span><span>{order.deliveryFee ? som(order.deliveryFee) : "Bepul"}</span></div>
        <div className="flex justify-between text-[16px] font-semibold"><span>Jami</span><span>{som(order.total)}</span></div>
        <div className="divider my-2" />
        <p className="text-[12.5px] text-espresso-muted">{DELIVERY_METHODS.find((d) => d.id === order.delivery)?.name} · {PAYMENT_METHODS.find((p) => p.id === order.payment)?.name}</p>
        {order.customer.address && <p className="text-[12.5px] text-espresso-muted">{order.customer.city}, {order.customer.address}</p>}
      </section>
      <div className="mt-6 px-5">
        <FollowUs where="order" title="Aksiyalarni o‘tkazib yubormang" text="Chegirmalar va maslahatlar — kanallarimizda" />
      </div>
      <div className="mt-6 flex gap-3 px-5">
        <Link href="/" className="btn-ghost flex-1">Bosh sahifa</Link>
        <Link href="/profil" className="btn-dark flex-1">Buyurtmalarim</Link>
      </div>
    </main>
  );
}
