"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ICamera, IGrid, IHeart, IHome, IUser } from "./Icons";

const items = [
  { href: "/", label: "Bosh sahifa", Icon: IHome },
  { href: "/katalog", label: "Katalog", Icon: IGrid },
  { href: "/kamera", label: "Beauty Kamera", Icon: ICamera, center: true },
  { href: "/sevimlilar", label: "Sevimlilar", Icon: IHeart },
  { href: "/profil", label: "Profil", Icon: IUser }
];

export function BottomNav() {
  const path = usePathname();
  const hidden = ["/kamera", "/admin", "/ovoz", "/mahsulot", "/savat", "/rasmiylashtirish"];
  if (hidden.some((h) => path.startsWith(h))) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-[520px]" style={{ paddingBottom: "var(--safe-bottom)" }}>
      <div className="mx-3 mb-3 flex items-end justify-between rounded-[28px] border border-white/70 bg-white/80 px-2 pt-2 pb-2 shadow-soft backdrop-blur-xl">
        {items.map(({ href, label, Icon, center }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          if (center)
            return (
              <Link key={href} href={href} className="relative -mt-7 flex w-[76px] flex-col items-center gap-1" aria-label={label}>
                <span className="absolute top-0 h-[58px] w-[58px] animate-pulseRing rounded-full bg-champagne/40" />
                <span
                  className="relative grid h-[58px] w-[58px] place-items-center rounded-full text-espresso shadow-glow ring-4 ring-ivory"
                  style={{ background: "linear-gradient(140deg,#F0DDB6 0%,#C9A56A 50%,#9C7A43 100%)" }}
                >
                  <Icon size={25} strokeWidth={1.7} />
                </span>
                <span className="text-[10.5px] font-semibold text-espresso">{label}</span>
              </Link>
            );
          return (
            <Link key={href} href={href} className="flex w-[64px] flex-col items-center gap-1 py-1">
              <Icon size={22} className={active ? "text-espresso" : "text-espresso-muted"} strokeWidth={active ? 1.9 : 1.5} />
              <span className={`text-[10.5px] ${active ? "font-semibold text-espresso" : "font-medium text-espresso-muted"}`}>{label}</span>
              <span className={`h-1 w-1 rounded-full ${active ? "bg-champagne" : "bg-transparent"}`} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
