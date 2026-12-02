import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Boshqaruv paneli — Beauty Luxe AI",
  manifest: "/admin.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "BL Boshqaruv", statusBarStyle: "default" },
  icons: { icon: "/admin-icon-192.png", apple: "/admin-apple-touch-icon.png" }
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
