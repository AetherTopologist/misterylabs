import * as THREE from "three";

/** Human-scale altar for the native observation disc. Emissive materials only. No extra real lights. */
export function buildPauliAltar() {
  const group = new THREE.Group();
  group.name = "pauli-exclusion-altar";
  const stone = new THREE.MeshStandardMaterial({ color: 0x3e3a34, roughness: 0.9, metalness: 0.04 });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc4a46a,
    roughness: 0.42,
    metalness: 0.55,
    emissive: 0x5a4630,
    emissiveIntensity: 0.35,
  });
  const page = new THREE.MeshBasicMaterial({ color: 0xf0e2c4 });
  const cool = new THREE.MeshBasicMaterial({ color: 0x8ea4b8 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.16, 8), stone);
  plinth.position.y = 0.08;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.5), stone);
  shaft.position.y = 0.54;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.72), brass);
  cap.position.y = 0.96;
  group.add(plinth, shaft, cap);

  const left = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.48), page);
  left.position.set(-0.16, 1.08, 0);
  left.rotation.z = 0.08;
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.48), page);
  right.position.set(0.16, 1.08, 0);
  right.rotation.z = -0.08;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.5), brass);
  spine.position.y = 1.06;
  group.add(left, right, spine);

  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32 + t * 0.62, 0.018, 6, 28), cool);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.22 + t * 1.45, -0.2);
    rings.push(ring);
    group.add(ring);
  }

  // A filled disc. The torus is a rim, not a mouth, and there is no stair.
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.045, 20), stone);
  seal.position.set(0, 0.03, 1.02);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.028, 6, 24), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0.06, 1.02);
  group.add(seal, rim);

  const board = document.createElement("canvas");
  board.width = 512;
  board.height = 128;
  const ctx = board.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#16130f";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#c4a46a";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 108);
    ctx.fillStyle = "#c4a46a";
    ctx.font = "600 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Pauli Exclusion Altar", 256, 58);
    ctx.fillStyle = "#e8e0d2";
    ctx.font = "400 22px Georgia, serif";
    ctx.fillText("The Liminal Grey", 256, 96);
  }
  const map = new THREE.CanvasTexture(board);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.34),
    new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }),
  );
  sign.position.set(0, 1.22, 1.28);
  group.add(sign);

  return {
    group,
    tick(time: number, reduced: boolean) {
      const pulse = reduced ? 1 : 1 + Math.sin(time * 1.4) * 0.03;
      for (const ring of rings) ring.scale.setScalar(pulse);
    },
  };
}

/** A plate on the south approach. Not a building, and not a second altar. */
export function buildBabelSign() {
  const group = new THREE.Group();
  group.name = "babel-sign";
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#16130f";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "#c4a46a";
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = "#c4a46a";
    ctx.textAlign = "center";
    ctx.font = "600 40px Georgia, serif";
    ctx.fillText("Pauli Exclusion Altar", 256, 108);
    ctx.fillStyle = "#e8e0d2";
    ctx.font = "500 28px Georgia, serif";
    ctx.fillText("The Liminal Grey", 256, 164);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshBasicMaterial({ map }));
  board.position.y = 1.35;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.07, 0.95, 6),
    new THREE.MeshStandardMaterial({ color: 0x3c362f, roughness: 0.9, metalness: 0.04 }),
  );
  post.position.y = 0.48;
  group.add(post, board);
  return group;
}

