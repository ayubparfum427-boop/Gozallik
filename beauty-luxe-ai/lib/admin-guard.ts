import "server-only";
import { NextResponse } from "next/server";
import { getAdminSupabase, requireAdmin } from "./supabase/server";

export async function adminContext() {
  const admin = getAdminSupabase();
  if (!admin) return { error: NextResponse.json({ error: "Supabase ulanmagan (SUPABASE_SERVICE_ROLE_KEY yo‘q)" }, { status: 503 }) } as const;
  const user = await requireAdmin();
  if (!user) return { error: NextResponse.json({ error: "Ruxsat yo‘q. ADMIN_EMAILS ro‘yxatidagi email bilan kiring." }, { status: 401 }) } as const;
  return { admin, user } as const;
}
