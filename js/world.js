/* OʻKJ — oʻyin: 3D dunyo (osmon, yorugʻlik, yer, yoʻllar, landshaft, uchta bino)
 *
 * createWorld() sahna, toʻqnashuvlar, pogʻonalar va eshiklar roʻyxatini qaytaradi.
 * Hamma narsa kod bilan yaratiladi; tashqi model yoki rasm fayllari kerak emas.
 */
import * as THREE from "three";
import { clamp, damp, mulberry32, nextFrame } from "./util.js";
import * as TX from "./textures.js";
import { buildProblemsHouse, buildReactionsHouse, buildTheoryHouse } from "./houses.js";
import { localToWorld, makeCircle, makeObb } from "./physics.js";

export const WORLD = Object.freeze({
  bound: 58, // oʻyinchi harakatlana oladigan radius
  spawn: { x: 0, z: 9, yaw: Math.PI },
});

const HOUSE_DEFS = [
  { id: "problems", title: "Masalalar uyi", x: -21, z: -13, build: buildProblemsHouse },
  { id: "theory", title: "Nazariya uyi", x: 21, z: -13, build: buildTheoryHouse },
  { id: "reactions", title: "Reaksiyalar uyi", x: 0, z: 27, build: buildReactionsHouse },
];

const SKY = {
  day: { top: 0x4a9bd9, bottom: 0xa9dcf2, fog: 0xa9dcf2, hemiSky: 0xcfeaff, hemiGround: 0x6a8a55, hemi: 2.1, sun: 3.0, sunColor: 0xfff1d6 },
  night: { top: 0x060b1c, bottom: 0x16233f, fog: 0x16233f, hemiSky: 0x5a6fa8, hemiGround: 0x1d2a22, hemi: 0.55, sun: 0.35, sunColor: 0x9db8ff },
};

function segDist(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / (abx * abx + abz * abz || 1), 0, 1);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

function instanced(parent, geo, material, items, { cast = true, receive = true, colors = null } = {}) {
  const im = new THREE.InstancedMesh(geo, material, Math.max(1, items.length));
  const obj = new THREE.Object3D();
  items.forEach((it, i) => {
    obj.position.set(it.x, it.y, it.z);
    obj.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    obj.scale.set(it.sx ?? it.s ?? 1, it.sy ?? it.s ?? 1, it.sz ?? it.s ?? 1);
    obj.updateMatrix();
    im.setMatrixAt(i, obj.matrix);
    if (colors) im.setColorAt(i, colors(i, it));
  });
  im.count = items.length;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = cast;
  im.receiveShadow = receive;
  parent.add(im);
  return im;
}

/**
 * @param {{quality?:{shadowSize:number, trees:number, dpr:number}, onProgress?:(f:number,label:string)=>void}} opts
 */
