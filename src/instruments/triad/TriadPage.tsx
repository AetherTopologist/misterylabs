import { lazy, Suspense } from "react";

const ObservatoryFrame = lazy(() => import("./ObservatoryFrame"));

/** One observatory. The journey, the sheets, and the laboratory share the aircraft viewport. */
export default function TriadPage() {
  return (
    <Suspense fallback={null}>
      <ObservatoryFrame />
    </Suspense>
  );
}
