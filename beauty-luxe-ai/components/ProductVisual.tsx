"use client";
// Mahsulot uchun studiya uslubidagi vektor render. Admin haqiqiy foto (image) yuklasa — o'sha ko'rsatiladi.
import { useId, type ReactElement } from "react";
import { mix } from "@/lib/color";
import type { Product } from "@/lib/types";

export function ProductVisual({ product, shadeHex, className = "", bg = true }: { product: Product; shadeHex?: string; className?: string; bg?: boolean }) {
  const uid = useId().replace(/:/g, "");
  if (product.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={product.image} alt={product.name} className={`h-full w-full object-cover ${className}`} loading="lazy" />;
  }
  const c = shadeHex ?? product.shades[0]?.hex ?? product.accent ?? "#C9A56A";
  const a = product.accent ?? "#2A1C16";
  const g = (n: string) => `${uid}-${n}`;
  const dark = mix(c, "#000000", 0.35);
  const light = mix(c, "#FFFFFF", 0.35);
  const caseDark = mix(a, "#000000", 0.25);
  const caseLight = mix(a, "#FFFFFF", 0.28);

  const defs = (
    <defs>
      <linearGradient id={g("gold")} x1="0" x2="1">
        <stop offset="0" stopColor="#8E6F3C" />
        <stop offset=".3" stopColor="#E9D3A6" />
        <stop offset=".55" stopColor="#C9A56A" />
        <stop offset=".8" stopColor="#F3E3BF" />
        <stop offset="1" stopColor="#9C7A43" />
      </linearGradient>
      <linearGradient id={g("case")} x1="0" x2="1">
        <stop offset="0" stopColor={caseDark} />
        <stop offset=".35" stopColor={caseLight} />
        <stop offset=".6" stopColor={a} />
        <stop offset="1" stopColor={caseDark} />
      </linearGradient>
      <linearGradient id={g("shade")} x1="0" x2="1">
        <stop offset="0" stopColor={dark} />
        <stop offset=".3" stopColor={light} />
        <stop offset=".55" stopColor={c} />
        <stop offset="1" stopColor={dark} />
      </linearGradient>
      <linearGradient id={g("glass")} x1="0" x2="1">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity=".55" />
        <stop offset=".2" stopColor="#FFFFFF" stopOpacity=".12" />
        <stop offset=".7" stopColor="#FFFFFF" stopOpacity=".05" />
        <stop offset="1" stopColor="#FFFFFF" stopOpacity=".4" />
      </linearGradient>
      <radialGradient id={g("pan")} cx=".35" cy=".3" r=".8">
        <stop offset="0" stopColor={light} />
        <stop offset=".6" stopColor={c} />
        <stop offset="1" stopColor={dark} />
      </radialGradient>
      <radialGradient id={g("bg")} cx=".5" cy=".38" r=".75">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset=".65" stopColor={mix(c, "#F7F0E8", 0.86)} />
        <stop offset="1" stopColor={mix(c, "#EADFD1", 0.75)} />
      </radialGradient>
      <filter id={g("soft")} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
    </defs>
  );
  const shadow = <ellipse cx="100" cy="184" rx="52" ry="7" fill="#2A1C16" opacity=".16" filter={`url(#${g("soft")})`} />;

  let body: ReactElement;
  switch (product.visual) {
    case "lipstick":
      body = (
        <g>
          {shadow}
          <rect x="74" y="112" width="52" height="70" rx="5" fill={`url(#${g("case")})`} />
          <rect x="74" y="112" width="52" height="3" fill={`url(#${g("gold")})`} />
          <rect x="72" y="98" width="56" height="16" rx="2" fill={`url(#${g("gold")})`} />
          <rect x="79" y="74" width="42" height="26" rx="2" fill={`url(#${g("gold")})`} opacity=".92" />
          <path d="M83 76 V40 Q83 33 90 29 L113 17 Q117 15 117 20 V76 Z" fill={`url(#${g("shade")})`} />
          <path d="M88 74 V40 Q88 35 92 32 L96 30 V74 Z" fill="#FFFFFF" opacity=".22" />
          <path d="M90 29 L113 17" stroke="#FFFFFF" strokeOpacity=".35" strokeWidth="1.2" />
        </g>
      );
      break;
    case "lipgloss":
      body = (
        <g>
          {shadow}
          <rect x="84" y="84" width="32" height="96" rx="10" fill={`url(#${g("shade")})`} />
          <rect x="84" y="84" width="32" height="96" rx="10" fill={`url(#${g("glass")})`} />
          <rect x="89" y="90" width="5" height="82" rx="2.5" fill="#FFFFFF" opacity=".35" />
          <rect x="82" y="76" width="36" height="10" rx="2" fill={`url(#${g("gold")})`} />
          <rect x="85" y="18" width="30" height="60" rx="6" fill={`url(#${g("case")})`} />
          <rect x="89" y="22" width="4" height="52" rx="2" fill="#FFFFFF" opacity=".18" />
        </g>
      );
      break;
    case "foundation":
      body = (
        <g>
          {shadow}
          <rect x="58" y="74" width="84" height="108" rx="16" fill={`url(#${g("shade")})`} />
          <rect x="58" y="74" width="84" height="108" rx="16" fill="#FFFFFF" opacity=".18" />
          <rect x="58" y="74" width="84" height="108" rx="16" fill={`url(#${g("glass")})`} />
          <rect x="66" y="82" width="10" height="92" rx="5" fill="#FFFFFF" opacity=".3" />
          <rect x="78" y="128" width="44" height="1.2" fill="#2A1C16" opacity=".35" />
          <text x="100" y="146" textAnchor="middle" fontFamily="'Cormorant Garamond',serif" fontSize="10" letterSpacing="2" fill="#2A1C16" opacity=".55">
            {product.brand.split(" ")[0].toUpperCase()}
          </text>
          <rect x="88" y="56" width="24" height="20" rx="2" fill={`url(#${g("gold")})`} />
          <rect x="76" y="38" width="48" height="20" rx="5" fill={`url(#${g("case")})`} />
          <rect x="120" y="44" width="16" height="6" rx="3" fill={`url(#${g("case")})`} />
        </g>
      );
      break;
    case "tube":
      body = (
        <g>
          {shadow}
          <path d="M70 26 H130 L124 150 H76 Z" fill="#FBF6EF" />
          <path d="M70 26 H130 L124 150 H76 Z" fill={`url(#${g("glass")})`} />
          <path d="M70 26 H130 L129 34 H71 Z" fill="#E6DACB" />
          <path d="M74 64 H126 L124.6 96 H75.4 Z" fill={c} opacity=".85" />
          <rect x="78" y="40" width="7" height="104" rx="3.5" fill="#FFFFFF" opacity=".7" />
          <text x="100" y="118" textAnchor="middle" fontFamily="'Cormorant Garamond',serif" fontSize="9" letterSpacing="2" fill="#2A1C16" opacity=".6">
            {product.brand.split(" ")[0].toUpperCase()}
          </text>
          <rect x="76" y="148" width="48" height="34" rx="5" fill={`url(#${g("case")})`} />
          <rect x="76" y="148" width="48" height="3" fill={`url(#${g("gold")})`} />
        </g>
      );
      break;
    case "concealer":
      body = (
        <g>
          {shadow}
          <rect x="82" y="82" width="36" height="100" rx="8" fill={`url(#${g("shade")})`} />
          <rect x="82" y="82" width="36" height="100" rx="8" fill={`url(#${g("glass")})`} />
          <rect x="80" y="74" width="40" height="10" rx="2" fill={`url(#${g("gold")})`} />
          <rect x="84" y="18" width="32" height="58" rx="6" fill={`url(#${g("gold")})`} />
          <rect x="88" y="22" width="4" height="50" rx="2" fill="#FFFFFF" opacity=".35" />
        </g>
      );
      break;
    case "compact": {
      const ridges = Array.from({ length: 7 }, (_, i) => (
        <circle key={i} cx="100" cy="104" r={8 + i * 6} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth="1" />
      ));
      body = (
        <g>
          {shadow}
          <ellipse cx="100" cy="112" rx="70" ry="66" fill={caseDark} />
          <circle cx="100" cy="104" r="68" fill={`url(#${g("case")})`} />
          <circle cx="100" cy="104" r="58" fill={`url(#${g("gold")})`} />
          <circle cx="100" cy="104" r="54" fill={`url(#${g("pan")})`} />
          {ridges}
          <path d="M62 80 Q90 56 128 66" stroke="#FFFFFF" strokeOpacity=".35" strokeWidth="5" fill="none" strokeLinecap="round" />
        </g>
      );
      break;
    }
    case "palette": {
      const cols = product.shades.length > 6 ? 3 : 3;
      const rows = Math.ceil(product.shades.length / cols);
      const pans = product.shades.map((s, i) => {
        const x = 52 + (i % cols) * 34, y = 66 + Math.floor(i / cols) * (rows > 2 ? 30 : 38);
        return (
          <g key={s.id}>
            <rect x={x} y={y} width="28" height={rows > 2 ? 24 : 30} rx="4" fill={s.hex} />
            <rect x={x + 3} y={y + 3} width="10" height="4" rx="2" fill="#FFFFFF" opacity=".25" />
          </g>
        );
      });
      body = (
        <g>
          {shadow}
          <rect x="38" y="52" width="128" height={rows > 2 ? 116 : 104} rx="12" fill={`url(#${g("case")})`} />
          <rect x="42" y="56" width="120" height={rows > 2 ? 108 : 96} rx="9" fill="none" stroke={`url(#${g("gold")})`} strokeWidth="1.2" />
          {pans}
        </g>
      );
      break;
    }
    case "mascara":
      body = (
        <g transform="rotate(-32 100 100)">
          {shadow}
          <rect x="88" y="82" width="24" height="98" rx="8" fill={`url(#${g("case")})`} />
          <rect x="86" y="76" width="28" height="8" rx="2" fill={`url(#${g("gold")})`} />
          <rect x="90" y="14" width="20" height="64" rx="6" fill={`url(#${g("case")})`} />
          <rect x="93" y="18" width="3" height="56" rx="1.5" fill="#FFFFFF" opacity=".25" />
        </g>
      );
      break;
    case "perfume":
      body = (
        <g>
          {shadow}
          <rect x="52" y="84" width="96" height="98" rx="10" fill={mix(a, "#FFFFFF", 0.55)} opacity=".55" />
          <rect x="58" y="106" width="84" height="70" rx="6" fill={mix(a, "#E9C98A", 0.35)} opacity=".85" />
          <rect x="52" y="84" width="96" height="98" rx="10" fill={`url(#${g("glass")})`} />
          <path d="M52 94 L62 84 M148 94 L138 84" stroke="#FFFFFF" strokeOpacity=".6" />
          <rect x="60" y="90" width="7" height="86" rx="3.5" fill="#FFFFFF" opacity=".45" />
          <rect x="74" y="128" width="52" height="26" rx="1" fill="#FBF7F1" opacity=".85" />
          <text x="100" y="144" textAnchor="middle" fontFamily="'Cormorant Garamond',serif" fontSize="8.5" letterSpacing="1.6" fill="#2A1C16">
            {product.brand.toUpperCase().slice(0, 14)}
          </text>
          <rect x="86" y="70" width="28" height="16" rx="2" fill={`url(#${g("gold")})`} />
          <rect x="70" y="24" width="60" height="48" rx="6" fill={`url(#${g("case")})`} />
          <rect x="70" y="24" width="60" height="48" rx="6" fill={`url(#${g("glass")})`} />
        </g>
      );
      break;
    case "jar":
      body = (
        <g>
          {shadow}
          <rect x="46" y="98" width="108" height="82" rx="16" fill="#F7F1EA" />
          <rect x="46" y="98" width="108" height="82" rx="16" fill={`url(#${g("glass")})`} />
          <rect x="54" y="104" width="10" height="70" rx="5" fill="#FFFFFF" opacity=".7" />
          <rect x="70" y="128" width="60" height="1" fill="#2A1C16" opacity=".35" />
          <text x="100" y="146" textAnchor="middle" fontFamily="'Cormorant Garamond',serif" fontSize="9" letterSpacing="2" fill="#2A1C16" opacity=".7">
            {product.brand.split(" ")[0].toUpperCase()}
          </text>
          <rect x="42" y="70" width="116" height="32" rx="8" fill={`url(#${g("case")})`} />
          <rect x="42" y="98" width="116" height="3" fill={`url(#${g("gold")})`} />
        </g>
      );
      break;
    case "serum":
      body = (
        <g>
          {shadow}
          <rect x="66" y="88" width="68" height="94" rx="12" fill={mix(c, "#FFFFFF", 0.1)} opacity=".9" />
          <rect x="66" y="88" width="68" height="94" rx="12" fill={`url(#${g("glass")})`} />
          <rect x="72" y="94" width="7" height="82" rx="3.5" fill="#FFFFFF" opacity=".45" />
          <rect x="80" y="122" width="40" height="34" rx="2" fill="#FBF7F1" opacity=".9" />
          <text x="100" y="142" textAnchor="middle" fontFamily="'Cormorant Garamond',serif" fontSize="8" letterSpacing="1.5" fill="#2A1C16">
            {product.brand.split(" ")[0].toUpperCase()}
          </text>
          <rect x="84" y="70" width="32" height="20" rx="3" fill={`url(#${g("gold")})`} />
          <path d="M88 70 V40 Q88 22 100 22 Q112 22 112 40 V70 Z" fill={`url(#${g("case")})`} />
        </g>
      );
      break;
    case "brush":
      body = (
        <g>
          {shadow}
          {[-14, 0, 14].map((rot, i) => (
            <g key={i} transform={`rotate(${rot} 100 180)`}>
              <rect x="95" y="82" width="10" height="98" rx="5" fill={`url(#${g("case")})`} />
              <rect x="93" y="60" width="14" height="24" rx="2" fill={`url(#${g("gold")})`} />
              <path d={i === 1 ? "M93 62 Q88 30 100 14 Q112 30 107 62 Z" : "M94 62 Q91 40 100 28 Q109 40 106 62 Z"} fill={mix("#EADFD1", "#2A1C16", 0.08 + i * 0.05)} />
              <path d={i === 1 ? "M95 58 Q93 34 100 22" : "M96 58 Q95 44 100 34"} stroke="#FFFFFF" strokeOpacity=".5" fill="none" />
            </g>
          ))}
        </g>
      );
      break;
    case "pencil":
      body = (
        <g transform="rotate(-38 100 100)">
          {shadow}
          <rect x="91" y="40" width="18" height="138" rx="3" fill={`url(#${g("case")})`} />
          <rect x="91" y="150" width="18" height="6" fill={`url(#${g("gold")})`} />
          <rect x="94" y="44" width="3" height="104" rx="1.5" fill="#FFFFFF" opacity=".25" />
          <path d="M91 40 L100 14 L109 40 Z" fill="#E9D7BF" />
          <path d="M96.5 24 L100 14 L103.5 24 Z" fill={c} />
          <text x="100" y="110" textAnchor="middle" transform="rotate(90 100 110)" fontFamily="'Cormorant Garamond',serif" fontSize="7" letterSpacing="1.5" fill="#FFFFFF" opacity=".7">
            {product.brand.split(" ")[0].toUpperCase()}
          </text>
        </g>
      );
      break;
    case "spray":
      body = (
        <g>
          {shadow}
          <rect x="68" y="70" width="64" height="112" rx="14" fill={mix(a, "#FFFFFF", 0.62)} opacity=".75" />
          <rect x="68" y="70" width="64" height="112" rx="14" fill={`url(#${g("glass")})`} />
          <rect x="74" y="78" width="7" height="96" rx="3.5" fill="#FFFFFF" opacity=".55" />
          <rect x="80" y="118" width="40" height="34" rx="2" fill="#FBF7F1" opacity=".9" />
          <text x="100" y="138" textAnchor="middle" fontFamily="'Cormorant Garamond',serif" fontSize="8" letterSpacing="1.5" fill="#2A1C16">
            {product.brand.split(" ")[0].toUpperCase()}
          </text>
          <rect x="88" y="56" width="24" height="16" rx="2" fill={`url(#${g("gold")})`} />
          <rect x="84" y="34" width="32" height="24" rx="5" fill={`url(#${g("case")})`} />
          <rect x="114" y="40" width="10" height="5" rx="2" fill={`url(#${g("case")})`} />
        </g>
      );
      break;
    case "sponge":
    default:
      body = (
        <g>
          {shadow}
          <path d="M100 26 C128 66 146 98 146 128 C146 158 124 180 100 180 C76 180 54 158 54 128 C54 98 72 66 100 26 Z" fill={`url(#${g("pan")})`} />
          <path d="M84 70 Q74 96 72 120" stroke="#FFFFFF" strokeOpacity=".35" strokeWidth="6" strokeLinecap="round" fill="none" />
        </g>
      );
  }

  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label={product.name}>
      {defs}
      {bg && <rect width="200" height="200" fill={`url(#${g("bg")})`} />}
      {body}
    </svg>
  );
}
