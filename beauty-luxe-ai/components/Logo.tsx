import { useId } from "react";

export function Monogram({ size = 40, tone = "dark" }: { size?: number; tone?: "dark" | "light" | "gold" | "green" }) {
  const ink = tone === "light" ? "#FBF7F1" : "#2A1C16";
  const id = `mg-${tone}-${useId().replace(/:/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone === "green" ? "#3DCB86" : "#EBD7AE"} />
          <stop offset=".45" stopColor={tone === "green" ? "#0E8A55" : "#C9A56A"} />
          <stop offset="1" stopColor={tone === "green" ? "#0A5C38" : "#9C7A43"} />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="46.5" fill="none" stroke={`url(#${id})`} strokeWidth="1.6" />
      <circle cx="50" cy="50" r="42" fill="none" stroke={`url(#${id})`} strokeWidth=".6" opacity=".7" />
      {/* B */}
      <text x="47" y="66" textAnchor="end" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="46" fontStyle="italic" fontWeight="500" fill={tone === "gold" ? `url(#${id})` : ink}>
        B
      </text>
      {/* L */}
      <text x="44" y="70" textAnchor="start" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="44" fontWeight="500" fill={`url(#${id})`}>
        L
      </text>
      {/* yulduzcha */}
      <path d="M71 26 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6z" fill={`url(#${id})`} />
    </svg>
  );
}

export function Logo({ tone = "dark", compact = false }: { tone?: "dark" | "light"; compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Monogram size={compact ? 32 : 38} tone={tone} />
      <div className="leading-none">
        <div className={`font-serif text-[19px] font-semibold tracking-[0.16em] ${tone === "light" ? "text-ivory" : "text-espresso"}`}>
          BEAUTY LUXE
        </div>
        {!compact && <div className="mt-1 text-[9px] font-semibold tracking-[0.42em] text-champagne-deep">AI · BEAUTY STUDIO</div>}
      </div>
    </div>
  );
}
