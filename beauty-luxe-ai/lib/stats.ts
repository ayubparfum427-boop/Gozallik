// Statistika hisoblash (sof funksiya: serverda ham, testda ham ishlaydi)
export interface EventRow {
  visitor_id: string;
  session_id: string;
  name: string;
  path: string | null;
  meta: Record<string, unknown> | null;
  device: string | null;
  created_at: string;
}
export interface OrderRow {
  id: string;
  number: string;
  total: number;
  status: string;
  created_at: string;
  customer: { name?: string; phone?: string } | null;
}

const TZ_OFFSET_H = 5; // Toshkent vaqti
const dayKey = (iso: string) => new Date(new Date(iso).getTime() + TZ_OFFSET_H * 3600000).toISOString().slice(0, 10);

export interface FeedbackRow {
  product_id: string;
  result: "liked" | "neutral" | "reaction";
  symptoms: string[] | null;
}

export function feedbackStats(rows: FeedbackRow[], names: Record<string, string>) {
  const m = new Map<string, { liked: number; neutral: number; reaction: number; symptoms: Map<string, number> }>();
  rows.forEach((r) => {
    const x = m.get(r.product_id) ?? { liked: 0, neutral: 0, reaction: 0, symptoms: new Map() };
    x[r.result]++;
    (r.symptoms ?? []).forEach((s) => x.symptoms.set(s, (x.symptoms.get(s) ?? 0) + 1));
    m.set(r.product_id, x);
  });
  return Array.from(m.entries())
    .map(([id, x]) => {
      const total = x.liked + x.neutral + x.reaction;
      return { product: names[id] ?? id, ...x, symptoms: Array.from(x.symptoms.entries()).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} (${n})`), total, reactionRate: total ? x.reaction / total : 0 };
    })
    .sort((a, b) => b.reaction - a.reaction || b.total - a.total);
}

export const FUNNEL = [
  { id: "visit", label: "Ilovaga kirdi" },
  { id: "product", label: "Mahsulot ko‘rdi" },
  { id: "tryon", label: "Virtual sinadi (kamera/rasm)" },
  { id: "cart", label: "Savatga qo‘shdi" },
  { id: "checkout", label: "Rasmiylashtirishga o‘tdi" },
  { id: "order", label: "Buyurtma berdi" }
] as const;
type Stage = (typeof FUNNEL)[number]["id"];

export function pageLabel(path: string, names: Record<string, string>): string {
  if (!path || path === "/") return "Bosh sahifa";
  if (path.startsWith("/mahsulot/")) {
    const slug = path.split("/")[2];
    return `Mahsulot: ${names[slug] ?? slug}`;
  }
  const map: Record<string, string> = {
    katalog: "Katalog",
    kamera: "Beauty Kamera",
    savat: "Savat",
    rasmiylashtirish: "Rasmiylashtirish",
    buyurtma: "Buyurtma tasdig‘i",
    tahlil: "Yuz tahlili",
    parvarish: "Parvarish rejasi",
    match: "Beauty Match",
    ai: "AI maslahatchi",
    "full-look": "Full Look",
    "beauty-box": "Beauty Box",
    sevimlilar: "Garderob",
    profil: "Profil",
    taqqoslash: "Taqqoslash",
    kirish: "Kirish",
    maxfiylik: "Maxfiylik",
    ovoz: "Ovoz berish"
  };
  return map[path.split("/")[1]] ?? path;
}

const ACTION_LABEL: Record<string, string> = {
  camera_open: "📷 Kamerani ochdi",
  camera_start: "📷 Kamera ishladi",
  tryon_shade: "💄 Rang sinadi",
  photo_capture: "📸 Suratga oldi",
  add_to_cart: "🛍 Savatga qo‘shdi",
  checkout_start: "🧾 Rasmiylashtirish",
  order_placed: "✅ Buyurtma berdi",
  analysis_done: "🔍 Yuz tahlili",
  match_built: "✨ Beauty Match",
  routine_built: "🧴 Parvarish rejasi",
  look_built: "💋 Full Look",
  box_built: "🎁 Beauty Box",
  ai_message: "💬 AI ga yozdi",
  search: "🔎 Qidirdi",
  social_click: "📣 Obuna tugmasini bosdi"
};

function source(meta: Record<string, unknown> | null): string {
  const utm = String(meta?.utm ?? "").toLowerCase();
  const ref = String(meta?.ref ?? "").toLowerCase();
  const s = utm || ref;
  if (!s) return meta?.standalone ? "O‘rnatilgan ilova" : "To‘g‘ridan-to‘g‘ri";
  if (s.includes("instagram")) return "Instagram";
  if (s.includes("t.me") || s.includes("telegram")) return "Telegram";
  if (s.includes("google")) return "Google";
  if (s.includes("facebook") || s.includes("fb")) return "Facebook";
  if (s.includes("tiktok")) return "TikTok";
  if (s.includes("youtube")) return "YouTube";
  return utm || ref;
}

const top = (m: Map<string, number>, n = 10) =>
  Array.from(m.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([label, count]) => ({ label, count }));
const inc = (m: Map<string, number>, k: string, by = 1) => m.set(k, (m.get(k) ?? 0) + by);

export function computeStats(
  events: EventRow[],
  orders: OrderRow[],
  opts: { days: number; productNames: Record<string, string>; productById: Record<string, { name: string; shades: Record<string, string> }>; feedback?: FeedbackRow[] }
) {
  const names = opts.productNames;
  const evs = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const sessions = new Map<string, EventRow[]>();
  evs.forEach((e) => {
    const arr = sessions.get(e.session_id);
    if (arr) arr.push(e);
    else sessions.set(e.session_id, [e]);
  });
  const ordersByNumber = new Map(orders.map((o) => [o.number, o]));

  // ——— kunlik ———
  const today = dayKey(new Date().toISOString());
  const days: string[] = [];
  for (let i = opts.days - 1; i >= 0; i--) days.push(dayKey(new Date(Date.now() - i * 86400000).toISOString()));
  const daily = new Map(days.map((d) => [d, { date: d, visitors: new Set<string>(), sessions: 0, orders: 0, revenue: 0 }]));
  sessions.forEach((list) => {
    const d = daily.get(dayKey(list[0].created_at));
    if (d) {
      d.sessions++;
      d.visitors.add(list[0].visitor_id);
    }
  });
  orders.forEach((o) => {
    const d = daily.get(dayKey(o.created_at));
    if (d && o.status !== "bekor") {
      d.orders++;
      d.revenue += o.total;
    }
  });

  // ——— sessiyalar tahlili ———
  const stageCount: Record<Stage, number> = { visit: 0, product: 0, tryon: 0, cart: 0, checkout: 0, order: 0 };
  const stoppedAt = new Map<string, number>();
  const exitPages = new Map<string, number>();
  const pageViews = new Map<string, number>();
  const productViews = new Map<string, number>();
  const shadeTries = new Map<string, number>();
  const cartAdds = new Map<string, number>();
  const sources = new Map<string, number>();
  const devices = new Map<string, number>();
  const features = new Map<string, number>();
  const searches = new Map<string, number>();
  const zeroSearches = new Map<string, number>();
  let totalDur = 0, totalPages = 0, bounces = 0, sessionsWithOrder = 0;
  const visitors = new Set<string>();
  const sessionList: {
    id: string; start: string; durationSec: number; device: string; source: string; pages: number; stage: string; order?: { number: string; name?: string; total: number }; steps: string[]; exit: string;
  }[] = [];

  sessions.forEach((list, sid) => {
    visitors.add(list[0].visitor_id);
    const start = list.find((e) => e.name === "session_start") ?? list[0];
    const src = source(start.name === "session_start" ? start.meta : null);
    inc(sources, src);
    inc(devices, list[0].device ?? "Noma’lum");
    const pvs = list.filter((e) => e.name === "page_view");
    totalPages += pvs.length;
    const dur = Math.max(0, (new Date(list[list.length - 1].created_at).getTime() - new Date(list[0].created_at).getTime()) / 1000);
    totalDur += dur;
    const actionCount = list.filter((e) => !["page_view", "session_start"].includes(e.name)).length;
    if (pvs.length <= 1 && actionCount === 0) bounces++;
    pvs.forEach((e) => {
      inc(pageViews, pageLabel(e.path ?? "/", names));
      if (e.path?.startsWith("/mahsulot/")) inc(productViews, names[e.path.split("/")[2]] ?? e.path.split("/")[2]);
    });

    const has = (...n: string[]) => list.some((e) => n.includes(e.name));
    const reached: Record<Stage, boolean> = {
      visit: true,
      product: pvs.some((e) => e.path?.startsWith("/mahsulot/")) || has("tryon_shade"),
      tryon: has("camera_start", "photo_capture", "tryon_shade") || list.some((e) => e.name === "camera_open" && e.meta?.source === "photo"),
      cart: has("add_to_cart"),
      checkout: has("checkout_start"),
      order: has("order_placed")
    };
    // eng uzoq yetgan bosqich (voronka tartibida)
    let last: Stage = "visit";
    for (const f of FUNNEL) if (reached[f.id]) { stageCount[f.id]++; last = f.id; }
    inc(stoppedAt, FUNNEL.find((f) => f.id === last)!.label);
    if (reached.order) sessionsWithOrder++;
    else if (pvs.length) inc(exitPages, pageLabel(pvs[pvs.length - 1].path ?? "/", names));

    list.forEach((e) => {
      if (e.name === "tryon_shade") {
        const p = opts.productById[String(e.meta?.productId)];
        if (p) inc(shadeTries, `${p.shades[String(e.meta?.shadeId)] ?? "?"} — ${p.name}`);
      }
      if (e.name === "add_to_cart") {
        const p = opts.productById[String(e.meta?.productId)];
        if (p) inc(cartAdds, p.name, Number(e.meta?.qty) || 1);
      }
      if (e.name === "search") {
        const q = String(e.meta?.q ?? "").toLowerCase();
        if (q) {
          inc(searches, q);
          if (Number(e.meta?.results) === 0) inc(zeroSearches, q);
        }
      }
    });
    const feat: [string, string[]][] = [
      ["Beauty Kamera", ["camera_start", "photo_capture"]],
      ["Yuz tahlili", ["analysis_done"]],
      ["Parvarish rejasi", ["routine_built"]],
      ["Beauty Match", ["match_built"]],
      ["Full Look", ["look_built"]],
      ["Beauty Box", ["box_built"]],
      ["AI suhbat", ["ai_message"]],
      ["Qidiruv", ["search"]],
      ["Instagram / Telegram'ga o‘tdi", ["social_click"]]
    ];
    feat.forEach(([label, n]) => has(...n) && inc(features, label));

    // sessiya yo'li: ketma-ket takrorlarni qisqartiramiz
    const steps: string[] = [];
    list.forEach((e) => {
      if (e.name === "session_start") return;
      let label = e.name === "page_view" ? pageLabel(e.path ?? "/", names) : ACTION_LABEL[e.name] ?? e.name;
      if (e.name === "tryon_shade") {
        const p = opts.productById[String(e.meta?.productId)];
        label = `💄 ${p?.shades[String(e.meta?.shadeId)] ?? "rang"}`;
      }
      if (e.name === "add_to_cart") label = `🛍 ${opts.productById[String(e.meta?.productId)]?.name ?? "mahsulot"}`;
      if (steps[steps.length - 1] !== label) steps.push(label);
    });
    const orderEv = list.find((e) => e.name === "order_placed");
    const ord = orderEv ? ordersByNumber.get(String(orderEv.meta?.number)) : undefined;
    sessionList.push({
      id: sid,
      start: list[0].created_at,
      durationSec: Math.round(dur),
      device: list[0].device ?? "",
      source: src,
      pages: pvs.length,
      stage: FUNNEL.find((f) => f.id === last)!.label,
      order: orderEv ? { number: String(orderEv.meta?.number ?? ""), name: ord?.customer?.name, total: ord?.total ?? Number(orderEv.meta?.total ?? 0) } : undefined,
      steps: steps.slice(0, 40),
      exit: pvs.length ? pageLabel(pvs[pvs.length - 1].path ?? "/", names) : "—"
    });
  });

  const nSessions = sessions.size;
  const validOrders = orders.filter((o) => o.status !== "bekor");
  const todayStats = daily.get(today);
  return {
    kpi: {
      visitors: visitors.size,
      sessions: nSessions,
      pageViews: totalPages,
      orders: validOrders.length,
      revenue: validOrders.reduce((s, o) => s + o.total, 0),
      conversion: nSessions ? sessionsWithOrder / nSessions : 0,
      avgDurationSec: nSessions ? Math.round(totalDur / nSessions) : 0,
      pagesPerSession: nSessions ? totalPages / nSessions : 0,
      bounceRate: nSessions ? bounces / nSessions : 0,
      todayVisitors: todayStats?.visitors.size ?? 0,
      todayOrders: todayStats?.orders ?? 0
    },
    daily: Array.from(daily.values()).map((d) => ({ date: d.date, visitors: d.visitors.size, sessions: d.sessions, orders: d.orders, revenue: d.revenue })),
    funnel: FUNNEL.map((f) => ({ label: f.label, count: stageCount[f.id] })),
    stoppedAt: FUNNEL.map((f) => ({ label: f.label, count: stoppedAt.get(f.label) ?? 0 })),
    exitPages: top(exitPages, 8),
    pages: top(pageViews, 10),
    productViews: top(productViews, 8),
    shadeTries: top(shadeTries, 8),
    cartAdds: top(cartAdds, 8),
    sources: top(sources, 8),
    devices: top(devices, 6),
    features: top(features, 10),
    searches: top(searches, 8),
    zeroSearches: top(zeroSearches, 8),
    sessions: sessionList.sort((a, b) => b.start.localeCompare(a.start)).slice(0, 60),
    feedback: feedbackStats(opts.feedback ?? [], Object.fromEntries(Object.entries(opts.productById).map(([id, p]) => [id, p.name])))
  };
}

export type Stats = ReturnType<typeof computeStats>;
