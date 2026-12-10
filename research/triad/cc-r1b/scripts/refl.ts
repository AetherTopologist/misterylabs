import { reflectionTest, sourceMirrors, ringDipoles, mirrorDipoles, reflectedSampler, compareOrigins, momentFor } from "/home/user/misterylabs/src/instruments/triad/sim/qualify.ts";
import { kernelSampler, qDecompose, frameOf } from "/home/user/misterylabs/src/instruments/triad/sim/harmonics.ts";
const R=48, f=1e8;
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
const pts:any[]=[]; for(let i=0;i<40;i++){const a=i*0.61,r=12+i*0.9; pts.push({x:r*Math.cos(a),y:r*Math.sin(a),z:-10+i*0.5});}
// 1 analytic single z dipole at origin, mirror x
const single=[{x:0,y:0,z:0,ux:0,uy:0,uz:1,pAmp:1e-6,phase:0.3,dark:false}];
const S=kernelSampler(single as any,f);
for(const [lbl,s] of [["σ ⟂ x̂ (contains ẑ)",{x:1,y:0,z:0}],["σ ⟂ ẑ (orbit plane)",{x:0,y:0,z:1}]] as const) console.log("single z-dipole",lbl,reflectionTest(S,{o:{x:0,y:0,z:0},s},pts,lbl).verdict);
// single x dipole mirror ⟂ x : dipole flips → antisymmetric. Compare with mirrored-dipole config
const sx=[{x:0,y:0,z:0,ux:1,uy:0,uz:0,pAmp:1e-6,phase:0,dark:false}];
const m={o:{x:0,y:0,z:0},s:{x:1,y:0,z:0}};
function cmp(a:any,b:any){let n=0,dE=0,dB=0,nB=0;for(const p of pts){const x=a(p),y=b(p);if(!x||!y)continue;const q=(u:any,v:any)=>(u.xr-v.xr)**2+(u.xi-v.xi)**2+(u.yr-v.yr)**2+(u.yi-v.yi)**2+(u.zr-v.zr)**2+(u.zi-v.zi)**2;const z={xr:0,xi:0,yr:0,yi:0,zr:0,zi:0};n+=q(x.E,z);nB+=q(x.B,z);dE+=q(x.E,y.E);dB+=q(x.B,y.B);}return [Math.sqrt(dE/n),Math.sqrt(dB/nB)];}
const mx=mirrorDipoles(sx as any,m);
console.log("x-dipole: reflected field (axial) vs field of mirrored source E,B:",cmp(reflectedSampler(kernelSampler(sx as any,f),m,true),kernelSampler(mx,f)).map(v=>v.toExponential(1)).join(" "),"| polar rule:",cmp(reflectedSampler(kernelSampler(sx as any,f),m,false),kernelSampler(mx,f)).map(v=>v.toExponential(1)).join(" "));
// rings
for(const [nm,ph] of [["normal eq",[0,0,0]],["normal tri",[0,120,240]]] as const){
  const d=ringDipoles(axes,R,{pol:"normal",phasesDeg:[...ph]},momentFor(f,"reference-field"));
  for(const {label,mirror} of sourceMirrors(d,axes)) console.log(nm,label,reflectionTest(kernelSampler(d,f),mirror,pts,label).verdict);
  const mir=sourceMirrors(d,axes)[0].mirror;
  const md=mirrorDipoles(d,mir);
  const q0=qDecompose(kernelSampler(d,f),axes,R,d), q1=qDecompose(reflectedSampler(kernelSampler(d,f),mir),axes,R,md), q2=qDecompose(kernelSampler(md,f),axes,R,md);
  console.log(" q weights B orig",JSON.stringify(q0.B.weights)," reflected-field",JSON.stringify(q1.B.weights)," mirrored-sources",JSON.stringify(q2.B.weights));
  console.log(" reflected field vs mirrored-source field",cmp(reflectedSampler(kernelSampler(d,f),mir),kernelSampler(md,f)).map(v=>v.toExponential(1)).join(" "));
}
