"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCatalog, useToast } from "@/components/Providers";
import { TopBar } from "@/components/ui";
import { ICamera, ICheck, IImage, IShield, ISpark } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { analyzeFace, type AnalysisResult } from "@/lib/tryon/analysis";
import { getImageTracker, getVideoTracker } from "@/lib/tryon/face";
import type { Pt } from "@/lib/tryon/landmarks";
import { P } from "@/lib/tryon/landmarks";
import { foundationMatches, lipstickMatches, UNDERTONE_UZ } from "@/lib/match";
import { ProductVisual } from "@/components/ProductVisual";
import { som } from "@/lib/format";
import { track } from "@/lib/analytics";
import { CONCERNS, SKIN_TYPES } from "@/lib/catalog-data";

type Step = "guide" | "camera" | "result";

export default function AnalysisPage() {
  const { products } = useCatalog();
  const toast = useToast();
  const setProfile = useStore((s) => s.setProfile);
  const profile = useStore((s) => s.profile);
  const [step, setStep] = useState<Step>("guide");
  const [hint, setHint] = useState("Kamera yoqilmoqda…");
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [skinType, setSkinType] = useState(profile.skinType ?? "");
  const [concerns, setConcerns] = useState<string[]>(profile.concerns ?? []);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ptsRef = useRef<Pt[] | null>(null);
  const raf = useRef(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  useEffect(() => {
    const vis = () => document.hidden && stop();
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      stop();
    };
  }, [stop]);

  async function openCamera() {
    setStep("camera");
    setResult(null);
    setHint("Kamera yoqilmoqda…");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      streamRef.current = s;
      // video elementi DOMga qo'shilishini kutamiz
      for (let i = 0; i < 20 && !videoRef.current; i++) await new Promise((r) => setTimeout(r, 30));
      const v = videoRef.current!;
      v.srcObject = s;
      await v.play();
      setHint("AI yuz modeli yuklanmoqda…");
      const tracker = await getVideoTracker();
      let last = 0;
      let busy = false;
      const loop = async () => {
        raf.current = requestAnimationFrame(loop);
        const now = performance.now();
        if (busy || now - last < 120 || v.readyState < 2 || !streamRef.current) return;
        last = now;
        busy = true;
        const pts = await tracker.detect(v, now).catch(() => null);
        busy = false;
        ptsRef.current = pts;
        if (!pts) {
          setReady(false);
          setHint("Yuzingizni oval ichiga joylang");
          return;
        }
        const fw = Math.abs(pts[P.sideR].x - pts[P.sideL].x);
        const yaw = Math.abs(pts[P.noseTip].x - (pts[P.sideR].x + pts[P.sideL].x) / 2) / fw;
        if (fw < 0.3) { setReady(false); setHint("Biroz yaqinroq keling"); }
        else if (fw > 0.8) { setReady(false); setHint("Biroz uzoqroq turing"); }
        else if (yaw > 0.1) { setReady(false); setHint("To‘g‘ri kameraga qarang"); }
        else { setReady(true); setHint("Ajoyib — suratga olishingiz mumkin"); }
      };
      loop();
    } catch (e) {
      const name = (e as { name?: string })?.name;
      setHint(name === "NotAllowedError" ? "Kameraga ruxsat berilmadi. Brauzer sozlamalarida ruxsat bering yoki rasm yuklang." : "Kamera yoki AI modelini ishga tushirib bo‘lmadi.");
    }
  }

  function runAnalysis(src: CanvasImageSource, w: number, h: number, pts: Pt[]) {
    const res = analyzeFace(src, w, h, pts);
    track("analysis_done", { ok: res.ok, tone: res.analysis?.toneRange, undertone: res.analysis?.undertone });
    setResult(res);
    setStep("result");
  }

  function captureFrame() {
    const v = videoRef.current;
    const pts = ptsRef.current;
    if (!v || !pts) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    setPreview(c.toDataURL("image/jpeg", 0.8)); // faqat ekranda ko'rsatish uchun, saqlanmaydi
    stop();
    runAnalysis(c, c.width, c.height, pts);
  }

  async function onUpload(f: File) {
    setBusy(true);
    try {
      stop();
      const bmp = await createImageBitmap(f);
      const sc = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * sc);
      c.height = Math.round(bmp.height * sc);
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      const tr = await getImageTracker();
      tr.reset?.();
      const pts = (await tr.detect(c, performance.now())) ?? undefined;
      setPreview(c.toDataURL("image/jpeg", 0.8));
      if (!pts) {
        setResult({ ok: false, blocking: ["Rasmda yuz aniqlanmadi. Yuzingiz to‘liq ko‘ringan, yorug‘ rasm tanlang."], warnings: [] });
        setStep("result");
        return;
      }
      runAnalysis(c, c.width, c.height, pts);
    } catch {
      toast("Rasmni tahlil qilib bo‘lmadi");
    } finally {
      setBusy(false);
    }
  }

  const a = result?.analysis;
  const previewProfile = useMemo(() => (a ? { ...profile, analysis: a, skinType: skinType || profile.skinType } : profile), [a, profile, skinType]);
  const fdn = useMemo(() => (a ? foundationMatches(products, previewProfile, { limit: 3 }) : []), [a, products, previewProfile]);
  const lips = useMemo(() => (a ? lipstickMatches(products, previewProfile, { limit: 4 }) : []), [a, products, previewProfile]);
  const care = useMemo(
    () => (skinType ? products.filter((p) => p.routine && p.skinTypes?.some((t) => t === skinType || t === "barcha turlar")).sort((a, b) => (b.concerns ?? []).filter((c) => concerns.includes(c)).length - (a.concerns ?? []).filter((c) => concerns.includes(c)).length).slice(0, 4) : []),
    [skinType, products, concerns]
  );

  function saveProfile() {
    if (!a) return;
    setProfile({ analysis: a, undertone: a.undertone, depth: a.depth, skinType: skinType || undefined, concerns });
    toast("Go‘zallik profilingiz yangilandi", { label: "Beauty Match", href: "/match" });
  }

  return (
    <main className="pb-nav">
      <TopBar title="Yuz ranglari tahlili" />

      {step === "guide" && (
        <section className="px-5 pt-5">
          <div className="eyebrow">AI tahlil · taxminiy</div>
          <h1 className="h-display mt-2 text-[32px]">Teri toningizga mos ranglarni topamiz</h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-espresso-muted">AI yuzingizdagi ko‘rinadigan rang xususiyatlarini taxminan baholaydi: ton diapazoni, ehtimoliy undertone va yuzdagi rang farqlari. Bu tibbiy tahlil emas.</p>
          <div className="card mt-5 space-y-3 p-5">
            {["Kameraga to‘g‘ri qarang", "Tabiiy kunduzgi yorug‘likda turing", "Quyosh ko‘zoynagini yeching", "Yuzingiz to‘liq ko‘rinsin (soch, qo‘l to‘smasin)", "Filtr va kuchli makiyajsiz", "Telefonni qimirlatmay, tiniq surat oling"].map((t) => (
              <div key={t} className="flex items-center gap-3 text-[13.5px]">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-champagne-soft text-champagne-deep"><ICheck size={14} strokeWidth={2} /></span>
                {t}
              </div>
            ))}
          </div>
          <p className="mt-4 flex gap-2 text-[12px] leading-relaxed text-espresso-muted"><IShield size={16} className="mt-0.5 shrink-0" /> Rasm faqat qurilmangizda tahlil qilinadi va saqlanmaydi. Profilga faqat raqamli natija (masalan, ton diapazoni) yoziladi — buni ham o‘zingiz tasdiqlaysiz.</p>
          <button onClick={openCamera} className="btn-dark mt-6 w-full"><ICamera size={19} /> Kamerani ochish</button>
          <label className="btn-ghost mt-3 w-full cursor-pointer">
            <IImage size={19} /> {busy ? "Tahlil qilinmoqda…" : "Rasm yuklash"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} />
          </label>
        </section>
      )}

      {step === "camera" && (
        <section className="px-5 pt-4">
          <div className="relative aspect-[3/4] overflow-hidden rounded-[30px] bg-espresso">
            <video ref={videoRef} playsInline muted className="h-full w-full -scale-x-100 object-cover" />
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className={`h-[70%] w-[66%] rounded-[50%] border-2 transition ${ready ? "border-champagne" : "border-dashed border-white/60"}`} />
            </div>
            <div className="absolute inset-x-0 bottom-4 flex justify-center">
              <span className={`rounded-full px-4 py-2 text-[12.5px] font-medium backdrop-blur ${ready ? "bg-champagne/90 text-espresso" : "bg-black/50 text-white"}`}>{hint}</span>
            </div>
          </div>
          <button onClick={captureFrame} disabled={!ready} className="btn-gold mt-5 w-full"><ICamera size={19} /> Suratga olish va tahlil qilish</button>
          <button onClick={() => { stop(); setStep("guide"); }} className="btn-ghost mt-3 w-full">Bekor qilish</button>
        </section>
      )}

      {step === "result" && result && (
        <section className="px-5 pt-5">
          {!result.ok ? (
            <div className="card p-5">
              <h2 className="h-display text-[26px]">Qayta suratga olish kerak</h2>
              <p className="mt-1 text-[13px] text-espresso-muted">Aniq natija berish uchun surat sifati yetarli emas:</p>
              <ul className="mt-3 space-y-2">
                {result.blocking.map((b) => (<li key={b} className="rounded-2xl bg-cream p-3 text-[13px]">{b}</li>))}
              </ul>
              <button onClick={openCamera} className="btn-dark mt-5 w-full"><ICamera size={19} /> Qayta urinish</button>
            </div>
          ) : (
            a && (
              <>
                <div className="flex items-center gap-4">
                  {preview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview} alt="" className="h-24 w-20 rounded-2xl object-cover" />
                  )}
                  <div>
                    <div className="eyebrow">Taxminiy natija</div>
                    <h2 className="h-display mt-1 text-[28px]">{a.toneRange} ton</h2>
                    <p className="text-[13px] text-espresso-muted">Ehtimoliy undertone: <b className="text-espresso">{UNDERTONE_UZ[a.undertone]}</b> (ishonch: {a.undertoneConfidence})</p>
                  </div>
                </div>

                <div className="card mt-5 p-4">
                  <div className="mb-3 text-[13px] font-semibold">Yuz qismlari bo‘yicha rang namunalari</div>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {result.patches?.map((p) => (
                      <div key={p.name}>
                        <div className="mx-auto h-12 w-12 rounded-full ring-1 ring-black/5" style={{ background: p.hex }} />
                        <div className="mt-1.5 text-[10.5px] text-espresso-muted">{p.name}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
                    <div className="rounded-2xl bg-cream p-3"><div className="text-espresso-muted">Chuqurlik shkalasi</div><div className="mt-0.5 text-[16px] font-semibold">{a.depth} / 10</div></div>
                    <div className="rounded-2xl bg-cream p-3"><div className="text-espresso-muted">Yuzdagi rang farqi</div><div className="mt-0.5 text-[16px] font-semibold">{a.variation < 4 ? "Kam" : a.variation < 7 ? "O‘rtacha" : "Sezilarli"}</div></div>
                  </div>
                  {result.warnings.length > 0 && (
                    <ul className="mt-3 space-y-1.5">
                      {result.warnings.map((w) => (<li key={w} className="text-[12px] leading-relaxed text-espresso-muted">• {w}</li>))}
                    </ul>
                  )}
                  <p className="mt-3 rounded-2xl bg-champagne-soft/40 p-3 text-[11.5px] leading-relaxed text-espresso-soft">
                    Kamera, yorug‘lik va ekran ranglarga ta’sir qiladi — shu sababli bu natija taxminiy. Mukammal ton mosligini hech qaysi kamera kafolatlay olmaydi; tanlangan tonni iyak-jag‘ chizig‘ida kunduzgi yorug‘likda tekshiring.
                  </p>
                </div>

                <div className="card mt-4 p-4">
                  <div className="text-[13px] font-semibold">Teri parvarishi uchun — o‘zingiz ayting</div>
                  <p className="mt-1 text-[12px] text-espresso-muted">Teri turini selfi orqali aniq bilib bo‘lmaydi, shuning uchun sizdan so‘raymiz.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {SKIN_TYPES.map((t) => (<button key={t} onClick={() => setSkinType(t === skinType ? "" : t)} className={`chip capitalize ${skinType === t ? "chip-active" : ""}`}>{t}</button>))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {CONCERNS.map((c) => (<button key={c} onClick={() => setConcerns((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))} className={`chip ${concerns.includes(c) ? "chip-active" : ""}`}>{c}</button>))}
                  </div>
                  <p className="mt-3 text-[11px] text-espresso-muted">Biz teri kasalliklarini aniqlamaymiz. Toshma, kuchli qizarish yoki og‘riq bo‘lsa, dermatologga murojaat qiling.</p>
                </div>

                <button onClick={saveProfile} className="btn-dark mt-5 w-full"><ISpark size={18} /> Natijani profilga saqlash</button>
                <button onClick={openCamera} className="btn-ghost mt-2 w-full">Qayta suratga olish</button>

                {fdn.length > 0 && (
                  <div className="mt-8">
                    <h3 className="h-display text-[24px]">Mos kelishi mumkin bo‘lgan tonlar</h3>
                    <div className="mt-3 space-y-2.5">
                      {fdn.map((r) => (
                        <div key={r.product.id} className="card flex items-center gap-3 p-3">
                          <div className="h-16 w-14 overflow-hidden rounded-xl bg-cream"><ProductVisual product={r.product} shadeHex={r.shade?.hex} className="h-full w-full" /></div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-champagne-deep">{r.product.brand}</div>
                            <div className="truncate text-[13px] font-medium">{r.product.name}</div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-espresso-muted"><span className="h-3 w-3 rounded-full" style={{ background: r.shade?.hex }} />{r.shade?.name} · {r.confidence}</div>
                          </div>
                          <Link href={`/kamera?p=${r.product.slug}&s=${r.shade?.id}`} className="grid h-10 w-10 place-items-center rounded-full bg-espresso text-ivory" aria-label="Sinab ko‘rish"><ICamera size={17} /></Link>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {lips.length > 0 && (
                  <div className="mt-8">
                    <h3 className="h-display text-[24px]">Lab ranglari</h3>
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      {lips.map((r) => (
                        <Link key={r.product.id + r.shade?.id} href={`/kamera?p=${r.product.slug}&s=${r.shade?.id}`} className="card p-3">
                          <div className="h-10 w-10 rounded-full" style={{ background: r.shade?.hex }} />
                          <div className="mt-2 text-[12.5px] font-semibold">{r.shade?.name}</div>
                          <div className="line-clamp-1 text-[11px] text-espresso-muted">{r.product.brand}</div>
                          <div className="mt-1 line-clamp-2 text-[11px] text-espresso-soft">{r.reasons[0]}</div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
                {care.length > 0 && (
                  <div className="mt-8">
                    <div className="flex items-end justify-between"><h3 className="h-display text-[24px]">“{skinType}” teri uchun parvarish</h3><Link href="/parvarish" className="pb-1 text-[12px] font-semibold text-champagne-deep">To‘liq reja →</Link></div>
                    <div className="mt-3 space-y-2">
                      {care.map((p) => (
                        <Link key={p.id} href={`/mahsulot/${p.slug}`} className="flex items-center gap-3 rounded-2xl bg-white p-2.5">
                          <div className="h-12 w-12 overflow-hidden rounded-xl bg-cream"><ProductVisual product={p} className="h-full w-full" /></div>
                          <div className="flex-1 text-[13px] font-medium">{p.name}</div>
                          <div className="text-[12px] font-semibold">{som(p.price)}</div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )
          )}
        </section>
      )}
    </main>
  );
}
