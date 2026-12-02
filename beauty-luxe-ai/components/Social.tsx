"use client";
import { useSettings } from "./Providers";
import { IInstagram, ITelegram } from "./Icons";
import { track } from "@/lib/analytics";

export function socialLinks(store: { instagram: string; telegram: string }) {
  const ig = store.instagram.trim();
  const tg = store.telegram.trim();
  return {
    instagram: ig ? (ig.startsWith("http") ? ig : `https://instagram.com/${ig.replace(/^@/, "")}`) : "",
    telegram: tg ? (tg.startsWith("http") ? tg : `https://t.me/${tg.replace(/^@/, "")}`) : "",
    igName: ig ? "@" + ig.replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/^@/, "").replace(/\/$/, "") : "",
    tgName: tg ? "@" + tg.replace(/^https?:\/\/t\.me\//, "").replace(/^@/, "").replace(/\/$/, "") : ""
  };
}

/** “Obuna bo‘ling” — Instagram va Telegram (havolalar admin paneldan) */
export function FollowUs({ variant = "card", where = "home", title = "Obuna bo‘ling", text = "Yangi kolleksiya va aksiyalar birinchi bo‘lib sizda" }: { variant?: "card" | "icons"; where?: string; title?: string; text?: string }) {
  const { store } = useSettings();
  const l = socialLinks(store);
  if (!l.instagram && !l.telegram) return null;
  const click = (net: string) => track("social_click", { net, where });

  if (variant === "icons")
    return (
      <div className="flex justify-center gap-3">
        {l.instagram && (
          <a href={l.instagram} target="_blank" rel="noreferrer" onClick={() => click("instagram")} aria-label="Instagram" className="grid h-11 w-11 place-items-center rounded-full text-white shadow-sm transition hover:scale-105" style={{ background: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fd5949 45%, #d6249f 60%, #285AEB 90%)" }}>
            <IInstagram size={21} />
          </a>
        )}
        {l.telegram && (
          <a href={l.telegram} target="_blank" rel="noreferrer" onClick={() => click("telegram")} aria-label="Telegram" className="grid h-11 w-11 place-items-center rounded-full bg-[#229ED9] text-white shadow-sm transition hover:scale-105">
            <ITelegram size={20} />
          </a>
        )}
      </div>
    );

  return (
    <div className="rounded-[22px] border border-line bg-white px-4 py-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[14px] font-semibold">{title}</div>
          <p className="line-clamp-2 text-[11.5px] leading-snug text-espresso-muted">{text}</p>
        </div>
      </div>
      <div className="mt-2.5 flex gap-2">
        {l.instagram && (
          <a href={l.instagram} target="_blank" rel="noreferrer" onClick={() => click("instagram")} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-[12.5px] font-semibold text-white transition active:scale-[.98]" style={{ background: "linear-gradient(110deg, #833AB4 0%, #C13584 40%, #E1306C 70%, #F77737 100%)" }}>
            <IInstagram size={16} /> Instagram
          </a>
        )}
        {l.telegram && (
          <a href={l.telegram} target="_blank" rel="noreferrer" onClick={() => click("telegram")} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#229ED9] text-[12.5px] font-semibold text-white transition active:scale-[.98]">
            <ITelegram size={15} /> Telegram
          </a>
        )}
      </div>
    </div>
  );
}
