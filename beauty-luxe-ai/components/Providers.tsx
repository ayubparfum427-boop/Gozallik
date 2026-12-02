"use client";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import type { Product } from "@/lib/types";
import { useStore } from "@/lib/store";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS, type PublicSettings } from "@/lib/settings-shared";

interface CatalogCtx {
  products: Product[];
  source: "database" | "sample";
  byId: Map<string, Product>;
  bySlug: Map<string, Product>;
  brands: string[];
}
const Ctx = createContext<CatalogCtx | null>(null);
const SettingsCtx = createContext<PublicSettings>(DEFAULT_SETTINGS);
/** Admin paneldan tahrirlanadigan do'kon sozlamalari */
export const useSettings = () => useContext(SettingsCtx);

export function useCatalog() {
  const c = useContext(Ctx);
  if (!c) throw new Error("CatalogProvider yo‘q");
  return c;
}

// ——— Toast ———
type ToastMsg = { id: number; text: string; action?: { label: string; href: string } };
const ToastCtx = createContext<(t: string, action?: ToastMsg["action"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

// ——— Auth ———
const AuthCtx = createContext<{ user: User | null; ready: boolean; enabled: boolean }>({ user: null, ready: false, enabled: false });
export const useAuth = () => useContext(AuthCtx);

export function Providers({ products, source, settings, children }: { products: Product[]; source: "database" | "sample"; settings: PublicSettings; children: ReactNode }) {
  const value = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    const brands = Array.from(new Set(products.map((p) => p.brand))).sort();
    return { products, source, byId, bySlug, brands };
  }, [products, source]);

  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const push = (text: string, action?: ToastMsg["action"]) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  };

  // useLayoutEffect: bolalar komponentlarining useEffect'laridan OLDIN localStorage o'qiladi,
  // aks holda ular bo'sh holatni yozib, saqlangan savatni o'chirib yuborishi mumkin
  useLayoutEffect(() => {
    useStore.persist.rehydrate();
  }, []);

  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const sb = getBrowserSupabase();
  useEffect(() => {
    if (!sb) {
      setReady(true);
      return;
    }
    sb.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      setReady(true);
    });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  useCloudSync(user);

  return (
    <SettingsCtx.Provider value={settings}>
    <Ctx.Provider value={value}>
      <AuthCtx.Provider value={{ user, ready, enabled: !!sb }}>
        <ToastCtx.Provider value={push}>
          {children}
          <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] mx-auto flex max-w-[520px] flex-col items-center gap-2 px-4">
            {toasts.map((t) => (
              <div key={t.id} className="pointer-events-auto flex animate-fadeUp items-center gap-3 rounded-full bg-espresso/95 px-4 py-2.5 text-[13px] text-ivory shadow-soft backdrop-blur">
                <span>{t.text}</span>
                {t.action && (
                  <a href={t.action.href} className="font-semibold text-champagne-light underline-offset-2 hover:underline">
                    {t.action.label}
                  </a>
                )}
              </div>
            ))}
          </div>
        </ToastCtx.Provider>
      </AuthCtx.Provider>
    </Ctx.Provider>
    </SettingsCtx.Provider>
  );
}

/** Kirgan foydalanuvchi uchun: sevimlilar, saqlangan ranglar, obrazlar (rasmsiz) va go'zallik profili akkauntga sinxronlanadi.
 *  Go'zallik profili faqat foydalanuvchi “bulutga sinxronlash”ga rozilik bersa yuboriladi. */
function useCloudSync(user: User | null) {
  const favorites = useStore((s) => s.favorites);
  const favShades = useStore((s) => s.favShades);
  const looks = useStore((s) => s.looks);
  const profile = useStore((s) => s.profile);
  const cloudSync = useStore((s) => s.consent.cloudSync);
  const hydrated = useStore((s) => s.hydrated);
  const [pulled, setPulled] = useState(false);

  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb || !user || !hydrated) return;
    sb.from("user_state")
      .select("data")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.data) useStore.getState().mergeRemote(data.data);
        setPulled(true);
      });
  }, [user, hydrated]);

  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb || !user || !pulled) return;
    const t = setTimeout(() => {
      const payload = {
        favorites,
        favShades,
        looks: looks.map(({ snapshotId: _s, ...l }) => l),
        profile: cloudSync ? profile : {}
      };
      sb.from("user_state").upsert({ user_id: user.id, data: payload, updated_at: new Date().toISOString() }).then(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, [user, pulled, favorites, favShades, looks, profile, cloudSync]);
}
