"use client";
// Try-on suratlari FAQAT shu qurilmada (IndexedDB) saqlanadi. Serverga yuborilmaydi.
import { createStore, del, entries, get, set, clear } from "idb-keyval";
import { uid } from "./format";

const store = typeof window !== "undefined" ? createStore("beauty-luxe", "snapshots") : (undefined as never);

export interface Snapshot {
  id: string;
  dataUrl: string;
  title: string;
  createdAt: number;
}

export async function saveSnapshot(dataUrl: string, title: string): Promise<Snapshot> {
  const s: Snapshot = { id: uid("snap_"), dataUrl, title, createdAt: Date.now() };
  await set(s.id, s, store);
  return s;
}
export const getSnapshot = (id: string) => get<Snapshot>(id, store);
export const deleteSnapshot = (id: string) => del(id, store);
export async function listSnapshots(): Promise<Snapshot[]> {
  const all = await entries<string, Snapshot>(store);
  return all.map(([, v]) => v).sort((a, b) => b.createdAt - a.createdAt);
}
export const clearSnapshots = () => clear(store);

export function dataUrlToFile(dataUrl: string, name: string): File {
  const [head, body] = dataUrl.split(",");
  const mime = head.match(/:(.*?);/)?.[1] ?? "image/jpeg";
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], name, { type: mime });
}
