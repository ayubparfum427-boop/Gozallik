import { NextResponse } from "next/server";
import { getAdminSupabase, getCurrentUser } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  const admin = getAdminSupabase();
  if (!user || !admin) return NextResponse.json({ orders: [] });
  const { data } = await admin.from("orders").select("id, number, total, status, created_at, order_items(name, qty, price)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
  return NextResponse.json({ orders: data ?? [] });
}
