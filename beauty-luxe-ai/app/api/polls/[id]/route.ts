import { NextResponse } from "next/server";
import { getAdminSupabase } from "@/lib/supabase/server";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = getAdminSupabase();
  if (!admin) return NextResponse.json({ error: "Baza ulanmagan" }, { status: 503 });
  const { data: poll } = await admin.from("polls").select("id,title,options,image_url,created_at,owner_token").eq("id", id).maybeSingle();
  if (!poll) return NextResponse.json({ error: "Topilmadi" }, { status: 404 });
  const { data: votes } = await admin.from("poll_votes").select("option, comment, created_at").eq("poll_id", id).order("created_at", { ascending: false }).limit(500);
  const counts = [0, 0];
  (votes ?? []).forEach((v) => (counts[v.option] = (counts[v.option] ?? 0) + 1));
  const owner = new URL(req.url).searchParams.get("owner");
  const isOwner = !!owner && owner === poll.owner_token;
  return NextResponse.json({
    poll: { id: poll.id, title: poll.title, options: poll.options, image_url: poll.image_url, created_at: poll.created_at },
    counts,
    comments: (votes ?? []).filter((v) => v.comment).slice(0, 50).map((v) => ({ option: v.option, comment: v.comment, at: v.created_at })),
    isOwner
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = getAdminSupabase();
  if (!admin) return NextResponse.json({ error: "Baza ulanmagan" }, { status: 503 });
  const b = await req.json().catch(() => null);
  const option = Number(b?.option);
  const voter = String(b?.voter || "").slice(0, 64);
  if (![0, 1].includes(option) || voter.length < 8) return NextResponse.json({ error: "Noto‘g‘ri ovoz" }, { status: 400 });
  const { error } = await admin.from("poll_votes").upsert({ poll_id: id, option, voter, comment: b?.comment ? String(b.comment).slice(0, 280) : null }, { onConflict: "poll_id,voter" });
  if (error) return NextResponse.json({ error: "Ovoz saqlanmadi" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = getAdminSupabase();
  if (!admin) return NextResponse.json({ error: "Baza ulanmagan" }, { status: 503 });
  const owner = new URL(req.url).searchParams.get("owner");
  const { data: poll } = await admin.from("polls").select("owner_token,image_url").eq("id", id).maybeSingle();
  if (!poll || poll.owner_token !== owner) return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: 403 });
  if (poll.image_url) {
    const name = poll.image_url.split("/").pop();
    if (name) await admin.storage.from("poll-images").remove([name]);
  }
  await admin.from("polls").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
