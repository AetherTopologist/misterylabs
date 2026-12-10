import { symmetryReport } from "/home/user/misterylabs/src/instruments/triad/sim/symmetry.ts";
import { solveDipoleMoment, type Dipole } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const R=48,f=1e8,p=solveDipoleMoment(100,f,30),T=2*Math.PI/3;
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
function ring(o:string,ph:number[],opt:any={}):Dipole[]{return [0,1,2].map(k=>{const a=T*k+(k===2?(opt.bend??0):0);
 const u=o==="normal"?{x:0,y:0,z:1}:o==="radial"?{x:Math.cos(a),y:Math.sin(a),z:0}:{x:0,y:1,z:0};
 return {x:R*Math.cos(a),y:R*Math.sin(a),z:0,ux:u.x,uy:u.y,uz:u.z,pAmp:p*(opt.amp?.[k]??1)*(opt.scale??1),phase:ph[k],dark:!!opt.dark?.[k]}})}
const eq=[0,0,0],tri=[0,T,2*T],rev=[0,2*T,T];
const F:[string,Dipole[]][]=[["radial eq",ring("radial",eq)],["normal eq",ring("normal",eq)],["normal tri",ring("normal",tri)],["normal rev",ring("normal",rev)],
["inplane eq",ring("vertical",eq)],["inplane tri",ring("vertical",tri)],["bend10 tri",ring("normal",tri,{bend:10*Math.PI/180})],["amp1.5 tri",ring("normal",tri,{amp:[1,1.5,1]})],
["dark3 tri",ring("normal",tri,{dark:[0,0,1]})],["zero",ring("normal",tri,{dark:[1,1,1]})],["tiny tri",ring("normal",tri,{scale:1e-300})]];
for(const [nm,d] of F){const r=symmetryReport(d,f,0.3,axes,R);const g=(s:any)=>s.verdict.slice(0,6)+" "+(Number.isFinite(s.globalRel)?s.globalRel.toExponential(1):"NaN");
console.log(nm.padEnd(12),"q0",g(r.classes[0].b),"| q+",g(r.classes[1].b),"| q-",g(r.classes[2].b),"| cyc",g(r.cycleAverage),"| w",r.winding.w,"nz",r.classes[0].b.nearZero,"ex",r.classes[0].b.excluded);}
