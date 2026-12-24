import { useSearchParams } from "react-router-dom";
import { Instrument } from "@/components/observatory/Instrument";

export default function Apollo17Page() {
  const [params] = useSearchParams();
  const fromWorld = params.get("from") === "interactive-atlas";
  return <Instrument returnTo={fromWorld ? "/atlas/interactive?resume=1" : null} />;
}
