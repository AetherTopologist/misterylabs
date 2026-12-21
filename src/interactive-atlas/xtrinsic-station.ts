import * as THREE from "three";

/**
 * X-trinsic station. Procedural, unlit, and not an exhibit id.
 * The sphere is a picture of the Blue Marble, not a measured globe.
 * The Keeper is fictional. The verse is original Observatory dialogue.
 */

export const XTRINSIC = { x: 42, y: 0, z: 214, block: 3.4, reach: 14 };

export const KEEPER_VERSE = [
  "Mary, Mary, quite contrary,",
  "How does your marble glow?",
  "With silver rays and sapphire haze,",
  "And a hearth we cannot show.",
  "",
  "Columbia sailed the ancient seas,",
  "Apollo sailed the sky.",
  "Both returned with maps in hand,",
  "Drawn through the observer's eye.",
  "",
  "Gauss shall measure, Monge shall turn,",
  "The light shall cross the foam.",
  "A thousand maps of worlds unknown,",
  "And every map leads home.",
  "",
  "Turn the arrow, not the stone,",
  "What has changed, and what is known?",
  "Neither red nor blue decree,",
  "What the measured world must be.",
].join("\n");

export const KEEPER_ATTRIBUTION =
  "Original fictional Observatory dialogue. Not a historical quotation from Monge, Gauss, or Mary.";

export const FUTURE_ANCHORS = ["Columbia", "Apollo", "Gauss", "Monge", "Mother Hearth"] as const;

export function xtrinsicPrompt(pos: { x: number; z: number } | null) {
  if (!pos) return false;
  return Math.hypot(pos.x - XTRINSIC.x, pos.z - XTRINSIC.z) <= XTRINSIC.reach;
}

function arch(color: number, x: number) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.07, 8, 28, Math.PI),
    new THREE.MeshBasicMaterial({ color }),
  );
  mesh.position.set(x, 1.45, 0.2);
  mesh.name = color === 0xb71c1c ? "xtrinsic-arch-red" : "xtrinsic-arch-blue";
  return mesh;
}

export function buildXtrinsicStation(plateUrl: string, keeperUrl: string) {
  const group = new THREE.Group();
  group.name = "xtrinsic-station";

  const stone = new THREE.MeshBasicMaterial({ color: 0x2a3138 });
  const brass = new THREE.MeshBasicMaterial({ color: 0xc4a46a });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.55, 0.28, 28), stone);
  plinth.position.y = 0.14;
  plinth.name = "xtrinsic-plinth";
  group.add(plinth);

  group.add(arch(0xb71c1c, -1.55));
  group.add(arch(0x1565c0, 1.55));

  const plateMat = new THREE.MeshBasicMaterial({ color: 0x111820, side: THREE.DoubleSide });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), plateMat);
  plate.position.set(0, 1.55, 0.35);
  plate.name = "xtrinsic-plate";
  group.add(plate);
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.86), brass);
  frame.position.set(0, 1.55, 0.32);
  frame.name = "xtrinsic-frame";
  group.add(frame);

  const globeMat = new THREE.MeshBasicMaterial({ color: 0x1d4e89 });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 20), globeMat);
  globe.position.set(0, 3.55, 0);
  globe.name = "xtrinsic-marble";
  group.add(globe);

  const keeperMat = new THREE.MeshBasicMaterial({ color: 0x8c7344, side: THREE.DoubleSide });
  const keeper = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.96), keeperMat);
  keeper.position.set(2.05, 1.15, 0.9);
  keeper.name = "xtrinsic-keeper";
  group.add(keeper);

  FUTURE_ANCHORS.forEach((label, i) => {
    const peg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), brass);
    peg.position.set(-1.6 + i * 0.8, 0.42, 1.55);
    peg.name = `xtrinsic-anchor-${label.toLowerCase().replace(/\s+/g, "-")}`;
    group.add(peg);
  });

  const textures: THREE.Texture[] = [];
  const loader = new THREE.TextureLoader();
  loader.load(plateUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.push(tex);
    plateMat.map = tex;
    plateMat.color.set(0xffffff);
    plateMat.needsUpdate = true;
    const globeTex = tex.clone();
    globeTex.needsUpdate = true;
    textures.push(globeTex);
    globeMat.map = globeTex;
    globeMat.color.set(0xffffff);
    globeMat.needsUpdate = true;
  });
  loader.load(keeperUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.push(tex);
    keeperMat.map = tex;
    keeperMat.color.set(0xffffff);
    keeperMat.needsUpdate = true;
  });

  let spin = 0;
  return {
    group,
    tick(dt: number, reduced: boolean) {
      const step = reduced ? 0 : Math.max(0, dt);
      spin += step * 0.35;
      globe.rotation.y = spin;
    },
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
