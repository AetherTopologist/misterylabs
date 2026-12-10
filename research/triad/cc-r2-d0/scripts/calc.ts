import { fieldAt, solveDipoleMoment, radiatedPower, C, MU0 } from "/home/user/misterylabs/src/instruments/triad/sim/fields.ts";
import { ringDipoles } from "/home/user/misterylabs/src/instruments/triad/sim/qualify.ts";
const EPS0=8.8541878128e-12, QE=1.602176634e-19, ME=9.1093837015e-31, KB=1.380649e-23, AMU=1.66053906660e-27;
const TAU=2*Math.PI, R=48;
const axes={origin:{x:0,y:0,z:0},e1:{x:1,y:0,z:0},e2:{x:0,y:1,z:0},n:{x:0,y:0,z:1}};
const mag=(f:any)=>Math.hypot(f.exR,f.exI,f.eyR,f.eyI,f.ezR,f.ezI);
console.log("## 1. Kernel |E| (peak phasor amplitude, V/m), reference-field normalization 100 V/m at 30 m, 3 sources normal, 0/120/240");
for (const f of [1e4,1e6,1e7,1e8,1e9]) {
  const p=solveDipoleMoment(100,f,30); const d=ringDipoles(axes,R,{pol:"normal",phasesDeg:[0,120,240]},p);
  const pts:[string,any][]=[["orbit centre",{x:0,y:0,z:0}],["ring 0.7R",{x:0.7*R*Math.cos(0.5),y:0.7*R*Math.sin(0.5),z:0}],["7 m from source 1 (halo edge, radial in)",{x:R-7,y:0,z:0}],["7 m above source 1",{x:R,y:0,z:7}],["30 m out from source 1",{x:R+30,y:0,z:0}],["500 m",{x:500,y:0,z:0}]];
  const per=radiatedPower(p,TAU*f);
  console.log(`f ${f.toExponential(0)}: p ${p.toExponential(3)} C·m, P_rad/source ${per.toExponential(3)} W, total ${(3*per).toExponential(3)} W`);
  for (const [nm,q] of pts){const F=fieldAt(d,q,f); console.log(`   ${nm}: |E| ${F.invalid?"invalid":mag(F).toExponential(3)}`);}
}
// default engine: vertical orient, bore frame; just report single-source dipole numbers
console.log("\n## 2. Drude sign check under exp(+jwt): solve m(jw+nu)v = -eE; J=-n e v; eps = 1 + J/(jw eps0 E)");
function drude(ne:number,w:number,nu:number){ // returns eps re, im via complex arithmetic
  // sigma = n e^2 /(m (nu + j w))
  const den={re:nu,im:w}; const s0=ne*QE*QE/ME; const d2=den.re*den.re+den.im*den.im;
  const sig={re:s0*den.re/d2, im:-s0*den.im/d2};
  // eps = 1 + sig/(j w eps0) = 1 - j sig/(w eps0)
  return {re:1+sig.im/(w*EPS0), im:-sig.re/(w*EPS0), sig};
}
function closed(ne:number,w:number,nu:number){const wp2=ne*QE*QE/(EPS0*ME); // 1 - wp2/(w(w - j nu))
  const a=w*w, b=-w*nu; const d=a*a+b*b; return {re:1-wp2*a/d, im:wp2*b/d};}
