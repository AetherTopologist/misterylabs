import { qDecompose, resolvedRingSpectrum, frameOf, dominantHarmonics, ringSpectrum, type Sampler, type Axes, type CV } from "/home/user/misterylabs/src/instruments/triad/sim/harmonics.ts";
const axes:Axes={origin:{x:1,y:-2,z:3},e1:{x:1,y:0,z:0},e2:{x:0,y:0,z:1},n:{x:0,y:1,z:0}}; // left-handed caller axes
const f=frameOf(axes);
function synthetic(modes:{m:number,c:"rho"|"phi"|"z",re:number,im:number}[], cart=false):Sampler{ return (p)=>{
 const r={x:p.x-f.o.x,y:p.y-f.o.y,z:p.z-f.o.z}; const z=r.x*f.n.x+r.y*f.n.y+r.z*f.n.z;
 const a=r.x*f.u1.x+r.y*f.u1.y+r.z*f.u1.z, b=r.x*f.u2.x+r.y*f.u2.y+r.z*f.u2.z; const phi=Math.atan2(b,a), rho=Math.hypot(a,b);
 const rh={x:Math.cos(phi)*f.u1.x+Math.sin(phi)*f.u2.x,y:Math.cos(phi)*f.u1.y+Math.sin(phi)*f.u2.y,z:Math.cos(phi)*f.u1.z+Math.sin(phi)*f.u2.z};
 const ph={x:-Math.sin(phi)*f.u1.x+Math.cos(phi)*f.u2.x,y:-Math.sin(phi)*f.u1.y+Math.cos(phi)*f.u2.y,z:-Math.sin(phi)*f.u1.z+Math.cos(phi)*f.u2.z};
 const v:CV={xr:0,xi:0,yr:0,yi:0,zr:0,zi:0};
 for(const md of modes){const amp=(rho/10)**Math.abs(md.m)*Math.exp(-z*z/400);const cr=Math.cos(md.m*phi),ci=Math.sin(md.m*phi);const re=amp*(md.re*cr-md.im*ci),im=amp*(md.re*ci+md.im*cr);
  const u= cart? (md.c==="rho"?f.u1:md.c==="phi"?f.u2:f.n) : (md.c==="rho"?rh:md.c==="phi"?ph:f.n);
  v.xr+=re*u.x;v.xi+=im*u.x;v.yr+=re*u.y;v.yi+=im*u.y;v.zr+=re*u.z;v.zi+=im*u.z;}
 return {E:v,B:v};};}
for (const [nm,s] of [["m=+1 phi",synthetic([{m:1,c:"phi",re:1,im:0}])],["m=-2 z",synthetic([{m:-2,c:"z",re:0,im:2}])],["mix 0,+1,-1(m=2)",synthetic([{m:0,c:"z",re:1,im:0},{m:1,c:"rho",re:1,im:1},{m:2,c:"phi",re:0.5,im:0}])],["cartesian m=0 x",synthetic([{m:0,c:"rho",re:1,im:0}],true)]] as const){
 const d=qDecompose(s,axes,20,null);const r=resolvedRingSpectrum(s,axes,20,{rho:0.7,z:0},64,0,null);
 console.log(nm,"| proj",JSON.stringify(d.B.weights),"rec",d.B.reconstruction.toExponential(1),"idem",d.B.idempotence.toExponential(1),"orth",d.B.orthogonality.toExponential(1),"| ring class",JSON.stringify(r.classPower.B),"conv",r.converged.B,"off",r.fine.offSample.B.toExponential(1),"| top",dominantHarmonics(r.B).map(l=>l.m+":"+l.fraction.toFixed(3)).join(" "));}
