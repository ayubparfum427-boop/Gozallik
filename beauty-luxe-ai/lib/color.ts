// Rang bilan ishlash: sRGB ↔ CIELAB, ΔE, ITA (Individual Typology Angle)

export type RGB = [number, number, number];
export type Lab = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

const toLinear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const fromLinear = (v: number) => {
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return c * 255;
};

// D65
const Xn = 0.95047, Yn = 1.0, Zn = 1.08883;

export function rgbToLab([r, g, b]: RGB): Lab {
  const R = toLinear(r), G = toLinear(g), B = toLinear(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / Xn;
  const Y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / Yn;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / Zn;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labToRgb([L, a, b]: Lab): RGB {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;
  const inv = (t: number) => (t * t * t > 0.008856 ? t * t * t : (t - 16 / 116) / 7.787);
  const X = inv(fx) * Xn, Y = inv(fy) * Yn, Z = inv(fz) * Zn;
  const R = X * 3.2406 + Y * -1.5372 + Z * -0.4986;
  const G = X * -0.9689 + Y * 1.8758 + Z * 0.0415;
  const B = X * 0.0557 + Y * -0.204 + Z * 1.057;
  return [fromLinear(R), fromLinear(G), fromLinear(B)];
}

export const hexToLab = (hex: string) => rgbToLab(hexToRgb(hex));
export const labToHex = (lab: Lab) => rgbToHex(labToRgb(lab));

/** CIEDE2000 */
export function deltaE(l1: Lab, l2: Lab): number {
  const [L1, a1, b1] = l1, [L2, a2, b2] = l2;
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
  const Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h = (a: number, b: number) => {
    if (a === 0 && b === 0) return 0;
    const v = Math.atan2(b, a) / rad;
    return v >= 0 ? v : v + 360;
  };
  const h1p = h(a1p, b1), h2p = h(a2p, b2);
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hbp = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
    else hbp = (h1p + h2p) / 2;
  }
  const T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad) + 0.32 * Math.cos((3 * hbp + 6) * rad) - 0.2 * Math.cos((4 * hbp - 63) * rad);
  const dTheta = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2));
  const Rc = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
  const Sl = 1 + (0.015 * Math.pow(Lbp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbp - 50, 2));
  const Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt(Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2) + Rt * (dCp / Sc) * (dHp / Sh));
}

/** ITA° — teri tonining dermatologik shkalasi (L* va b* asosida) */
export function itaAngle([L, , b]: Lab): number {
  return (Math.atan2(L - 50, b) * 180) / Math.PI;
}

/** ITA bo'yicha 1..10 chuqurlik shkalasi (katalogdagi tonal mahsulotlar bilan bir xil) */
export function depthFromLab(lab: Lab): number {
  // L* 82 → 1, L* 30 → 10
  const d = 1 + ((82 - lab[0]) / 52) * 9;
  return Math.max(1, Math.min(10, Math.round(d * 10) / 10));
}

export function toneRangeFromIta(ita: number): string {
  if (ita > 55) return "Juda och";
  if (ita > 41) return "Och";
  if (ita > 28) return "O‘rta";
  if (ita > 10) return "Bug‘doyrang";
  if (ita > -30) return "Qoramtir";
  return "To‘q";
}

/** Teri rangi tonining issiq/sovuqligi — hue burchagi orqali taxminiy */
export function undertoneFromLab([, a, b]: Lab): { undertone: "warm" | "cool" | "neutral" | "olive"; hue: number } {
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  const chroma = Math.hypot(a, b);
  if (hue > 66 && chroma < 22) return { undertone: "olive", hue };
  if (hue >= 57) return { undertone: "warm", hue };
  if (hue <= 47) return { undertone: "cool", hue };
  return { undertone: "neutral", hue };
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function hexToVec3(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
}

export function mix(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA), b = hexToRgb(hexB);
  return rgbToHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}

export const undertoneLabel: Record<string, string> = {
  warm: "Iliq",
  cool: "Sovuq",
  neutral: "Neytral",
  olive: "Zaytun"
};
