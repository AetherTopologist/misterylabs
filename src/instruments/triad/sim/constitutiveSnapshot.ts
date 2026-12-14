/**
 * CC-R2-C4 read-only export of a solved constitutive-region snapshot (its qualification status is recorded, not implied),
 * schema "triad.constitutive-region/0.2" (CC-SEAL-R1: 0.1 → 0.2 because the status value "QUALIFIED" became "CANDIDATE DOMAIN")
 * (design: research/triad/cc-r2-c3/designs/xprimeray-contract.md). The xPRIMEray repository is not modified.
 *
 * RULES ENFORCED HERE
 *  - ε is recorded ONLY in the band where it was used (an RF band around the solve frequency). epsAt() returns null
 *    outside every band: an RF permittivity is never extrapolated, and never offered as an optical index.
 *  - The phasor convention (e^{+jωt}, passive Im ε ≤ 0) is part of the record.
 *  - snapshotId = SHA-256 of the canonical JSON of the record without its snapshotId (any change → a new id).
 *  - Refused or unsolved results cannot be exported.
 */
import type { FrResult } from "./finiteRegionView";

export const SNAPSHOT_SCHEMA = "triad.constitutive-region/0.2";

export type ConstitutiveSnapshot = {
  schema: typeof SNAPSHOT_SCHEMA;
  snapshotId: string;
  provenance: { producer: "misterylabs/triad"; module: string; kind: "prescribed"; commit: string; createdUtc: string; sources: string[] };
  frame: { name: "solver-world"; origin: [number, number, number]; axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; handedness: "right" };
  units: { length: "m"; time: "s"; frequency: "Hz" };
  phasorConvention: "exp(+j omega t), peak; passive Im(eps) <= 0";
  geometry: { kind: "voxel"; declaredShape: unknown; voxel: { d: number; cells: number; centres: number[] } };
  constitutive: { isotropic: true; bands: { fMinHz: number; fMaxHz: number; epsR: [number, number]; muR: [1, 0]; status: "prescribed reference" }[] };
  resolution: { cellM: number; cellsAcross: number; absMkd: number };
  validity: {
    bandOnly: true;
    qualification: string;
    qualificationNotes: string[];
    geometricOptics: { valid: boolean; reason: string };
  };
};

/* ---------------------------------------------------------------------------- SHA-256 (FIPS 180-4), pure */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
export function sha256Hex(text: string): string {
  const msg = new TextEncoder().encode(text);
  const len = msg.length;
  const padLen = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(padLen);
  buf.set(msg);
  buf[len] = 0x80;
  const bits = len * 8;
  const dv = new DataView(buf.buffer);
  dv.setUint32(padLen - 4, bits >>> 0);
  dv.setUint32(padLen - 8, Math.floor(bits / 2 ** 32));
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padLen; off += 64) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(off + 4 * t);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const mj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return Array.from(H, (x) => x.toString(16).padStart(8, "0")).join("");
}

