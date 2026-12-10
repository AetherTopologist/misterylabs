import { symmetryReport, DEFAULT_PLAN } from "/home/user/misterylabs/src/instruments/triad/sim/symmetry.ts";
import { searchNulls, scaleReadout } from "/home/user/misterylabs/src/instruments/triad/sim/topology.ts";
import { solveDipoleMoment, type Dipole } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const R=48,f=1e8,p=solveDipoleMoment(100,f,30),T=2*Math.PI/3;
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
function ring(o:string,ph:number[],bend=0):Dipole[]{return [0,1,2].map(k=>{const a=T*k+(k===2?bend:0);
 const u=o==="normal"?{x:0,y:0,z:1}:{x:Math.cos(a),y:Math.sin(a),z:0};
 return {x:R*Math.cos(a),y:R*Math.sin(a),z:0,ux:u.x,uy:u.y,uz:u.z,pAmp:p,phase:ph[k],dark:false}})}
for (const [nm,ph] of [["eq",[0,0,0]],["tri",[0,T,2*T]]] as const){ const d=ring("normal",ph as any);
 for (const kind of ["instantaneous","amplitude"] as const){const r=searchNulls(d,f,0.3,axes,R,"light",kind);
  console.log(nm,kind,r.nulls.map(h=>`${h.klass} |p|=${Math.hypot(h.p.x,h.p.y,h.p.z).toFixed(1)} amp=${h.ampRatio.toExponential(1)}`).join("; ")||"none");}}
for (const bend of [0.1,1,10]) for (const M of [6,12,24,48]) {const r=symmetryReport(ring("normal",[0,T,2*T],bend*Math.PI/180),f,0,axes,R,{...DEFAULT_PLAN,angles:M});
 console.log("bend",bend,"M",M,"q+1 global",r.classes[1].b.globalRel.toExponential(3),"pointMax",r.classes[1].b.pointMax.toExponential(2));}
for (const a0 of [0,0.13]) for (const M of [8,12]) {const r=symmetryReport(ring("radial",[0,0,0]),f,0,axes,R,{...DEFAULT_PLAN,angles:M,angle0:a0});console.log("radial a0",a0,"M",M,r.classes[0].b.verdict,"nz",r.classes[0].b.nearZero,"valid",r.classes[0].b.valid);}
const s=scaleReadout(ring("normal",[0,0,0]),1e8,axes.origin,48,1.2);console.log(s.lambdaM,s.sideOverLambda,s.diameterOverLambda,s.kR,s.fraunhoferM,s.text);