for (const [ne,f,nu] of [[1e14,1e8,0],[1e15,1e8,1e12],[1e12,1e6,1e5],[1e16,1e9,3e9]] as const){const w=TAU*f;const a=drude(ne,w,nu),b=closed(ne,w,nu);console.log(`ne ${ne} f ${f} nu ${nu}: derived ${a.re.toExponential(6)} ${a.im.toExponential(6)} | candidate ${b.re.toExponential(6)} ${b.im.toExponential(6)} | Im<=0 passive ${a.im<=0} | Re sigma ${a.sig.re.toExponential(3)} >=0`);}
console.log("\n## 3. Magnetized tensor: solve j m (w - j nu) v = q (E + v x B0), B0 = B z. Circular eigen-response.");
function tensor(ne:number,w:number,nu:number,B:number){ // electrons only. returns eps for e_+ = (x - j y)/sqrt2 and e_- = (x + j y)/sqrt2 under exp(+jwt)
  // in exp(+jwt), Re[(x - j y) e^{jwt}] = x cos wt + y sin wt : rotates +phi (counterclockwise about +z). call it LHS/RHS later
  const q=-QE, m=ME; const res:any={};
  for (const [lab,s] of [["(x - j y): rotates +phi about +z",-1],["(x + j y): rotates -phi about +z",1]] as const){
    // E = (1, s j, 0). v = (vx, vy). eqns: a vx - (q/m)B vy = (q/m)Ex ; a vy + (q/m)B vx = (q/m)Ey, a = j(w - j nu) = nu + j w
    const a={re:nu,im:w}; const Om=q*B/m;
    // for circular basis, vy = s j vx  =>  vx (a - Om s j) = (q/m)
    const den={re:a.re, im:a.im - Om*s}; const d=den.re**2+den.im**2;
    const vx={re:(q/m)*den.re/d, im:-(q/m)*den.im/d};
    const J={re:ne*q*vx.re, im:ne*q*vx.im}; // J/E (x comp, E_x = 1)
    res[lab]={re:1+J.im/(w*EPS0), im:-J.re/(w*EPS0)};
  }
  return res;
}
const B0=5e-5, wce=QE*B0/ME; console.log(`Earth-like B 50 uT: omega_ce ${wce.toExponential(3)} rad/s, f_ce ${(wce/TAU).toExponential(3)} Hz`);
for (const f of [1e6, wce/TAU, 1e8]) { const t=tensor(1e10,TAU*f,1e3,B0); console.log(`f ${f.toExponential(3)}:`, Object.entries(t).map(([k,v]:any)=>`${k} eps ${v.re.toExponential(3)} ${v.im.toExponential(3)}`).join(" || ")); }
console.log("\n## 4. Regime numbers");
const p0=101325, T0=288.15; const N0=p0/(KB*T0);
const atmo=[["sea level ISA",101325,288.15],["10.7 km ISA (FL350)",23842,218.81]] as const;
for (const [nm,p,T] of atmo){const N=p/(KB*T); const d=3.7e-10; const mfp=KB*T/(Math.SQRT2*Math.PI*d*d*p);
 const nuLo=5e9*(p/133.322)*(T0/T)*0.25, nuHi=5e9*(p/133.322)*(T0/T); // 5e9 p[torr] scaling, bracket x4
 const refr=77.6*(p/100)/T*1e-6; const cs=Math.sqrt(1.4*287.05*T);
 console.log(`${nm}: N ${N.toExponential(3)} m^-3, mfp ${mfp.toExponential(2)} m, nu_m bracket ${nuLo.toExponential(1)}–${nuHi.toExponential(1)} s^-1 (5e9 p_torr scaled to N), dry radio refractivity n-1 ${refr.toExponential(3)} (eps-1 ${(2*refr).toExponential(3)}), sound ${cs.toFixed(1)} m/s, Mach(137.6) ${(137.6/cs).toFixed(3)}`);
 for (const E of [100, 1e3, 3e6]) console.log(`   E peak ${E} V/m -> E_rms/N ${(E/Math.SQRT2/N/1e-21).toExponential(2)} Td`);
}
const wpOf=(ne:number)=>Math.sqrt(ne*QE*QE/(EPS0*ME));
const nc=(f:number)=>EPS0*ME*(TAU*f)**2/(QE*QE);
for (const f of [1e4,1e6,1e7,1e8,1e9]) console.log(`n_c(f=${f.toExponential(0)}) ${nc(f).toExponential(3)} m^-3`);
function k(epsRe:number,epsIm:number,w:number){ // sqrt with Im k <= 0 under exp(j(wt-kz))
  const r=Math.hypot(epsRe,epsIm), th=Math.atan2(epsIm,epsRe); let sr=Math.sqrt(r)*Math.cos(th/2), si=Math.sqrt(r)*Math.sin(th/2); if (si>0){sr=-sr;si=-si;} if(sr<0&&si===0) sr=-sr;
  return {beta:w/C*sr, alpha:-w/C*si};}
