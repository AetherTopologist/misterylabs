import { engine } from "/home/user/misterylabs/src/instruments/triad/sim/engine";
import { compareOrigins, motionDiagnostics } from "/home/user/misterylabs/src/instruments/triad/sim/qualify";
import { resolvedRingSpectrum, kernelSampler, suggestN, dominantHarmonics } from "/home/user/misterylabs/src/instruments/triad/sim/harmonics";
for (const steps of [0, 120, 600]) {
  for (let i=0;i<steps;i++) engine.step(1/60);
  const form=engine.formation(); const d=engine.sources();
  const axes={origin:form.origin,e1:form.e1,e2:form.e2,n:form.n};
  const t0=performance.now(); const c=compareOrigins(d,form.freqHz,axes,form.radius); const t1=performance.now();
  console.log(`after ${steps} steps (${(t1-t0).toFixed(0)} ms):`, c.text);
  const w=(q:any)=>`B ${Object.entries(q.B.weights).map(([k,v]:any)=>k+":"+v.toFixed(4)).join(" ")} | E ${Object.entries(q.E.weights).map(([k,v]:any)=>k+":"+v.toFixed(4)).join(" ")} ${q.disagreement?"(E/B disagree)":""}`;
  console.log("  aircraft q", w(c.aircraft.q), "static", c.aircraft.staticRel.toExponential(2));
  if (c.centroid) console.log("  centroid q", w(c.centroid.q), "static", c.centroid.staticRel.toExponential(2));
  const N=suggestN(form.freqHz,form.radius,0.7,1<<13); const s=resolvedRingSpectrum(kernelSampler(d,form.freqHz),axes,form.radius,{rho:0.7,z:0},N,7,d);
  console.log("  ring N",N,"conv",s.converged.B,"top",dominantHarmonics(s.B,5).map(l=>l.m+":"+l.fraction.toFixed(3)).join(" "));
}
console.log("params", JSON.stringify({f:engine.formation().freqHz,R:engine.formation().radius,orbitRate:engine.formation().orbitRate}));
const form=engine.formation(); console.log(motionDiagnostics(form.orbitRate, form.radius, 80, form.freqHz, 6148).text);
