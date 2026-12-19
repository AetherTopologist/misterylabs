import * as THREE from "three";

/**
 * The Conformal Gate. A sealed monument, not a portal.
 * The wire spheres and the offset rings are decorative.
 * They are not a sphere eversion and not a mathematically valid immersion.
 */

export const CONFORMAL_GATE_MESH = {
  pedestalRadius: 1.12,
  pedestalHeight: 0.42,
  thresholdRadius: 0.74,
  limbRadius: 0.5,
  approximateHeight: 3.05,
} as const;

const POSTER_ASPECT = 1122 / 1402;

function plate(lines: Array<{ text: string; font: string; color: string; y: number }>, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.fillStyle = "#101614";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#d4b56a";
  ctx.lineWidth = Math.max(6, width / 80);
  ctx.strokeRect(18, 18, width - 36, height - 36);
  ctx.strokeStyle = "#1c7c78";
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, width - 64, height - 64);
  for (const line of lines) {
    ctx.fillStyle = line.color;
    ctx.font = line.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(line.text, width / 2, line.y);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function emblem() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = "#f3e2b0";
  ctx.lineWidth = 14;
  ctx.lineJoin = "miter";
  ctx.beginPath();
  ctx.moveTo(128, 36);
  ctx.lineTo(220, 196);
  ctx.lineTo(36, 196);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = "#1c7c78";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 78);
  ctx.lineTo(186, 176);
  ctx.lineTo(70, 176);
  ctx.closePath();
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function buildConformalGate(posterUrl: string) {
  const group = new THREE.Group();
  group.name = "conformal-gate";
  const stone = new THREE.MeshBasicMaterial({ color: 0x1a211e });
  const emerald = new THREE.MeshBasicMaterial({ color: 0x0e3d32 });
  const gold = new THREE.MeshBasicMaterial({ color: 0xf3e2b0 });
  const teal = new THREE.MeshBasicMaterial({ color: 0x7ee0d6, wireframe: true });
  const wireGold = new THREE.MeshBasicMaterial({ color: 0xf3e2b0, wireframe: true });

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(CONFORMAL_GATE_MESH.pedestalRadius, CONFORMAL_GATE_MESH.pedestalRadius + 0.08, CONFORMAL_GATE_MESH.pedestalHeight, 12),
    stone,
  );
  plinth.position.y = CONFORMAL_GATE_MESH.pedestalHeight / 2;
  const foot = new THREE.Mesh(new THREE.TorusGeometry(CONFORMAL_GATE_MESH.pedestalRadius + 0.05, 0.025, 6, 24), gold);
  foot.rotation.x = Math.PI / 2;
  foot.position.y = 0.04;
  group.add(plinth, foot);

  const seal = new THREE.Mesh(
    new THREE.CylinderGeometry(CONFORMAL_GATE_MESH.thresholdRadius, CONFORMAL_GATE_MESH.thresholdRadius, 0.07, 24),
    emerald,
  );
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, 1.28, 0.02);
  seal.name = "conformal-gate-seal";
  const rim = new THREE.Mesh(new THREE.TorusGeometry(CONFORMAL_GATE_MESH.thresholdRadius, 0.035, 8, 28), gold);
  rim.position.set(0, 1.28, 0.08);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(CONFORMAL_GATE_MESH.thresholdRadius * 1.7, 0.06, 0.05), gold);
  bar.position.set(0, 1.28, 0.12);
  group.add(seal, rim, bar);

  const lintel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.92),
    new THREE.MeshBasicMaterial({
      map: plate(
        [
          { text: "E V E R T", font: "600 92px Georgia, serif", color: "#f3e2b0", y: 150 },
          { text: "THE OTHER SIDE OF EVERYWHERE", font: "500 34px Georgia, serif", color: "#f4efe6", y: 250 },
          { text: "COMING SOON", font: "600 40px Georgia, serif", color: "#8fd0c4", y: 340 },
          { text: "GET INSIDe.", font: "600 48px Georgia, serif", color: "#f3e2b0", y: 430 },
        ],
        1024,
        560,
      ),
      side: THREE.DoubleSide,
    }),
  );
  lintel.position.set(0, 2.28, 0.16);
  lintel.name = "conformal-gate-sign";
  group.add(lintel);

  const inscription = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 0.38),
    new THREE.MeshBasicMaterial({
      map: plate(
        [
          { text: "The boundary is measurable.", font: "500 42px Georgia, serif", color: "#f4efe6", y: 70 },
          { text: "The interior is negotiable.", font: "500 42px Georgia, serif", color: "#8fd0c4", y: 130 },
        ],
        1024,
        220,
      ),
      side: THREE.DoubleSide,
    }),
  );
  inscription.position.set(0, 0.78, 0.72);
  group.add(inscription);

  const mark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.42),
    new THREE.MeshBasicMaterial({ map: emblem(), transparent: true, side: THREE.DoubleSide }),
  );
  mark.position.set(0.78, 0.72, 0.55);
  group.add(mark);

  const posterHeight = 0.96;
  const posterWidth = posterHeight * POSTER_ASPECT;
  const posterMap = new THREE.Texture();
  posterMap.colorSpace = THREE.SRGBColorSpace;
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(posterWidth, posterHeight),
    new THREE.MeshBasicMaterial({ map: posterMap, side: THREE.DoubleSide }),
  );
  poster.position.set(-1.28, 1.2, 0.2);
  poster.name = "conformal-gate-poster";
  const frame = new THREE.Mesh(new THREE.BoxGeometry(posterWidth + 0.08, posterHeight + 0.08, 0.04), stone);
  frame.position.copy(poster.position);
  frame.position.z -= 0.03;
  group.add(frame, poster);
  new THREE.TextureLoader().load(posterUrl, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    const material = poster.material as THREE.MeshBasicMaterial;
    material.map = loaded;
    material.needsUpdate = true;
  });

  const rotor = new THREE.Group();
  rotor.position.y = 2.72;
  const radii = [0.22, 0.36, 0.5];
  for (const radius of radii) {
    rotor.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), radius === CONFORMAL_GATE_MESH.limbRadius ? wireGold : teal));
  }
  const limb = new THREE.Mesh(new THREE.TorusGeometry(CONFORMAL_GATE_MESH.limbRadius, 0.018, 6, 28), gold);
  limb.rotation.x = Math.PI / 2;
  limb.position.y = 0.42;
  rotor.add(limb);
  group.add(rotor);

  const cones = new THREE.Group();
  cones.position.set(0.72, 1.85, -0.15);
  const up = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 10, 1, true), teal);
  up.position.y = 0.22;
  const down = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 10, 1, true), wireGold);
  down.rotation.z = Math.PI;
  down.position.y = -0.22;
  cones.add(up, down);
  group.add(cones);

  const corrugation = new THREE.Group();
  corrugation.name = "corrugation-inspired-rings";
  corrugation.position.set(-0.55, 1.72, -0.2);
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16 + i * 0.045, 0.012, 6, 18), teal);
    ring.rotation.x = Math.PI / 2 + i * 0.18;
    ring.position.y = (i - 1.5) * 0.07;
    corrugation.add(ring);
  }
  group.add(corrugation);

  return {
    group,
    tick(time: number, reduced: boolean) {
      const spin = reduced ? 0 : time * 0.22;
      rotor.rotation.y = spin;
      corrugation.rotation.y = reduced ? 0 : -time * 0.16;
      const pulse = reduced ? 1 : 1 + Math.sin(time * 1.3) * 0.02;
      rim.scale.setScalar(pulse);
    },
  };
}
