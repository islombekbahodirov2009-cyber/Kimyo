/* OʻKJ — oʻyin: uchta bino (har biri alohida arxitektura, haqiqiy eshik, deraza, nom taxtasi, interyer)
 *
 * Har bir quruvchi mahalliy koordinatalarda ishlaydi: +Z — eshik tomoni, yer sathi y = 0.
 * Qaytaradi: { group, door:{pivot, center, width}, colliders[], platforms[] }
 *   colliders: {lx,lz,hx,hz,top} (quti) yoki {lx,lz,r} (doira)
 *   platforms: {lx,lz,hx,hz,top} (yurish mumkin boʻlgan pogʻonalar)
 */
import * as THREE from "three";
import * as TX from "./textures.js";

const geoBox = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function mesh(parent, geo, material, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
  if (o.scale) m.scale.set(o.scale[0], o.scale[1], o.scale[2]);
  m.castShadow = o.cast !== false;
  m.receiveShadow = o.receive !== false;
  parent.add(m);
  return m;
}

const box = (p, w, h, d, material, x, y, z, o) => mesh(p, geoBox(w, h, d), material, x, y, z, o);

/** Eshik: boʻgʻimi chap tomonda, ichkariga ochiladi. */
function makeDoor(parent, { x, y, z, w, h, leafMat, trimMat, porthole = null, knobMat }) {
  const pivot = new THREE.Group();
  pivot.position.set(x - w / 2, y, z);
  parent.add(pivot);
  box(pivot, w, h, 0.09, leafMat, w / 2, h / 2, 0);
  box(pivot, w * 0.34, h * 0.36, 0.03, trimMat, w * 0.27, h * 0.27, 0.05, { receive: false });
  box(pivot, w * 0.34, h * 0.36, 0.03, trimMat, w * 0.73, h * 0.27, 0.05, { receive: false });
  box(pivot, w * 0.34, h * 0.3, 0.03, trimMat, w * 0.27, h * 0.75, 0.05, { receive: false });
  box(pivot, w * 0.34, h * 0.3, 0.03, trimMat, w * 0.73, h * 0.75, 0.05, { receive: false });
  if (porthole) {
    mesh(pivot, new THREE.CylinderGeometry(0.28, 0.28, 0.12, 20), porthole, w / 2, h * 0.7, 0.01, { rot: [Math.PI / 2, 0, 0], cast: false });
  }
  mesh(pivot, new THREE.SphereGeometry(0.06, 10, 8), knobMat, w - 0.15, h * 0.48, 0.1);
  mesh(pivot, new THREE.SphereGeometry(0.06, 10, 8), knobMat, w - 0.15, h * 0.48, -0.1);
  return pivot;
}

/** Old devor: eshik uchun teshik qoldiriladi. */
function frontWall(parent, { width, height, thick, doorW, doorH, material, y, z }) {
  const side = (width - doorW) / 2;
  box(parent, side, height, thick, material, -(doorW / 2 + side / 2), y + height / 2, z);
  box(parent, side, height, thick, material, doorW / 2 + side / 2, y + height / 2, z);
  box(parent, doorW, height - doorH, thick, material, 0, y + doorH + (height - doorH) / 2, z);
}

function window3(parent, ctx, { x, y, z, w, h, rotY = 0, frameMat }) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  parent.add(grp);
  box(grp, w + 0.22, h + 0.22, 0.1, frameMat, 0, 0, 0.02);
  box(grp, w, h, 0.08, ctx.glass, 0, 0, 0.06, { cast: false });
  box(grp, 0.06, h, 0.1, frameMat, 0, 0, 0.09, { cast: false });
  box(grp, w, 0.06, 0.1, frameMat, 0, 0, 0.09, { cast: false });
  box(grp, w + 0.4, 0.1, 0.3, frameMat, 0, -h / 2 - 0.16, 0.14);
  return grp;
}

function flowerBox(parent, ctx, x, y, z, w, woodMat) {
  box(parent, w, 0.28, 0.32, woodMat, x, y, z);
  const colors = [0xe85d75, 0xf2c14e, 0xf4f1de, 0xb56cd8];
  const n = Math.floor(w / 0.22);
  const leaf = ctx.mat(0x3f8f4a, { rough: 0.9 });
  for (let i = 0; i < n; i++) {
    const fx = x - w / 2 + 0.12 + (i * (w - 0.24)) / Math.max(1, n - 1);
    mesh(parent, new THREE.SphereGeometry(0.1, 8, 6), leaf, fx, y + 0.2, z, { cast: false });
    mesh(parent, new THREE.SphereGeometry(0.07, 8, 6), ctx.mat(colors[i % colors.length], { rough: 0.6 }), fx, y + 0.33, z + 0.02, { cast: false });
  }
}

