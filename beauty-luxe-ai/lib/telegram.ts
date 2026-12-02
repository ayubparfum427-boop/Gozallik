import "server-only";
import { som } from "./format";
import { getSettings, getTelegramConfig, sendTelegram } from "./settings";
import type { LocalOrder } from "./types";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Yangi buyurtma haqida admin Telegramiga xabar */
export async function notifyOrder(o: LocalOrder, note?: string) {
  const cfg = await getTelegramConfig();
  if (!cfg.notify.orders) return;
  const st = await getSettings();
  const lines = [
    `🛍 <b>Yangi buyurtma ${esc(o.number)}</b>${o.demo ? " (demo)" : ""}`,
    "",
    `👤 ${esc(o.customer.name)}`,
    `📞 ${esc(o.customer.phone)}`,
    o.customer.address ? `📍 ${esc(o.customer.city)}, ${esc(o.customer.address)}` : `📍 ${esc(o.customer.city)}`,
    note ? `💬 ${esc(note)}` : "",
    "",
    ...o.items.map((i) => `• ${esc(i.name)} × ${i.qty} — ${som(i.price * i.qty)}`),
    "",
    o.discount ? `Chegirma: −${som(o.discount)}` : "",
    `Yetkazish: ${o.deliveryFee ? som(o.deliveryFee) : "bepul"} (${esc(st.delivery.find((d) => d.id === o.delivery)?.name ?? o.delivery)})`,
    `To‘lov: ${esc(st.payments.find((p) => p.id === o.payment)?.name ?? o.payment)}`,
    `<b>Jami: ${som(o.total)}</b>`
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "");
  await sendTelegram(lines.join("\n"), cfg);
}