/** Canonical JSON: object keys sorted recursively; numbers as JSON numbers. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
}

/** Build a snapshot from a solved finite-region result. `commit` and `createdUtc` are supplied by the caller. */
export function buildSnapshot(r: FrResult, meta: { commit: string; createdUtc: string; bandFraction?: number }): ConstitutiveSnapshot {
  if (!r.ok || r.N === 0) throw new Error("only a solved finite-region result (modes B–D) can be exported");
  const f = (r.k0 * 299792458) / (2 * Math.PI);
  const bf = meta.bandFraction ?? 0.01;
  const absM = Math.sqrt(Math.hypot(r.spec.epsRe, r.spec.epsIm));
  // region extent from the voxel centres
  let ext = 0;
  const c = [0, 0, 0];
  for (let j = 0; j < r.N; j++) for (let a = 0; a < 3; a++) c[a] += r.cells.pos[3 * j + a] / r.N;
  for (let j = 0; j < r.N; j++) ext = Math.max(ext, 2 * Math.hypot(r.cells.pos[3 * j] - c[0], r.cells.pos[3 * j + 1] - c[1], r.cells.pos[3 * j + 2] - c[2]));
  const lambdaMat = (2 * Math.PI) / (r.k0 * absM);
  const go = ext / lambdaMat;
  const body: Omit<ConstitutiveSnapshot, "snapshotId"> = {
    schema: SNAPSHOT_SCHEMA,
    provenance: { producer: "misterylabs/triad", module: "finiteRegionView.ts / volumeIntegral.ts", kind: "prescribed", commit: meta.commit, createdUtc: meta.createdUtc, sources: ["user-prescribed permittivity; no catalogued material"] },
    frame: { name: "solver-world", origin: [0, 0, 0], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], handedness: "right" },
    units: { length: "m", time: "s", frequency: "Hz" },
    phasorConvention: "exp(+j omega t), peak; passive Im(eps) <= 0",
    geometry: { kind: "voxel", declaredShape: r.spec.shape, voxel: { d: r.d, cells: r.N, centres: Array.from(r.cells.pos, (v) => Number(v.toPrecision(12))) } },
    constitutive: { isotropic: true, bands: [{ fMinHz: f * (1 - bf), fMaxHz: f * (1 + bf), epsR: [r.spec.epsRe, r.spec.epsIm], muR: [1, 0], status: "prescribed reference" }] },
    resolution: { cellM: r.d, cellsAcross: r.spec.nAcross, absMkd: absM * r.k0 * r.d },
    validity: {
      bandOnly: true,
      qualification: r.qualification.status,
      qualificationNotes: r.qualification.lines,
      geometricOptics: go > 30 ? { valid: true, reason: `region ≈ ${go.toFixed(0)} material wavelengths (also requires slowly varying n)` } : { valid: false, reason: `region ≈ ${go.toFixed(2)} material wavelengths: geometric optics is NOT valid; use a wave solution` },
    },
  };
  return { ...body, snapshotId: sha256Hex(canonicalJson(body)) };
}

/** Validate a snapshot object; returns a list of problems (empty = valid). */
export function validateSnapshot(s: unknown): string[] {
  const p: string[] = [];
  const o = s as Partial<ConstitutiveSnapshot> & Record<string, unknown>;
  if (!o || typeof o !== "object") return ["not an object"];
  if (o.schema !== SNAPSHOT_SCHEMA) p.push(`schema must be ${SNAPSHOT_SCHEMA}`);
  if (!o.units || o.units.length !== "m" || o.units.time !== "s" || o.units.frequency !== "Hz") p.push("units must be m, s, Hz");
  if (o.phasorConvention !== "exp(+j omega t), peak; passive Im(eps) <= 0") p.push("phasor convention missing or different");
  if (!o.provenance || !o.provenance.commit || !o.provenance.createdUtc) p.push("provenance (commit, createdUtc) required");
  if (!o.frame || o.frame.handedness !== "right") p.push("right-handed frame required");
  const bands = o.constitutive?.bands;
  if (!Array.isArray(bands) || bands.length === 0) p.push("at least one frequency band required");
  else
    for (const b of bands) {
      if (!(b.fMinHz > 0 && b.fMaxHz >= b.fMinHz)) p.push("band limits invalid");
      if (!Array.isArray(b.epsR) || b.epsR.length !== 2 || !(b.epsR[1] <= 0)) p.push("ε must be [re, im] with im ≤ 0 (passive, e^{+jωt})");
      if (b.fMaxHz > 3e11) p.push("bands above 300 GHz are not produced by this pipeline (no optical data)");
    }
  if (!o.geometry || o.geometry.kind !== "voxel" || !(o.geometry.voxel?.d > 0) || o.geometry.voxel.centres.length !== 3 * o.geometry.voxel.cells) p.push("voxel geometry inconsistent");
  if (!o.resolution || !(o.resolution.cellM > 0)) p.push("resolution required");
  if (!o.validity || o.validity.bandOnly !== true || !o.validity.qualification) p.push("validity (bandOnly, qualification) required");
  if (o.validity?.qualification === "REFUSED") p.push("refused results cannot be exported");
  if (typeof o.snapshotId !== "string" || !/^[0-9a-f]{64}$/.test(o.snapshotId)) p.push("snapshotId must be a SHA-256 hex digest");
  else {
    const { snapshotId, ...body } = o as ConstitutiveSnapshot;
    if (sha256Hex(canonicalJson(body)) !== snapshotId) p.push("snapshotId does not match the content");
  }
  return p;
}

/** ε at frequency f, or null outside every recorded band (never extrapolated; never an optical index). */
export function epsAt(s: ConstitutiveSnapshot, fHz: number): [number, number] | null {
  for (const b of s.constitutive.bands) if (fHz >= b.fMinHz && fHz <= b.fMaxHz) return b.epsR;
  return null;
}
