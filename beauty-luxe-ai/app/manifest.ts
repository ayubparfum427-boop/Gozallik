import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Beauty Luxe AI",
    short_name: "Beauty Luxe",
    description: "Premium go‘zallik do‘koni va virtual makiyaj studiyasi",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF7F1",
    theme_color: "#FBF7F1",
    orientation: "portrait",
    lang: "uz",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ],
    id: "/",
    scope: "/"
  };
}