const cases:[string,number,number,number,number,number][]=[ // name, ne, Te eV, nu, f, epsBg
 ["vacuum",0,0,0,1e8,1],
 ["dry air sea level, no free e",0,0,0,1e8,1+5.4e-4],
 ["collisionless below n_c (ionosphere-like, 100 MHz)",1e12,0.1,0,1e8,1],
 ["collisionless above n_c (100 MHz)",1e15,0.1,0,1e8,1],
 ["collisional air ne=1e15, nu=1e12 (sea level, externally ionized)",1e15,0.03,1e12,1e8,1+5.4e-4],
 ["collisional air ne=1e17, nu=1e12",1e17,0.03,1e12,1e8,1+5.4e-4],
 ["collisional air ne=1e19, nu=1e12 (good conductor?)",1e19,1,1e12,1e8,1+5.4e-4],
 ["same at 10 kHz",1e19,1,1e12,1e4,1+5.4e-4],
];
console.log("\ncase | wp/w | nu/w | wp/nu | eps | beta, alpha (1/m) | field atten 1/alpha | power 1/(2alpha) | lambda_D (m) | N_D | Re sigma (S/m) | skin-depth formula delta | ratio |sigma|/(w eps0)");
for (const [nm,ne,Te,nu,f,eb] of cases){const w=TAU*f; const wp=wpOf(ne); const dd=ne>0?closed(ne,w,nu):{re:1,im:0}; const er=dd.re-1+eb, ei=dd.im; const kk=k(er,ei,w);
 const lD=ne>0&&Te>0?Math.sqrt(EPS0*Te*QE/(ne*QE*QE)):NaN; const ND=4/3*Math.PI*ne*lD**3; const sre=ne>0? EPS0*wp*wp*nu/(nu*nu+w*w):0; const sabs= ne>0? EPS0*wp*wp/Math.hypot(nu,w):0;
 const delta=sre>0?Math.sqrt(2/(w*MU0*sre)):NaN;
 console.log(`${nm} | ${(wp/w).toExponential(2)} | ${(nu/w).toExponential(2)} | ${nu>0?(wp/nu).toExponential(2):"∞"} | ${er.toExponential(4)} ${ei.toExponential(3)} | ${kk.beta.toExponential(3)} ${kk.alpha.toExponential(3)} | ${kk.alpha>0?(1/kk.alpha).toExponential(3):"∞"} | ${kk.alpha>0?(0.5/kk.alpha).toExponential(3):"∞"} | ${lD.toExponential(2)} | ${ND.toExponential(2)} | ${sre.toExponential(3)} | ${delta.toExponential(3)} | ${(sabs/(w*EPS0)).toExponential(2)}`);}
// absorbed power density at 100 V/m and 1e3 V/m peak for collisional ne=1e15
{const ne=1e15,nu=1e12,w=TAU*1e8; const wp=wpOf(ne); const sre=EPS0*wp*wp*nu/(nu*nu+w*w); for (const E of [100,1000]) console.log(`p_abs = 1/2 Re(sigma)|E|^2 at ne 1e15, nu 1e12, |E| ${E}: ${(0.5*sre*E*E).toExponential(3)} W/m^3`);}
// sustaining ne=1e15 against attachment nu_a ~ 1e8 s^-1 (order, literature needed), W = 33.97 eV
{const q=1e15*1e8; console.log(`source to hold ne 1e15 with nu_a 1e8 s^-1: q ${q.toExponential(2)} m^-3 s^-1, power ${(q*33.97*QE).toExponential(2)} W/m^3 (W=33.97 eV/pair)`);}
// ponderomotive pressure scale: collisionless F = -e^2/(4 m w^2) grad|E|^2 per electron; with |E|=1e3 V/m, L=1 m
{const w=TAU*1e8; const U=QE*QE*1e6/(4*ME*w*w); console.log(`ponderomotive potential at |E| 1e3 V/m, 100 MHz: ${(U/QE).toExponential(3)} eV per electron (vs kT 0.025 eV)`);}
// radiation pressure from P_rad: momentum flux
{const P=3*radiatedPower(solveDipoleMoment(100,1e8,30),TAU*1e8); console.log(`total P_rad 100 MHz ${P.toExponential(3)} W; max momentum rate P/c ${(P/C).toExponential(3)} N`);}
// magnetization
{const B=5e-5; const wce=QE*B/ME, wci=QE*B/(32*AMU); for (const [nm,nue,nui] of [["sea level",1e12,1e9],["10.7 km",3e11,3e8],["~100 km (not TRIAD)",1e5,1e3]] as const) console.log(`${nm}: Omega_e/nu_e ${(wce/nue).toExponential(2)}, Omega_i/nu_i ${(wci/nui).toExponential(2)} (O2+, nu_i order-of-magnitude)`);}
// Lorentz: v x B / E for plane wave = v/c
console.log(`v/c for 137.6 m/s: ${(137.6/C).toExponential(3)}; Minkowski correction ~ beta(eps-1) at eps-1 5.4e-4: ${(137.6/C*5.4e-4).toExponential(2)}`);
// phase error from neglecting air refractivity over 96 m at 100 MHz
console.log(`k(n-1)L for n-1 = 2.7e-4, L 96 m, 100 MHz: ${(TAU*1e8/C*2.7e-4*96).toExponential(3)} rad; at 1 GHz: ${(TAU*1e9/C*2.7e-4*96).toExponential(3)} rad`);
