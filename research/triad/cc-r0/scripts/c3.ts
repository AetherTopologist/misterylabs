import { symmetryScore } from "/home/user/misterylabs/src/instruments/triad/sim/topology.ts";
import { solveDipoleMoment, type Dipole } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
const R=48, f=1e8, p=solveDipoleMoment(100,f,30);
// orbit plane: normal z (bore/nose), e1=x, e2=y (y = world up)
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
function make(orient:"vertical"|"normal"|"radial", phases:number[]):Dipole[]{
  return [0,1,2].map(k=>{const a=2*Math.PI*k/3; const x=R*Math.cos(a), y=R*Math.sin(a);
    let u= orient==="vertical"?{x:0,y:1,z:0}: orient==="normal"?{x:0,y:0,z:1}:{x:Math.cos(a),y:Math.sin(a),z:0};
    return {x,y,z:0,ux:u.x,uy:u.y,uz:u.z,pAmp:p,phase:phases[k],dark:false};});
}
const tri=[0,2*Math.PI/3,4*Math.PI/3], eq=[0,0,0];
for (const o of ["vertical","normal","radial"] as const) for (const [nm,ph] of [["equal",eq],["triad",tri]] as const) for (const obs of [0,0.7]) {
  const s=symmetryScore(make(o,ph as number[]),f,obs,axes,R); console.log(o,nm,"obs",obs,"C3 residual",(s.residual*100).toFixed(2)+"%");
}
console.log("lambda m", 299792458/f, "triangle side m", R*Math.sqrt(3));
