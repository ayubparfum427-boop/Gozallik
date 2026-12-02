import { NextResponse } from "next/server";
import { getPromo } from "@/lib/catalog";

export async function POST(req: Request) {
  const { code } = await req.json().catch(() => ({ code: "" }));
  const promo = await getPromo(String(code || "").slice(0, 32));
  return NextResponse.json({ promo });
}
