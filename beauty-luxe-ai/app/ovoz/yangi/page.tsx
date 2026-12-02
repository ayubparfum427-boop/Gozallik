"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCatalog, useToast } from "@/components/Providers";
import { TopBar } from "@/components/ui";
import { IShield, IVote } from "@/components/Icons";
import { useStore } from "@/lib/store";

function NewPoll() {
  const sp = useSearchParams();
  const router = useRouter();
  const { byId } = useCatalog();
  const toast = useToast();
  const addPoll = useStore((s) => s.addPoll);
  const [title, setTitle] = useState("Qaysi rang menga ko‘proq yarashadi?");
  const [shot, setShot] = useState<string | null>(null);
  const [withImage, setWithImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    try {
      setShot(sessionStorage.getItem("bl-poll-shot"));
    } catch {
      /* ignore */
    }
  }, []);

  const opts = [sp.get("a"), sp.get("b")].map((v) => {
    const [pid, sid] = (v ?? "").split(":");
    const p = byId.get(pid);
    const s = p?.shades.find((x) => x.id === sid);
    return p && s ? { p, s } : null;
  });
  const valid = opts.every(Boolean);

  async function create() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          options: opts.map((o) => ({ productId: o!.p.id, shadeId: o!.s.id })),
          consent: withImage,
          image: withImage ? shot : undefined
        })
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Xatolik");
      addPoll({ id: j.id, ownerToken: j.ownerToken, title, createdAt: Date.now() });
      sessionStorage.removeItem("bl-poll-shot");
      const url = `${location.origin}/ovoz/${j.id}`;
      try {
        if (navigator.share) await navigator.share({ title: "Beauty Luxe AI — ovoz bering", text: title, url });
        else {
          await navigator.clipboard.writeText(url);
          toast("Havola nusxalandi");
        }
      } catch {
        /* bekor qilindi */
      }
      router.replace(`/ovoz/${j.id}?owner=${j.ownerToken}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pb-10">
      <TopBar title="Do‘stlar ovozi" />
      <section className="px-5 pt-5">
        <h1 className="h-display text-[30px]">Do‘stlaringizdan so‘rang</h1>
        <p className="mt-2 text-[13px] text-espresso-muted">Havola orqali do‘stlaringiz ikki rangdan birini tanlaydi va izoh qoldiradi.</p>
        {!valid ? (
          <p className="mt-5 rounded-2xl bg-cream p-4 text-[13px]">Ikki rang tanlanmagan. Beauty Kamerada “Ikki rang” rejimidan foydalaning.</p>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {opts.map((o, i) => (
                <div key={i} className="card p-4 text-center">
                  <div className="mx-auto h-16 w-16 rounded-full shadow-card" style={{ background: o!.s.hex }} />
                  <div className="mt-2 text-[13px] font-semibold">{o!.s.name}</div>
                  <div className="text-[11px] text-espresso-muted">{o!.p.brand}</div>
                </div>
              ))}
            </div>
            <label className="label mt-5">Savol</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
            {shot && (
              <div className="card mt-5 p-4">
                <label className="flex items-start gap-3">
                  <input type="checkbox" checked={withImage} onChange={(e) => setWithImage(e.target.checked)} className="mt-1 h-5 w-5 accent-[#B8955A]" />
                  <span className="text-[13px] leading-relaxed">
                    <b>Suratimni ham qo‘shish.</b> Surat havolaga ega bo‘lgan har kimga ko‘rinadi. Istalgan vaqtda so‘rovnomani o‘chirib, suratni ham o‘chirishingiz mumkin.
                  </span>
                </label>
                {withImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={shot} alt="" className="mt-3 max-h-60 w-full rounded-2xl object-cover" />
                )}
              </div>
            )}
            <p className="mt-4 flex gap-2 text-[11.5px] text-espresso-muted"><IShield size={15} className="mt-0.5 shrink-0" /> Rozilik bermasangiz, faqat rang namunalari ulashiladi — yuz tasviri hech qayerga yuborilmaydi.</p>
            {err && <p className="mt-3 rounded-2xl bg-red-50 p-3 text-[13px] text-red-800">{err}</p>}
            <button disabled={busy} onClick={create} className="btn-dark mt-5 w-full"><IVote size={18} /> {busy ? "Yaratilmoqda…" : "Yaratish va ulashish"}</button>
          </>
        )}
      </section>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <NewPoll />
    </Suspense>
  );
}
