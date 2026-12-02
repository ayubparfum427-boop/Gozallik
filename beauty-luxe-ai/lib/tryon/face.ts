"use client";
// Yuz kuzatuvi qurilmaning o'zida (brauzerda) ishlaydi — yuz tasviri serverga yuborilmaydi.
// Asosiy: MediaPipe Tasks FaceLandmarker (GPU). Zaxira: MediaPipe Face Mesh (to'liq o'z serverimizdan, tashqi CDN'siz).
import type { Pt } from "./landmarks";

export interface FaceTracker {
  kind: "tasks" | "legacy";
  /** Sinxron aniqlash (bo'lsa) — kechikishsiz render uchun */
  detectSync?: (src: HTMLVideoElement | HTMLCanvasElement, ts: number) => Pt[] | null;
  detect: (src: HTMLVideoElement | HTMLCanvasElement, ts: number) => Promise<Pt[] | null>;
  reset?: () => void;
}

const MODEL_CANDIDATES = [
  process.env.NEXT_PUBLIC_FACE_MODEL_URL,
  "/models/face_landmarker.task",
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
].filter(Boolean) as string[];

async function resolveModel(): Promise<string> {
  for (const url of MODEL_CANDIDATES.slice(0, -1)) {
    try {
      const r = await fetch(url, { method: "HEAD" });
      if (r.ok) return url;
    } catch {
      /* keyingisi */
    }
  }
  return MODEL_CANDIDATES[MODEL_CANDIDATES.length - 1];
}

function timeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

async function createTasks(mode: "VIDEO" | "IMAGE"): Promise<FaceTracker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks("/mediapipe");
  const modelAssetPath = await resolveModel();
  const opts = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath, delegate },
    runningMode: mode,
    numFaces: 1,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  });
  let lm;
  try {
    lm = await FaceLandmarker.createFromOptions(fileset, opts("GPU"));
  } catch {
    lm = await FaceLandmarker.createFromOptions(fileset, opts("CPU"));
  }
  const run = (src: HTMLVideoElement | HTMLCanvasElement, ts: number): Pt[] | null => {
    const r = mode === "VIDEO" ? lm.detectForVideo(src, ts) : lm.detect(src);
    return (r.faceLandmarks?.[0] as Pt[] | undefined) ?? null;
  };
  return { kind: "tasks", detectSync: run, detect: async (s, t) => run(s, t) };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
let legacyScript: Promise<void> | null = null;
function loadLegacyScript() {
  if (!legacyScript)
    legacyScript = new Promise((res, rej) => {
      if ((window as any).FaceMesh) return res();
      const s = document.createElement("script");
      s.src = "/mediapipe/legacy/face_mesh.js";
      s.crossOrigin = "anonymous";
      s.onload = () => res();
      s.onerror = () => {
        legacyScript = null;
        rej(new Error("face_mesh.js"));
      };
      document.head.appendChild(s);
    });
  return legacyScript;
}

async function createLegacy(): Promise<FaceTracker> {
  await loadLegacyScript();
  const FM = (window as any).FaceMesh;
  const fm = new FM({ locateFile: (f: string) => `/mediapipe/legacy/${f}` });
  fm.setOptions({ maxNumFaces: 1, refineLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5, selfieMode: false });
  let pending: ((p: Pt[] | null) => void) | null = null;
  fm.onResults((r: any) => {
    const lm = r.multiFaceLandmarks?.[0];
    pending?.(lm ? lm.map((p: any) => ({ x: p.x, y: p.y, z: p.z })) : null);
    pending = null;
  });
  await fm.initialize();
  let chain: Promise<unknown> = Promise.resolve();
  return {
    kind: "legacy",
    detect: (src) => {
      const job = chain.then(
        () =>
          new Promise<Pt[] | null>((resolve) => {
            pending = resolve;
            fm.send({ image: src }).catch(() => resolve(null));
          })
      );
      chain = job.catch(() => null);
      return job;
    },
    reset: () => fm.reset?.()
  };
}

let videoTracker: Promise<FaceTracker> | null = null;
let imageTracker: Promise<FaceTracker> | null = null;
let legacyTracker: Promise<FaceTracker> | null = null;
const legacy = () =>
  (legacyTracker ??= createLegacy().catch((e) => {
    legacyTracker = null;
    throw e;
  }));

export function getVideoTracker(): Promise<FaceTracker> {
  if (!videoTracker)
    videoTracker = timeout(createTasks("VIDEO"), 20000)
      .catch(() => legacy())
      .catch((e) => {
        videoTracker = null;
        throw e;
      });
  return videoTracker;
}

export function getImageTracker(): Promise<FaceTracker> {
  if (!imageTracker)
    imageTracker = timeout(createTasks("IMAGE"), 20000)
      .catch(() => legacy())
      .catch((e) => {
        imageTracker = null;
        throw e;
      });
  return imageTracker;
}

/** Nuqtalarni silliqlash: harakat tez bo'lsa — tez ergashadi, sekin bo'lsa — titrashni yo'qotadi */
export class LandmarkSmoother {
  private prev: Float32Array | null = null;
  smooth(points: { x: number; y: number }[]): Pt[] {
    const n = points.length;
    if (!this.prev || this.prev.length !== n * 2) {
      this.prev = new Float32Array(n * 2);
      points.forEach((p, i) => {
        this.prev![i * 2] = p.x;
        this.prev![i * 2 + 1] = p.y;
      });
      return points.map((p) => ({ x: p.x, y: p.y }));
    }
    let motion = 0;
    for (let i = 0; i < n; i += 7) motion += Math.abs(points[i].x - this.prev[i * 2]) + Math.abs(points[i].y - this.prev[i * 2 + 1]);
    motion /= Math.ceil(n / 7);
    const alpha = Math.min(1, 0.45 + motion * 160);
    const out: Pt[] = new Array(n);
    for (let i = 0; i < n; i++) {
      const x = this.prev[i * 2] + (points[i].x - this.prev[i * 2]) * alpha;
      const y = this.prev[i * 2 + 1] + (points[i].y - this.prev[i * 2 + 1]) * alpha;
      this.prev[i * 2] = x;
      this.prev[i * 2 + 1] = y;
      out[i] = { x, y };
    }
    return out;
  }
  reset() {
    this.prev = null;
  }
}
