import { sweepRow, SWEEP_FREQS, threeClocks, motionDiagnostics, momentFor } from "/home/user/misterylabs/src/instruments/triad/sim/qualify.ts";
import { radiatedPower } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
console.log("power check", radiatedPower(momentFor(1e6,"power"),2*Math.PI*1e6), radiatedPower(momentFor(1e8,"moment"),2*Math.PI*1e8));
const t0=performance.now();
for (const fx of [{pol:"normal",phasesDeg:[0,120,240]}] as const) {
 console.log("== fixture", JSON.stringify(fx));
 for (const f of SWEEP_FREQS){ const r=sweepRow(axes,48,fx as any,f,"reference-field");
  console.log(f.toExponential(0),"kR",r.kR.toFixed(3),"N",r.ringN,"conv",r.converged,"qB",JSON.stringify(Object.fromEntries(Object.entries(r.q.B.weights).map(([k,v])=>[k,+v.toFixed(4)]))),"qE",JSON.stringify(Object.fromEntries(Object.entries(r.q.E.weights).map(([k,v])=>[k,+v.toFixed(4)]))),"m95B",r.m95B,"m95E",r.m95E,"dom",r.dominantB.map(d=>d.m+":"+d.fraction.toFixed(3)).join(" "),"sym",r.symmetryBest.toExponential(1),"q",r.bestQ,"off",r.offSampleB.toExponential(1),"edge",r.edgeB.toExponential(1));}
}
console.log("sweep ms", (performance.now()-t0).toFixed(0));
for (const mode of ["moment","reference-field","power"] as const){const r=sweepRow(axes,48,{pol:"inplane",phasesDeg:[0,120,240]},1e7,mode);console.log(mode,r.pAmp.toExponential(3),JSON.stringify(r.q.B.weights),r.dominantB.map(d=>d.m+":"+d.fraction.toFixed(6)).join(" "),"peakB",r.peakB.toExponential(3));}
const res=threeClocks(axes,48,1e8,1.2,0.5,[{label:"stationary w+",orbitSense:0,winding:1},{label:"stationary w-",orbitSense:0,winding:-1},{label:"Ω+ w+",orbitSense:1,winding:1},{label:"Ω- w+",orbitSense:-1,winding:1},{label:"Ω+ w-",orbitSense:1,winding:-1},{label:"Ω- w-",orbitSense:-1,winding:-1}]);
for(const r of res) console.log(r.text);
console.log(motionDiagnostics(1.2,48,80,1e8,6148).text);
