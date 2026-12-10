import { searchNulls } from "/home/user/misterylabs/src/instruments/triad/sim/topology.ts";
import { solveDipoleMoment, type Dipole } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const R=48,f=1e8,p=solveDipoleMoment(100,f,30),T=2*Math.PI/3;
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
const d:Dipole[]=[0,1,2].map(k=>({x:R*Math.cos(T*k),y:R*Math.sin(T*k),z:0,ux:0,uy:0,uz:1,pAmp:p,phase:0,dark:false}));
for (const det of ["light","refine"] as const){const r=searchNulls(d,f,0.3,axes,R,det,"amplitude");console.log(det,r.nulls.map(h=>h.klass+" "+h.ratio.toExponential(1)+" "+h.note).join("\n"));}
