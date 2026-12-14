import * as THREE from "three";
import { GATEWAY_DISC_R, readGatewayReveal, setLunarGatewaySolid } from "./lunar-gate";

/**
 * The lunar gateway on the rear Cenotaph deck.
 *
 * The disc is a CircleGeometry. It is an easter egg, not a moon and not a claim.
 * Toy texture: Apollo 11, AS11-44-6667, NASA, public domain.
 * Used here as a flat picture. The real lunar far side is deliberately absent.
 * This file is not the instrument plate (moon-plate.jpg) and not the optical solver.
 *
 * No extra lamp. Stone takes the existing hemisphere light. Gold, the disc,
 * the plaque, and the violet halo are unlit so they stay readable.
 */

const REVEAL_SECONDS = 1.8;

function plaque() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  if (!ctx) return map;
  ctx.fillStyle = "#14110c";
  ctx.fillRect(0, 0, 1024, 420);
  ctx.strokeStyle = "#e2c27a";
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, 980, 376);
  ctx.strokeStyle = "#6d5a32";
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 40, 944, 340);
  ctx.fillStyle = "#f3e2b0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 92px Georgia, serif";
  ctx.fillText("THE FLAT MOON", 512, 155);
  ctx.font = "500 40px Georgia, serif";
  ctx.fillStyle = "#f4efe6";
  ctx.fillText("Emperor Halpatine's Optical Deception", 512, 270);
  map.needsUpdate = true;
  return map;
}

export function buildLunarGateway(textureUrl: string) {
  const group = new THREE.Group();
  group.name = "lunar-gateway";
  group.visible = false;

  const stone = new THREE.MeshStandardMaterial({
    color: 0x3a403c,
    roughness: 0.88,
    metalness: 0.04,
    emissive: 0x121614,
    emissiveIntensity: 0.45,
  });
  const gold = new THREE.MeshBasicMaterial({ color: 0xf3e2b0 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.22, 0.22, 28), stone);
  base.position.y = 0.11;
  base.name = "lunar-base";
  group.add(base);

  const pillarGeo = new THREE.BoxGeometry(0.32, 4.2, 0.36);
  for (const x of [-2.12, 2.12]) {
    const pillar = new THREE.Mesh(pillarGeo, stone);
    pillar.position.set(x, 2.16, 0.06);
    pillar.name = "lunar-pillar";
    group.add(pillar);
  }

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.24, 0.32), gold);
  lintel.position.set(0, 4.34, 0.08);
  lintel.name = "lunar-lintel";
  group.add(lintel);

  const discMap = new THREE.Texture();
  discMap.colorSpace = THREE.SRGBColorSpace;
  const discMat = new THREE.MeshBasicMaterial({ map: discMap, side: THREE.DoubleSide });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(GATEWAY_DISC_R, 64), discMat);
  disc.position.set(0, 2.22, -0.28);
  disc.name = "lunar-disc";
  group.add(disc);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(GATEWAY_DISC_R, 0.035, 8, 64), gold);
  rim.position.copy(disc.position);
  rim.name = "lunar-rim";
  group.add(rim);

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x9b8cff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(GATEWAY_DISC_R + 0.08, GATEWAY_DISC_R + 0.42, 64), haloMat);
  halo.position.set(0, 2.22, -0.2);
  halo.name = "lunar-halo";
  group.add(halo);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 0.96),
    new THREE.MeshBasicMaterial({ map: plaque(), side: THREE.DoubleSide }),
  );
  plate.position.set(0, 0.72, 0.72);
  plate.name = "lunar-plaque";
  group.add(plate);

  let shown = 0;
  let phase = 0;
  const loader = new THREE.TextureLoader();
  loader.load(textureUrl, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.anisotropy = 4;
    discMat.map = loaded;
    discMat.needsUpdate = true;
    discMap.dispose();
  });

  return {
    group,
    tick(dt: number, reduced: boolean) {
      const open = readGatewayReveal();
      if (!open) {
        shown = 0;
        group.visible = false;
        group.scale.setScalar(1);
        haloMat.opacity = 0;
        setLunarGatewaySolid(false);
        return;
      }
      group.visible = true;
      const step = Math.max(0, dt);
      if (reduced || step <= 0) shown = 1;
      else shown = Math.min(1, shown + step / REVEAL_SECONDS);
      phase += reduced ? 0 : step;
      group.scale.setScalar(0.86 + 0.14 * shown);
      const breathe = reduced ? 0 : Math.sin(phase * 1.3) * 0.05;
      haloMat.opacity = shown * (0.28 + breathe);
      setLunarGatewaySolid(shown > 0.85);
    },
    dispose() {
      setLunarGatewaySolid(false);
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        const list = Array.isArray(mat) ? mat : mat ? [mat] : [];
        for (const material of list) {
          const mapped = material as THREE.MeshBasicMaterial;
          mapped.map?.dispose();
          material.dispose();
        }
      });
    },
  };
}
