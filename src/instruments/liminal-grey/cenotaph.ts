import * as THREE from "three";

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      getPos: () => { x: number; z: number };
      setPos?: (x: number, z: number, yaw?: number) => void;
      setKeys: (codes: string[]) => void;
    };
  }
}

export type InteractKind = "book" | "pauli" | "halpatine";

export type CenotaphApi = {
  dispose: () => void;
  setPaused: (paused: boolean) => void;
  setBookOpen: (open: boolean) => void;
  setStick: (x: number, y: number) => void;
  requestPointerLock: () => void;
};

type Hooks = {
  isPaused: () => boolean;
  onPrompt: (prompt: string | null) => void;
  onInteract: (kind: InteractKind) => void;
};

const EYE = 1.62;
const WALK = 2.45;
const PLAYER_R = 0.34;

const _forward = new THREE.Vector3();
const _to = new THREE.Vector3();
const _look = new THREE.Vector3();

function plaqueTexture(lines: string[], fg: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  if (!g) return new THREE.CanvasTexture(canvas);
  g.fillStyle = "#1c1a16";
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = "#c4a46a";
  g.lineWidth = 8;
  g.strokeRect(16, 16, 480, 224);
  g.fillStyle = fg;
  g.textAlign = "center";
  g.textBaseline = "middle";
  lines.forEach((line, i) => {
    g.font = i === 0 ? "600 54px Georgia, serif" : "400 28px Georgia, serif";
    g.fillText(line, 256, 110 + (i - (lines.length - 1) / 2) * 58);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function mountCenotaph(canvas: HTMLCanvasElement, hooks: Hooks): CenotaphApi {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x100e0c);
  scene.fog = new THREE.Fog(0x16130f, 16, 32);

  const camera = new THREE.PerspectiveCamera(56, 1, 0.08, 40);
  camera.rotation.order = "YXZ";

  const stone = new THREE.MeshStandardMaterial({ color: 0x6e655b, roughness: 0.92, metalness: 0.04 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x3d3832, roughness: 0.94, metalness: 0.04 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc4a46a, roughness: 0.38, metalness: 0.72 });
  const cool = new THREE.MeshStandardMaterial({ color: 0x8ea4b8, roughness: 0.32, metalness: 0.8 });
  const pageMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecdf,
    roughness: 0.72,
    metalness: 0,
    emissive: 0xe7c98a,
    emissiveIntensity: 0.45,
  });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.9, metalness: 0 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc4b2a0, roughness: 0.72, metalness: 0 });

  const floor = new THREE.Mesh(new THREE.CircleGeometry(8, 64), stoneDark);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const inlay = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.28, 80), brass);
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = 0.012;
  scene.add(inlay);

  const inner = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.84, 64), brass);
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.014;
  scene.add(inner);

  const inscription = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 48),
    new THREE.MeshBasicMaterial({
      map: plaqueTexture(["LIMINAL GRAY", "read what is excluded"], "#9a9184"),
      transparent: true,
    }),
  );
  inscription.rotation.x = -Math.PI / 2;
  inscription.position.y = 0.02;
  scene.add(inscription);

  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(8, 8, 5.7, 48, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x73695e, roughness: 0.93, metalness: 0.04, side: THREE.BackSide }),
  );
  wall.position.y = 2.85;
  wall.receiveShadow = true;
  scene.add(wall);

  const ceiling = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 8, 64),
    new THREE.MeshStandardMaterial({ color: 0x2a261f, roughness: 0.9, side: THREE.DoubleSide }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 5.7;
  scene.add(ceiling);

  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 8, 48), brass);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 5.66;
  scene.add(lip);

  const obstacles: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 6.85;
    const z = Math.sin(a) * 6.85;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 5.7, 10), stone);
    pillar.position.set(x, 2.85, z);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);
    obstacles.push({ x, z, r: 0.46 });
  }

  const altar = new THREE.Group();
  altar.position.set(1.25, 0, -0.35);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.78, 0.78), stone);
  base.position.y = 0.39;
  base.castShadow = true;
  base.receiveShadow = true;
  altar.add(base);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.08, 0.9), stoneDark);
  slab.position.y = 0.82;
  slab.castShadow = true;
  altar.add(slab);
  const nameplate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.28),
    new THREE.MeshBasicMaterial({ map: plaqueTexture(["GRIMOIRE"], "#c4a46a") }),
  );
  nameplate.position.set(0, 0.48, 0.4);
  altar.add(nameplate);

  const book = new THREE.Group();
  book.position.y = 0.9;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.34), brass);
  book.add(spine);
  const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.46), pageMat);
  leftPage.position.set(-0.2, 0.02, 0);
  book.add(leftPage);
  const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.46), pageMat);
  rightPage.position.set(0.2, 0.02, 0);
  book.add(rightPage);
  altar.add(book);
  scene.add(altar);
  obstacles.push({ x: 1.25, z: -0.35, r: 0.82 });

  const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.32, metalness: 0.88 });
  const sculpture = new THREE.Group();
  sculpture.position.set(1.25, 0, -1.85);
  for (let i = 0; i < 7; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18 + i * 0.1, 0.028, 8, 32), i < 2 ? copper : cool);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.42 + i * 0.26;
    sculpture.add(ring);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.55, 8), copper);
  stem.position.y = 0.28;
  sculpture.add(stem);
  const can = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), cool);
  can.position.y = 0.62;
  sculpture.add(can);
  scene.add(sculpture);
  obstacles.push({ x: 1.25, z: -1.85, r: 0.85 });

  const motif = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.36),
    new THREE.MeshBasicMaterial({ map: plaqueTexture(["MOTIF ONLY", "not a machine"], "#8ea4b8") }),
  );
  motif.position.set(1.25, 0.03, -1.15);
  motif.rotation.x = -Math.PI / 2;
  scene.add(motif);

  const pauli = new THREE.Group();
  pauli.position.set(0.05, 0, 1.05);
  pauli.rotation.y = 2.15;
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.95, 12), cloth);
  coat.position.y = 0.85;
  coat.castShadow = true;
  pauli.add(coat);
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.42, 8), cloth);
  legL.position.set(-0.1, 0.21, 0);
  pauli.add(legL);
  const legR = legL.clone();
  legR.position.x = 0.1;
  pauli.add(legR);
  const linen = new THREE.MeshStandardMaterial({ color: 0xe4d9c8, roughness: 0.78, metalness: 0 });
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.04), linen);
  shirt.position.set(0, 1.18, 0.16);
  pauli.add(shirt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), skin);
  head.position.y = 1.5;
  head.castShadow = true;
  pauli.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
  hair.position.y = 1.52;
  pauli.add(hair);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xd7dde4, roughness: 0.15, metalness: 0.1 });
  const gL = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16), brass);
  gL.position.set(-0.055, 1.5, 0.13);
  pauli.add(gL);
  const gR = gL.clone();
  gR.position.x = 0.055;
  pauli.add(gR);
  const lensL = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), glassMat);
  lensL.position.set(-0.055, 1.5, 0.13);
  pauli.add(lensL);
  const lensR = lensL.clone();
  lensR.position.x = 0.055;
  pauli.add(lensR);
  scene.add(pauli);
  pauli.scale.setScalar(1.12);
  obstacles.push({ x: 0.05, z: 1.05, r: 0.42 });

  const guardianPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.32),
    new THREE.MeshBasicMaterial({ map: plaqueTexture(["GUARDIAN", "not a portrait"], "#8ea4b8") }),
  );
  guardianPlate.position.set(0.05, 0.08, 1.5);
  guardianPlate.rotation.x = -Math.PI / 2;
  scene.add(guardianPlate);

  const halpatine = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.9, 0.7),
    new THREE.MeshStandardMaterial({
      color: 0x3a342c,
      roughness: 0.8,
      map: plaqueTexture(["HALPATINE", "survey sealed"], "#c4a46a"),
    }),
  );
  halpatine.position.set(-6.55, 1.55, 1.7);
  halpatine.lookAt(0, 1.55, 0);
  scene.add(halpatine);

  const seal = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.56, 48), brass);
  seal.rotation.x = -Math.PI / 2;
  seal.position.y = 0.016;
  scene.add(seal);
  const throat = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 36),
    new THREE.MeshBasicMaterial({ color: 0x0e1418 }),
  );
  throat.rotation.x = -Math.PI / 2;
  throat.position.y = 0.015;
  scene.add(throat);
  const sealPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.36),
    new THREE.MeshBasicMaterial({ map: plaqueTexture(["TOWER SEALED", "not this phase"], "#c4a46a") }),
  );
  sealPlate.rotation.x = -Math.PI / 2;
  sealPlate.position.set(0, 0.02, -0.78);
  scene.add(sealPlate);
  obstacles.push({ x: 0, z: 0, r: 0.5 });

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 1.15, 5.5, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe2b0,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  shaft.position.y = 2.95;
  scene.add(shaft);

  const hemi = new THREE.HemisphereLight(0xd5dde6, 0x4a4036, 1.05);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x6a6158, 0.55);
  scene.add(ambient);
  const oculus = new THREE.SpotLight(0xffe6c2, 36, 18, 0.62, 0.45, 1);
  oculus.position.set(0, 5.6, 0);
  oculus.target.position.set(0, 0, 0);
  oculus.castShadow = true;
  oculus.shadow.mapSize.set(1024, 1024);
  scene.add(oculus);
  scene.add(oculus.target);
  const bookLight = new THREE.PointLight(0xffd89a, 4.5, 6.5, 2);
  bookLight.position.set(1.25, 1.35, -0.15);
  scene.add(bookLight);
  const coolLight = new THREE.PointLight(0x9eb6cc, 3.2, 6, 2);
  coolLight.position.set(1.25, 2.2, -1.7);
  scene.add(coolLight);

  const fill = new THREE.DirectionalLight(0xf0e6d4, 1.15);
  fill.position.set(-2.4, 6.2, 4.8);
  scene.add(fill);
  const wellLight = new THREE.PointLight(0x8ea4b8, 1.4, 3.2, 2);
  wellLight.position.set(0, 0.35, 0);
  scene.add(wellLight);

  const targets: { kind: InteractKind; point: THREE.Vector3 }[] = [
    { kind: "book", point: new THREE.Vector3(1.25, 1.05, -0.35) },
    { kind: "pauli", point: new THREE.Vector3(0.05, 1.4, 1.05) },
    { kind: "halpatine", point: new THREE.Vector3(-6.2, 1.55, 1.55) },
  ];

  const pos = new THREE.Vector3(0.15, EYE, 3.2);
  let yaw = -0.22;
  let pitch = -0.22;
  let paused = true;
  let bookOpen = 0;
  let bookTarget = 0;
  let stickX = 0;
  let stickY = 0;
  let lastPrompt: string | null = null;
  let lastSpeed = 0;
  const keys = new Set<string>();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const prompts: Record<InteractKind, string> = {
    book: "Open the grimoire",
    pauli: "Speak with the guardian",
    halpatine: "Read the sealed survey",
  };

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const GAME_KEYS = new Set([
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "KeyE",
    "Space",
  ]);

  function onKeyDown(e: KeyboardEvent) {
    if (e.repeat) return;
    const typing = document.activeElement instanceof HTMLElement &&
      (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA");
    if (typing) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    keys.add(e.code);
    if ((e.code === "KeyE" || e.code === "Space") && !hooks.isPaused()) interact();
  }
  function onKeyUp(e: KeyboardEvent) {
    keys.delete(e.code);
  }
  function onBlur() {
    keys.clear();
    stickX = 0;
    stickY = 0;
  }

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let dragged = 0;

  function onPointerDown(e: PointerEvent) {
    if (hooks.isPaused()) return;
    if (e.button !== 0) return;
    dragging = true;
    dragged = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: PointerEvent) {
    if (document.pointerLockElement === canvas) return;
    if (!dragging || hooks.isPaused()) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    dragged += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * 0.0034;
    pitch -= dy * 0.003;
    pitch = Math.max(-1.15, Math.min(1.15, pitch));
  }
  function onPointerUp() {
    if (dragging && dragged < 8 && !hooks.isPaused()) interact();
    dragging = false;
  }
  function onMouseLook(e: MouseEvent) {
    if (document.pointerLockElement !== canvas || hooks.isPaused()) return;
    yaw -= e.movementX * 0.0022;
    pitch -= e.movementY * 0.002;
    pitch = Math.max(-1.15, Math.min(1.15, pitch));
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onBlur);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("mousemove", onMouseLook);

  function currentKind(): InteractKind | null {
    camera.getWorldDirection(_look);
    let best: { kind: InteractKind; dist: number } | null = null;
    for (const target of targets) {
      _to.copy(target.point).sub(camera.position);
      const dist = _to.length();
      if (dist > (target.kind === "halpatine" ? 3.4 : 2.55)) continue;
      const dot = _to.normalize().dot(_look);
      if (dot < 0.45) continue;
      if (!best || dist < best.dist) best = { kind: target.kind, dist };
    }
    return best?.kind ?? null;
  }

  function interact() {
    const kind = currentKind();
    if (kind) hooks.onInteract(kind);
  }

  function collide() {
    const maxR = 7.35;
    const radial = Math.hypot(pos.x, pos.z);
    if (radial > maxR) {
      pos.x *= maxR / radial;
      pos.z *= maxR / radial;
    }
    for (const obstacle of obstacles) {
      const dx = pos.x - obstacle.x;
      const dz = pos.z - obstacle.z;
      const dist = Math.hypot(dx, dz);
      const min = obstacle.r + PLAYER_R;
      if (dist < min) {
        if (dist < 1e-4) {
          pos.x = obstacle.x + min;
        } else {
          const scale = min / dist;
          pos.x = obstacle.x + dx * scale;
          pos.z = obstacle.z + dz * scale;
        }
      }
    }
  }

  function readPad() {
    const pads = navigator.getGamepads?.() ?? [];
    let ax = 0;
    let ay = 0;
    for (const pad of pads) {
      if (!pad) continue;
      ax += pad.axes[0] || 0;
      ay += pad.axes[1] || 0;
    }
    const mag = Math.hypot(ax, ay);
    const dz = 0.18;
    if (mag < dz) return { x: 0, y: 0 };
    const scale = (mag - dz) / ((1 - dz) * mag);
    return { x: ax * scale, y: -ay * scale };
  }

  const timer = new THREE.Timer();
  timer.connect(document);

  function loop() {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const allowMove = !hooks.isPaused() && !paused;

    let moveX = stickX;
    let moveY = stickY;
    if (allowMove) {
      if (keys.has("KeyW") || keys.has("ArrowUp")) moveY += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) moveY -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) moveX += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) moveX -= 1;
      const pad = readPad();
      moveX += pad.x;
      moveY += pad.y;
    }
    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const step = (mag > 1 ? 1 : mag) * WALK * dt;
    if (allowMove && step > 0) {
      pos.x += (fx * moveY + rx * moveX) * WALK * dt;
      pos.z += (fz * moveY + rz * moveX) * WALK * dt;
      collide();
    }
    lastSpeed = allowMove ? Math.hypot(moveX, moveY) * WALK : 0;

    camera.position.copy(pos);
    camera.position.y = EYE;
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;

    const openDelta = bookTarget - bookOpen;
    bookOpen += openDelta * Math.min(1, dt * 4);
    const spread = 0.18 + bookOpen * 0.22;
    leftPage.position.x = -spread;
    rightPage.position.x = spread;
    leftPage.rotation.y = bookOpen * 0.35;
    rightPage.rotation.y = -bookOpen * 0.35;
    leftPage.rotation.z = bookOpen * 0.12;
    rightPage.rotation.z = -bookOpen * 0.12;
    const pulse = reduced ? 0.28 : 0.22 + Math.sin(timer.getElapsed() * 1.6) * 0.08;
    pageMat.emissiveIntensity = pulse + bookOpen * 0.45;
    bookLight.intensity = 3.2 + bookOpen * 2.4 + (reduced ? 0 : pulse);

    if (!reduced) {
      coat.scale.y = 1 + Math.sin(timer.getElapsed() * 1.3) * 0.012;
    }

    const kind = allowMove ? currentKind() : null;
    const prompt = kind ? prompts[kind] : null;
    if (prompt !== lastPrompt) {
      lastPrompt = prompt;
      hooks.onPrompt(prompt);
    }

    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(loop);

  window.__controlsTest = {
    getYaw: () => yaw,
    getSpeed: () => lastSpeed,
    getPos: () => ({ x: pos.x, z: pos.z }),
    setPos: (x: number, z: number, nextYaw?: number) => {
      pos.x = x;
      pos.z = z;
      if (typeof nextYaw === "number") yaw = nextYaw;
    },
    setKeys: (codes: string[]) => {
      keys.clear();
      for (const code of codes) keys.add(code);
    },
  };

  return {
    dispose: () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onBlur);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("mousemove", onMouseLook);
      timer.disconnect();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geometries.add(mesh.geometry);
        const material = mesh.material;
        const list = Array.isArray(material) ? material : material ? [material] : [];
        for (const item of list) materials.add(item);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) {
        if ("map" in material && material.map instanceof THREE.Texture) material.map.dispose();
        material.dispose();
      }
      renderer.dispose();
      if (window.__controlsTest) delete window.__controlsTest;
    },
    setPaused: (next) => {
      paused = next;
      if (next) {
        keys.clear();
        stickX = 0;
        stickY = 0;
      }
    },
    setBookOpen: (open) => {
      bookTarget = open ? 1 : 0;
    },
    setStick: (x, y) => {
      stickX = x;
      stickY = y;
    },
    requestPointerLock: () => {
      canvas.requestPointerLock?.();
    },
  };
}
