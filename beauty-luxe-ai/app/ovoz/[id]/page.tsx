"use client";
import Link from "next/link";
import { Suspense, use, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/components/Providers";
import { Logo } from "@/components/Logo";
import { ICamera, IShare, ITrash } from "@/components/Icons";
import { useStore } from "@/lib/store";

interface PollData {
  poll: { id: string; title: string; image_url: string | null; options: { label: string; brand: string; product: string; hex: string; slug: string; shadeId: string }[] };
  counts: number[];
  comments: { option: number; comment: string }[];
  isOwner: boolean;
}

function voterId() {
  try {
    let v = localStorage.getItem("bl-voter");
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem("bl-voter", v);
    }
    return v;
  } catch {
    return crypto.randomUUID();
  }
}

function PollView({ id }: { id: string }) {
  const sp = useSearchParams();
  const owner = sp.get("owner");
  const router = useRouter();
  const toast = useToast();
  const removePoll = useStore((s) => s.removePoll);
  const [data, setData] = useState<PollData | null>(null);
  const [err, setErr] = useState("");
  const [choice, setChoice] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [voted, setVoted] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/polls/${id}${owner ? `?owner=${owner}` : ""}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setData(j);
      })
      .catch((e) => setErr(e.message || "Topilmadi"));
  }, [id, owner]);
  useEffect(() => {
    load();
    try {
      setVoted(localStorage.getItem(`bl-voted-${id}`) === "1");
    } catch {
      /* ignore */
    }
  }, [id, load]);

  async function vote() {
    if (choice == null) return;
    const r = await fetch(`/api/polls/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ option: choice, voter: voterId(), comment }) });
    if (r.ok) {
      localStorage.setItem(`bl-voted-${id}`, "1");
      setVoted(true);
      toast("Rahmat! Ovozingiz qabul qilindi");
      load();
    } else toast("Ovoz saqlanmadi");
  }
  async function remove() {
    if (!owner) return;
    const r = await fetch(`/api/polls/${id}?owner=${owner}`, { method: "DELETE" });
    if (r.ok) {
      removePoll(id);
      toast("So‘rovnoma va surat o‘chirildi");
      router.replace("/sevimlilar?tab=polls");
    }
  }

  if (err) return <p className="p-10 text-center text-espresso-muted">{err === "Baza ulanmagan" ? "Ovoz berish xizmati hali ulanmagan." : "So‘rovnoma topilmadi yoki o‘chirilgan."}</p>;
  if (!data) return <div className="grid h-[60vh] place-items-center"><div className="h-10 w-10 animate-spin rounded-full border-2 border-champagne/20 border-t-champagne" /></div>;
  const total = data.counts.reduce((a, b) => a + b, 0);
  const showResults = voted || data.isOwner;

  return (
    <main className="px-5 pb-12 pt-6">
      <div className="flex justify-center"><Logo compact /></div>
      <h1 className="h-display mt-6 text-center text-[30px]">{data.poll.title}</h1>
      {data.poll.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.poll.image_url} alt="" className="mt-5 max-h-[50vh] w-full rounded-3xl object-cover" />
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        {data.poll.options.map((o, i) => {
          const pct = total ? Math.round((data.counts[i] / total) * 100) : 0;
          return (
            <button key={i} disabled={showResults} onClick={() => setChoice(i)} className={`card relative overflow-hidden p-4 text-center transition ${choice === i ? "ring-2 ring-espresso" : ""}`}>
              {showResults && <span className="absolute inset-x-0 bottom-0 bg-champagne-soft" style={{ height: `${pct}%` }} />}
              <span className="relative block">
                <span className="mx-auto block h-16 w-16 rounded-full shadow-card" style={{ background: o.hex }} />
                <span className="mt-2 block text-[11px] text-espresso-muted">{i === 0 ? "A" : "B"} variant{data.poll.image_url ? (i === 0 ? " · o‘ng tomon" : " · chap tomon") : ""}</span>
                <span className="mt-0.5 block text-[14px] font-semibold">{o.label}</span>
                <span className="block text-[11px] text-espresso-muted">{o.brand}</span>
                {showResults && <span className="mt-2 block text-[20px] font-semibold">{pct}%</span>}
              </span>
            </button>
          );
        })}
      </div>
      {!showResults ? (
        <div className="mt-5">
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Izoh (ixtiyoriy)" maxLength={280} className="input h-20 py-3" />
          <button disabled={choice == null} onClick={vote} className="btn-dark mt-3 w-full">Ovoz berish</button>
        </div>
      ) : (
        <p className="mt-4 text-center text-[12.5px] text-espresso-muted">Jami ovozlar: {total}</p>
      )}
      {showResults && data.comments.length > 0 && (
        <div className="mt-6 space-y-2">
          <h2 className="font-serif text-[20px] font-semibold">Izohlar</h2>
          {data.comments.map((c, i) => (
            <div key={i} className="rounded-2xl bg-white p-3 text-[13px]"><span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: data.poll.options[c.option]?.hex }} />{c.comment}</div>
          ))}
        </div>
      )}
      <div className="mt-8 grid gap-2">
        {data.isOwner && (
          <>
            <button onClick={async () => { const url = `${location.origin}/ovoz/${id}`; try { if (navigator.share) await navigator.share({ url, title: data.poll.title }); else { await navigator.clipboard.writeText(url); toast("Havola nusxalandi"); } } catch { /* */ } }} className="btn-gold"><IShare size={18} /> Havolani ulashish</button>
            <button onClick={remove} className="btn-ghost"><ITrash size={17} /> So‘rovnomani o‘chirish</button>
          </>
        )}
        <Link href={`/kamera?p=${data.poll.options[0].slug}&s=${data.poll.options[0].shadeId}`} className="btn-ghost"><ICamera size={18} /> Bu ranglarni o‘zingizda sinab ko‘ring</Link>
      </div>
    </main>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <PollView id={id} />
    </Suspense>
  );
}
