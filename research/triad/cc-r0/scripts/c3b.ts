import { sampleEB } from "/home/user/misterylabs/src/instruments/triad/sim/topology.ts";
import { solveDipoleMoment, type Dipole } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const R=48,f=1e8,p=solveDipoleMoment(100,f,30);
const d:Dipole[]=[0,1,2].map(k=>{const a=2*Math.PI*k/3;return {x:R*Math.cos(a),y:R*Math.sin(a),z:0,ux:Math.cos(a),uy:Math.sin(a),uz:0,pAmp:p,phase:0,dark:false}});
const m=(v:any)=>Math.hypot(v.x,v.y,v.z);
for (const r of [0.35*R,0.7*R]) for (let i=0;i<4;i++){const a=i*Math.PI/4;
 const vals=[0,1,2].map(k=>{const b=a+2*Math.PI*k/3;return m(sampleEB(d,{x:r*Math.cos(b),y:r*Math.sin(b),z:0},f,0).B)});
 console.log(r.toFixed(1),a.toFixed(2),vals.map(v=>v.toExponential(4)).join(" "));}
