"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import { TopBar } from "@/components/ui";
import { getBrowserSupabase } from "@/lib/supabase/client";

function Login() {
  const sp = useSearchParams();
  const router = useRouter();
  const next = sp.get("next") || "/profil";
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const sb = getBrowserSupabase();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sb) return;
    setBusy(true);
    setMsg("");
    try {
      if (mode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message.includes("Invalid") ? "Email yoki parol noto‘g‘ri" : error.message);
        router.replace(next);
        router.refresh();
      } else {
        if (password.length < 6) throw new Error("Parol kamida 6 belgidan iborat bo‘lsin");
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
        if (error) throw new Error(error.message);
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else setMsg("Emailingizga tasdiqlash havolasi yuborildi. Havolani bosing va qayta kiring.");
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Xatolik");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pb-nav">
      <TopBar title="" right={<span />} transparent />
      <section className="px-6 pt-4">
        <Logo />
        <h1 className="h-display mt-8 text-[34px]">{mode === "in" ? "Xush kelibsiz" : "Akkaunt yaratish"}</h1>
        <p className="mt-2 text-[13.5px] text-espresso-muted">Buyurtmalar, sevimli ranglar va obrazlaringiz barcha qurilmalaringizda saqlanadi.</p>
        {!sb ? (
          <p className="mt-6 rounded-2xl bg-cream p-4 text-[13px]">Kirish tizimi hali ulanmagan (Supabase sozlanmagan). Hozircha ilovadan mehmon sifatida to‘liq foydalanishingiz mumkin — ma’lumotlar shu qurilmada saqlanadi.</p>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-3">
            {mode === "up" && (<div><label className="label">Ismingiz</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>)}
            <div><label className="label">Email</label><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
            <div><label className="label">Parol</label><input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} /></div>
            {msg && <p className="rounded-2xl bg-cream p-3 text-[13px]">{msg}</p>}
            <button disabled={busy} className="btn-dark w-full">{busy ? "…" : mode === "in" ? "Kirish" : "Ro‘yxatdan o‘tish"}</button>
            <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }} className="w-full py-2 text-[13px] font-semibold text-espresso-muted">
              {mode === "in" ? "Akkauntingiz yo‘qmi? Ro‘yxatdan o‘ting" : "Akkauntingiz bormi? Kiring"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}
