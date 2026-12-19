import { CenotaphApp } from "@/instruments/liminal-grey/exhibit";

export default function LiminalGreyPage() {
  const base = import.meta.env.BASE_URL || "/";
  return <CenotaphApp exitHref={`${base}observatory`} />;
}
