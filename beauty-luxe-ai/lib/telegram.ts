import "server-only";
import { DELIVERY_METHODS, PAYMENT_METHODS } from "./catalog-data";
import { som } from "./format";
import type { LocalOrder } from "./types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Yangi buyurtma haqida admin Telegramiga xabar (TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID sozlangan bo'lsa) */
export async function notifyOrder(o: LocalOrder, note?: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chats = (process.env.TELEGRAM_CHAT_ID || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!token || !chats.length) return;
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
    `Yetkazish: ${o.deliveryFee ? som(o.deliveryFee) : "bepul"} (${esc(DELIVERY_METHODS.find((d) => d.id === o.delivery)?.name ?? o.delivery)})`,
    `To‘lov: ${esc(PAYMENT_METHODS.find((p) => p.id === o.payment)?.name ?? o.payment)}`,
    `<b>Jami: ${som(o.total)}</b>`
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "");
  await Promise.all(
    chats.map((chat_id) =>
      fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id, text: lines.join("\n"), parse_mode: "HTML", disable_web_page_preview: true })
      }).catch(() => null)
    )
  );
}
