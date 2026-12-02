import type { FaceFinish, LipFinish, Product, Shade, TryOnLayers } from "../types";

export const COVERAGE_VALUE: Record<string, number> = { sheer: 0.25, light: 0.4, medium: 0.6, full: 0.85 };

export type LayerKey = keyof TryOnLayers;

export function layerKeyFor(p: Product): LayerKey | null {
  switch (p.tryOn) {
    case "lip":
      return "lip";
    case "foundation":
    case "bb":
    case "cc":
      return "foundation";
    case "concealer":
      return "concealer";
    case "blush":
      return "blush";
    case "bronzer":
      return "bronzer";
    case "highlighter":
      return "highlighter";
    case "powder":
      return "powder";
    default:
      return null;
  }
}

const DEFAULT_INT: Record<LayerKey, number> = { lip: 0.85, foundation: 0.8, concealer: 0.65, blush: 0.45, bronzer: 0.4, highlighter: 0.5, powder: 0.45 };

export function applyProduct(layers: TryOnLayers, p: Product, shade?: Shade): TryOnLayers {
  const key = layerKeyFor(p);
  if (!key) return layers;
  const s = shade ?? p.shades[0];
  const prev = layers[key] as { intensity?: number; finish?: string; coverage?: number } | undefined;
  const intensity = prev?.intensity ?? DEFAULT_INT[key];
  const next = { ...layers };
  switch (key) {
    case "lip":
      next.lip = { hex: s.hex, finish: (p.finish as LipFinish) ?? "satin", intensity, productId: p.id, shadeId: s.id };
      break;
    case "foundation":
      next.foundation = {
        hex: s.hex,
        finish: (p.finish as FaceFinish) ?? "natural",
        coverage: COVERAGE_VALUE[p.coverage ?? "medium"],
        intensity,
        productId: p.id,
        shadeId: s.id
      };
      break;
    case "concealer":
      next.concealer = { hex: s.hex, finish: "natural", coverage: 0.75, intensity, productId: p.id, shadeId: s.id };
      break;
    case "powder":
      next.powder = { intensity, productId: p.id, shadeId: s?.id, hex: s?.hex };
      break;
    default:
      next[key] = { hex: s.hex, intensity, productId: p.id, shadeId: s.id };
  }
  return next;
}

export function layerItems(layers: TryOnLayers): { productId: string; shadeId?: string }[] {
  return (Object.values(layers) as ({ productId?: string; shadeId?: string } | undefined)[])
    .filter((l): l is { productId: string; shadeId?: string } => !!l?.productId)
    .map((l) => ({ productId: l.productId, shadeId: l.shadeId }));
}

export function encodeLayers(l: TryOnLayers) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(l))));
}
export function decodeLayers(s: string): TryOnLayers | null {
  try {
    return JSON.parse(decodeURIComponent(escape(atob(s))));
  } catch {
    return null;
  }
}
