import { engine } from "/home/user/misterylabs/src/instruments/triad/sim/engine";
import { survey } from "/home/user/misterylabs/src/instruments/triad/sim/topology";
import { survey as surveyOld } from "/tmp/claude-0/s/464313787232/scratchpad/baseline/topology";
import { DEFAULT_BUREAU } from "/home/user/misterylabs/src/instruments/triad/sim/bureau";
for (let i=0;i<60;i++) engine.step(1/60);
const f=engine.formation(); const inp={dipoles:engine.sources(),freqHz:f.freqHz,obsPhaseRad:0,axes:{origin:f.origin,e1:f.e1,e2:f.e2,n:f.n},radius:f.radius,settings:DEFAULT_BUREAU,probeM:null,speed:f.speed,orbitRate:f.orbitRate};
for (const [nm,fn] of [["before",surveyOld],["after",survey]] as const){ fn(inp as any); const t=performance.now(); for(let i=0;i<10;i++) fn(inp as any); console.log(nm,((performance.now()-t)/10).toFixed(1),"ms/survey");}
