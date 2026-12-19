import * as THREE from "three";
import { halpatine, pauli, penrose } from "./npcs";

/** Billboard and stone ring. No real PointLight — the cenotaph already spends the light budget. */
export function buildHalpatine() {
  const group = new THREE.Group();
  const map = new THREE.TextureLoader().load(halpatine.idlePortrait);
  map.colorSpace = THREE.SRGBColorSpace;
  // Idle cutout is wider than tall: the robe, the outstretched hands, and both orbs.
  const height = 2.25;
  const aspect = 1020 / 721;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.scale.set(height * aspect, height, 1);
  sprite.position.y = 0.18 + height / 2;
  group.add(sprite);
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.86, 0.28, 20), new THREE.MeshBasicMaterial({ color: 0x3a342c }));
  stone.position.y = 0.14;
  group.add(stone);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.025, 8, 32), new THREE.MeshBasicMaterial({ color: 0x7a4ea3 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.32;
  group.add(ring);
  return {
    group,
    tick(time: number, reduced: boolean) {
      ring.scale.setScalar(reduced ? 1 : 1 + Math.sin(time * 2.2) * 0.04);
    },
  };
}

/** Same billboard rig as Halpatine. The still is Pauli's own cutout, not his animation. */
export function buildPauli() {
  const group = new THREE.Group();
  group.name = "npc-pauli";
  const height = pauli.billboardHeight ?? 2.35;
  const aspect = pauli.billboardAspect ?? 1.6;
  const map = new THREE.Texture();
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.scale.set(height * aspect, height, 1);
  sprite.position.y = 0.18 + height / 2;
  sprite.name = "pauli-billboard";
  group.add(sprite);
  new THREE.TextureLoader().load(pauli.billboard ?? pauli.idlePortrait, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    const material = sprite.material as THREE.SpriteMaterial;
    material.map = loaded;
    material.needsUpdate = true;
    const img = loaded.image as { width?: number; height?: number };
    if (img?.width && img?.height) sprite.scale.set(height * (img.width / img.height), height, 1);
  });
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.16, 20), new THREE.MeshBasicMaterial({ color: 0x3a342c }));
  stone.position.y = 0.08;
  group.add(stone);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.022, 8, 32), new THREE.MeshBasicMaterial({ color: 0xc4a46a }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.18;
  group.add(ring);
  return {
    group,
    tick(time: number, reduced: boolean) {
      ring.scale.setScalar(reduced ? 1 : 1 + Math.sin(time * 1.6) * 0.03);
    },
  };
}

/** Framed plate. The full poster is signage on the gate, not a body. */
export function buildPenrose() {
  const group = new THREE.Group();
  group.name = "npc-penrose";
  const stone = new THREE.MeshBasicMaterial({ color: 0x1a211e });
  const gold = new THREE.MeshBasicMaterial({ color: 0xd4b56a });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.18, 12), stone);
  plinth.position.y = 0.09;
  const height = 1.42;
  const aspect = 720 / 1019;
  const map = new THREE.Texture();
  map.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(height * aspect, height),
    new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }),
  );
  plate.position.set(0, 0.28 + height / 2, 0.04);
  plate.name = "penrose-plate";
  const frame = new THREE.Mesh(new THREE.BoxGeometry(height * aspect + 0.08, height + 0.08, 0.045), gold);
  frame.position.set(0, plate.position.y, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.02, 8, 28), new THREE.MeshBasicMaterial({ color: 0x1c7c78 }));
  ring.position.y = 0.16;
  ring.rotation.x = Math.PI / 2;
  group.add(plinth, frame, plate, ring);
  new THREE.TextureLoader().load(penrose.idlePortrait, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    const material = plate.material as THREE.MeshBasicMaterial;
    material.map = loaded;
    material.needsUpdate = true;
  });
  const board = document.createElement("canvas");
  board.width = 512;
  board.height = 160;
  const ctx = board.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#101614";
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = "#d4b56a";
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = "#f3e2b0";
    ctx.textAlign = "center";
    ctx.font = "600 36px Georgia, serif";
    ctx.fillText("JEDI PENROSE", 256, 62);
    ctx.fillStyle = "#d5cdc0";
    ctx.font = "400 18px Georgia, serif";
    ctx.fillText("Fictional · Light Side", 256, 108);
  }
  const labelMap = new THREE.CanvasTexture(board);
  labelMap.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.28), new THREE.MeshBasicMaterial({ map: labelMap }));
  label.position.set(0, 0.34, 0.08);
  group.add(label);
  return {
    group,
    tick(time: number, reduced: boolean) {
      ring.scale.setScalar(reduced ? 1 : 1 + Math.sin(time * 1.4) * 0.03);
    },
  };
}