function sign(parent, ctx, texture, w, h, x, y, z) {
  const m = new THREE.MeshStandardMaterial({
    map: texture, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.6,
  });
  ctx.glows.push({ mat: m, day: 0.05, night: 0.55 });
  mesh(parent, new THREE.PlaneGeometry(w, h), m, x, y, z, { cast: false });
  return m;
}

function gableGeo(width, height, depth) {
  const s = new THREE.Shape();
  s.moveTo(-width / 2, 0);
  s.lineTo(width / 2, 0);
  s.lineTo(0, height);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Ikki qiyalikli tom (tizma Z boʻylab). */
function gabledRoof(parent, { halfW, rise, depth, over, y, z, material, thick = 0.22 }) {
  const a = Math.atan2(rise, halfW);
  const len = (halfW + over) / Math.cos(a);
  for (const s of [-1, 1]) {
    const cx = (s * (halfW + over)) / 2;
    const cy = y + rise - (rise * (halfW + over)) / (2 * halfW) + thick * 0.5 / Math.cos(a);
    box(parent, len, thick, depth, material, cx, cy, z, { rot: [0, 0, -s * a] });
  }
  box(parent, 0.35, 0.18, depth, material, 0, y + rise + 0.08, z);
}

function interiorLight(parent, ctx, x, y, z, color = 0xffd9a0) {
  const l = new THREE.PointLight(color, 4, 11, 1.6);
  l.position.set(x, y, z);
  l.castShadow = false;
  parent.add(l);
  ctx.interiorLights.push({ light: l, day: 3, night: 26 });
  mesh(parent, new THREE.SphereGeometry(0.16, 10, 8), ctx.emissiveBulb, x, y + 0.04, z, { cast: false });
}

/* ===================================================================== */
/*  1. MASALALAR UYI — iliq, gʻisht-suvoq, terrakota tomli, ustaxona uslubi  */
/* ===================================================================== */

export function buildProblemsHouse(ctx) {
  const g = new THREE.Group();
  g.name = "house-problems";
  const wallM = ctx.mat(0xffffff, { map: TX.plasterTexture("#ead4a6", 3, 1.5), rough: 0.92 });
  const stoneM = ctx.mat(0xffffff, { map: TX.stoneTexture("#b4aa98", 5, 1), rough: 0.95 });
  const roofM = ctx.mat(0xffffff, { map: TX.roofTexture("#b5532f", 5, 2), rough: 0.8 });
  const woodM = ctx.mat(0xffffff, { map: TX.woodTexture("#7a4e2e", 1, 1), rough: 0.8 });
  const darkWood = ctx.mat(0x4d3220, { rough: 0.75 });
  const floorM = ctx.mat(0xffffff, { map: TX.woodTexture("#a8754a", 3, 3), rough: 0.7 });
  const brass = ctx.mat(0xc9a24a, { rough: 0.3, metal: 0.8 });

  const W = 10, D = 8, H = 4.4, P = 0.45;
  const doorW = 1.7, doorH = 2.7;

  box(g, W + 0.8, P, D + 0.8, stoneM, 0, P / 2, 0);
  box(g, W - 0.6, 0.08, D - 0.6, floorM, 0, P + 0.04, 0, { cast: false });
  box(g, W, H, 0.4, wallM, 0, P + H / 2, -D / 2 + 0.2);
  box(g, 0.4, H, D, wallM, -W / 2 + 0.2, P + H / 2, 0);
  box(g, 0.4, H, D, wallM, W / 2 - 0.2, P + H / 2, 0);
  frontWall(g, { width: W, height: H, thick: 0.4, doorW, doorH, material: wallM, y: P, z: D / 2 - 0.2 });
  box(g, W, 0.2, D, wallM, 0, P + H + 0.1, 0);

  // old va orqa shipli uchburchaklar
  const gh = 2.6;
  for (const zz of [D / 2 - 0.2, -D / 2 + 0.2]) {
    mesh(g, gableGeo(W, gh, 0.4), wallM, 0, P + H + 0.2, zz);
  }
  gabledRoof(g, { halfW: W / 2, rise: gh, depth: D + 0.9, over: 0.7, y: P + H + 0.2, z: 0, material: roofM });

  // mo'ri
  box(g, 0.9, 3.0, 0.9, stoneM, -2.6, P + H + 1.6, -1.6);
  box(g, 1.1, 0.2, 1.1, darkWood, -2.6, P + H + 3.2, -1.6);

  // eshik
  const frameZ = D / 2 - 0.2;
  box(g, 0.14, doorH + 0.14, 0.5, darkWood, -doorW / 2 - 0.07, P + (doorH + 0.14) / 2, frameZ + 0.02);
  box(g, 0.14, doorH + 0.14, 0.5, darkWood, doorW / 2 + 0.07, P + (doorH + 0.14) / 2, frameZ + 0.02);
  box(g, doorW + 0.35, 0.16, 0.5, darkWood, 0, P + doorH + 0.07, frameZ + 0.02);
  const pivot = makeDoor(g, { x: 0, y: P + 0.02, z: frameZ + 0.02, w: doorW - 0.06, h: doorH - 0.04, leafMat: woodM, trimMat: darkWood, knobMat: brass });
  pivot.position.x = -(doorW - 0.06) / 2;

  // oynalar
  for (const sx of [-1, 1]) {
    window3(g, ctx, { x: sx * 3.2, y: P + 2.4, z: D / 2 + 0.02, w: 1.5, h: 1.4, frameMat: darkWood });
    flowerBox(g, ctx, sx * 3.2, P + 1.45, D / 2 + 0.3, 1.9, darkWood);
    for (const zz of [-1.7, 1.5]) {
      window3(g, ctx, { x: sx * (W / 2 + 0.02), y: P + 2.4, z: zz, w: 1.2, h: 1.4, rotY: sx * Math.PI / 2, frameMat: darkWood });
    }
  }
  // dumaloq shipdagi deraza
  mesh(g, new THREE.CylinderGeometry(0.62, 0.62, 0.1, 24), ctx.glass, 0, P + H + 1.0, D / 2 + 0.02, { rot: [Math.PI / 2, 0, 0], cast: false });
  mesh(g, new THREE.TorusGeometry(0.66, 0.07, 8, 28), darkWood, 0, P + H + 1.0, D / 2 + 0.06);

  // nom taxtasi
  sign(g, ctx, TX.signTexture("MASALALAR UYI", { bg: "#3a2a1c", fg: "#f6e6c0", border: "#d2a24a", sub: "Hisob-kitob va masalalar" }), 4.6, 1.15, 0, P + doorH + 0.95, D / 2 + 0.2);

  // mol bor (mini doska) — masalalar mavzusi
  const easel = new THREE.Group();
  easel.position.set(3.3, 0, D / 2 + 1.5);
  easel.rotation.y = -0.35;
  g.add(easel);
  box(easel, 0.08, 1.9, 0.08, darkWood, -0.55, 0.95, -0.3, { rot: [0.18, 0, 0] });
  box(easel, 0.08, 1.9, 0.08, darkWood, 0.55, 0.95, -0.3, { rot: [0.18, 0, 0] });
  box(easel, 0.08, 1.9, 0.08, darkWood, 0, 0.95, -0.55, { rot: [-0.2, 0, 0] });
  box(easel, 1.5, 1.05, 0.06, darkWood, 0, 1.35, 0);
  mesh(easel, new THREE.PlaneGeometry(1.38, 0.93), ctx.matBasicMap(TX.boardTexture(["n = m / M", "c = n / V", "pH = −lg[H⁺]"], { bg: "#24443b" })), 0, 1.35, 0.035, { cast: false });

  // interyer
  mesh(g, new THREE.PlaneGeometry(4.2, 2.1), ctx.matBasicMap(TX.boardTexture(["2H₂ + O₂ → 2H₂O", "M(H₂O) = 18 g/mol"], { bg: "#1f3b33", w: 640, h: 320 })), 0, P + 2.3, -D / 2 + 0.43, { cast: false });
  box(g, 2.6, 0.1, 1.1, darkWood, -1.4, P + 0.85, -1.4);
  for (const lx of [-2.5, -0.3]) for (const lz of [-1.8, -1.0]) box(g, 0.08, 0.8, 0.08, darkWood, lx, P + 0.45, lz);
  for (const sx of [-2.4, -1.2, 0]) box(g, 0.45, 0.45, 0.45, woodM, sx, P + 0.3, -0.2);
  box(g, 0.2, 3.2, 3.0, darkWood, W / 2 - 0.5, P + 1.6, 1.2);
  interiorLight(g, ctx, 0, P + H - 0.6, 0);

  // kirish pogʻonasi
  box(g, 3.6, 0.22, 1.4, stoneM, 0, 0.11, D / 2 + 0.4 + 0.7);

  // bezaklar: skameyka
  box(g, 1.8, 0.1, 0.5, woodM, -3.3, 0.5, D / 2 + 1.3);
  box(g, 1.8, 0.45, 0.08, woodM, -3.3, 0.8, D / 2 + 1.52);
  box(g, 0.1, 0.5, 0.45, darkWood, -4.05, 0.25, D / 2 + 1.3);
  box(g, 0.1, 0.5, 0.45, darkWood, -2.55, 0.25, D / 2 + 1.3);

  return {
    group: g,
    door: { pivot, center: new THREE.Vector3(0, P + 1.35, D / 2), width: doorW },
    colliders: [{ lx: 0, lz: 0, hx: W / 2 + 0.4, hz: D / 2 + 0.4, top: 9 }],
    platforms: [{ lx: 0, lz: D / 2 + 0.4 + 0.7, hx: 1.8, hz: 0.7, top: 0.22 }],
  };
}

/* ===================================================================== */
/*  2. NAZARIYA UYI — klassik, ustunli portiko, gumbaz, kutubxona           */
/* ===================================================================== */

export function buildTheoryHouse(ctx) {
  const g = new THREE.Group();
  g.name = "house-theory";
  const marble = ctx.mat(0xffffff, { map: TX.plasterTexture("#eceee8", 2, 1), rough: 0.6 });
  const stoneM = ctx.mat(0xffffff, { map: TX.stoneTexture("#d6d6cf", 4, 1), rough: 0.7 });
  const roofM = ctx.mat(0xffffff, { map: TX.roofTexture("#4d6b86", 6, 2), rough: 0.7 });
  const gold = ctx.mat(0xc9a24a, { rough: 0.3, metal: 0.85 });
  const domeM = ctx.mat(0x4f9a8f, { rough: 0.45, metal: 0.35 });
  const woodM = ctx.mat(0xffffff, { map: TX.woodTexture("#5a3b25", 1, 1), rough: 0.7 });
  const floorM = ctx.mat(0xe4dfd2, { rough: 0.35 });
  const navy = ctx.mat(0x1f2d4a, { rough: 0.6 });

  const bodyW = 9, bodyD = 7, bodyZ = -1.5; // z: -5 … 2
  const frontZ = bodyZ + bodyD / 2; // 2.0
  const FL = 0.54; // pol balandligi
  const WH = 4.6;
  const doorW = 2.0, doorH = 3.2;

  // pogʻonalar (koʻrinish; yurish uchun platforms ham bor)
  box(g, 11.6, 0.18, 1.6, stoneM, 0, 0.09, 6.0);
  box(g, 11.0, 0.36, 1.6, stoneM, 0, 0.18, 5.2);
  box(g, 10.4, FL, 5.6, stoneM, 0, FL / 2, 2.0 + 0.6);
  box(g, bodyW + 0.8, FL, bodyD + 0.4, stoneM, 0, FL / 2, bodyZ);
  box(g, bodyW - 0.6, 0.06, bodyD - 0.6, floorM, 0, FL + 0.03, bodyZ, { cast: false });

  // devorlar
  box(g, bodyW, WH, 0.4, marble, 0, FL + WH / 2, bodyZ - bodyD / 2 + 0.2);
  box(g, 0.4, WH, bodyD, marble, -bodyW / 2 + 0.2, FL + WH / 2, bodyZ);
  box(g, 0.4, WH, bodyD, marble, bodyW / 2 - 0.2, FL + WH / 2, bodyZ);
  frontWall(g, { width: bodyW, height: WH, thick: 0.4, doorW, doorH, material: marble, y: FL, z: frontZ - 0.2 });
  box(g, bodyW, 0.2, bodyD, marble, 0, FL + WH + 0.1, bodyZ);

  // ustunlar (asos, tanasi, kapitel)
  const colH = 3.9;
  const colXs = [-4.2, -2.52, -0.84, 0.84, 2.52, 4.2];
  const colZ = 3.5;
  const colliders = [{ lx: 0, lz: bodyZ, hx: bodyW / 2 + 0.4, hz: bodyD / 2 + 0.2, top: 12 }];
  for (const cx of colXs) {
    mesh(g, new THREE.CylinderGeometry(0.42, 0.46, 0.2, 18), stoneM, cx, FL + 0.1, colZ);
    mesh(g, new THREE.CylinderGeometry(0.3, 0.34, colH - 0.5, 20), marble, cx, FL + 0.2 + (colH - 0.5) / 2, colZ);
    box(g, 0.95, 0.22, 0.95, stoneM, cx, FL + colH - 0.1, colZ);
    mesh(g, new THREE.CylinderGeometry(0.42, 0.3, 0.2, 18), gold, cx, FL + colH - 0.28, colZ);
    colliders.push({ lx: cx, lz: colZ, r: 0.36 });
  }

  // arxitrav va fronton
  const topY = FL + colH + 0.02;
  box(g, 10.8, 0.7, 1.7, marble, 0, topY + 0.35, colZ);
  sign(g, ctx, TX.signTexture("NAZARIYA UYI", { bg: "#1f2d4a", fg: "#f7e7b4", border: "#c9a24a", sub: "Kimyo nazariyasi" }), 5.4, 0.62, 0, topY + 0.36, colZ + 0.86);
  const pedH = 1.7;
  mesh(g, gableGeo(10.8, pedH, 1.5), marble, 0, topY + 0.7, colZ);
  // fronton nishoni: atom
  const emblem = new THREE.Group();
  emblem.position.set(0, topY + 0.7 + 0.72, colZ + 0.78);
  g.add(emblem);
  mesh(emblem, new THREE.SphereGeometry(0.14, 12, 10), gold, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const ring = mesh(emblem, new THREE.TorusGeometry(0.5, 0.025, 6, 32), gold, 0, 0, 0, { rot: [0, 0, (i * Math.PI) / 3], scale: [1, 0.38, 1], cast: false });
    ring.rotation.z = (i * Math.PI) / 3;
  }

  // tom va gumbaz
  gabledRoof(g, { halfW: 5.0, rise: 1.7, depth: bodyD + 2.0, over: 0.5, y: FL + WH + 0.2, z: bodyZ + 1.2, material: roofM });
  mesh(g, new THREE.CylinderGeometry(2.1, 2.2, 0.9, 28), marble, 0, FL + WH + 1.95, bodyZ - 0.8);
  mesh(g, new THREE.SphereGeometry(2.0, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeM, 0, FL + WH + 2.4, bodyZ - 0.8);
  mesh(g, new THREE.CylinderGeometry(0.28, 0.34, 0.8, 12), marble, 0, FL + WH + 4.5, bodyZ - 0.8);
  mesh(g, new THREE.SphereGeometry(0.22, 12, 10), gold, 0, FL + WH + 5.05, bodyZ - 0.8);

  // eshik
  box(g, 0.16, doorH + 0.16, 0.5, gold, -doorW / 2 - 0.08, FL + (doorH + 0.16) / 2, frontZ - 0.18);
  box(g, 0.16, doorH + 0.16, 0.5, gold, doorW / 2 + 0.08, FL + (doorH + 0.16) / 2, frontZ - 0.18);
  box(g, doorW + 0.4, 0.18, 0.5, gold, 0, FL + doorH + 0.08, frontZ - 0.18);
  const pivot = makeDoor(g, { x: 0, y: FL + 0.02, z: frontZ - 0.18, w: doorW - 0.06, h: doorH - 0.04, leafMat: woodM, trimMat: navy, knobMat: gold });
  pivot.position.x = -(doorW - 0.06) / 2;

  // yon oynalar (baland, yuqori yarim doira)
  for (const sx of [-1, 1]) {
    for (const zz of [-3.4, -0.4]) {
      const wx = sx * (bodyW / 2 + 0.02);
      box(g, 0.1, 2.2, 1.1, ctx.glass, wx, FL + 2.3, zz, { cast: false });
      mesh(g, new THREE.CylinderGeometry(0.55, 0.55, 0.1, 18, 1, false, 0, Math.PI), ctx.glass, wx, FL + 3.4, zz, { rot: [0, 0, sx * Math.PI / 2], cast: false });
      box(g, 0.14, 0.12, 1.4, gold, wx, FL + 1.12, zz, { cast: false });
    }
  }

  // interyer: kitob javonlari
  const bookGeo = geoBox(0.14, 0.4, 0.3);
  const books = new THREE.InstancedMesh(bookGeo, ctx.mat(0xffffff, { rough: 0.8 }), 90);
  const tmp = new THREE.Object3D();
  const col = new THREE.Color();
  let bi = 0;
  const shelfSpots = [
    [0, bodyZ - bodyD / 2 + 0.7, 0],
    [-bodyW / 2 + 0.7, bodyZ - 1.2, Math.PI / 2],
    [bodyW / 2 - 0.7, bodyZ - 1.2, -Math.PI / 2],
  ];
  for (const [x, z, ry] of shelfSpots) {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = ry;
    sg.updateMatrix();
    g.add(sg);
    box(sg, 3.6, 3.0, 0.4, woodM, 0, FL + 1.5, 0);
    for (let r = 0; r < 4; r++) {
      box(sg, 3.5, 0.06, 0.44, woodM, 0, FL + 0.35 + r * 0.72, 0.02);
      for (let k = 0; k < 7 && bi < 90; k++) {
        tmp.position.set(-1.5 + k * 0.5, FL + 0.58 + r * 0.72, 0.12);
        tmp.rotation.set(0, 0, 0);
        tmp.updateMatrix();
        books.setMatrixAt(bi, new THREE.Matrix4().multiplyMatrices(sg.matrix, tmp.matrix));
        books.setColorAt(bi, col.setHSL((bi * 0.137) % 1, 0.45, 0.42));
        bi++;
      }
    }
  }
  books.count = bi;
  books.instanceMatrix.needsUpdate = true;
  if (books.instanceColor) books.instanceColor.needsUpdate = true;
  books.castShadow = true;
  g.add(books);
  box(g, 2.6, 0.12, 1.2, woodM, 0.2, FL + 0.85, bodyZ);
  box(g, 0.12, 0.8, 0.12, woodM, -0.9, FL + 0.4, bodyZ - 0.4);
  box(g, 0.12, 0.8, 0.12, woodM, 1.3, FL + 0.4, bodyZ - 0.4);
  box(g, 0.12, 0.8, 0.12, woodM, -0.9, FL + 0.4, bodyZ + 0.4);
  box(g, 0.12, 0.8, 0.12, woodM, 1.3, FL + 0.4, bodyZ + 0.4);
  interiorLight(g, ctx, 0, FL + WH - 0.7, bodyZ);

  // bezak: glob haykallari va oʻrindiqlar
  for (const sx of [-1, 1]) {
    box(g, 0.9, 0.9, 0.9, stoneM, sx * 7.2, 0.45, 5.0);
    mesh(g, new THREE.SphereGeometry(0.55, 20, 14), domeM, sx * 7.2, 1.45, 5.0);
    mesh(g, new THREE.TorusGeometry(0.62, 0.04, 6, 28), gold, sx * 7.2, 1.45, 5.0, { rot: [0.4, 0, 0.3] });
    colliders.push({ lx: sx * 7.2, lz: 5.0, r: 0.6 });
  }

  // Koʻrinishdagi pogʻonalarga mos: 0.54 (z ≤ 5.4) → 0.36 (5.4–6.0) → 0.18 (6.0–6.8)
  const platforms = [
    { lx: 0, lz: 2.6, hx: 5.2, hz: 2.8, top: FL },
    { lx: 0, lz: 5.7, hx: 5.5, hz: 0.3, top: 0.36 },
    { lx: 0, lz: 6.4, hx: 5.8, hz: 0.4, top: 0.18 },
  ];
  return {
    group: g,
    door: { pivot, center: new THREE.Vector3(0, FL + 1.6, frontZ), width: doorW },
    colliders,
    platforms,
  };
}

/* ===================================================================== */
/*  3. REAKSIYALAR UYI — zamonaviy laboratoriya, shisha minora, kolba       */
/* ===================================================================== */

export function buildReactionsHouse(ctx) {
  const g = new THREE.Group();
  g.name = "house-reactions";
  const panel = ctx.mat(0xe3eef0, { rough: 0.45, metal: 0.25 });
  const teal = ctx.mat(0x2fa4a0, { rough: 0.4, metal: 0.4 });
  const dark = ctx.mat(0x233238, { rough: 0.5, metal: 0.5 });
  const steel = ctx.mat(0xaebcc2, { rough: 0.3, metal: 0.8 });
  const floorM = ctx.mat(0x7e8c92, { rough: 0.4 });
  const purple = ctx.mat(0x7a4fb0, { rough: 0.4, metal: 0.2 });
  const hazard = ctx.mat(0xffffff, { map: TX.hazardTexture(), rough: 0.6 });
  const towerGlass = new THREE.MeshStandardMaterial({
    color: 0xbfeaf0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false,
  });
  const liquidGreen = new THREE.MeshStandardMaterial({ color: 0x38e07a, emissive: 0x1fbf5f, emissiveIntensity: 0.9, roughness: 0.3, transparent: true, opacity: 0.8 });
  const liquidPurple = new THREE.MeshStandardMaterial({ color: 0xb36cff, emissive: 0x8a3dff, emissiveIntensity: 0.9, roughness: 0.3, transparent: true, opacity: 0.85 });
  ctx.glows.push({ mat: liquidGreen, day: 0.7, night: 1.8 }, { mat: liquidPurple, day: 0.7, night: 1.8 });

  const W = 10, D = 7.6, H = 4.4, P = 0.3;
  const doorW = 1.8, doorH = 2.7;

  box(g, W + 1.2, P, D + 1.2, floorM, 0, P / 2, 0);
  box(g, W, H, 0.4, panel, 0, P + H / 2, -D / 2 + 0.2);
  box(g, 0.4, H, D, panel, -W / 2 + 0.2, P + H / 2, 0);
  box(g, 0.4, H, D, panel, W / 2 - 0.2, P + H / 2, 0);
  frontWall(g, { width: W, height: H, thick: 0.4, doorW, doorH, material: panel, y: P, z: D / 2 - 0.2 });
  box(g, W + 0.4, 0.35, D + 0.4, dark, 0, P + H + 0.17, 0);
  box(g, W + 0.4, 0.6, 0.25, panel, 0, P + H + 0.65, D / 2 + 0.05);
  box(g, W + 0.4, 0.6, 0.25, panel, 0, P + H + 0.65, -D / 2 - 0.05);
  box(g, 0.25, 0.6, D + 0.4, panel, -W / 2 - 0.05, P + H + 0.65, 0);
  box(g, 0.25, 0.6, D + 0.4, panel, W / 2 + 0.05, P + H + 0.65, 0);

  // lenta oynalar
  for (const sx of [-1, 1]) {
    box(g, 3.0, 1.1, 0.12, dark, sx * 3.35, P + 2.6, D / 2 + 0.02);
    box(g, 2.8, 0.9, 0.1, ctx.glass, sx * 3.35, P + 2.6, D / 2 + 0.07, { cast: false });
  }
  for (const zz of [-1.5, 1.5]) {
    box(g, 0.12, 1.1, 2.4, dark, W / 2 + 0.02, P + 2.6, zz);
    box(g, 0.1, 0.9, 2.2, ctx.glass, W / 2 + 0.07, P + 2.6, zz, { cast: false });
  }

  // eshik (metall, tuynukli) va ogohlantiruvchi chiziq
  box(g, 0.16, doorH + 0.14, 0.5, teal, -doorW / 2 - 0.08, P + (doorH + 0.14) / 2, D / 2 - 0.18);
  box(g, 0.16, doorH + 0.14, 0.5, teal, doorW / 2 + 0.08, P + (doorH + 0.14) / 2, D / 2 - 0.18);
  box(g, doorW + 0.4, 0.16, 0.5, teal, 0, P + doorH + 0.07, D / 2 - 0.18);
  const pivot = makeDoor(g, { x: 0, y: P + 0.02, z: D / 2 - 0.18, w: doorW - 0.06, h: doorH - 0.04, leafMat: steel, trimMat: dark, porthole: ctx.glass, knobMat: purple });
  pivot.position.x = -(doorW - 0.06) / 2;
  box(g, doorW + 0.5, 0.3, 0.1, hazard, 0, P + doorH + 0.38, D / 2 + 0.04);

  box(g, 4.0, 0.15, 1.2, steel, 0, 0.075, D / 2 + 0.6 + 0.6);

  // nom taxtasi
  sign(g, ctx, TX.signTexture("REAKSIYALAR UYI", { bg: "#0f1d22", fg: "#7dffb0", border: "#2fa4a0", sub: "Kimyoviy reaksiyalar" }), 4.8, 1.2, 0, P + doorH + 1.15, D / 2 + 0.12);

  // shisha minora (suyuqlik va pufakchalar)
  const tx = -6.4, tz = -0.9, tr = 1.95, th = 7.4;
  mesh(g, new THREE.CylinderGeometry(tr, tr, th, 28, 1, true), towerGlass, tx, P + th / 2, tz, { cast: false });
  mesh(g, new THREE.CylinderGeometry(tr - 0.25, tr - 0.25, 4.6, 24), liquidGreen, tx, P + 2.4, tz, { cast: false });
  mesh(g, new THREE.CylinderGeometry(tr + 0.12, tr + 0.12, 0.35, 28), steel, tx, P + 0.18, tz);
  for (const ry of [2.6, 5.0]) mesh(g, new THREE.TorusGeometry(tr + 0.02, 0.07, 8, 32), steel, tx, P + ry, tz, { rot: [Math.PI / 2, 0, 0] });
  mesh(g, new THREE.ConeGeometry(tr + 0.35, 1.9, 28), teal, tx, P + th + 0.95, tz);
  mesh(g, new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), steel, tx, P + th + 2.6, tz);
  mesh(g, new THREE.SphereGeometry(0.13, 10, 8), purple, tx, P + th + 3.55, tz);
  const bubbleGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xd8ffe6, emissive: 0x9affc0, emissiveIntensity: 0.6, transparent: true, opacity: 0.8 });
  const bubbles = [];
  for (let i = 0; i < 16; i++) {
    const b = mesh(g, bubbleGeo, bubbleMat, tx, P + 0.6, tz, { cast: false });
    bubbles.push({ b, a: ctx.rng() * Math.PI * 2, r: ctx.rng() * (tr - 0.7), s: 0.5 + ctx.rng() * 0.8, o: ctx.rng() * 4.4 });
  }
  ctx.anim.push((dt, t) => {
    for (const q of bubbles) {
      const h = (t * q.s + q.o) % 4.4;
      q.b.position.set(tx + Math.cos(q.a + t * 0.3) * q.r, P + 0.5 + h, tz + Math.sin(q.a + t * 0.3) * q.r);
      q.b.scale.setScalar(0.6 + 0.5 * Math.sin((h / 4.4) * Math.PI));
    }
  });

  // tom ustidagi katta Erlenmeyer kolbasi
  const flaskPts = [[0.001, 0], [1.5, 0], [1.46, 0.1], [1.1, 0.9], [0.62, 1.7], [0.46, 2.1], [0.46, 2.6], [0.58, 2.7], [0.58, 2.8]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const flaskX = 2.3;
  const flaskZ = -1.2;
  const flaskBase = P + H + 0.9;
  mesh(g, new THREE.LatheGeometry(flaskPts, 28), towerGlass, flaskX, flaskBase, flaskZ, { cast: false });
  const liq = [[0.001, 0.04], [1.4, 0.04], [1.36, 0.1], [1.05, 0.78], [0.9, 1.0], [0.001, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  mesh(g, new THREE.LatheGeometry(liq, 24), liquidPurple, flaskX, flaskBase, flaskZ, { cast: false });
  const fb = [];
  for (let i = 0; i < 8; i++) {
    const b = mesh(g, bubbleGeo, bubbleMat, flaskX, flaskBase + 0.5, flaskZ, { cast: false, scale: [0.7, 0.7, 0.7] });
    fb.push({ b, a: ctx.rng() * 6.28, r: ctx.rng() * 0.6, s: 0.4 + ctx.rng() * 0.5, o: ctx.rng() * 2 });
  }
  ctx.anim.push((dt, t) => {
    for (const q of fb) {
      const h = (t * q.s + q.o) % 1.7;
      q.b.position.set(flaskX + Math.cos(q.a + t * 0.5) * q.r * (1 - h / 2.4), flaskBase + 0.3 + h, flaskZ + Math.sin(q.a + t * 0.5) * q.r * (1 - h / 2.4));
    }
  });
  box(g, 3.4, 0.9, 3.4, dark, flaskX, P + H + 0.45, flaskZ);

  // quvurlar va idishlar (oʻng tomon)
  const tanks = [[W / 2 + 1.5, -2.2], [W / 2 + 1.5, 1.2]];
  const colliders = [
    { lx: 0, lz: 0, hx: W / 2 + 0.6, hz: D / 2 + 0.6, top: 10 },
    { lx: tx, lz: tz, r: tr + 0.15 },
  ];
  for (const [x, z] of tanks) {
    mesh(g, new THREE.CylinderGeometry(0.85, 0.85, 3.2, 20), steel, x, P + 1.6, z);
    mesh(g, new THREE.SphereGeometry(0.85, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel, x, P + 3.2, z);
    mesh(g, new THREE.TorusGeometry(0.87, 0.05, 6, 24), dark, x, P + 1.2, z, { rot: [Math.PI / 2, 0, 0] });
    colliders.push({ lx: x, lz: z, r: 0.95 });
  }
  mesh(g, new THREE.CylinderGeometry(0.12, 0.12, 3.4, 10), steel, W / 2 + 0.4, P + 3.2, -0.5, { rot: [Math.PI / 2, 0, 0] });
  mesh(g, new THREE.CylinderGeometry(0.1, 0.1, 2.2, 10), steel, W / 2 + 1.5, P + 3.6, -0.5, { rot: [0, 0, 0] });

  // interyer: laboratoriya stoli va kolbalar
  box(g, 5.0, 0.12, 1.3, dark, 1.2, P + 0.95, -1.8);
  box(g, 4.8, 0.85, 1.1, panel, 1.2, P + 0.45, -1.8);
  const beakerCols = [0x38e07a, 0xb36cff, 0xff8a3d, 0x4da3ff];
  beakerCols.forEach((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 });
    ctx.glows.push({ mat: m, day: 0.35, night: 1.0 });
    mesh(g, new THREE.CylinderGeometry(0.18, 0.2, 0.42, 14), m, -0.6 + i * 0.85, P + 1.22, -1.8, { cast: false });
    mesh(g, new THREE.CylinderGeometry(0.2, 0.22, 0.5, 14, 1, true), towerGlass, -0.6 + i * 0.85, P + 1.26, -1.8, { cast: false });
  });
  box(g, 2.4, 2.6, 0.9, panel, 2.9, P + 1.3, -D / 2 + 0.7);
  box(g, 2.0, 1.2, 0.1, ctx.glass, 2.9, P + 1.7, -D / 2 + 1.18, { cast: false });
  interiorLight(g, ctx, 0, P + H - 0.5, 0, 0xcfffea);

  return {
    group: g,
    door: { pivot, center: new THREE.Vector3(0, P + 1.35, D / 2), width: doorW },
    colliders,
    platforms: [{ lx: 0, lz: D / 2 + 0.6 + 0.6, hx: 2.0, hz: 0.6, top: 0.15 }],
  };
}
