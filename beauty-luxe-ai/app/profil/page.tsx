"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/Providers";
import { Monogram } from "@/components/Logo";
import { TopBar } from "@/components/ui";
import { IBag, IChevron, ICompare, IGift, IHeart, ILayers, IShield, ISpark, ISun, IWand } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { SensitivityPicker } from "@/components/SensitivityPicker";
import { PurchasesList } from "@/components/Feedback";
import { FollowUs } from "@/components/Social";
import { shortDate, som } from "@/lib/format";
import { COVERAGE_UZ, FACE_FINISH_UZ, LIP_FINISH_UZ, UNDERTONE_UZ, styleName } from "@/lib/match";

interface RemoteOrder { id: string; number: string; total: number; status: string; created_at: string; order_items: { name: string; qty: number }[] }
const STATUS: Record<string, string> = { yangi: "Qabul qilindi", tasdiqlandi: "Tasdiqlandi", yolda: "Yo‘lda", yetkazildi: "Yetkazildi", bekor: "Bekor qilindi" };

export default function ProfilePage() {
  const { user, enabled } = useAuth();
  const s = useStore();
  const [remote, setRemote] = useState<RemoteOrder[]>([]);
  useEffect(() => {
    if (!user) return;
    fetch("/api/my-orders").then((r) => r.json()).then((j) => setRemote(j.orders ?? []));
  }, [user]);
  const p = s.profile;
  const name = (user?.user_metadata?.full_name as string) || user?.email?.split("@")[0];
  const orders = user && remote.length ? remote.map((o) => ({ id: o.id, number: o.number, total: o.total, status: o.status, createdAt: new Date(o.created_at).getTime(), count: o.order_items?.reduce((a, i) => a + i.qty, 0) ?? 0 })) : s.orders.map((o) => ({ id: o.id, number: o.number, total: o.total, status: o.status, createdAt: o.createdAt, count: o.items.reduce((a, i) => a + i.qty, 0) }));

  const links = [
    { href: "/sevimlilar", t: "Mening garderobim", d: `${s.favShades.length} rang · ${s.looks.length} obraz`, I: IHeart },
    { href: "/match", t: "Beauty Match", d: "Shaxsiy tavsiyalar", I: ISpark },
    { href: "/tahlil", t: "Yuz ranglari tahlili", d: p.analysis ? `Oxirgi: ${shortDate(p.analysis.createdAt)}` : "Hali o‘tkazilmagan", I: IWand },
    { href: "/parvarish", t: "AI parvarish rejasi", d: p.skinType ? `Teri turi: ${p.skinType}` : "Ertalabki va kechki tartib", I: ISun },
    { href: "/full-look", t: "Full Look", d: "To‘liq obraz konstruktori", I: ILayers },
    { href: "/beauty-box", t: "Beauty Box", d: "Byudjetga mos to‘plam", I: IGift },
    { href: "/taqqoslash", t: "Taqqoslash", d: `${s.compare.length} ta mahsulot`, I: ICompare },
    { href: "/maxfiylik", t: "Maxfiylik va ruxsatlar", d: "Suratlar, profil, kamera", I: IShield }
  ];

  return (
    <main className="pb-nav">
      <TopBar title="Profil" back={false} />
      <section className="px-5 pt-5">
        <div className="relative overflow-hidden rounded-[28px] p-5 text-ivory" style={{ background: "radial-gradient(120% 100% at 90% 0%, #6B4A3A 0%, #2A1C16 60%)" }}>
          <div className="flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-full bg-white/10"><Monogram size={46} tone="light" /></div>
            <div className="min-w-0 flex-1">
              <div className="font-serif text-[24px] font-semibold leading-tight">{user ? `Salom, ${name}` : "Mehmon"}</div>
              <div className="truncate text-[12px] text-ivory/65">{user ? user.email : "Ma’lumotlaringiz shu qurilmada saqlanmoqda"}</div>
            </div>
          </div>
          {!user && enabled && <Link href="/kirish" className="btn-gold mt-4 h-10 w-full text-[13px]">Kirish yoki ro‘yxatdan o‘tish</Link>}
          {user && <button onClick={async () => { await getBrowserSupabase()?.auth.signOut(); location.reload(); }} className="mt-4 text-[12px] text-ivory/60 underline">Chiqish</button>}
        </div>

        <div className="card mt-4 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-[21px] font-semibold">Go‘zallik profilim</h2>
            <Link href="/match" className="text-[12px] font-semibold text-champagne-deep">Tahrirlash</Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
            {[
              ["Uslub", styleName(p.style) || "—"],
              ["Undertone", p.analysis ? `${UNDERTONE_UZ[p.analysis.undertone]} (taxminiy)` : p.undertone ? UNDERTONE_UZ[p.undertone] : "—"],
              ["Ton", p.analysis ? p.analysis.toneRange : p.depth ? `Chuqurlik ${p.depth}/10` : "—"],
              ["Lab finishi", p.lipFinish ? LIP_FINISH_UZ[p.lipFinish] : "—"],
              ["Tonal finishi", p.faceFinish ? FACE_FINISH_UZ[p.faceFinish] : "—"],
              ["Qoplama", p.coverage ? COVERAGE_UZ[p.coverage] : "—"],
              ["Teri turi", p.skinType ?? "—"],
              ["Byudjet", p.budget ? `${som(p.budget)}gacha` : "—"]
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-ivory p-2.5"><div className="text-espresso-muted">{k}</div><div className="mt-0.5 font-semibold capitalize">{v}</div></div>
            ))}
          </div>
        </div>

        <div className="card mt-4 p-4">
          <h2 className="font-serif text-[21px] font-semibold">Menga to‘g‘ri kelmaydi</h2>
          <div className="mt-2"><SensitivityPicker /></div>
        </div>

        <div className="card mt-4 p-4">
          <h2 className="font-serif text-[21px] font-semibold">Xaridlarim va fikrim</h2>
          <p className="text-[11.5px] text-espresso-muted">Mahsulot sizga qanday ta’sir qilganini ayting — AI keyingi tavsiyalarda hisobga oladi.</p>
          <PurchasesList />
        </div>

        <div className="card mt-4 p-4">
          <h2 className="font-serif text-[21px] font-semibold">Buyurtmalarim</h2>
          {orders.length === 0 ? (
            <p className="mt-2 text-[13px] text-espresso-muted">Hali buyurtma yo‘q.</p>
          ) : (
            <div className="mt-2 divide-y divide-line">
              {orders.slice(0, 8).map((o) => (
                <Link key={o.id} href={`/buyurtma/${o.id}`} className="flex items-center justify-between py-3">
                  <div>
                    <div className="text-[13.5px] font-semibold">{o.number}</div>
                    <div className="text-[11.5px] text-espresso-muted">{shortDate(o.createdAt)} · {o.count} ta mahsulot</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[13px] font-semibold">{som(o.total)}</div>
                    <div className="text-[11px] text-champagne-deep">{STATUS[o.status] ?? o.status}</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card mt-4 divide-y divide-line">
          {links.map(({ href, t, d, I }) => (
            <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-cream text-champagne-deep"><I size={19} /></span>
              <span className="flex-1"><span className="block text-[14px] font-medium">{t}</span><span className="text-[11.5px] text-espresso-muted">{d}</span></span>
              <IChevron size={18} className="text-espresso-muted" />
            </Link>
          ))}
        </div>
        <div className="mt-4"><FollowUs where="profile" /></div>
        <Link href="/savat" className="btn-ghost mt-4 w-full"><IBag size={18} /> Savat</Link>
      </section>
    </main>
  );
}
