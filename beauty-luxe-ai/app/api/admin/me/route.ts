import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/supabase/server";
import { hasServiceRole, hasSupabase } from "@/lib/supabase/env";

export async function GET() {
  if (!hasSupabase()) return NextResponse.json({ configured: false }, { status: 503 });
  const a = await getAdminUser();
  if (!a) return NextResponse.json({ configured: true, role: null }, { status: 401 });
  return NextResponse.json({
    configured: true,
    email: a.user.email,
    role: a.role,
    integrations: {
      database: hasServiceRole(),
      telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
      ai: Boolean(process.env.ANTHROPIC_API_KEY)
    }
  });
}
