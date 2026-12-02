import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/catalog";
import ProductView from "./ProductView";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products } = await getCatalog();
  const p = products.find((x) => x.slug === slug);
  return { title: p ? `${p.name} — ${p.brand} | Beauty Luxe AI` : "Mahsulot" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products } = await getCatalog();
  const p = products.find((x) => x.slug === slug);
  if (!p) notFound();
  return <ProductView id={p.id} />;
}
