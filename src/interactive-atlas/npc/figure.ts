import * as THREE from "three";
import { halpatine, pauli } from "./npcs";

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
