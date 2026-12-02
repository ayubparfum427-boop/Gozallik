"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCatalog, useToast } from "@/components/Providers";
import { IBag, ICamera, ICheck, IClose, ICompare, IDownload, IFlip, IHeart, IImage, IShare, IShield, IVote, ISpark } from "@/components/Icons";
import { useStore } from "@/lib/store";
import { STYLES } from "@/lib/catalog-data";
import { buildFullLook, styleName } from "@/lib/match";
import { createRenderer, LumaSampler, type MakeupRenderer } from "@/lib/tryon/renderer";
import { getImageTracker, getVideoTracker, LandmarkSmoother, type FaceTracker } from "@/lib/tryon/face";
import { applyProduct, decodeLayers, layerItems, layerKeyFor, type LayerKey } from "@/lib/tryon/layers";
import { saveSnapshot, dataUrlToFile } from "@/lib/snapshots";
import type { FaceFinish, LipFinish, Product, StyleId, TryOnLayers } from "@/lib/types";
import type { Pt } from "@/lib/tryon/landmarks";
import { som } from "@/lib/format";
import { track } from "@/lib/analytics";

type Phase = "intro" | "starting" | "live" | "image" | "error";
type Mode = "lab" | "yuz" | "look";

const FACE_TABS: { id: LayerKey; label: string; kinds: string[] }[] = [
  { id: "foundation", label: "Tonal", kinds: ["foundation", "bb", "cc"] },
  { id: "concealer", label: "Konsiler", kinds: ["concealer"] },
  { id: "blush", label: "Rumyana", kinds: ["blush"] },
  { id: "bronzer", label: "Bronzer", kinds: ["bronzer"] },
  { id: "highlighter", label: "Xaylayter", kinds: ["highlighter"] },
  { id: "powder", label: "Pudra", kinds: ["powder"] }
];
const LIP_FINISHES: { id: LipFinish; label: string }[] = [
  { id: "matte", label: "Mat" },
  { id: "satin", label: "Atlas" },
  { id: "gloss", label: "Yaltiroq" },
  { id: "sheer", label: "Shaffof" }
];
const FACE_FINISHES: { id: FaceFinish; label: string }[] = [
  { id: "natural", label: "Tabiiy" },
  { id: "matte", label: "Mat" },
  { id: "dewy", label: "Dewy" },
  { id: "satin", label: "Atlas" }
];

