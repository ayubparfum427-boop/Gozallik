"use client";
// Yuzdagi ko'rinadigan kosmetik rang xususiyatlarini taxminiy tahlil qilish.
// Bu tibbiy tahlil EMAS: teri kasalliklari aniqlanmaydi. Hammasi qurilmaning o'zida hisoblanadi.
import { depthFromLab, itaAngle, rgbToHex, rgbToLab, toneRangeFromIta, undertoneFromLab, deltaE, type Lab, type RGB } from "../color";
import type { SkinAnalysis } from "../types";
import { P, type Pt } from "./landmarks";

export interface AnalysisResult {
  ok: boolean;
  blocking: string[];
  warnings: string[];
  analysis?: SkinAnalysis;
  patches?: { name: string; hex: string }[];
}

function patchStats(data: Uint8ClampedArray, W: number, H: number, cx: number, cy: number, r: number) {
  const px: RGB[] = [];
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      const i = (y * W + x) * 4;
      px.push([data[i], data[i + 1], data[i + 2]]);
    }
  const lum = (p: RGB) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  px.sort((a, b) => lum(a) - lum(b));
  const clipped = px.filter((p) => lum(p) > 247).length / Math.max(1, px.length);
  // soya va yaltirashni chiqarib tashlash
  const core = px.slice(Math.floor(px.length * 0.2), Math.ceil(px.length * 0.8));
  const avg: RGB = [0, 0, 0];
  core.forEach((p) => { avg[0] += p[0]; avg[1] += p[1]; avg[2] += p[2]; });
  const n = Math.max(1, core.length);
  return { rgb: [avg[0] / n, avg[1] / n, avg[2] / n] as RGB, clipped, luma: lum([avg[0] / n, avg[1] / n, avg[2] / n]) / 255 };
}

function sharpness(data: Uint8ClampedArray, W: number, H: number, cx: number, cy: number, half: number) {
  const g = (x: number, y: number) => {
    const i = (y * W + x) * 4;
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  };
  const x0 = Math.max(1, Math.floor(cx - half)), x1 = Math.min(W - 2, Math.ceil(cx + half));
  const y0 = Math.max(1, Math.floor(cy - half)), y1 = Math.min(H - 2, Math.ceil(cy + half));
  let sum = 0, sum2 = 0, n = 0;
  for (let y = y0; y <= y1; y += 1)
    for (let x = x0; x <= x1; x += 1) {
      const l = 4 * g(x, y) - g(x - 1, y) - g(x + 1, y) - g(x, y - 1) - g(x, y + 1);
      sum += l;
      sum2 += l * l;
      n++;
    }
  const mean = sum / Math.max(1, n);
  return sum2 / Math.max(1, n) - mean * mean;
}

