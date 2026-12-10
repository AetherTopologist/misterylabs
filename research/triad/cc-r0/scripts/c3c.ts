import { sampleEB } from "/home/user/misterylabs/src/instruments/triad/sim/topology.ts";
import { solveDipoleMoment, type Dipole } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const R=48,f=1e8,p=solveDipoleMoment(100,f,30);
const T=2*Math.PI/3;
const d:Dipole[]=[0,1,2].map(k=>{const a=T*k;return {x:R*Math.cos(a),y:R*Math.sin(a),z:0,ux:0,uy:0,uz:1,pAmp:p,phase:T*k,dark:false}});
const m=(v:any)=>Math.hypot(v.x,v.y,v.z);
let accS=0,accST=0,n=0;
for (const r of [0.35*R,0.7*R]) for (let i=0;i<8;i++){const a=i*Math.PI/4+0.1;const obs=0.3;
 const b0=m(sampleEB(d,{x:r*Math.cos(a),y:r*Math.sin(a),z:0},f,obs).B);
 const q={x:r*Math.cos(a+T),y:r*Math.sin(a+T),z:0};
 const bS=m(sampleEB(d,q,f,obs).B);
 const bP=m(sampleEB(d,q,f,obs-T).B), bM=m(sampleEB(d,q,f,obs+T).B);
 accS+=Math.abs(b0-bS)/Math.max(b0,bS); accST+=Math.min(Math.abs(b0-bP)/Math.max(b0,bP),Math.abs(b0-bM)/Math.max(b0,bM)); n++;}
console.log("static C3",(accS/n*100).toFixed(2)+"%","spacetime C3 (rotate+phase shift T/3)",(accST/n*100).toExponential(2)+"%");