export default function CameraStudio() {
  const sp = useSearchParams();
  const router = useRouter();
  const { products, bySlug, byId } = useCatalog();
  const toast = useToast();
  const store = useStore();

  const lipProducts = useMemo(() => products.filter((p) => p.tryOn === "lip"), [products]);

  // ——— boshlang'ich holat URL dan ———
  const initial = useMemo(() => {
    let layers: TryOnLayers = {};
    let mode: Mode = "lab";
    let tab: LayerKey = "foundation";
    let lookStyle: StyleId | null = null;
    const look = sp.get("look");
    const enc = sp.get("l");
    const style = sp.get("style") as StyleId | null;
    if (look) {
      const saved = useStore.getState().looks.find((l) => l.id === look);
      if (saved) {
        layers = saved.layers;
        mode = Object.keys(layers).some((k) => k !== "lip") ? "look" : "lab";
      }
    } else if (enc) {
      layers = decodeLayers(enc) ?? {};
      mode = "look";
    } else if (style && STYLES.some((s) => s.id === style)) {
      layers = buildFullLook(products, style, useStore.getState().profile).layers;
      mode = "look";
      lookStyle = style;
    }
    const p = sp.get("p") ? bySlug.get(sp.get("p")!) : undefined;
    if (p && p.tryOn) {
      const shade = p.shades.find((s) => s.id === sp.get("s")) ?? p.shades[0];
      layers = applyProduct(layers, p, shade);
      const key = layerKeyFor(p)!;
      if (key !== "lip") {
        mode = "yuz";
        tab = key;
      }
    }
    if (!layers.lip && mode === "lab" && lipProducts[0]) layers = applyProduct(layers, lipProducts[0], lipProducts[0].shades[0]);
    return { layers, mode, tab, lookStyle };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [phase, setPhase] = useState<Phase>("intro");
  const [error, setError] = useState("");
  const [loadingMsg, setLoadingMsg] = useState("");
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [tab, setTab] = useState<LayerKey>(initial.tab);
  const [layers, setLayers] = useState<TryOnLayers>(initial.layers);
  const [lookStyle, setLookStyle] = useState<StyleId | null>(initial.lookStyle);
  const hydrated = useStore((s) => s.hydrated);
  // saqlangan obraz va profil localStorage'dan o'qilgach qo'llanadi
  const appliedSaved = useRef(false);
  useEffect(() => {
    if (!hydrated || appliedSaved.current) return;
    appliedSaved.current = true;
    const look = sp.get("look");
    const style = sp.get("style") as StyleId | null;
    if (look) {
      const saved = useStore.getState().looks.find((l) => l.id === look);
      if (saved) {
        setLayers(saved.layers);
        setMode(Object.keys(saved.layers).some((k) => k !== "lip") ? "look" : "lab");
        if (saved.style) setLookStyle(saved.style);
      }
    } else if (style && STYLES.some((s) => s.id === style) && !sp.get("p")) {
      setLayers(buildFullLook(products, style, useStore.getState().profile).layers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [splitMode, setSplitMode] = useState<0 | 1 | 2>(sp.get("cmp") ? 2 : 0);
  const [split, setSplit] = useState(0.5);
  const [lipB, setLipB] = useState<{ productId: string; shadeId: string } | null>(() => {
    const c = sp.get("cmp");
    if (!c) return null;
    const [pid, sid] = c.split(":");
    return byId.get(pid) ? { productId: pid, shadeId: sid } : null;
  });
  const [pickB, setPickB] = useState(false);
  const [faceFound, setFaceFound] = useState(false);
  const [rendererKind, setRendererKind] = useState<"webgl2" | "canvas2d" | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [shareConsent, setShareConsent] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rendererRef = useRef<MakeupRenderer | null>(null);
  const lmRef = useRef<FaceTracker | null>(null);
  const rafRef = useRef<number>(0);
  const smoother = useRef(new LandmarkSmoother());
  const sampler = useRef<LumaSampler | null>(null);
  const lum = useRef({ lip: 0.42, face: 0.55 });
  const ptsRef = useRef<Pt[] | null>(null);
  const imageRef = useRef<{ img: HTMLCanvasElement; pts: Pt[] | null } | null>(null);
  const wantLive = useRef(false);

  // har kadrda eng so'nggi sozlamalar o'qilishi uchun
  const stateRef = useRef({ layers, splitMode, split, lipB, facing, phase });
  const lipBLayer = useMemo(() => {
    if (!lipB) return undefined;
    const p = byId.get(lipB.productId);
    const s = p?.shades.find((x) => x.id === lipB.shadeId);
    if (!p || !s) return undefined;
    return { hex: s.hex, finish: (p.finish as LipFinish) ?? "satin" };
  }, [lipB, byId]);
  stateRef.current = { layers, splitMode, split, lipB, facing, phase };
  const lipBRef = useRef(lipBLayer);
  lipBRef.current = lipBLayer;

  const drawFrame = useCallback((src: TexImageSource, w: number, h: number, pts: Pt[] | null, mirror: boolean) => {
    const r = rendererRef.current;
    if (!r) return;
    const st = stateRef.current;
    r.render(src, w, h, pts, st.layers, {
      mirror,
      splitMode: st.splitMode,
      split: st.split,
      lipB: lipBRef.current,
      lipLum: lum.current.lip,
      faceLum: lum.current.face
    });
  }, []);

  // ——— Kamera ———
  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const ensureRenderer = useCallback(() => {
    if (!rendererRef.current && canvasRef.current) {
      rendererRef.current = createRenderer(canvasRef.current);
      setRendererKind(rendererRef.current.kind);
      sampler.current = new LumaSampler();
    }
  }, []);

  const startCamera = useCallback(
    async (face: "user" | "environment" = stateRef.current.facing) => {
      setError("");
      setPhase("starting");
      wantLive.current = true;
      track("camera_open", { source: "camera" });
      imageRef.current = null;
      if (!navigator.mediaDevices?.getUserMedia) {
        setPhase("error");
        setError(location.protocol !== "https:" && location.hostname !== "localhost" ? "Kamera faqat xavfsiz (https://) manzilda ishlaydi." : "Bu brauzer kamerani qo‘llab-quvvatlamaydi. Rasm yuklash rejimidan foydalaning.");
        return;
      }
      try {
        stopCamera();
        setLoadingMsg("Kamera yoqilmoqda…");
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: face, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        if (!wantLive.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        useStore.getState().setConsent({ cameraExplained: true });
        setLoadingMsg("AI yuz modeli yuklanmoqda…");
        ensureRenderer();
        if (!lmRef.current) lmRef.current = await getVideoTracker();
        setLoadingMsg("");
        setPhase("live");
        track("camera_start", { tracker: lmRef.current?.kind });
        smoother.current.reset();
        let lastT = -1;
        let frame = 0;
        let busy = false;
        const tracker = lmRef.current!;
        const accept = (raw: Pt[] | null, w: number, h: number) => {
          ptsRef.current = raw ? smoother.current.smooth(raw) : null;
          if (!raw) smoother.current.reset();
          frame++;
          const pts = ptsRef.current;
          if (pts && frame % 6 === 1 && sampler.current) {
            const m = sampler.current.sample(v, w, h, pts);
            lum.current.lip = lum.current.lip * 0.6 + m.lip * 0.4;
            lum.current.face = lum.current.face * 0.6 + m.face * 0.4;
          }
          if (frame % 10 === 0) setFaceFound(!!pts);
        };
        const loop = () => {
          rafRef.current = requestAnimationFrame(loop);
          if (!streamRef.current || v.readyState < 2) return;
          const w = v.videoWidth, h = v.videoHeight;
          if (!w || !h) return;
          if (v.currentTime !== lastT && !busy) {
            lastT = v.currentTime;
            if (tracker.detectSync) {
              try {
                accept(tracker.detectSync(v, performance.now()), w, h);
              } catch {
                ptsRef.current = null;
              }
            } else {
              // zaxira kuzatuvchi asinxron: oldingi nuqtalar bilan chizishda davom etamiz
              busy = true;
              tracker
                .detect(v, performance.now())
                .then((raw) => accept(raw, w, h))
                .catch(() => (ptsRef.current = null))
                .finally(() => (busy = false));
            }
          }
          drawFrame(v, w, h, ptsRef.current, stateRef.current.facing === "user");
        };
        loop();
      } catch (e) {
        const name = (e as { name?: string })?.name;
        setPhase("error");
        setLoadingMsg("");
        if (name === "NotAllowedError" || name === "SecurityError")
          setError("Kameraga ruxsat berilmadi. Brauzer manzil qatoridagi qulf belgisini bosing va “Kamera”ga ruxsat bering, so‘ng qayta urinib ko‘ring.");
        else if (name === "NotFoundError" || name === "OverconstrainedError") setError("Qurilmada mos kamera topilmadi.");
        else if (name === "NotReadableError") setError("Kamera boshqa ilova tomonidan band. Uni yoping va qayta urinib ko‘ring.");
        else setError("Yuz modeli yoki kamerani ishga tushirib bo‘lmadi. Internet aloqasini tekshirib, qayta urinib ko‘ring.");
        stopCamera();
      }
    },
    [drawFrame, ensureRenderer, stopCamera]
  );

  // sahifadan chiqilganda yoki ilova fonga o'tganda kamera albatta o'chadi
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        if (streamRef.current) stopCamera();
      } else if (wantLive.current && stateRef.current.phase === "live" && !streamRef.current) {
        startCamera();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", stopCamera);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", stopCamera);
      wantLive.current = false;
      stopCamera();
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, [startCamera, stopCamera]);

  // ——— Rasm yuklash (zaxira rejim) ———
  async function onPickImage(file: File) {
    track("camera_open", { source: "photo" });
    wantLive.current = false;
    stopCamera();
    setPhase("starting");
    setLoadingMsg("Rasm tahlil qilinmoqda…");
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * scale);
      c.height = Math.round(bmp.height * scale);
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      ensureRenderer();
      const tr = await getImageTracker();
      tr.reset?.();
      const pts = await tr.detect(c, performance.now());
      imageRef.current = { img: c, pts };
      if (pts && sampler.current) {
        const m = sampler.current.sample(c, c.width, c.height, pts);
        lum.current = { lip: m.lip, face: m.face };
      }
      setFaceFound(!!pts);
      setPhase("image");
      setLoadingMsg("");
      if (!pts) toast("Rasmda yuz topilmadi — boshqa rasm tanlang");
    } catch {
      setPhase("error");
      setLoadingMsg("");
      setError("Rasmni ochib bo‘lmadi yoki yuz modeli yuklanmadi.");
    }
  }
  useEffect(() => {
    if (phase !== "image" || !imageRef.current) return;
    const { img, pts } = imageRef.current;
    drawFrame(img, img.width, img.height, pts, false);
  }, [phase, layers, splitMode, split, lipBLayer, drawFrame]);

  // ——— Split surish ———
  const onSplitPointer = (e: React.PointerEvent) => {
    if (splitMode === 0 || !canvasRef.current || !wrapRef.current) return;
    if (e.type === "pointermove" && e.buttons === 0 && e.pointerType === "mouse") return;
    const rect = wrapRef.current.getBoundingClientRect();
    const cw = canvasRef.current.width, ch = canvasRef.current.height;
    const s = Math.max(rect.width / cw, rect.height / ch);
    const x0 = (rect.width - cw * s) / 2;
    const u = (e.clientX - rect.left - x0) / (cw * s);
    setSplit(Math.min(0.95, Math.max(0.05, u)));
  };

  // ——— Harakatlar ———
  const activeKey: LayerKey = mode === "lab" ? "lip" : tab;
  const activeLayer = layers[activeKey] as { productId?: string; shadeId?: string; intensity: number; finish?: string; coverage?: number } | undefined;
  const activeProduct = activeLayer?.productId ? byId.get(activeLayer.productId) : undefined;
  const tabProducts = useMemo(
    () => (mode === "lab" ? lipProducts : products.filter((p) => p.tryOn && FACE_TABS.find((t) => t.id === tab)?.kinds.includes(p.tryOn))),
    [mode, tab, products, lipProducts]
  );
  const shownProduct = activeProduct ?? tabProducts[0];

  const choose = (p: Product, shadeId?: string) => {
    if (pickB && mode === "lab") {
      const s = p.shades.find((x) => x.id === shadeId) ?? p.shades[0];
      setLipB({ productId: p.id, shadeId: s.id });
      setPickB(false);
      setSplitMode(2);
      return;
    }
    setLayers((l) => applyProduct(l, p, p.shades.find((x) => x.id === shadeId) ?? p.shades[0]));
    track("tryon_shade", { productId: p.id, shadeId: shadeId ?? p.shades[0]?.id });
  };
  const patchActive = (patch: Record<string, unknown>) =>
    setLayers((l) => (l[activeKey] ? ({ ...l, [activeKey]: { ...(l[activeKey] as object), ...patch } } as TryOnLayers) : l));
  const removeActive = () =>
    setLayers((l) => {
      const n = { ...l };
      delete n[activeKey];
      return n;
    });

  const isFav = !!(activeLayer?.productId && activeLayer.shadeId && store.favShades.some((f) => f.productId === activeLayer.productId && f.shadeId === activeLayer.shadeId));

  const applyStyle = (style: StyleId) => {
    const { layers: l } = buildFullLook(products, style, store.profile);
    setLayers(l);
    setLookStyle(style);
  };
  const lookItems = layerItems(layers);
  const lookTotal = lookItems.reduce((s, i) => s + (byId.get(i.productId)?.price ?? 0), 0);

  function addCurrentToCart() {
    const items = mode === "look" ? lookItems : activeLayer?.productId ? [{ productId: activeLayer.productId, shadeId: activeLayer.shadeId }] : [];
    items.forEach((i) => store.addToCart(i));
    if (items.length) toast(items.length > 1 ? `${items.length} ta mahsulot savatga qo‘shildi` : "Savatga qo‘shildi", { label: "Savat", href: "/savat" });
  }

  function capture() {
    const r = rendererRef.current;
    if (!r || (phase !== "live" && phase !== "image")) return;
    if (phase === "live" && videoRef.current) drawFrame(videoRef.current, videoRef.current.videoWidth, videoRef.current.videoHeight, ptsRef.current, facing === "user");
    if (phase === "image" && imageRef.current) drawFrame(imageRef.current.img, imageRef.current.img.width, imageRef.current.img.height, imageRef.current.pts, false);
    setShot(r.capture());
    track("photo_capture", { mode });
    setShareConsent(false);
  }

  async function saveShot() {
    if (!shot) return;
    if (!store.consent.saveSnapshots) {
      toast("Suratlarni saqlash maxfiylik sozlamalarida o‘chirilgan");
      return;
    }
    const title = lookStyle ? `${styleName(lookStyle)} obraz` : activeProduct ? `${activeProduct.name}` : "Obraz";
    const snap = await saveSnapshot(shot, title);
    store.saveLook({ name: title, style: lookStyle ?? undefined, layers, items: lookItems, snapshotId: snap.id });
    toast("Garderobga saqlandi (faqat shu qurilmada)", { label: "Ko‘rish", href: "/sevimlilar?tab=looks" });
    setShot(null);
  }

  async function shareShot() {
    if (!shot) return;
    const file = dataUrlToFile(shot, "beauty-luxe-look.jpg");
    const names = lookItems.map((i) => byId.get(i.productId)?.name).filter(Boolean).join(", ");
    const text = `Beauty Luxe AI'da sinab ko‘rgan obrazim: ${names}`;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, title: "Beauty Luxe AI" });
      } else {
        downloadShot();
        toast("Ulashish qo‘llab-quvvatlanmaydi — rasm yuklab olindi");
      }
    } catch {
      /* foydalanuvchi bekor qildi */
    }
  }
  function downloadShot() {
    if (!shot) return;
    const a = document.createElement("a");
    a.href = shot;
    a.download = `beauty-luxe-${Date.now()}.jpg`;
    a.click();
  }

  const lipBInfo = lipB ? { p: byId.get(lipB.productId), s: byId.get(lipB.productId)?.shades.find((x) => x.id === lipB.shadeId) } : null;
  const lipAInfo = layers.lip?.productId ? { p: byId.get(layers.lip.productId), s: byId.get(layers.lip.productId)?.shades.find((x) => x.id === layers.lip!.shadeId) } : null;

  function goVote() {
    if (!lipAInfo?.s || !lipBInfo?.s) return;
    const q = new URLSearchParams({ a: `${lipAInfo.p!.id}:${lipAInfo.s.id}`, b: `${lipBInfo.p!.id}:${lipBInfo.s.id}` });
    // surat faqat sessiya davomida, keyingi sahifada rozilik so'ralishi uchun vaqtincha saqlanadi
    try {
      if (shot) sessionStorage.setItem("bl-poll-shot", shot);
    } catch {
      /* joy yetmasa — rasmsiz davom etamiz */
    }
    router.push(`/ovoz/yangi?${q.toString()}`);
  }

  // ———————————————————— UI ————————————————————
  return (
    <main className="fixed inset-0 z-[60] mx-auto flex max-w-[520px] flex-col bg-[#120C0A] text-ivory">
      {/* kamera maydoni */}
      <div ref={wrapRef} className="relative flex-1 overflow-hidden" onPointerDown={onSplitPointer} onPointerMove={onSplitPointer} style={{ touchAction: splitMode ? "none" : "auto" }}>
        <video ref={videoRef} playsInline muted className="hidden" />
        <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${phase === "live" || phase === "image" ? "opacity-100" : "opacity-0"}`} />

        {/* yuqori panel */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/55 to-transparent px-4 pb-8 pt-[max(14px,env(safe-area-inset-top))]">
          <button onClick={() => { wantLive.current = false; stopCamera(); history.length > 1 ? router.back() : router.push("/"); }} className="grid h-10 w-10 place-items-center rounded-full bg-black/30 backdrop-blur" aria-label="Yopish">
            <IClose />
          </button>
          <div className="flex rounded-full bg-black/35 p-1 backdrop-blur">
            {(["lab", "yuz", "look"] as Mode[]).map((m) => (
              <button key={m} onClick={() => { setMode(m); setPickB(false); if (m !== "lab" && splitMode === 2) setSplitMode(0); }} className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${mode === m ? "bg-ivory text-espresso" : "text-ivory/80"}`}>
                {m === "lab" ? "Lab" : m === "yuz" ? "Yuz" : "Full Look"}
              </button>
            ))}
          </div>
          <button onClick={() => { const f = facing === "user" ? "environment" : "user"; setFacing(f); if (phase === "live") startCamera(f); }} disabled={phase !== "live"} className="grid h-10 w-10 place-items-center rounded-full bg-black/30 backdrop-blur disabled:opacity-30" aria-label="Kamerani almashtirish">
            <IFlip size={20} />
          </button>
        </div>

        {/* o'ng tomondagi tugmalar */}
        {(phase === "live" || phase === "image") && (
          <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2.5">
            <RoundBtn active={splitMode === 1} onClick={() => setSplitMode(splitMode === 1 ? 0 : 1)} label="Oldin / keyin"><ICompare size={20} /></RoundBtn>
            {mode === "lab" && (
              <RoundBtn active={splitMode === 2 || pickB} onClick={() => { if (splitMode === 2) { setSplitMode(0); return; } if (lipB) setSplitMode(2); else { setPickB(true); toast("Taqqoslash uchun ikkinchi rangni tanlang"); } }} label="Ikki rang">
                <span className="flex"><span className="h-3.5 w-2 rounded-l-full" style={{ background: layers.lip?.hex }} /><span className="h-3.5 w-2 rounded-r-full" style={{ background: lipBLayer?.hex ?? "#777" }} /></span>
              </RoundBtn>
            )}
            {activeLayer?.shadeId && (
              <RoundBtn active={isFav} onClick={() => { store.toggleFavShade(activeLayer.productId!, activeLayer.shadeId!); toast(isFav ? "Rang olib tashlandi" : "Rang sevimlilarga saqlandi"); }} label="Rangni saqlash">
                <IHeart size={20} filled={isFav} />
              </RoundBtn>
            )}
            <label className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-black/35 backdrop-blur" title="Rasm yuklash">
              <IImage size={20} />
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onPickImage(e.target.files[0])} />
            </label>
          </div>
        )}

        {/* split yorliqlari */}
        {splitMode > 0 && (phase === "live" || phase === "image") && (
          <div className="pointer-events-none absolute inset-x-0 top-[76px] z-10 flex justify-between px-4 text-[11px] font-semibold">
            <span className="rounded-full bg-black/40 px-2.5 py-1 backdrop-blur">{splitMode === 1 ? "Oldin" : lipBInfo?.s?.name ?? "B rang"}</span>
            <span className="rounded-full bg-black/40 px-2.5 py-1 backdrop-blur">{splitMode === 1 ? "Keyin" : lipAInfo?.s?.name ?? "A rang"}</span>
          </div>
        )}

        {/* yuz topilmadi */}
        {phase === "live" && !faceFound && (
          <div className="pointer-events-none absolute inset-0 z-[5] grid place-items-center">
            <div className="flex flex-col items-center gap-4">
              <div className="h-[46vh] w-[62vw] max-w-[300px] rounded-[50%] border-2 border-dashed border-white/50" />
              <span className="rounded-full bg-black/45 px-4 py-2 text-[13px] backdrop-blur">Yuzingizni ramkaga joylang</span>
            </div>
          </div>
        )}
        {phase === "image" && !faceFound && (
          <div className="absolute inset-x-6 top-1/3 z-10 rounded-2xl bg-black/60 p-4 text-center text-[13px] backdrop-blur">Rasmda yuz aniqlanmadi. Yuz to‘liq ko‘ringan, yorug‘ rasm tanlang.</div>
        )}

        {/* kirish ekrani: ruxsat tushuntirish */}
        {(phase === "intro" || phase === "error") && (
          <div className="absolute inset-0 z-20 flex flex-col justify-end bg-[radial-gradient(120%_80%_at_50%_10%,#4A3128_0%,#1B1210_60%,#120C0A_100%)] px-6 pb-10 pt-24">
            <div className="mb-auto mt-6 flex justify-center">
              <div className="relative grid h-40 w-40 place-items-center rounded-full border border-champagne/30">
                <div className="absolute inset-3 rounded-full border border-champagne/20" />
                <ICamera size={54} className="text-champagne-light" strokeWidth={1.2} />
              </div>
            </div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.3em] text-champagne-light">Beauty Kamera</div>
            <h1 className="h-display mt-3 text-[34px]">Makiyajni yuzingizda real vaqtda sinab ko‘ring</h1>
            {phase === "error" ? (
              <p className="mt-4 rounded-2xl bg-red-500/15 p-3.5 text-[13px] leading-relaxed text-red-100">{error}</p>
            ) : (
              <ul className="mt-5 space-y-2.5 text-[13px] leading-relaxed text-ivory/80">
                <li className="flex gap-2.5"><IShield size={18} className="mt-0.5 shrink-0 text-champagne-light" /> Kamera faqat lab va yuz nuqtalarini aniqlash uchun kerak. Tasvir qurilmangizning o‘zida qayta ishlanadi va serverga yuborilmaydi.</li>
                <li className="flex gap-2.5"><ICheck size={18} className="mt-0.5 shrink-0 text-champagne-light" /> Siz tugmani bosmaguningizcha surat saqlanmaydi. Ilovadan chiqsangiz, kamera darhol o‘chadi.</li>
              </ul>
            )}
            <button onClick={() => startCamera()} className="btn-gold mt-7 w-full">
              <ICamera size={19} /> {phase === "error" ? "Qayta urinish" : "Kamerani yoqish"}
            </button>
            <label className="btn mt-3 w-full cursor-pointer border border-white/15 bg-white/5 text-ivory">
              <IImage size={19} /> Rasm yuklash orqali sinash
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onPickImage(e.target.files[0])} />
            </label>
            <Link href="/maxfiylik" className="mt-4 text-center text-[12px] text-ivory/50 underline">Maxfiylik va ruxsatlar</Link>
          </div>
        )}
        {phase === "starting" && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-[#120C0A]">
            <div className="flex flex-col items-center gap-4">
              <div className="h-12 w-12 animate-spin rounded-full border-2 border-champagne/20 border-t-champagne" />
              <span className="text-[13px] text-ivory/80">{loadingMsg || "Tayyorlanmoqda…"}</span>
            </div>
          </div>
        )}
        {rendererKind === "canvas2d" && phase === "live" && (
          <div className="absolute inset-x-4 top-[74px] z-10 rounded-xl bg-black/50 px-3 py-2 text-[11.5px] backdrop-blur">Qurilmangiz GPU rejimini qo‘llab-quvvatlamaydi — soddalashtirilgan rejim (faqat lab va rumyana).</div>
        )}
      </div>

      {/* ——— pastki boshqaruv paneli ——— */}
      <div className="relative z-10 rounded-t-[26px] bg-[#1C1411]/95 px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
        {pickB && <div className="mb-2 rounded-xl bg-champagne/15 px-3 py-2 text-[12px] text-champagne-light">Taqqoslash uchun B rangni tanlang ↓ <button className="ml-2 underline" onClick={() => setPickB(false)}>bekor qilish</button></div>}

        {mode === "yuz" && (
          <div className="no-scrollbar -mx-4 mb-2.5 flex gap-1.5 overflow-x-auto px-4">
            {FACE_TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`relative shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold ${tab === t.id ? "bg-ivory text-espresso" : "bg-white/10 text-ivory/75"}`}>
                {t.label}
                {layers[t.id] && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-champagne" />}
              </button>
            ))}
          </div>
        )}

        {mode !== "look" ? (
          <>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {tabProducts.map((p) => (
                <button key={p.id} onClick={() => choose(p, (layers[activeKey] as { productId?: string; shadeId?: string })?.productId === p.id ? (layers[activeKey] as { shadeId?: string }).shadeId : p.shades[0]?.id)} className={`shrink-0 rounded-2xl border px-3 py-2 text-left ${shownProduct?.id === p.id && activeLayer ? "border-champagne bg-champagne/10" : "border-white/10"}`}>
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-champagne-light/80">{p.brand}</div>
                  <div className="max-w-[150px] truncate text-[12.5px] font-medium">{p.name.split(" — ")[0]}</div>
                </button>
              ))}
            </div>
            {shownProduct && shownProduct.shades.length > 0 && (
              <div className="no-scrollbar -mx-4 mt-3 flex gap-2.5 overflow-x-auto px-4 pb-1">
                {shownProduct.shades.map((s) => {
                  const sel = activeLayer?.productId === shownProduct.id && activeLayer.shadeId === s.id;
                  return (
                    <button key={s.id} onClick={() => choose(shownProduct, s.id)} className="flex w-[54px] shrink-0 flex-col items-center gap-1">
                      <span className={`h-11 w-11 rounded-full transition ${sel ? "scale-105 ring-2 ring-champagne ring-offset-2 ring-offset-[#1C1411]" : "ring-1 ring-white/15"}`} style={{ background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,.4), transparent 45%), ${s.hex}` }} />
                      <span className="line-clamp-1 w-full text-center text-[9.5px] text-ivory/65">{s.name.replace(/^\S+\s/, "")}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {activeLayer && (
              <div className="mt-2.5 space-y-2.5">
                {mode === "lab" && (
                  <div className="flex gap-1.5">
                    {LIP_FINISHES.map((f) => (
                      <button key={f.id} onClick={() => patchActive({ finish: f.id })} className={`flex-1 rounded-full py-1.5 text-[12px] font-semibold ${activeLayer.finish === f.id ? "bg-ivory text-espresso" : "bg-white/10 text-ivory/75"}`}>{f.label}</button>
                    ))}
                  </div>
                )}
                {mode === "yuz" && tab === "foundation" && (
                  <div className="flex gap-1.5">
                    {FACE_FINISHES.map((f) => (
                      <button key={f.id} onClick={() => patchActive({ finish: f.id })} className={`flex-1 rounded-full py-1.5 text-[12px] font-semibold ${activeLayer.finish === f.id ? "bg-ivory text-espresso" : "bg-white/10 text-ivory/75"}`}>{f.label}</button>
                    ))}
                  </div>
                )}
                <Slider label={mode === "lab" ? "Intensivlik" : "Shaffoflik / intensivlik"} value={activeLayer.intensity} onChange={(v) => patchActive({ intensity: v })} />
                {(tab === "foundation" || tab === "concealer") && mode === "yuz" && activeLayer.coverage != null && <Slider label="Qoplama" value={activeLayer.coverage} onChange={(v) => patchActive({ coverage: v })} />}
              </div>
            )}
          </>
        ) : (
          <div>
            <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
              {STYLES.map((s) => (
                <button key={s.id} onClick={() => applyStyle(s.id)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold ${lookStyle === s.id ? "bg-ivory text-espresso" : "bg-white/10 text-ivory/75"}`}>{s.name}</button>
              ))}
            </div>
            <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
              {lookItems.length === 0 && <p className="text-[12.5px] text-ivory/60">Uslubni tanlang — AI katalogdagi mahsulotlardan obraz yig‘adi.</p>}
              {lookItems.map((i) => {
                const p = byId.get(i.productId);
                const s = p?.shades.find((x) => x.id === i.shadeId);
                if (!p) return null;
                return (
                  <div key={i.productId} className="flex shrink-0 items-center gap-2 rounded-2xl border border-white/10 px-2.5 py-2">
                    <span className="h-6 w-6 rounded-full" style={{ background: s?.hex ?? "#999" }} />
                    <span className="max-w-[120px] truncate text-[11.5px]">{p.name.split(" — ")[0]}</span>
                  </div>
                );
              })}
            </div>
            {lookItems.length > 0 && <p className="mt-2 text-[11.5px] text-ivory/60">{lookItems.length} ta mahsulot · {som(lookTotal)}</p>}
            {lookStyle && !layers.foundation && !(store.profile.analysis || store.profile.depth) && (
              <Link href="/tahlil" className="mt-1.5 block text-[11.5px] text-champagne-light underline">Tonal asos tonini tanlash uchun teri toningizni aniqlang →</Link>
            )}
          </div>
        )}

        {/* asosiy amallar */}
        <div className="mt-3.5 flex items-center justify-between gap-3">
          <button onClick={removeActive} disabled={!activeLayer || mode === "look"} className="h-11 rounded-full bg-white/10 px-4 text-[12px] font-semibold text-ivory/80 disabled:opacity-30">Olib tashlash</button>
          <button onClick={capture} disabled={phase !== "live" && phase !== "image"} className="relative grid h-[64px] w-[64px] place-items-center rounded-full border-[3px] border-ivory/90 disabled:opacity-30" aria-label="Suratga olish">
            <span className="h-[50px] w-[50px] rounded-full" style={{ background: "linear-gradient(140deg,#F0DDB6,#C9A56A 50%,#9C7A43)" }} />
          </button>
          <button onClick={addCurrentToCart} disabled={mode === "look" ? lookItems.length === 0 : !activeLayer} className="flex h-11 items-center gap-1.5 rounded-full bg-ivory px-4 text-[12.5px] font-semibold text-espresso disabled:opacity-30">
            <IBag size={16} /> {mode === "look" ? "To‘plam" : "Savatga"}
          </button>
        </div>
        {mode === "lab" && layers.lip?.productId && (
          <p className="mt-2 text-center text-[11px] text-ivory/50">
            {byId.get(layers.lip.productId)?.name} · {som(byId.get(layers.lip.productId)?.price ?? 0)}
          </p>
        )}
      </div>

      {/* ——— surat oynasi ——— */}
      {shot && (
        <div className="fixed inset-0 z-[80] mx-auto flex max-w-[520px] flex-col bg-black/90 p-4 backdrop-blur">
          <div className="flex items-center justify-between pb-3">
            <span className="font-serif text-[22px]">Sizning obrazingiz</span>
            <button onClick={() => setShot(null)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10" aria-label="Yopish"><IClose /></button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot} alt="Virtual makiyaj surati" className="min-h-0 flex-1 rounded-3xl object-contain" />
          <p className="mt-3 text-center text-[11.5px] text-ivory/60">Surat hozircha faqat ekranda. Saqlash yoki ulashish — sizning tanlovingiz.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={saveShot} className="btn bg-ivory text-espresso"><IHeart size={18} /> Garderobga</button>
            <button onClick={downloadShot} className="btn border border-white/20 text-ivory"><IDownload size={18} /> Yuklab olish</button>
          </div>
          <label className="mt-3 flex items-start gap-2.5 rounded-2xl bg-white/5 p-3 text-[12px] text-ivory/80">
            <input type="checkbox" checked={shareConsent} onChange={(e) => setShareConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#C9A56A]" />
            Bu suratda yuzim bor va uni o‘zim tanlagan odamlarga ulashishga roziman.
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button disabled={!shareConsent} onClick={shareShot} className="btn-gold disabled:opacity-40"><IShare size={18} /> Ulashish</button>
            <button disabled={!(lipAInfo?.s && lipBInfo?.s)} onClick={goVote} className="btn border border-white/20 text-ivory disabled:opacity-40" title="Avval ikki rangni taqqoslang"><IVote size={18} /> Ovozga qo‘yish</button>
          </div>
          {!(lipAInfo?.s && lipBInfo?.s) && <p className="mt-2 text-center text-[11px] text-ivory/45">Ovoz berish uchun “Ikki rang” taqqoslash rejimida B rangni tanlang.</p>}
        </div>
      )}

      {mode === "look" && lookStyle && (
        <div className="pointer-events-none absolute left-4 top-[74px] z-10 flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-[11.5px] backdrop-blur">
          <ISpark size={14} className="text-champagne-light" /> {styleName(lookStyle)}
        </div>
      )}
    </main>
  );
}

function RoundBtn({ children, onClick, active, label }: { children: React.ReactNode; onClick: () => void; active?: boolean; label: string }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className={`grid h-11 w-11 place-items-center rounded-full backdrop-blur transition ${active ? "bg-ivory text-espresso" : "bg-black/35 text-ivory"}`}>
      {children}
    </button>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-[118px] shrink-0 text-[11.5px] text-ivory/65">{label}</span>
      <input type="range" min={0} max={1} step={0.01} value={value} onChange={(e) => onChange(Number(e.target.value))} className="range flex-1" />
      <span className="w-8 text-right text-[11.5px] tabular-nums text-ivory/65">{Math.round(value * 100)}</span>
    </label>
  );
}