export function analyzeFace(src: CanvasImageSource, srcW: number, srcH: number, pts: Pt[]): AnalysisResult {
  const scale = Math.min(1, 720 / Math.max(srcW, srcH));
  const W = Math.round(srcW * scale), H = Math.round(srcH * scale);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;

  const blocking: string[] = [];
  const warnings: string[] = [];
  const X = (i: number) => pts[i].x * W, Y = (i: number) => pts[i].y * H;
  const faceW = Math.hypot(X(P.sideR) - X(P.sideL), Y(P.sideR) - Y(P.sideL));

  // 1) yuz o'lchami va holati
  if (faceW / W < 0.26) blocking.push("Yuzingizni kameraga yaqinroq keltiring — yuz kadrning kamida uchdan birini egallasin.");
  const midX = (X(P.sideR) + X(P.sideL)) / 2;
  const yaw = Math.abs(X(P.noseTip) - midX) / faceW;
  if (yaw > 0.11) blocking.push("To‘g‘ridan-to‘g‘ri kameraga qarang — bosh yon tomonga burilgan.");
  const roll = Math.abs(Math.atan2(Y(P.eyeOuterL) - Y(P.eyeOuterR), X(P.eyeOuterL) - X(P.eyeOuterR)) * 180 / Math.PI);
  if (roll > 12) warnings.push("Boshingizni tik tuting — biroz qiyshaygan.");

  // 2) teri namunalari
  const r = faceW * 0.055;
  const fh = { x: X(P.forehead), y: Y(P.forehead) + faceW * 0.03 };
  const patches = [
    { name: "Peshona", ...patchStats(data, W, H, fh.x, fh.y, r) },
    { name: "O‘ng yonoq", ...patchStats(data, W, H, X(P.cheekR), Y(P.cheekR), r) },
    { name: "Chap yonoq", ...patchStats(data, W, H, X(P.cheekL), Y(P.cheekL), r) },
    { name: "Iyak", ...patchStats(data, W, H, X(P.chinMid), Y(P.chinMid), r * 0.8) }
  ];

  // 3) yorug'lik sifati
  const meanLuma = patches.reduce((s, p) => s + p.luma, 0) / patches.length;
  const clipped = patches.reduce((s, p) => s + p.clipped, 0) / patches.length;
  if (meanLuma < 0.16) blocking.push("Yorug‘lik yetarli emas. Deraza yonida, kunduzgi tabiiy yorug‘likda qayta suratga oling.");
  if (clipped > 0.12 || meanLuma > 0.93) blocking.push("Juda yorug‘ yoki yuzda kuchli yaltirash bor. To‘g‘ridan-to‘g‘ri chiroq ostidan chetlashing.");
  const cheekDiff = Math.abs(patches[1].luma - patches[2].luma) / Math.max(0.05, Math.max(patches[1].luma, patches[2].luma));
  if (cheekDiff > 0.35) blocking.push("Yuzning bir tomoni soyada. Yorug‘lik manbaiga to‘g‘ri qarab turing.");
  else if (cheekDiff > 0.18) warnings.push("Yorug‘lik biroz notekis — natija aniqligi pasayishi mumkin.");

  // rangli yorug'lik (oq balans)
  let R = 0, G = 0, B = 0, n = 0;
  for (let i = 0; i < data.length; i += 4 * 16) { R += data[i]; G += data[i + 1]; B += data[i + 2]; n++; }
  R /= n; G /= n; B /= n;
  const warmCast = R / Math.max(1, B), coolCast = B / Math.max(1, R);
  if (warmCast > 1.95 || coolCast > 1.5) blocking.push("Yorug‘lik kuchli rangli (sariq yoki ko‘k). Oq/kunduzgi yorug‘likda qayta urinib ko‘ring.");
  else if (warmCast > 1.55 || coolCast > 1.22) warnings.push("Yorug‘lik biroz rangli — teri tonining issiq/sovuqligi noto‘g‘ri baholanishi mumkin.");

  // aniqlik (xiralik)
  const sharp = sharpness(data, W, H, X(P.noseTip), Y(P.noseTip), faceW * 0.25);
  if (sharp < 10) blocking.push("Rasm xira chiqdi. Telefonni qimirlatmay, qayta suratga oling.");
  else if (sharp < 24) warnings.push("Rasm biroz xira — tiniqroq rasm aniqroq natija beradi.");

  if (blocking.length) return { ok: false, blocking, warnings };

  // 4) ton hisoblash (soyadagi yonoqni kamroq hisobga olamiz)
  const labs = patches.map((p) => rgbToLab(p.rgb));
  const weights = patches.map((p, i) => (i === 3 ? 0.6 : 1) * (0.5 + p.luma));
  const wsum = weights.reduce((s, v) => s + v, 0);
  const lab: Lab = [0, 1, 2].map((k) => labs.reduce((s, l, i) => s + l[k] * weights[i], 0) / wsum) as Lab;
  const ita = itaAngle(lab);
  const ut = undertoneFromLab(lab);
  const variation = Math.max(...labs.map((a) => Math.max(...labs.map((b) => deltaE(a, b)))));
  if (variation > 7) warnings.push("Yuzning turli qismlarida ton farqi sezilarli (masalan, peshona va iyak). Tonal tanlashda iyak-jag‘ chizig‘ida sinab ko‘rish tavsiya etiladi.");

  const confidenceHue = Math.min(Math.abs(ut.hue - 47), Math.abs(ut.hue - 57));
  const undertoneConfidence: SkinAnalysis["undertoneConfidence"] = warnings.length ? "past" : confidenceHue > 4 ? "o‘rtacha" : "past";

  return {
    ok: true,
    blocking,
    warnings,
    patches: patches.map((p) => ({ name: p.name, hex: rgbToHex(p.rgb) })),
    analysis: {
      lab: [Math.round(lab[0] * 10) / 10, Math.round(lab[1] * 10) / 10, Math.round(lab[2] * 10) / 10],
      hex: rgbToHex(patches.reduce((s, p) => [s[0] + p.rgb[0] / 4, s[1] + p.rgb[1] / 4, s[2] + p.rgb[2] / 4] as RGB, [0, 0, 0] as RGB)),
      ita: Math.round(ita * 10) / 10,
      toneRange: toneRangeFromIta(ita),
      depth: depthFromLab(lab),
      undertone: ut.undertone,
      undertoneConfidence,
      variation: Math.round(variation * 10) / 10,
      warnings,
      createdAt: Date.now()
    }
  };
}
