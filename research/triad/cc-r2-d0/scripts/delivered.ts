import { engine } from "/home/user/misterylabs/src/instruments/triad/sim/engine";
import { solveDipoleMoment, fieldAt } from "/home/user/misterylabs/src/instruments/triad/sim/fields";
for (let i=0;i<120;i++) engine.step(1/60);
const d=engine.sources(); const p=engine.params; const cmd=solveDipoleMoment(p.eRef,p.freqHz,p.rRef);
console.log("commanded p",cmd.toExponential(4),"delivered pAmp",d.map(x=>x.pAmp.toExponential(4)).join(" "),"ratio",(d[0].pAmp/cmd).toFixed(4), "dark", d.map(x=>x.dark).join(","));
const s:any=(engine as any).snapshot?.() ?? null;
console.log(Object.keys(engine).join(" "));
