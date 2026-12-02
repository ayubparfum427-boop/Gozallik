import { Suspense } from "react";
import CameraStudio from "./CameraStudio";
export const metadata = { title: "Beauty Kamera — virtual makiyaj" };
export default function Page() {
  return (
    <Suspense>
      <CameraStudio />
    </Suspense>
  );
}
