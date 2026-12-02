"use client";
// Admin: Telegram — bot ulash, chatlarni tanlash, xabar turlari, sinov
import { useEffect, useState } from "react";
import { useToast } from "@/components/Providers";
import { ICheck } from "@/components/Icons";
import type { TelegramState } from "./SettingsEditors";

export function TelegramSection({ tg, save }: { tg: TelegramState; save: (k: string, v: unknown) => Promise<void> }) {
  const toast = useToast();
  const [token, setToken] = useState("");
  const [chatIds, setChatIds] = useState<string[]>(tg.chatIds);
  const [manual, setManual] = useState("");
  const [notify, setNotify] = useState(tg.notify);
  const [threshold, setThreshold] = useState(tg.lowStockThreshold);
  const [found, setFound] = useState<{ bot?: { username: string; name: string }; chats: { id: string; title: string; type: string }[] } | null>(null);
  const [busy, setBusy] = useState("");
  useEffect(() => {
    setChatIds(tg.chatIds);
    setNotify(tg.notify);
    setThreshold(tg.lowStockThreshold);
  }, [tg]);

  const connected = tg.hasToken && tg.chatIds.length > 0;

  async function findChats() {
    setBusy("find");
    const r = await fetch("/api/admin/telegram/chats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ botToken: token }) });
    const j = await r.json();
    setBusy("");
    if (!r.ok) return toast(j.error);
    setFound(j);
    if (!j.chats.length) toast("Chat topilmadi — botga /start yozing va qayta bosing");
  }
  async function saveAll() {
    setBusy("save");
    try {
      const ids = Array.from(new Set([...chatIds, ...manual.split(/[\s,]+/).filter(Boolean)]));
      await save("telegram", { botToken: token, chatIds: ids, notify, lowStockThreshold: threshold });
      setToken("");
      setManual("");
      toast("Telegram sozlamalari saqlandi");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBusy("");
    }
  }
  async function test() {
    setBusy("test");
    const r = await fetch("/api/admin/telegram/test", { method: "POST" });
    const j = await r.json();
    setBusy("");
    toast(r.ok ? "Sinov xabari yuborildi — Telegramni tekshiring" : `Yuborilmadi: ${j.error}`);
  }
  const Switch = ({ k, title, sub }: { k: keyof typeof notify; title: string; sub: string }) => (
    <label className="flex items-center gap-3 px-4 py-3.5">
      <span className="flex-1"><span className="block text-[14px] font-medium">{title}</span><span className="text-[11.5px] text-espresso-muted">{sub}</span></span>
      <button type="button" onClick={() => setNotify({ ...notify, [k]: !notify[k] })} className={`relative h-7 w-12 shrink-0 rounded-full transition ${notify[k] ? "bg-champagne" : "bg-sand"}`} aria-pressed={notify[k]}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${notify[k] ? "left-6" : "left-1"}`} />
      </button>
    </label>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
      <div className={`rounded-[24px] p-5 lg:col-span-2 ${connected ? "bg-espresso text-white" : "bg-champagne-soft"}`}>
        <div className="flex items-center gap-3">
          <span className={`grid h-11 w-11 place-items-center rounded-full ${connected ? "bg-champagne text-white" : "bg-white text-champagne"}`}>{connected ? <ICheck size={22} /> : <TgIcon />}</span>
          <div>
            <div className="text-[16px] font-semibold">{connected ? "Telegram ulangan" : "Telegram hali ulanmagan"}</div>
            <div className={`text-[12.5px] ${connected ? "text-white/70" : "text-espresso-muted"}`}>{connected ? `Bot: ${tg.tokenHint} · ${tg.chatIds.length} ta chat` : "Buyurtmalar va ogohlantirishlar Telegramga kelishi uchun 3 qadamni bajaring"}</div>
          </div>
        </div>
        {connected && <button disabled={busy === "test"} onClick={test} className="btn-gold mt-4 h-10 w-full text-[13px]">{busy === "test" ? "Yuborilmoqda…" : "Sinov xabarini yuborish"}</button>}
      </div>

      <div className="card space-y-4 p-4">
        <div>
          <div className="text-[14px] font-semibold">1. Bot yarating</div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-espresso-soft">Telegramda <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="font-semibold text-champagne">@BotFather</a> ni oching → <b>/newbot</b> → botga nom bering. U bergan <b>tokenni</b> nusxalang.</p>
        </div>
        <div>
          <div className="text-[14px] font-semibold">2. Tokenni kiriting</div>
          <input className="input mt-2" value={token} onChange={(e) => setToken(e.target.value)} placeholder={tg.hasToken ? `Saqlangan token ${tg.tokenHint} (o‘zgartirish uchun yangisini kiriting)` : "1234567890:AA..."} autoComplete="off" />
        </div>
        <div>
          <div className="text-[14px] font-semibold">3. Xabar qayerga kelsin</div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-espresso-soft">Botingizga Telegramda <b>/start</b> yozing (yoki botni xodimlar guruhiga qo‘shing), so‘ng pastdagi tugmani bosing.</p>
          <button disabled={busy === "find" || (!token && !tg.hasToken)} onClick={findChats} className="btn-ghost mt-2 w-full">{busy === "find" ? "Qidirilmoqda…" : "Chatlarni topish"}</button>
          {found && (
            <div className="mt-3 rounded-2xl bg-ivory p-3">
              {found.bot && <div className="mb-2 text-[12px] text-espresso-muted">Bot: @{found.bot.username}</div>}
              {found.chats.length === 0 && <div className="text-[12.5px]">Hozircha hech kim botga yozmagan.</div>}
              {found.chats.map((c) => (
                <label key={c.id} className="flex items-center gap-2 py-1.5 text-[13px]">
                  <input type="checkbox" className="h-4 w-4 accent-champagne" checked={chatIds.includes(c.id)} onChange={(e) => setChatIds((x) => (e.target.checked ? [...x, c.id] : x.filter((y) => y !== c.id)))} />
                  <span className="flex-1">{c.title}</span>
                  <span className="text-[11px] text-espresso-muted">{c.type === "private" ? "shaxsiy" : "guruh"} · {c.id}</span>
                </label>
              ))}
            </div>
          )}
          {chatIds.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {chatIds.map((id) => (<button key={id} onClick={() => setChatIds((x) => x.filter((y) => y !== id))} className="chip h-8 px-3 text-[12px]">{id} ✕</button>))}
            </div>
          )}
          <input className="input mt-2 h-10 text-[13px]" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Yoki chat ID ni qo‘lda kiriting" />
        </div>
      </div>

      <div className="space-y-4">
        <div className="card divide-y divide-line">
          <div className="px-4 py-3 text-[14px] font-semibold">Qaysi xabarlar kelsin</div>
          <Switch k="orders" title="Yangi buyurtma" sub="Mijoz, telefon, manzil, mahsulotlar va summa" />
          <Switch k="reactions" title="Mahsulotdan noqulaylik" sub="Mijoz qizarish, qichishish kabi holatni bildirsa" />
          <Switch k="lowStock" title="Omborda kam qoldi" sub="Buyurtmadan keyin qoldiq chegaradan pastga tushsa" />
          <Switch k="daily" title="Kunlik hisobot" sub="Har kuni 20:00 da: foydalanuvchilar, buyurtmalar, tushum, top mahsulotlar" />
          <label className="flex items-center gap-3 px-4 py-3.5">
            <span className="flex-1 text-[13px]">“Kam qoldi” chegarasi</span>
            <input type="number" min={0} max={100} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="h-10 w-20 rounded-xl border border-line bg-white px-3 text-right text-[14px]" />
            <span className="text-[12px] text-espresso-muted">dona</span>
          </label>
        </div>
        <button disabled={busy === "save"} onClick={saveAll} className="btn-dark w-full">{busy === "save" ? "Saqlanmoqda…" : "Saqlash"}</button>
        {tg.fromEnv && <p className="text-[11.5px] text-espresso-muted">Eslatma: Vercel’da TELEGRAM_BOT_TOKEN ham kiritilgan. Bu yerda kiritilgan token ustun turadi.</p>}
      </div>
    </div>
  );
}

function TgIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M21.5 4.2 2.9 11.4c-1.2.5-1.2 1.2-.2 1.5l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.5-1.5Zm-3.1 3.4-8.6 7.8-.3 3.4-1.5-4.8 10-6.6c.5-.3.9 0 .4.2Z" />
    </svg>
  );
}
