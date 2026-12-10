import { engine } from "/home/user/misterylabs/src/instruments/triad/sim/engine";
import { survey } from "/home/user/misterylabs/src/instruments/triad/sim/topology";
import { survey as surveyR1A } from "/tmp/claude-0/s/464313787232/scratchpad/r1a_src/topology";
import { survey as surveyBase } from "/tmp/claude-0/s/464313787232/scratchpad/baseline/topology";
import { spectroscopy } from "/home/user/misterylabs/src/instruments/triad/sim/qualify";
import { DEFAULT_BUREAU } from "/home/user/misterylabs/src/instruments/triad/sim/bureau";
for (let i=0;i<60;i++) engine.step(1/60);
const f=engine.formation(); const base={dipoles:engine.sources(),freqHz:f.freqHz,obsPhaseRad:0,axes:{origin:f.origin,e1:f.e1,e2:f.e2,n:f.n},radius:f.radius,probeM:null,speed:f.speed,orbitRate:f.orbitRate};
const time=(fn:()=>unknown,n=20)=>{fn();const t=performance.now();for(let i=0;i<n;i++)fn();return (performance.now()-t)/n;};
for (let rep=0;rep<2;rep++){
console.log(`run ${rep}: survey default — base 6c4909d ${time(()=>surveyBase({...base,settings:DEFAULT_BUREAU} as any)).toFixed(2)} ms · R1A ${time(()=>surveyR1A({...base,settings:DEFAULT_BUREAU} as any)).toFixed(2)} ms · R1B legacy ${time(()=>survey({...base,settings:DEFAULT_BUREAU} as any)).toFixed(2)} ms · R1B scaled verifier ${time(()=>survey({...base,settings:{...DEFAULT_BUREAU,nullVerifier:"scaled"}} as any)).toFixed(2)} ms`);
console.log(`  refine: R1A ${time(()=>surveyR1A({...base,settings:{...DEFAULT_BUREAU,nullDetail:"refine"}} as any)).toFixed(2)} · R1B legacy ${time(()=>survey({...base,settings:{...DEFAULT_BUREAU,nullDetail:"refine"}} as any)).toFixed(2)} · scaled ${time(()=>survey({...base,settings:{...DEFAULT_BUREAU,nullDetail:"refine",nullVerifier:"scaled"}} as any)).toFixed(2)} ms`);
}
for (const fz of [1e4,1e6,1e7,1e8,1e9]) { const ms=time(()=>spectroscopy(base.dipoles,fz,base.axes,base.radius,"aircraft"),5); const v=spectroscopy(base.dipoles,fz,base.axes,base.radius,"aircraft"); console.log(`spectroscopy ${fz.toExponential(0)} Hz: ${ms.toFixed(1)} ms · N ${v.ring.N} conv ${v.ring.converged} capped ${v.ring.capped}`); }
