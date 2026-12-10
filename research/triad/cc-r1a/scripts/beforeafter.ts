import { symmetryScore as before } from "./baseline/topology.ts";
import { symmetryScore as after } from "/home/user/misterylabs/src/instruments/triad/sim/topology.ts";
import { symmetryReport } from "/home/user/misterylabs/src/instruments/triad/sim/symmetry.ts";
import { solveDipoleMoment, type Dipole } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const R=48,f=1e8,p=solveDipoleMoment(100,f,30),T=2*Math.PI/3;
// R0 probe axes: orbit normal +z, e1=x, e2=y (right-handed). Sources at azimuth 120°k about +z.
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
function ring(o:string,ph:number[],opt:any={}):Dipole[]{return [0,1,2].map(k=>{const a=T*k+(k===2?(opt.bend??0)*Math.PI/180:0);
 const u=o==="normal"?{x:0,y:0,z:1}:o==="radial"?{x:Math.cos(a),y:Math.sin(a),z:0}:{x:0,y:1,z:0};
 return {x:R*Math.cos(a),y:R*Math.sin(a),z:0,ux:u.x,uy:u.y,uz:u.z,pAmp:p*(opt.amp?.[k]??1)*(opt.scale??1),phase:ph[k],dark:!!opt.dark?.[k]}})}
const eq=[0,0,0],tri=[0,T,2*T],rev=[0,2*T,T];
const F:[string,Dipole[]][]=[["inplane(world-vert) eq",ring("v",eq)],["inplane(world-vert) tri",ring("v",tri)],["normal eq",ring("normal",eq)],["normal tri",ring("normal",tri)],["normal rev",ring("normal",rev)],["radial eq",ring("radial",eq)],["radial tri",ring("radial",tri)],
["normal tri bend 1°",ring("normal",tri,{bend:1})],["normal tri bend 10°",ring("normal",tri,{bend:10})],["normal tri amp N2×1.5",ring("normal",tri,{amp:[1,1.5,1]})],["normal tri N3 dark",ring("normal",tri,{dark:[0,0,1]})],["all dark (zero field)",ring("normal",tri,{dark:[1,1,1]})],["normal tri ×1e-300 (underflow)",ring("normal",tri,{scale:1e-300})]];
const pct=(x:number)=>Number.isFinite(x)?(x*100).toFixed(2)+"%":"NaN";
const g=(s:any)=>Number.isFinite(s.globalRel)?s.globalRel.toExponential(1):"—";
console.log("| fixture | legacy static, before (obs 0 / 0.7) | legacy static, after (obs 0 / 0.7) | q=0 | q=+1 | q=−1 | ⟨|B|²⟩ | best q | w | valid/near-zero/excluded |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
for(const [nm,d] of F){const b0=before(d,f,0,axes,R).residual,b7=before(d,f,0.7,axes,R).residual,a0=after(d,f,0,axes,R).residual,a7=after(d,f,0.7,axes,R).residual;
 const r=symmetryReport(d,f,0,axes,R);const c=r.classes;
 console.log(`| ${nm} | ${pct(b0)} / ${pct(b7)} | ${pct(a0)} / ${pct(a7)} | ${g(c[0].b)} | ${g(c[1].b)} | ${g(c[2].b)} | ${g(r.cycleAverage)} | ${r.bestQ??"—"} | ${Number.isFinite(r.winding.w)?r.winding.w:"—"} | ${c[0].b.valid}/${c[0].b.nearZero}/${c[0].b.excluded} |`);}
