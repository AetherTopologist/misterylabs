import { useSearchParams } from "react-router-dom";
import { FingerLakes } from "@/components/observatory/FingerLakes";

export default function FingerLakesPage() {
  const [params] = useSearchParams();
  const fromWorld = params.get("from") === "interactive-atlas";
  return <FingerLakes returnTo={fromWorld ? "/atlas/interactive?resume=1" : null} />;
}
