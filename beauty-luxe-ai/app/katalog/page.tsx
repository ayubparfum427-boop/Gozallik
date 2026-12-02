import { Suspense } from "react";
import CatalogView from "./CatalogView";
export const metadata = { title: "Katalog — Beauty Luxe AI" };
export default function Page() {
  return (
    <Suspense>
      <CatalogView />
    </Suspense>
  );
}
