import { searchNulls as r1a } from "/home/user/misterylabs/src/instruments/triad/sim/zz_r1a_topology.ts";
import { searchNulls as cur } from "/home/user/misterylabs/src/instruments/triad/sim/topology.ts";
import { solveDipoleMoment, type Dipole } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const R=48,T=2*Math.PI/3;
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
function ring(o:string,ph:number[],f:number,opt:any={}):Dipole[]{const p=solveDipoleMoment(100,f,30);return [0,1,2].map(k=>{const a=T*k+(k===2?(opt.bend??0)*Math.PI/180:0);
 const u=o==="normal"?{x:0,y:0,z:1}:o==="radial"?{x:Math.cos(a),y:Math.sin(a),z:0}:{x:0,y:1,z:0};
 return {x:R*Math.cos(a),y:R*Math.sin(a),z:0,ux:u.x,uy:u.y,uz:u.z,pAmp:p,phase:ph[k],dark:false}})}
const eq=[0,0,0],tri=[0,T,2*T];
const fx:[string,Dipole[],number][]=[["normal eq 100MHz",ring("normal",eq,1e8),1e8],["normal tri 100MHz",ring("normal",tri,1e8),1e8],["inplane eq 100MHz",ring("v",eq,1e8),1e8],["radial tri 100MHz",ring("radial",tri,1e8),1e8],["normal eq 1MHz",ring("normal",eq,1e6),1e6],["normal tri 1MHz",ring("normal",tri,1e6),1e6],["normal tri bend10 100MHz",ring("normal",tri,1e8,{bend:10}),1e8]];
let identical=true;
const sum=(h:any[])=>h.map(x=>`${x.label??x.kind}|r=${x.ampRatio!=null?x.ampRatio.toExponential(1):(x.ratio??0).toExponential?.(1)}|${x.persistent?"P":"-"}`).join("; ")||"none";
for(const [nm,d,f] of fx) for(const kind of ["instantaneous","amplitude"] as const) for (const det of ["light","refine"] as const){
  const t0=performance.now();const a=r1a(d,f,0,axes,R,det,kind);const t1=performance.now();
  const b=cur(d,f,0,axes,R,det,kind,"legacy");const t2=performance.now();
  const c=cur(d,f,0,axes,R,det,kind,"scaled");const t3=performance.now();
  const strip=(o:any)=>JSON.stringify({note:o.note,n:o.nulls.map(({verifier,nudgeM,...r}:any)=>r)});
  const same=strip(a)===strip(b); if(!same) identical=false;
  console.log(`${nm} | ${kind} | ${det} | legacy==R1A ${same} | R1A ${a.nulls.length} (${(t1-t0).toFixed(0)}ms) | scaled ${c.nulls.length} (${(t3-t2).toFixed(0)}ms)`);
  console.log("   legacy: "+b.nulls.map((x:any)=>`${x.label} ratio=${x.ratio?.toExponential?.(1)} amp=${x.ampRatio?.toExponential?.(1)}`).join(" ; "));
  console.log("   scaled: "+c.nulls.map((x:any)=>`${x.label} ratio=${x.ratio?.toExponential?.(1)} amp=${x.ampRatio?.toExponential?.(1)} nudge=${x.nudgeM?.toExponential?.(1)}`).join(" ; "));
}
console.log("ALL LEGACY IDENTICAL TO R1A:",identical);
