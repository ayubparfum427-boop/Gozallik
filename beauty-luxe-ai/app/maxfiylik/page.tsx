"use client";
import { useEffect, useState } from "react";
import { useAuth, useToast } from "@/components/Providers";
import { TopBar } from "@/components/ui";
import { ICamera, IShield, ITrash } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { clearSnapshots, listSnapshots } from "@/lib/snapshots";
import { analyticsEnabled, setAnalyticsEnabled } from "@/lib/analytics";

export default function PrivacyPage() {
  const s = useStore();
  const { user } = useAuth();
  const toast = useToast();
  const [snapCount, setSnapCount] = useState(0);
  const [camPerm, setCamPerm] = useState<string>("noma’lum");
  const [stat, setStat] = useState(true);
  useEffect(() => setStat(analyticsEnabled()), []);
  useEffect(() => {
    listSnapshots().then((l) => setSnapCount(l.length)).catch(() => {});
    navigator.permissions?.query({ name: "camera" as PermissionName }).then((r) => setCamPerm(r.state === "granted" ? "ruxsat berilgan" : r.state === "denied" ? "taqiqlangan" : "so‘ralmagan")).catch(() => {});
  }, []);

  const Toggle = ({ on, onChange, title, text }: { on: boolean; onChange: (v: boolean) => void; title: string; text: string }) => (
    <label className="flex items-start gap-3 p-4">
      <span className="flex-1"><span className="block text-[14px] font-semibold">{title}</span><span className="mt-0.5 block text-[12px] leading-relaxed text-espresso-muted">{text}</span></span>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 accent-[#B8955A]" />
    </label>
  );

  return (
    <main className="pb-nav">
      <TopBar title="Maxfiylik" />
      <section className="space-y-4 px-5 pt-5">
        <div className="rounded-[26px] bg-espresso p-5 text-ivory">
          <IShield size={28} className="text-champagne-light" />
          <h1 className="h-display mt-3 text-[28px]">Yuzingiz — faqat sizniki</h1>
          <ul className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-ivory/80">
            <li>• Kamera faqat siz Beauty Kamera yoki tahlil sahifasini ochganingizda yoqiladi va sahifadan chiqqaningizda yoki ilova fonga o‘tganda darhol o‘chadi.</li>
            <li>• Yuz nuqtalarini aniqlash va makiyaj renderi qurilmangizning o‘zida bajariladi. Video serverga yuborilmaydi.</li>
            <li>• Suratlar faqat siz “Garderobga” tugmasini bossangiz, faqat shu qurilmada saqlanadi.</li>
            <li>• Yuz tasvirlari sotilmaydi va reklamada ishlatilmaydi. Ovoz berishda surat faqat aniq roziligingiz bilan ulashiladi.</li>
          </ul>
        </div>

        <div className="card divide-y divide-line">
          <div className="flex items-center gap-3 p-4">
            <ICamera size={20} className="text-champagne-deep" />
            <span className="flex-1 text-[14px]">Kamera ruxsati</span>
            <span className="text-[12.5px] font-semibold text-espresso-muted">{camPerm}</span>
          </div>
          <p className="px-4 py-3 text-[11.5px] text-espresso-muted">Ruxsatni bekor qilish uchun brauzer manzil qatoridagi qulf belgisi → “Kamera” sozlamasidan foydalaning.</p>
        </div>

        <div className="card divide-y divide-line">
          <Toggle on={s.consent.saveSnapshots} onChange={(v) => s.setConsent({ saveSnapshots: v })} title="Try-on suratlarini qurilmada saqlash" text="O‘chirilsa, “Garderobga” tugmasi surat saqlamaydi." />
          <Toggle on={stat} onChange={(v) => { setAnalyticsEnabled(v); setStat(v); }} title="Anonim foydalanish statistikasi" text="Qaysi sahifalar va funksiyalar ishlatilishini do‘konga anonim ko‘rsatadi (ism, telefon, yuz tasviri yozilmaydi). Ilovani yaxshilashga yordam beradi." />
          <Toggle on={s.consent.cloudSync} onChange={(v) => s.setConsent({ cloudSync: v })} title="Go‘zallik profilini akkauntga sinxronlash" text="Faqat raqamli parametrlar (uslub, taxminiy ton, finish). Suratlar hech qachon yuborilmaydi. Akkauntga kirgan bo‘lishingiz kerak." />
        </div>

        <div className="card divide-y divide-line">
          <button onClick={async () => { await clearSnapshots(); setSnapCount(0); s.looks.forEach((l) => l.snapshotId && s.removeLook(l.id)); toast("Barcha suratlar o‘chirildi"); }} className="flex w-full items-center gap-3 p-4 text-left">
            <ITrash size={19} className="text-red-700" />
            <span className="flex-1"><span className="block text-[14px] font-medium">Barcha suratlarni o‘chirish</span><span className="text-[11.5px] text-espresso-muted">{snapCount} ta surat shu qurilmada</span></span>
          </button>
          <button onClick={() => { s.clearProfile(); toast("Go‘zallik profili o‘chirildi"); }} className="flex w-full items-center gap-3 p-4 text-left">
            <ITrash size={19} className="text-red-700" />
            <span className="flex-1"><span className="block text-[14px] font-medium">Go‘zallik profilini o‘chirish</span><span className="text-[11.5px] text-espresso-muted">Tahlil natijasi, uslub, ton va boshqa parametrlar</span></span>
          </button>
          {user && (
            <button onClick={async () => { await fetch("/api/account", { method: "DELETE" }); s.clearProfile(); toast("Akkauntdagi go‘zallik ma’lumotlari o‘chirildi"); }} className="flex w-full items-center gap-3 p-4 text-left">
              <ITrash size={19} className="text-red-700" />
              <span className="flex-1"><span className="block text-[14px] font-medium">Akkauntdagi ma’lumotlarni o‘chirish</span><span className="text-[11.5px] text-espresso-muted">Serverdagi profil, sevimlilar va obrazlar</span></span>
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
