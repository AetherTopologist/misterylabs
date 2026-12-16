import { lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";

const BureauShell = lazy(() => import("./BureauShell"));
const Observatory = lazy(() => import("./experience/Observatory"));

/** Router only. The laboratory clock stays inside BureauShell. The observatory does not import sim or ui. */
export default function TriadPage() {
  const { pathname } = useLocation();
  const bureau = pathname.includes("/observatory/triad/bureau");
  return <Suspense fallback={null}>{bureau ? <BureauShell /> : <Observatory />}</Suspense>;
}
