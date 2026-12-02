import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { BottomNav } from "@/components/BottomNav";
import { Analytics } from "@/components/Analytics";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Beauty Luxe AI — premium go‘zallik va virtual makiyaj",
  description: "Lab bo‘yoqlari va tonal kremlarni o‘z yuzingizda real vaqtda sinab ko‘ring. AI go‘zallik maslahatchisi va premium kosmetika do‘koni.",
  applicationName: "Beauty Luxe AI",
  appleWebApp: { capable: true, title: "Beauty Luxe", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" }
};

export const viewport: Viewport = {
  themeColor: "#FBF7F1",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover"
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { products, source } = await getCatalog();
  return (
    <html lang="uz">
      <body>
        <Providers products={products} source={source}>
          <div className="shell">{children}</div>
          <BottomNav />
          <Analytics />
        </Providers>
      </body>
    </html>
  );
}
