import * as THREE from "three";

/**
 * The Court of Perception, east of Hollow Genius.
 * Not an exhibit id. The Cenotaph quartet stays at the north X-trinsic station.
 * The Holy Grail plinth is reserved. It is not an attraction.
 */

export const COURT = { x: -185, y: 0, z: 26, block: 2.4, reach: 14 };
export const GRAIL = { x: -148, y: 0, z: 26, block: 1.8, reach: 9 };
/** North of the open ground between the hall and the texture station. Not in the hall doorway. */
export const COURT_SIGN = { x: -211, y: 0, z: 40, block: 0.7, reach: 8 };

export const COURT_COPY = {
  district: "The Court of Perception",
  shading: "Hollow Genius — Shape from shading",
  texture: "X-trinsic — Shape from texture",
  lakes: "Finger Lakes — Through the atmospheric lens",
  grail: "The Holy Grail — reserved",
} as const;

export const FINGER_LAKES = { x: -185, y: 0, z: 22.6, block: 0.85, reach: 6 };
export const FINGER_LAKES_HREF = "/observatory/finger-lakes?from=interactive-atlas";

export function courtPrompt(pos: { x: number; z: number } | null) {
  if (!pos) return false;
  const nearCourt = Math.hypot(pos.x - COURT.x, pos.z - COURT.z) <= COURT.reach;
  const nearSign = Math.hypot(pos.x - COURT_SIGN.x, pos.z - COURT_SIGN.z) <= COURT_SIGN.reach;
  return nearCourt || nearSign;
}

function stoneBoard(name: string, lines: readonly string[], width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round(1024 * (height / width));
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.fillStyle = "#151b21";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.strokeStyle = "#c4a46a";
  pen.lineWidth = 10;
  pen.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
  pen.fillStyle = "#e6e1d6";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const size = lines.length > 2 ? 54 : 64;
  pen.font = `600 ${size}px sans-serif`;
  const gap = size + 18;
  const top = canvas.height / 2 - ((lines.length - 1) * gap) / 2;
  lines.forEach((line, i) => pen.fillText(line, canvas.width / 2, top + i * gap));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  mesh.name = name;
  return { mesh, tex };
}

export function buildPerceptionCourt() {
  const group = new THREE.Group();
  group.name = "perception-court";
  const stone = new THREE.MeshBasicMaterial({ color: 0x2a3138 });
  const brass = new THREE.MeshBasicMaterial({ color: 0xc4a46a });
  const textures: THREE.Texture[] = [];

  const courtPad = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.16, 28), stone);
  courtPad.position.set(COURT.x, 0.08, COURT.z);
  courtPad.name = "court-pad";
  group.add(courtPad);

  const stele = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.7, 0.22), stone);
  stele.position.set(COURT.x, 0.95, COURT.z);
  stele.name = "court-xtrinsic-stele";
  group.add(stele);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.3), brass);
  cap.position.set(COURT.x, 1.82, COURT.z);
  cap.name = "court-xtrinsic-cap";
  group.add(cap);

  const texture = stoneBoard("court-sign-texture", ["X-trinsic", "Shape from texture"], 1.15, 0.62);
  if (texture) {
    texture.mesh.position.set(COURT.x, 1.25, COURT.z + 0.16);
    group.add(texture.mesh);
    textures.push(texture.tex);
  }
  const district = stoneBoard("court-sign-district", ["Court of Perception"], 1.35, 0.36);
  if (district) {
    district.mesh.position.set(COURT.x, 0.42, COURT.z + 1.35);
    district.mesh.rotation.x = -Math.PI / 2.4;
    group.add(district.mesh);
    textures.push(district.tex);
  }

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 8), stone);
  post.position.set(COURT_SIGN.x, 0.68, COURT_SIGN.z);
  post.name = "court-waystone";
  group.add(post);
  const way = stoneBoard("court-sign-way", ["Hollow Genius", "Shape from shading", "X-trinsic", "Shape from texture"], 0.92, 0.72);
  if (way) {
    way.mesh.position.set(COURT_SIGN.x, 1.15, COURT_SIGN.z + 0.08);
    group.add(way.mesh);
    textures.push(way.tex);
  }

  const grail = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.28, 0.22, 24), stone);
  grail.position.set(GRAIL.x, 0.11, GRAIL.z);
  grail.name = "court-grail-plinth";
  group.add(grail);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 24), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(GRAIL.x, 0.28, GRAIL.z);
  ring.name = "court-grail-ring";
  group.add(ring);
  const reserved = stoneBoard("court-sign-grail", ["The Holy Grail", "Reserved"], 0.96, 0.48);
  if (reserved) {
    reserved.mesh.position.set(GRAIL.x, 0.72, GRAIL.z + 0.55);
    group.add(reserved.mesh);
    textures.push(reserved.tex);
  }

  const lakesPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.15, 8), stone);
  lakesPost.position.set(FINGER_LAKES.x, 0.58, FINGER_LAKES.z);
  lakesPost.name = "court-finger-lakes-post";
  group.add(lakesPost);
  const lakes = stoneBoard("court-sign-lakes", ["Finger Lakes", "Atmospheric lens"], 1.05, 0.48);
  if (lakes) {
    lakes.mesh.position.set(FINGER_LAKES.x, 1.05, FINGER_LAKES.z + 0.08);
    group.add(lakes.mesh);
    textures.push(lakes.tex);
  }

  return {
    group,
    dispose() {
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        const list = Array.isArray(mat) ? mat : mat ? [mat] : [];
        for (const material of list) material.dispose();
      });
      for (const tex of textures) tex.dispose();
    },
  };
}