export async function createWorld(opts = {}) {
  const quality = { shadowSize: 2048, trees: 1, ...(opts.quality || {}) };
  const progress = opts.onProgress || (() => {});
  const rng = mulberry32(2024);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY.day.fog, 70, 230);

  const colliders = [];
  const platforms = [];
  const doors = [];
  const glows = [];
  const interiorLights = [];
  const anim = [];

  const emissiveBulb = new THREE.MeshStandardMaterial({ color: 0xfff1cc, emissive: 0xffd58a, emissiveIntensity: 0.5 });
  glows.push({ mat: emissiveBulb, day: 0.4, night: 2.4 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9fd8e8, emissive: 0xffd9a0, emissiveIntensity: 0.12, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.88,
  });
  glows.push({ mat: glass, day: 0.12, night: 1.3 });

  const ctx = {
    rng, glows, interiorLights, anim, glass, emissiveBulb,
    mat(color, o = {}) {
      return new THREE.MeshStandardMaterial({
        color, map: o.map || null, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0,
        emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 1,
        transparent: !!o.transparent, opacity: o.opacity ?? 1,
      });
    },
    matBasicMap(tex) {
      return new THREE.MeshBasicMaterial({ map: tex });
    },
  };

  /* ---------- 1. osmon va yorugʻlik ---------- */
  progress(0.05, "Osmon va yorugʻlik");
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { topColor: { value: new THREE.Color(SKY.day.top) }, bottomColor: { value: new THREE.Color(SKY.day.bottom) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.5 + 0.05, 0.0, 1.0); gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.7)), 1.0); }",
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  const sunDir = new THREE.Vector3(0.5, 0.75, 0.35).normalize();
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
  sunDisc.position.copy(sunDir).multiplyScalar(360);
  scene.add(sunDisc);
  const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, fog: false }));
  moonDisc.position.set(-0.55, 0.6, -0.45).normalize().multiplyScalar(360);
  scene.add(moonDisc);

  const starPos = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2;
    const e = Math.acos(rng() * 0.92 + 0.05);
    starPos[i * 3] = Math.sin(e) * Math.cos(a) * 390;
    starPos[i * 3 + 1] = Math.cos(e) * 390;
    starPos[i * 3 + 2] = Math.sin(e) * Math.sin(a) * 390;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
  stars.frustumCulled = false;
  scene.add(stars);

  const hemi = new THREE.HemisphereLight(SKY.day.hemiSky, SKY.day.hemiGround, SKY.day.hemi);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(SKY.day.sunColor, SKY.day.sun);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  const sc = sun.shadow.camera;
  sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 140;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const sunOffset = sunDir.clone().multiplyScalar(60);

  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, fog: false });
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    const parts = 4 + Math.floor(rng() * 3);
    for (let k = 0; k < parts; k++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(5 + rng() * 5, 10, 8), cloudMat);
      m.position.set(k * 7 - parts * 3, rng() * 2, (rng() - 0.5) * 5);
      m.scale.y = 0.55;
      c.add(m);
    }
    const a = rng() * Math.PI * 2;
    const r = 70 + rng() * 120;
    c.position.set(Math.cos(a) * r, 55 + rng() * 25, Math.sin(a) * r);
    scene.add(c);
    clouds.push(c);
  }
  await nextFrame();

  /* ---------- 2. yer va yoʻllar ---------- */
  progress(0.22, "Yer va yoʻllar");
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ map: TX.grassTexture(120), roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const pathMat = (rx, ry) =>
    new THREE.MeshStandardMaterial({ map: TX.pathTexture(rx, ry), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const pathSegments = [];
  const strip = (ax, az, bx, bz, width) => {
    const len = Math.hypot(bx - ax, bz - az);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len), pathMat(width / 2, len / 2));
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    const holder = new THREE.Group();
    holder.position.set((ax + bx) / 2, 0.03, (az + bz) / 2);
    holder.rotation.y = Math.atan2(bx - ax, bz - az);
    holder.add(m);
    scene.add(holder);
    pathSegments.push([ax, az, bx, bz]);
  };

  // plaza
  const plazaStone = new THREE.MeshStandardMaterial({
    map: TX.stoneTexture("#c9c2b0", 4, 4), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(7.6, 48), plazaStone);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.04;
  plaza.receiveShadow = true;
  scene.add(plaza);
  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(7.6, 8.2, 48),
    new THREE.MeshStandardMaterial({ color: 0x8c8678, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.045;
  scene.add(plazaRing);

  // markaziy kristall (avvalgi oʻyindagi markaziy obyekt saqlangan)
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0x8a96a0, roughness: 0.5, metalness: 0.3 }));
  pedestal.position.y = 0.3;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  scene.add(pedestal);
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x33d6b5, emissive: 0x16a98c, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.92 });
  glows.push({ mat: crystalMat, day: 0.7, night: 1.7 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), crystalMat);
  crystal.scale.set(1, 1.6, 1);
  crystal.position.y = 2.5;
  crystal.castShadow = true;
  scene.add(crystal);
  const crystalRing = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.06, 8, 40), new THREE.MeshStandardMaterial({ color: 0xcfeaf0, emissive: 0x7fd6e0, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.5 }));
  crystalRing.position.y = 2.5;
  scene.add(crystalRing);
  const crystalLight = new THREE.PointLight(0x4fffd6, 0, 16, 1.6);
  crystalLight.position.y = 2.6;
  scene.add(crystalLight);
  colliders.push(makeCircle(0, 0, 2.0));
  anim.push((dt, t) => {
    crystal.rotation.y = t * 0.6;
    crystal.position.y = 2.5 + Math.sin(t * 1.4) * 0.12;
    crystalRing.rotation.x = Math.PI / 2 + Math.sin(t * 0.7) * 0.35;
    crystalRing.rotation.y = t * 0.9;
  });

  // oʻrindiqlar
  const benchWood = new THREE.MeshStandardMaterial({ map: TX.woodTexture("#8a5d3b", 1, 1), roughness: 0.8 });
  const benchIron = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.5, metalness: 0.6 });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const bx = Math.cos(a) * 6.6;
    const bz = Math.sin(a) * 6.6;
    const b = new THREE.Group();
    b.position.set(bx, 0, bz);
    b.rotation.y = Math.atan2(-bx, -bz);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.5), benchWood);
    seat.position.y = 0.5;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.08), benchWood);
    back.position.set(0, 0.85, -0.22);
    back.rotation.x = -0.12;
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.5), benchIron);
    l1.position.set(-0.8, 0.25, 0);
    const l2 = l1.clone();
    l2.position.x = 0.8;
    for (const m of [seat, back, l1, l2]) {
      m.castShadow = true;
      m.receiveShadow = true;
      b.add(m);
    }
    scene.add(b);
    colliders.push(makeObb(bx, bz, 0.95, 0.3, b.rotation.y, 1.0));
  }
  await nextFrame();

  /* ---------- 3. binolar ---------- */
  progress(0.4, "Binolar");
  const houses = [];
  for (const def of HOUSE_DEFS) {
    const built = def.build(ctx);
    const yaw = Math.atan2(-def.x, -def.z); // eshik markazga qaragan
    built.group.position.set(def.x, 0, def.z);
    built.group.rotation.y = yaw;
    scene.add(built.group);

    for (const c of built.colliders) {
      const w = localToWorld(def.x, def.z, yaw, c.lx, c.lz);
      colliders.push(c.r != null ? makeCircle(w.x, w.z, c.r, c.top ?? 12) : makeObb(w.x, w.z, c.hx, c.hz, yaw, c.top ?? 12));
    }
    for (const p of built.platforms) {
      const w = localToWorld(def.x, def.z, yaw, p.lx, p.lz);
      platforms.push(makeObb(w.x, w.z, p.hx, p.hz, yaw, p.top));
    }

    const cw = localToWorld(def.x, def.z, yaw, built.door.center.x, built.door.center.z);
    const out = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const door = {
      id: def.id,
      title: def.title,
      pivot: built.door.pivot,
      open: 0,
      target: 0,
      center: new THREE.Vector3(cw.x, built.door.center.y, cw.z),
      out,
      yaw,
      // oʻyinchi qaytib chiqqanda paydo boʻladigan nuqta (eshik oldida)
      anchor: { x: cw.x + out.x * 2.1, z: cw.z + out.z * 2.1 },
    };
    doors.push(door);
    houses.push({ id: def.id, title: def.title, x: def.x, z: def.z, yaw });
    // yoʻl: plazadan eshik oldigacha
    strip(0, 0, cw.x + out.x * 2.6, cw.z + out.z * 2.6, 3.4);
    await nextFrame();
  }
  progress(0.62, "Yoʻllar va landshaft");

  /* ---------- 4. daraxtlar va landshaft ---------- */
  const isFree = (x, z, margin = 0) => {
    if (Math.hypot(x, z) < 9.5 + margin) return false;
    for (const h of houses) if (Math.hypot(x - h.x, z - h.z) < 13 + margin) return false;
    for (const s of pathSegments) if (segDist(x, z, s[0], s[1], s[2], s[3]) < 3.2 + margin) return false;
    return true;
  };

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const trees = [];
  const target = Math.round(70 * quality.trees);
  let guard = 0;
  while (trees.length < target && guard++ < 4000) {
    const a = rng() * Math.PI * 2;
    const r = 12 + Math.sqrt(rng()) * 55;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isFree(x, z, 1.5)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
    trees.push({ x, z, s: 0.8 + rng() * 0.8, pine: rng() < 0.35, ry: rng() * 6.28 });
  }
  const round = trees.filter((t) => !t.pine);
  const pines = trees.filter((t) => t.pine);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 2.4, 7);
  trunkGeo.translate(0, 1.2, 0);
  instanced(scene, trunkGeo, trunkMat, trees.map((t) => ({ x: t.x, y: 0, z: t.z, s: t.s, ry: t.ry })));
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const greens = [0x4f9a47, 0x5aa84f, 0x3f8a4a, 0x6bb35a, 0x468f52];
  const col = new THREE.Color();
  instanced(scene, blobGeo, leafMat, round.map((t) => ({ x: t.x, y: 2.9 * t.s, z: t.z, sx: 1.7 * t.s, sy: 1.45 * t.s, sz: 1.7 * t.s, ry: t.ry })), {
    colors: (i) => col.set(greens[i % greens.length]).offsetHSL(((i * 37) % 10) / 400, 0, ((i * 13) % 10) / 300),
  });
  instanced(scene, blobGeo, leafMat, round.map((t) => ({ x: t.x + 0.4 * t.s, y: 4.1 * t.s, z: t.z - 0.2 * t.s, sx: 1.2 * t.s, sy: 1.05 * t.s, sz: 1.2 * t.s, ry: t.ry })), {
    colors: (i) => col.set(greens[(i + 2) % greens.length]).offsetHSL(0, 0, 0.03),
  });
  const coneA = new THREE.ConeGeometry(1.5, 2.8, 8);
  const coneB = new THREE.ConeGeometry(1.1, 2.4, 8);
  const pineCols = [0x2f6f4a, 0x2a6644, 0x367a52];
  instanced(scene, coneA, leafMat, pines.map((t) => ({ x: t.x, y: 3.1 * t.s, z: t.z, s: t.s * 1.05, ry: t.ry })), { colors: (i) => col.set(pineCols[i % 3]) });
  instanced(scene, coneB, leafMat, pines.map((t) => ({ x: t.x, y: 4.6 * t.s, z: t.z, s: t.s * 1.05, ry: t.ry })), { colors: (i) => col.set(pineCols[(i + 1) % 3]) });
  for (const t of trees) if (Math.hypot(t.x, t.z) < WORLD.bound + 3) colliders.push(makeCircle(t.x, t.z, 0.35 * t.s + 0.1));

  // butalar, gullar, toshlar
  const bushes = [];
  const flowers = [];
  const rocks = [];
  for (let i = 0; i < 400 && (bushes.length < 40 || flowers.length < 140 || rocks.length < 24); i++) {
    const a = rng() * Math.PI * 2;
    const r = 10 + Math.sqrt(rng()) * 54;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isFree(x, z, 0.3)) continue;
    if (bushes.length < 40 && rng() < 0.4) bushes.push({ x, y: 0.35, z, s: 0.5 + rng() * 0.5, sy: 0.7 });
    else if (rocks.length < 24 && rng() < 0.25) rocks.push({ x, y: 0.2, z, s: 0.3 + rng() * 0.6, ry: rng() * 6, sy: 0.7 });
    else if (flowers.length < 140) {
      for (let k = 0; k < 4 && flowers.length < 140; k++) flowers.push({ x: x + (rng() - 0.5) * 1.8, y: 0.2, z: z + (rng() - 0.5) * 1.8, s: 0.11 + rng() * 0.06 });
    }
  }
  instanced(scene, new THREE.IcosahedronGeometry(1, 1), leafMat, bushes, { colors: (i) => col.set(greens[(i + 1) % greens.length]).offsetHSL(0, -0.05, -0.04) });
  const flowerCols = [0xf26b8a, 0xf7d154, 0xffffff, 0xb78cf0, 0xff9a4d];
  instanced(scene, new THREE.SphereGeometry(1, 6, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), flowers, { cast: false, colors: (i) => col.set(flowerCols[i % flowerCols.length]) });
  instanced(scene, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x8d9097, roughness: 1, flatShading: true }), rocks);
  for (const b of bushes) colliders.push(makeCircle(b.x, b.z, b.s * 0.8));
  for (const r of rocks) colliders.push(makeCircle(r.x, r.z, r.s * 0.85));

  // uzoqdagi togʻlar
  const hills = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rng() * 0.2;
    const r = 110 + rng() * 45;
    const h = 16 + rng() * 22;
    hills.push({ x: Math.cos(a) * r, y: h / 2 - 1, z: Math.sin(a) * r, sx: 20 + rng() * 14, sy: h, sz: 20 + rng() * 14 });
  }
  const hillCol = new THREE.Color();
  instanced(scene, new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), hills, {
    cast: false, receive: false, colors: (i) => hillCol.setHSL(0.36 + (i % 4) * 0.015, 0.3, 0.32 + (i % 3) * 0.04),
  });
  await nextFrame();

  /* ---------- 5. chiroqlar ---------- */
  progress(0.85, "Bezaklar");
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b3035, roughness: 0.5, metalness: 0.6 });
  const lampSpots = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    lampSpots.push([Math.cos(a) * 10.5, Math.sin(a) * 10.5]);
  }
  for (const d of doors) {
    const nx = -d.out.z;
    const nz = d.out.x;
    for (const s of [-1, 1]) lampSpots.push([d.center.x + d.out.x * 4.6 + nx * 3.3 * s, d.center.z + d.out.z * 4.6 + nz * 3.3 * s]);
  }
  for (const [x, z] of lampSpots) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.3, 8), poleMat);
    pole.position.set(x, 1.65, z);
    pole.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), emissiveBulb);
    head.position.set(x, 3.4, z);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.25, 12), poleMat);
    cap.position.set(x, 3.7, z);
    scene.add(pole, head, cap);
    colliders.push(makeCircle(x, z, 0.2));
  }

  /* ---------- holat va yangilash ---------- */
  let night = false;
  function setNight(isNight) {
    night = !!isNight;
    const p = night ? SKY.night : SKY.day;
    skyMat.uniforms.topColor.value.set(p.top);
    skyMat.uniforms.bottomColor.value.set(p.bottom);
    scene.fog.color.set(p.fog);
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemi;
    sun.color.set(p.sunColor);
    sun.intensity = p.sun;
    sunDisc.visible = !night;
    moonDisc.visible = night;
    stars.visible = night;
    cloudMat.color.set(night ? 0x2a3550 : 0xffffff);
    cloudMat.opacity = night ? 0.7 : 0.92;
    for (const g of glows) g.mat.emissiveIntensity = night ? g.night : g.day;
    for (const l of interiorLights) l.light.intensity = night ? l.night : l.day;
    crystalLight.intensity = night ? 18 : 0;
  }
  setNight(false);

  function update(dt, t, focus) {
    for (const fn of anim) fn(dt, t);
    for (const d of doors) {
      d.open = damp(d.open, d.target, 5, dt);
      d.pivot.rotation.y = d.open * 1.9;
    }
    if (focus) {
      sun.target.position.set(focus.x, 0, focus.z);
      sun.position.set(focus.x + sunOffset.x, sunOffset.y, focus.z + sunOffset.z);
      sky.position.set(focus.x, 0, focus.z);
      sunDisc.position.copy(sunDir).multiplyScalar(360).add(sky.position);
      moonDisc.position.set(-0.55, 0.6, -0.45).normalize().multiplyScalar(360).add(sky.position);
      stars.position.copy(sky.position);
    }
    for (const c of clouds) {
      c.position.x += dt * 1.1;
      if (c.position.x > 200) c.position.x = -200;
    }
  }

  const world = {
    scene, colliders, platforms, doors, houses, bound: WORLD.bound,
    spawn: WORLD.spawn,
    setNight, update,
    get isNight() { return night; },
    door: (id) => doors.find((d) => d.id === id) || null,
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) {
          for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose();
          m.dispose();
        }
        if (o.isInstancedMesh) o.dispose();
      });
      anim.length = 0;
    },
  };
  progress(1, "Tayyor");
  return world;
}
