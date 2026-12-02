import { NextResponse } from "next/server";
import { getAdminSupabase, getCurrentUser } from "@/lib/supabase/server";

// Foydalanuvchining akkauntdagi go'zallik ma'lumotlarini (profil, sevimlilar, obrazlar) o'chirish
export async function DELETE() {
  const user = await getCurrentUser();
  const admin = getAdminSupabase();
  if (!user || !admin) return NextResponse.json({ ok: true });
  await admin.from("user_state").delete().eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
