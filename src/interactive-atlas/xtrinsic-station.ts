import * as THREE from "three";

/**
 * X-trinsic station. Procedural stone, not an exhibit id and not a character model.
 * The sphere is a picture of the Apollo 17 Blue Marble, not a measured globe.
 * The four guardians are fictional. The verse is original Observatory dialogue.
 */

export const XTRINSIC = { x: 42, y: 0, z: 214, block: 3.8, reach: 14 };

/** North station and the Court of Perception open this same instrument. */
export const XTRINSIC_HREF = "/observatory/apollo17?from=interactive-atlas";

export const QUARTET = [
  { id: "monge", quadrant: "Known known", name: "Monge", x: 0, z: -2.85 },
  { id: "columbia", quadrant: "Known unknown", name: "Columbia", x: 2.85, z: 0 },
  { id: "sagan", quadrant: "Unknown known", name: "Sagan", x: 0, z: 2.85 },
  { id: "mary", quadrant: "Unknown unknown", name: "Mother Hearth", x: -2.85, z: 0 },
] as const;

export const KEEPER_VERSE = [
  "Mother Earth or Mother Hearth?",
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
  "Original fictional Observatory dialogue. Not a historical quotation from Monge, Gauss, Sagan, or Mary.";

export const MOTHER_HEARTH_DEDICATION = [
  "For Mary Ann, who made the world feel like home",
  "before I ever wondered about its shape.",
  "MrY Labs — Christmas 2026.",
].join("\n");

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

function plaque(title: string, quadrant: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.fillStyle = "#151b21";
  pen.fillRect(0, 0, 512, 256);
  pen.strokeStyle = "#c4a46a";
  pen.lineWidth = 8;
  pen.strokeRect(8, 8, 496, 240);
  pen.fillStyle = "#c4a46a";
  pen.font = "600 36px sans-serif";
  pen.textAlign = "center";
  pen.fillText(quadrant.toUpperCase(), 256, 96);
  pen.fillStyle = "#e6e1d6";
  pen.font = "56px serif";
  pen.fillText(title, 256, 172);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.46),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  mesh.name = `xtrinsic-plaque-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return { mesh, tex };
}

export function buildXtrinsicStation(plateUrl: string, keeperUrl: string) {
  const group = new THREE.Group();
  group.name = "xtrinsic-station";

  const stone = new THREE.MeshBasicMaterial({ color: 0x2a3138 });
  const brass = new THREE.MeshBasicMaterial({ color: 0xc4a46a });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.65, 0.28, 36), stone);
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
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.72, 32, 24), globeMat);
  globe.position.set(0, 3.35, 0);
  globe.name = "xtrinsic-marble";
  group.add(globe);

  const keeperMat = new THREE.MeshBasicMaterial({ color: 0x8c7344, side: THREE.DoubleSide });
  const keeper = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.96), keeperMat);
  keeper.position.set(2.15, 1.15, 1.15);
  keeper.name = "xtrinsic-keeper";
  group.add(keeper);

  const textures: THREE.Texture[] = [];
  for (const seat of QUARTET) {
    const stele = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 0.32), stone);
    stele.position.set(seat.x, 1.05, seat.z);
    stele.name = `xtrinsic-stele-${seat.id}`;
    group.add(stele);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.4), brass);
    cap.position.set(seat.x, 2.0, seat.z);
    cap.name = `xtrinsic-cap-${seat.id}`;
    group.add(cap);
    const made = plaque(seat.name, seat.quadrant);
    if (made) {
      made.mesh.position.set(seat.x, 1.35, seat.z);
      made.mesh.lookAt(0, 1.35, 0);
      made.mesh.rotateY(Math.PI);
      group.add(made.mesh);
      textures.push(made.tex);
    }
    if (seat.id === "mary") {
      const lines = MOTHER_HEARTH_DEDICATION.split("\n");
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 420;
      const pen = canvas.getContext("2d");
      if (pen) {
        pen.fillStyle = "#151b21";
        pen.fillRect(0, 0, 1024, 420);
        pen.strokeStyle = "#c4a46a";
        pen.lineWidth = 8;
        pen.strokeRect(10, 10, 1004, 400);
        pen.fillStyle = "#e6e1d6";
        pen.font = "500 36px sans-serif";
        pen.textAlign = "center";
        lines.forEach((line, i) => pen.fillText(line, 512, 130 + i * 78));
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        textures.push(tex);
        const plate = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 0.48),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
        );
        plate.position.set(seat.x - 0.28, 0.72, seat.z);
        plate.rotation.y = Math.PI / 2;
        plate.name = "xtrinsic-dedication-mary";
        group.add(plate);
      }
    }
  }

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
