import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_ANON, SUPABASE_URL, hasServiceRole, hasSupabase } from "./env";

/** Foydalanuvchi sessiyasi bilan ishlaydigan server klient */
export async function getServerSupabase(): Promise<SupabaseClient | null> {
  if (!hasSupabase()) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* server component ichida cookie yozib bo'lmaydi — middleware yangilaydi */
        }
      }
    }
  });
}

/** Faqat serverda: RLS'ni chetlab o'tuvchi admin klient (narxlarni tekshirish, buyurtma yozish) */
export function getAdminSupabase(): SupabaseClient | null {
  if (!hasServiceRole()) return null;
  return createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function getCurrentUser() {
  const sb = await getServerSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  const admins = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (!user || !user.email || !admins.includes(user.email.toLowerCase())) return null;
  return user;
}
