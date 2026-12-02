"use client";
import { useState } from "react";
import type { Stats } from "@/lib/stats";
import { som } from "@/lib/format";

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const dur = (s: number) => (s < 60 ? `${s} son` : `${Math.floor(s / 60)} daq ${s % 60} son`);
const time = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3.5 shadow-sm">
      <div className="text-[11.5px] text-espresso-muted">{label}</div>
      <div className="mt-1 text-[22px] font-semibold leading-none">{value}</div>
      {sub && <div className="mt-1.5 text-[11px] text-espresso-muted">{sub}</div>}
    </div>
  );
}

function Bars({ title, items, unit = "", hint }: { title: string; items: { label: string; count: number }[]; unit?: string; hint?: string }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="card p-4">
      <h3 className="font-serif text-[19px] font-semibold">{title}</h3>
      {hint && <p className="mt-0.5 text-[11.5px] text-espresso-muted">{hint}</p>}
      {items.length === 0 ? (
        <p className="mt-3 text-[12.5px] text-espresso-muted">Hozircha ma’lumot yo‘q</p>
      ) : (
        <div className="mt-3 space-y-2">
          {items.map((i) => (
            <div key={i.label}>
              <div className="flex justify-between gap-3 text-[12.5px]">
                <span className="min-w-0 truncate">{i.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">{i.count}{unit}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream">
                <div className="h-full rounded-full bg-champagne" style={{ width: `${(i.count / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function StatsView({ stats, days }: { stats: Stats; days: number }) {
  const k = stats.kpi;
  const maxDay = Math.max(1, ...stats.daily.map((d) => d.visitors));
  const first = stats.funnel[0]?.count || 1;
  const [open, setOpen] = useState<string | null>(null);
  const [onlyOrders, setOnlyOrders] = useState(false);
  const sessions = onlyOrders ? stats.sessions.filter((s) => s.order) : stats.sessions;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <Kpi label="Bugun foydalanuvchilar" value={String(k.todayVisitors)} sub={`Bugun buyurtmalar: ${k.todayOrders}`} />
        <Kpi label={`${days} kunda foydalanuvchilar`} value={String(k.visitors)} sub={`${k.sessions} ta tashrif`} />
        <Kpi label="Buyurtmalar" value={String(k.orders)} sub={som(k.revenue)} />
        <Kpi label="Konversiya" value={pct(k.conversion)} sub="tashriflardan buyurtmagacha" />
        <Kpi label="O‘rtacha vaqt" value={dur(k.avgDurationSec)} sub={`${k.pagesPerSession.toFixed(1)} sahifa / tashrif`} />
        <Kpi label="Darhol chiqib ketganlar" value={pct(k.bounceRate)} sub="1 sahifa ko‘rib, hech narsa qilmagan" />
      </div>

      <div className="card p-4">
        <h3 className="font-serif text-[19px] font-semibold">Kunlar bo‘yicha</h3>
        <div className="mt-1 flex gap-4 text-[11px] text-espresso-muted">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-champagne" /> foydalanuvchilar</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-espresso" /> buyurtmalar</span>
        </div>
        <div className="no-scrollbar mt-3 overflow-x-auto">
          <div className="flex h-40 items-end gap-1.5" style={{ minWidth: stats.daily.length * 22 }}>
            {stats.daily.map((d) => (
              <div key={d.date} className="flex h-full min-w-[16px] flex-1 flex-col items-center justify-end" title={`${d.date}: ${d.visitors} foydalanuvchi, ${d.orders} buyurtma`}>
                <span className="mb-0.5 text-[9.5px] tabular-nums text-espresso-muted">{d.visitors || ""}</span>
                <div className="relative w-full rounded-t-md bg-champagne/80" style={{ height: `${(d.visitors / maxDay) * 78}%`, minHeight: d.visitors ? 3 : 0 }}>
                  {d.orders > 0 && <span className="absolute -top-2 left-1/2 grid h-4 min-w-4 -translate-x-1/2 place-items-center rounded-full bg-espresso px-1 text-[9px] font-bold text-ivory">{d.orders}</span>}
                </div>
                <span className="mt-1 text-[9px] text-espresso-muted">{d.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-4">
        <h3 className="font-serif text-[19px] font-semibold">Mijoz yo‘li (voronka)</h3>
        <p className="mt-0.5 text-[11.5px] text-espresso-muted">Har bir bosqichga yetib kelgan tashriflar soni va oldingi bosqichdan qancha “tushib qolgani”</p>
        <div className="mt-3 space-y-2.5">
          {stats.funnel.map((f, i) => {
            const prev = i ? stats.funnel[i - 1].count : f.count;
            const drop = i && prev ? 1 - f.count / prev : 0;
            return (
              <div key={f.label}>
                <div className="flex justify-between text-[12.5px]">
                  <span>{i + 1}. {f.label}</span>
                  <span className="tabular-nums"><b>{f.count}</b> <span className="text-espresso-muted">· {pct(f.count / first)}</span></span>
                </div>
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-cream">
                  <div className="h-full rounded-full bg-champagne" style={{ width: `${(f.count / first) * 100}%` }} />
                </div>
                {i > 0 && drop > 0 && <div className="mt-0.5 text-[10.5px] text-red-700">−{pct(drop)} shu bosqichda to‘xtadi</div>}
              </div>
            );
          })}
        </div>
      </div>

      <Bars title="Mijozlar qayerda to‘xtadi" items={stats.stoppedAt} hint="Har bir tashrif eng uzoq yetib borgan bosqich" />
      <Bars title="Qaysi sahifadan chiqib ketishdi" items={stats.exitPages} hint="Buyurtma bermagan tashriflarning oxirgi sahifasi" />
      <Bars title="Ko‘p ko‘rilgan mahsulotlar" items={stats.productViews} />
      <Bars title="Kamerada eng ko‘p sinalgan ranglar" items={stats.shadeTries} />
      <Bars title="Savatga ko‘p qo‘shilganlar" items={stats.cartAdds} unit=" dona" />
      <Bars title="Funksiyalardan foydalanish" items={stats.features} hint="Nechta tashrifda ishlatilgan" />
      <Bars title="Qayerdan kelishdi" items={stats.sources} />
      <Bars title="Qurilmalar" items={stats.devices} />
      <Bars title="Ko‘p qidirilganlar" items={stats.searches} />
      {stats.zeroSearches.length > 0 && <Bars title="Qidirildi, lekin topilmadi" items={stats.zeroSearches} hint="Bu mahsulotlarni katalogga qo‘shishni o‘ylab ko‘ring" />}

      <FeedbackTable items={stats.feedback} />

      <div className="card p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-[19px] font-semibold">Oxirgi tashriflar</h3>
          <label className="flex items-center gap-1.5 text-[12px]"><input type="checkbox" checked={onlyOrders} onChange={(e) => setOnlyOrders(e.target.checked)} className="accent-champagne" /> faqat buyurtma berganlar</label>
        </div>
        <p className="mt-0.5 text-[11.5px] text-espresso-muted">Har bir mijoz ilovada nimalar qilgani va qayerda to‘xtagani (anonim; buyurtma berganlarning ismi buyurtmadan olinadi)</p>
        <div className="mt-3 divide-y divide-line">
          {sessions.length === 0 && <p className="py-3 text-[12.5px] text-espresso-muted">Hozircha tashrif yo‘q</p>}
          {sessions.map((s) => (
            <div key={s.id} className="py-3">
              <button onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-start justify-between gap-3 text-left">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold">{s.order ? `✅ ${s.order.name ?? "Mijoz"} — ${s.order.number}` : `Mehmon · ${s.stage}`}</div>
                  <div className="text-[11.5px] text-espresso-muted">{time(s.start)} · {dur(s.durationSec)} · {s.pages} sahifa · {s.device} · {s.source}</div>
                  {!s.order && <div className="text-[11.5px] text-red-700">Chiqib ketdi: {s.exit}</div>}
                </div>
                <span className="shrink-0 text-[12px] text-champagne-deep">{s.order ? som(s.order.total) : open === s.id ? "Yopish" : "Yo‘li"}</span>
              </button>
              {open === s.id && (
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {s.steps.map((st, i) => (
                    <span key={i} className="flex items-center gap-1">
                      <span className="rounded-full bg-cream px-2 py-0.5 text-[11px]">{st}</span>
                      {i < s.steps.length - 1 && <span className="text-[10px] text-espresso-muted">→</span>}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FeedbackTable({ items }: { items: Stats["feedback"] }) {
  return (
      <div className="card p-4">
        <h3 className="font-serif text-[19px] font-semibold">Mahsulotlar bo‘yicha mijoz fikri</h3>
        <p className="mt-0.5 text-[11.5px] text-espresso-muted">Xariddan 7 kun o‘tib so‘raladi (butun davr). Noqulaylik ko‘p bo‘lgan mahsulot tavsifi va tarkibini qayta ko‘rib chiqing.</p>
        {items.length === 0 ? (
          <p className="mt-3 text-[12.5px] text-espresso-muted">Hozircha fikr yo‘q</p>
        ) : (
          <div className="mt-3 divide-y divide-line">
            {items.map((f) => (
              <div key={f.product} className="py-2.5">
                <div className="flex justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate font-medium">{f.product}</span>
                  <span className={`shrink-0 text-[12px] font-semibold ${f.reactionRate >= 0.15 ? "text-red-700" : "text-espresso-muted"}`}>{f.total} ta fikr · noqulaylik {pct(f.reactionRate)}</span>
                </div>
                <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-cream">
                  <span className="bg-emerald-600" style={{ width: `${(f.liked / f.total) * 100}%` }} />
                  <span className="bg-sand" style={{ width: `${(f.neutral / f.total) * 100}%` }} />
                  <span className="bg-red-600" style={{ width: `${(f.reaction / f.total) * 100}%` }} />
                </div>
                <div className="mt-1 text-[11px] text-espresso-muted">Yoqdi {f.liked} · Farq sezilmadi {f.neutral} · Noqulaylik {f.reaction}{f.symptoms.length ? ` — ${f.symptoms.join(", ")}` : ""}</div>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}
