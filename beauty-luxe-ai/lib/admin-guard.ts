import "server-only";
import { NextResponse } from "next/server";
import { getAdminSupabase, getAdminUser, type AdminRole } from "./supabase/server";

/** Admin API uchun tekshiruv. "operator" — faqat buyurtmalar bo'limi */
export async function adminContext(minRole: AdminRole = "owner") {
  const admin = getAdminSupabase();
  if (!admin) return { error: NextResponse.json({ error: "Supabase ulanmagan (SUPABASE_SERVICE_ROLE_KEY yo‘q)" }, { status: 503 }) } as const;
  const a = await getAdminUser();
  if (!a) return { error: NextResponse.json({ error: "Ruxsat yo‘q. Admin email bilan kiring." }, { status: 401 }) } as const;
  if (minRole === "owner" && a.role !== "owner") return { error: NextResponse.json({ error: "Bu bo‘lim faqat do‘kon egasi uchun" }, { status: 403 }) } as const;
  return { admin, user: a.user, role: a.role } as const;
}
