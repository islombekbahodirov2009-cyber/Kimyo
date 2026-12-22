/* OʻKJ — oʻyin: skeletli inson personaji (kodda yaratiladi, tashqi model kerak emas)
 *
 * - Haqiqiy THREE.Skeleton va SkinnedMesh ishlatiladi (17 ta suyak).
 * - Tana qismlari bogʻinlar yaqinida suyaklar orasida silliq “vazn” bilan bogʻlangan.
 * - Oyoqlar ikki boʻgʻinli IK bilan yechiladi: tayanch oyoq yerga tegib turadi va sirpanmaydi.
 * - Animatsiyalar: idle, walk, run, jump (+qoʻnish), turn, interact. Hammasi silliq aralashadi.
 *
 * Personaj +Z tomonga qaraydi. Chap tomon = +X.
 */
import * as THREE from "three";
import { clamp, damp, lerp, smoothstep } from "./util.js";

export const DIM = Object.freeze({
  hipJointDrop: 0.05, // suyak (hips) markazidan son boʻgʻimigacha
  ankleY: 0.08,
  thigh: 0.45,
  shin: 0.42,
  hipX: 0.1,
});
const LEG = DIM.thigh + DIM.shin;

export const GAIT = Object.freeze({
  walkSpeed: 2.0,
  runSpeed: 4.2,
  stride: 0.7,
  dutyWalk: 0.6,
  dutyRun: 0.38,
  liftWalk: 0.09,
  liftRun: 0.2,
});

const COLORS = Object.freeze({
  skin: 0xdeaa82,
  coat: 0xf3f5f7,
  pants: 0x2c3b58,
  shoe: 0x3a2e2a,
  trim: 0x2a2f36,
  hair: 0x2b1b13,
  eyeWhite: 0xfbfbf8,
  iris: 0x3b2a1e,
  lips: 0x9a4a4a,
  lens: 0x7fd0ff,
  strap: 0x1f6b57,
});

const UP = new THREE.Vector3(0, 1, 0);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------------------------- geometriya yordamchilari ---------------------------- */

function lathe(points, segments = 18) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
}

function finalizeSkin(geo, weightFn) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i);
    const list = weightFn(v);
    let sum = 0;
    for (let k = 0; k < list.length && k < 4; k++) {
      si[i * 4 + k] = list[k][0];
      sw[i * 4 + k] = list[k][1];
      sum += list[k][1];
    }
    if (sum <= 0) {
      sw[i * 4] = 1;
      sum = 1;
    }
    for (let k = 0; k < 4; k++) sw[i * 4 + k] /= sum;
  }
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  return geo;
}

/** p0 → p1 oʻqi boʻylab konussimon naycha; ixtiyoriy boʻrtma (mushak). */
function tubeGeo(p0, p1, r0, r1, bulge = 0, segments = 14, rings = 6) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  dir.normalize();
  const pts = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    pts.push([lerp(r0, r1, t) + bulge * Math.sin(Math.PI * t), t * len]);
  }
  const g = lathe(pts, segments);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
  g.translate(p0.x, p0.y, p0.z);
  return g;
}

/** Naycha boʻylab vaznlar: uchlarida qoʻshni suyak bilan 50/50 gacha aralashadi. */
function skinTube(g, p0, p1, self, prev, next, blend = 0.35) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  dir.normalize();
  const tmp = new THREE.Vector3();
  return finalizeSkin(g, (v) => {
    const t = clamp(tmp.copy(v).sub(p0).dot(dir) / len, 0, 1);
    const wp = prev != null ? 0.5 * (1 - smoothstep(0, blend, t)) : 0;
    const wn = next != null ? 0.5 * smoothstep(1 - blend, 1, t) : 0;
    const out = [[self, 1 - wp - wn]];
    if (wp > 0) out.push([prev, wp]);
    if (wn > 0) out.push([next, wn]);
    return out;
  });
}

function skinFixed(g, list) {
  return finalizeSkin(g, () => list);
}

/** Balandlik (Y) boʻyicha ketma-ket suyaklar orasida silliq aralashtirish (gavda uchun). */
function skinChain(g, stops) {
  return finalizeSkin(g, (v) => {
    if (v.y <= stops[0].y) return [[stops[0].bone, 1]];
    for (let i = 0; i < stops.length - 1; i++) {
      if (v.y < stops[i + 1].y) {
        const t = smoothstep(stops[i].y, stops[i + 1].y, v.y);
        return [
          [stops[i].bone, 1 - t],
          [stops[i + 1].bone, t],
        ];
      }
    }
    return [[stops[stops.length - 1].bone, 1]];
  });
}

function ellipsoid(center, radii, widthSeg = 16, heightSeg = 12) {
  const g = new THREE.SphereGeometry(1, widthSeg, heightSeg);
  g.scale(radii[0], radii[1], radii[2]);
  g.translate(center[0], center[1], center[2]);
  return g;
}

function mergeSkinned(list) {
  let vCount = 0;
  let iCount = 0;
  for (const g of list) {
    vCount += g.attributes.position.count;
    iCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const position = new Float32Array(vCount * 3);
  const normal = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const skinIndex = new Uint16Array(vCount * 4);
  const skinWeight = new Float32Array(vCount * 4);
  const index = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    position.set(g.attributes.position.array, vo * 3);
    normal.set(g.attributes.normal.array, vo * 3);
    uv.set(g.attributes.uv.array, vo * 2);
    skinIndex.set(g.attributes.skinIndex.array, vo * 4);
    skinWeight.set(g.attributes.skinWeight.array, vo * 4);
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) index[io + i] = g.index.array[i] + vo;
      io += g.index.count;
    } else {
      for (let i = 0; i < n; i++) index[io + i] = vo + i;
      io += n;
    }
    vo += n;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(position, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  out.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

const mat = (color, rough = 0.7, metal = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

/* ---------------------------------- personaj ---------------------------------- */

const BONE_ORDER = [
  "hips", "spine", "chest", "neck", "head",
  "uArmL", "lArmL", "handL", "uArmR", "lArmR", "handR",
  "uLegL", "lLegL", "footL", "uLegR", "lLegR", "footR",
];

export class Character {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = "character";
    this.B = {}; // nom → Bone
    this.idx = {}; // nom → indeks
    this.s = {
      t: 0, phase: 0, move: 0, air: 0, run: 0, land: 0,
      interactT: 0, interactActive: false,
      blinkIn: 2.5, blinkT: -1,
      prevGrounded: true, prevVy: 0,
    };
    this._buildSkeleton();
    this._buildBody();
    this._buildHead();
    this.group.updateMatrixWorld(true);
    this._applyBindToMeshes();
    this.update(0.016, { speed: 0, grounded: true, vy: 0, yawRate: 0 });
  }

  /* ---------- skelet ---------- */

  _buildSkeleton() {
    const W = {}; // bogʻinlarning bind-holatdagi dunyo koordinatalari
    W.hips = V3(0, 1.0, 0);
    W.spine = V3(0, 1.12, 0);
    W.chest = V3(0, 1.29, 0);
    W.neck = V3(0, 1.5, 0);
    W.head = V3(0, 1.59, 0);
    const armDir = V3(0.1, -1, 0).normalize();
    for (const [sfx, sx] of [["L", 1], ["R", -1]]) {
      const dir = V3(armDir.x * sx, armDir.y, 0);
      const shoulder = V3(0.2 * sx, 1.43, 0);
      const elbow = shoulder.clone().addScaledVector(dir, 0.29);
      const wrist = elbow.clone().addScaledVector(dir, 0.26);
      W["uArm" + sfx] = shoulder;
      W["lArm" + sfx] = elbow;
      W["hand" + sfx] = wrist;
      W["armDir" + sfx] = dir;
      W["uLeg" + sfx] = V3(DIM.hipX * sx, 1.0 - DIM.hipJointDrop, 0);
      W["lLeg" + sfx] = V3(DIM.hipX * sx, 0.5, 0);
      W["foot" + sfx] = V3(DIM.hipX * sx, DIM.ankleY, 0);
    }
    this.W = W;

    const parentOf = {
      hips: null, spine: "hips", chest: "spine", neck: "chest", head: "neck",
      uArmL: "chest", lArmL: "uArmL", handL: "lArmL",
      uArmR: "chest", lArmR: "uArmR", handR: "lArmR",
      uLegL: "hips", lLegL: "uLegL", footL: "lLegL",
      uLegR: "hips", lLegR: "uLegR", footR: "lLegR",
    };
    BONE_ORDER.forEach((name, i) => {
      const bone = new THREE.Bone();
      bone.name = name;
      const p = parentOf[name];
      if (p) {
        bone.position.copy(W[name]).sub(W[p]);
        this.B[p].add(bone);
      } else {
        bone.position.copy(W[name]);
        this.group.add(bone);
      }
      this.B[name] = bone;
      this.idx[name] = i;
    });
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(BONE_ORDER.map((n) => this.B[n]));
  }

  /* ---------- tana (SkinnedMesh) ---------- */

  _buildBody() {
    const { idx: I, W } = this;
    const parts = { skin: [], coat: [], pants: [], shoe: [], trim: [] };

    // --- gavda (xalat) ---
    const coatProfile = [
      [0.165, 0.86], [0.168, 0.95], [0.15, 1.08], [0.153, 1.2],
      [0.172, 1.33], [0.15, 1.43], [0.1, 1.485],
    ];
    const torsoStops = [
      { bone: I.hips, y: 1.0 }, { bone: I.spine, y: 1.12 },
      { bone: I.chest, y: 1.29 }, { bone: I.neck, y: 1.5 },
    ];
    const torso = (profile, grow) => {
      const g = lathe(profile.map(([r, y]) => [r + grow, y]), 22);
      g.scale(1.12, 1, 0.78);
      return skinChain(g, torsoStops);
    };
    parts.coat.push(torso(coatProfile, 0.012));

    // yoqa
    const collar = new THREE.TorusGeometry(0.088, 0.02, 8, 22);
    collar.rotateX(Math.PI / 2);
    collar.scale(1.05, 1, 0.9);
    collar.translate(0, 1.465, -0.005);
    parts.coat.push(skinChain(collar, torsoStops));

    // tugmalar va choʻntak (qoʻshimcha material: trim)
    const torsoFrontZ = (y) => {
      for (let i = 0; i < coatProfile.length - 1; i++) {
        const [r0, y0] = coatProfile[i];
        const [r1, y1] = coatProfile[i + 1];
        if (y >= y0 && y <= y1) return (lerp(r0, r1, (y - y0) / (y1 - y0)) + 0.012) * 0.78;
      }
      return 0.12;
    };
    for (const y of [1.3, 1.17, 1.04]) {
      const b = new THREE.SphereGeometry(0.011, 8, 6);
      b.translate(0, y, torsoFrontZ(y) + 0.002);
      parts.trim.push(skinChain(b, torsoStops));
    }
    const pocket = new THREE.BoxGeometry(0.075, 0.07, 0.01);
    pocket.translate(0.1, 0.98, torsoFrontZ(0.98) + 0.003);
    parts.trim.push(skinChain(pocket, torsoStops));

    // --- shim (belbogʻdan pastki qism) ---
    parts.pants.push(
      (() => {
        const g = lathe([[0.152, 0.8], [0.158, 0.9], [0.15, 1.02], [0.13, 1.08]], 20);
        g.scale(1.1, 1, 0.8);
        return skinChain(g, torsoStops);
      })()
    );

    // --- boʻyin ---
    parts.skin.push(
      skinChain(
        tubeGeo(V3(0, 1.4, 0), V3(0, 1.57, 0), 0.054, 0.05, 0, 12, 3),
        [{ bone: I.chest, y: 1.36 }, { bone: I.neck, y: 1.5 }, { bone: I.head, y: 1.6 }]
      )
    );

    // --- qoʻllar va oyoqlar ---
    for (const sfx of ["L", "R"]) {
      const sx = sfx === "L" ? 1 : -1;
      const dir = W["armDir" + sfx];
      const sh = W["uArm" + sfx];
      const el = W["lArm" + sfx];
      const wr = W["hand" + sfx];
      const bUp = I["uArm" + sfx];
      const bLo = I["lArm" + sfx];
      const bHand = I["hand" + sfx];

      // yelka va tirsak sharlari (xalat)
      parts.coat.push(skinFixed(ellipsoid([sh.x, sh.y, 0], [0.07, 0.07, 0.07], 14, 10), [[bUp, 0.75], [I.chest, 0.25]]));
      parts.coat.push(skinFixed(ellipsoid([el.x, el.y, 0], [0.056, 0.056, 0.056], 12, 8), [[bUp, 0.5], [bLo, 0.5]]));
      // yenglar
      parts.coat.push(
        skinTube(tubeGeo(sh.clone().addScaledVector(dir, -0.02), el, 0.064, 0.054, 0.004), sh, el, bUp, I.chest, bLo)
      );
      const sleeveEnd = el.clone().addScaledVector(dir, 0.15);
      parts.coat.push(skinTube(tubeGeo(el, sleeveEnd, 0.054, 0.05, 0), el, sleeveEnd, bLo, bUp, null));
      // tirsakdan bilakkacha teri
      parts.skin.push(skinTube(tubeGeo(el, wr, 0.043, 0.034, 0.002, 12, 5), el, wr, bLo, bUp, bHand));
      // kaft (mittene shakli) va bosh barmoq
      const handC = wr.clone().addScaledVector(dir, 0.065);
      const palm = ellipsoid([0, 0, 0], [0.034, 0.058, 0.024], 12, 10);
      palm.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
      palm.translate(handC.x, handC.y, handC.z);
      parts.skin.push(skinFixed(palm, [[bHand, 1]]));
      const thumb = ellipsoid([0, 0, 0], [0.012, 0.03, 0.012], 8, 6);
      thumb.rotateX(-0.6);
      thumb.translate(handC.x - sx * 0.028, handC.y + 0.02, 0.025);
      parts.skin.push(skinFixed(thumb, [[bHand, 1]]));

      // oyoq
      const hip = W["uLeg" + sfx];
      const kn = W["lLeg" + sfx];
      const an = W["foot" + sfx];
      const bTh = I["uLeg" + sfx];
      const bSh = I["lLeg" + sfx];
      const bFt = I["foot" + sfx];
      parts.pants.push(skinFixed(ellipsoid([hip.x, hip.y + 0.01, 0], [0.095, 0.085, 0.095], 14, 10), [[bTh, 0.7], [I.hips, 0.3]]));
      parts.pants.push(skinTube(tubeGeo(hip, kn, 0.09, 0.07, 0.01, 14, 6), hip, kn, bTh, I.hips, bSh, 0.3));
      parts.pants.push(skinFixed(ellipsoid([kn.x, kn.y, 0], [0.072, 0.072, 0.072], 12, 8), [[bTh, 0.5], [bSh, 0.5]]));
      parts.pants.push(skinTube(tubeGeo(kn, an.clone().add(V3(0, 0.02, 0)), 0.068, 0.054, 0.008, 14, 6), kn, an, bSh, bTh, bFt, 0.3));

      // poyabzal va tag
      parts.shoe.push(skinFixed(ellipsoid([an.x, 0.058, 0.055], [0.056, 0.05, 0.13], 14, 10), [[bFt, 1]]));
      const sole = new THREE.BoxGeometry(0.112, 0.026, 0.27);
      sole.translate(an.x, 0.013, 0.05);
      parts.trim.push(skinFixed(sole, [[bFt, 1]]));
    }

    // materiallar va meshlar
    const mats = {
      skin: mat(COLORS.skin, 0.62),
      coat: mat(COLORS.coat, 0.85),
      pants: mat(COLORS.pants, 0.8),
      shoe: mat(COLORS.shoe, 0.55),
      trim: mat(COLORS.trim, 0.6),
    };
    this.mats = mats;
    this.skinned = [];
    for (const key of Object.keys(parts)) {
      const geo = mergeSkinned(parts[key]);
      const mesh = new THREE.SkinnedMesh(geo, mats[key]);
      mesh.name = "body-" + key;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.skinned.push(mesh);
    }
  }

  _applyBindToMeshes() {
    for (const mesh of this.skinned) mesh.bind(this.skeleton, mesh.matrixWorld);
  }

  /* ---------- bosh va yuz ---------- */

  _buildHead() {
    const head = this.B.head;
    const skinM = this.mats.skin;
    const add = (geo, material, x, y, z, opts = {}) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      if (opts.scale) m.scale.set(...opts.scale);
      if (opts.rot) m.rotation.set(...opts.rot);
      m.castShadow = opts.cast !== false;
      m.receiveShadow = true;
      (opts.parent || head).add(m);
      return m;
    };

    // bosh suyagi va jag‘ (ellipsoidlar)
    const SK = { cy: 0.125, cz: 0.005, rx: 0.098, ry: 0.115, rz: 0.108 };
    const JW = { cy: 0.055, cz: 0.03, rx: 0.075, ry: 0.07, rz: 0.08 };
    const skullZ = (x, y) => {
      const t = 1 - (x / SK.rx) ** 2 - ((y - SK.cy) / SK.ry) ** 2;
      return t > 0 ? SK.cz + SK.rz * Math.sqrt(t) : -9;
    };
    const jawZ = (x, y) => {
      const t = 1 - (x / JW.rx) ** 2 - ((y - JW.cy) / JW.ry) ** 2;
      return t > 0 ? JW.cz + JW.rz * Math.sqrt(t) : -9;
    };
    const faceZ = (x, y) => Math.max(skullZ(x, y), jawZ(x, y));
    this.faceZ = faceZ;

    add(new THREE.SphereGeometry(1, 28, 20), skinM, 0, SK.cy, SK.cz, { scale: [SK.rx, SK.ry, SK.rz] });
    add(new THREE.SphereGeometry(1, 22, 16), skinM, 0, JW.cy, JW.cz, { scale: [JW.rx, JW.ry, JW.rz] });

    // quloqlar
    for (const sx of [-1, 1]) {
      add(new THREE.SphereGeometry(1, 10, 8), skinM, sx * 0.1, 0.115, 0, { scale: [0.014, 0.03, 0.022] });
    }

    // koʻzlar (miltillash uchun guruh)
    const whiteM = mat(COLORS.eyeWhite, 0.3);
    const irisM = mat(COLORS.iris, 0.35);
    const shineM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.eyes = [];
    for (const sx of [-1, 1]) {
      const ex = sx * 0.038;
      const ey = 0.135;
      const ez = faceZ(ex, ey) - 0.004;
      const eye = new THREE.Group();
      eye.position.set(ex, ey, ez);
      eye.rotation.y = sx * 0.12;
      head.add(eye);
      add(new THREE.SphereGeometry(1, 14, 10), whiteM, 0, 0, 0, { scale: [0.0185, 0.0185, 0.012], parent: eye, cast: false });
      add(new THREE.SphereGeometry(1, 12, 8), irisM, 0, 0, 0.0085, { scale: [0.0105, 0.0105, 0.006], parent: eye, cast: false });
      add(new THREE.SphereGeometry(1, 6, 5), shineM, 0.004, 0.004, 0.0142, { scale: [0.0025, 0.0025, 0.0015], parent: eye, cast: false });
      this.eyes.push(eye);
    }

    // qoshlar
    const hairM = mat(COLORS.hair, 0.8);
    for (const sx of [-1, 1]) {
      const bx = sx * 0.04;
      const by = 0.165;
      add(new THREE.BoxGeometry(0.05, 0.009, 0.012), hairM, bx, by, faceZ(bx, by) + 0.001, {
        rot: [-0.15, sx * -0.12, sx * -0.12], cast: false,
      });
    }

    // burun
    add(new THREE.SphereGeometry(1, 10, 8), skinM, 0, 0.105, faceZ(0, 0.105) + 0.008, { scale: [0.0135, 0.021, 0.019] });

    // ogʻiz (tabassum) va lablar
    const lipsM = mat(COLORS.lips, 0.5);
    const mouth = add(new THREE.TorusGeometry(0.026, 0.0034, 6, 16, Math.PI), lipsM, 0, 0.074, faceZ(0, 0.074) - 0.002, {
      rot: [0, 0, Math.PI], scale: [1, 0.7, 0.6], cast: false,
    });
    this.mouth = mouth;

    // soch: yuqori qopqoq + yon qismlar
    const cap = new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.64);
    add(cap, hairM, 0, SK.cy + 0.004, SK.cz - 0.004, {
      scale: [SK.rx + 0.009, SK.ry + 0.012, SK.rz + 0.011], rot: [-0.3, 0, 0],
    });
    for (const sx of [-1, 1]) {
      add(new THREE.SphereGeometry(1, 10, 8), hairM, sx * 0.088, 0.15, -0.01, { scale: [0.022, 0.05, 0.07] });
    }
    // peshona uchun kichik tutam
    add(new THREE.SphereGeometry(1, 10, 8), hairM, 0.025, 0.212, 0.075, { scale: [0.05, 0.02, 0.03], rot: [0.5, 0, -0.2] });

    // himoya koʻzoynagi (laboratoriya): boshga taqilgan tasma + ikki linza
    const strapM = mat(COLORS.strap, 0.7);
    const strap = new THREE.TorusGeometry(0.108, 0.0075, 8, 36);
    strap.rotateX(Math.PI / 2);
    add(strap, strapM, 0, 0.19, 0, { scale: [0.93, 1, 1.02], rot: [-0.12, 0, 0] });
    const lensGlass = new THREE.MeshStandardMaterial({
      color: COLORS.lens, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.55,
    });
    for (const sx of [-1, 1]) {
      const lx = sx * 0.037;
      const ly = 0.192;
      const lz = faceZ(lx, ly) + 0.004;
      const ring = new THREE.TorusGeometry(0.027, 0.0055, 8, 20);
      add(ring, strapM, lx, ly, lz, { rot: [-0.2, 0, 0] });
      add(new THREE.CircleGeometry(0.0265, 18), lensGlass, lx, ly, lz + 0.0005, { rot: [-0.2, 0, 0], cast: false });
    }
    // koʻzoynak koʻprigi
    add(new THREE.BoxGeometry(0.02, 0.008, 0.008), strapM, 0, 0.192, faceZ(0, 0.192) + 0.006, { cast: false });
  }

  /* ---------- boshqaruv ---------- */

  /** Obyekt bilan oʻzaro aloqa animatsiyasini boshlaydi (~0.8 s). */
  interact() {
    this.s.interactActive = true;
    this.s.interactT = 0;
  }

  /**
   * @param {number} dt soniya
   * @param {{speed:number, grounded:boolean, vy:number, yawRate:number}} inp
   *   speed — gorizontal tezlik (birlik/s), yawRate — burilish tezligi (rad/s)
   */
  update(dt, inp) {
    dt = Math.min(dt, 0.05);
    const s = this.s;
    const B = this.B;
    s.t += dt;

    const speed = Math.max(0, inp.speed || 0);
    const grounded = inp.grounded !== false;
    const vy = inp.vy || 0;
    const yawRate = inp.yawRate || 0;

    // qoʻnish zarbasi
    if (grounded && !s.prevGrounded && s.prevVy < -2.5) s.land = clamp(-s.prevVy / 9, 0.3, 1);
    s.prevGrounded = grounded;
    s.prevVy = vy;
    s.land = damp(s.land, 0, 9, dt);

    // holatlar va aralashma vaznlari
    const moving = speed > 0.2 && grounded;
    const turning = !moving && grounded && Math.abs(yawRate) > 0.9;
    s.move = damp(s.move, moving ? 1 : turning ? 0.55 : 0, moving ? 12 : 8, dt);
    s.air = damp(s.air, grounded ? 0 : 1, grounded ? 16 : 24, dt);
    s.run = damp(s.run, moving ? smoothstep(GAIT.walkSpeed + 0.3, GAIT.runSpeed - 0.3, speed) : 0, 7, dt);

    const duty = lerp(GAIT.dutyWalk, GAIT.dutyRun, s.run);
    let S = 0.3;
    let rate = 0;
    if (moving) {
      const v = Math.max(speed, 0.9);
      S = GAIT.stride * clamp(v / GAIT.walkSpeed, 0.45, 1);
      rate = (v * duty) / S; // tayanch oyoq yer tezligiga mos: sirpanish yoʻq
    } else if (turning) {
      S = 0.26;
      rate = 1.7;
    }
    if (rate > 0) s.phase = (s.phase + rate * dt) % 1;

    const breath = Math.sin(s.t * 1.7);
    const lift = lerp(GAIT.liftWalk, GAIT.liftRun, s.run) * (moving ? 1 : 0.5);

    // oyoq nishonlari (personaj koordinatalarida)
    const gaitFoot = (p) => {
      if (p < duty) {
        const u = p / duty;
        return {
          z: S / 2 - S * u, y: 0,
          pitch: lerp(-0.12, 0, smoothstep(0, 0.25, u)) + 0.55 * smoothstep(0.65, 1, u) * (0.5 + 0.5 * s.run),
        };
      }
      const u = (p - duty) / (1 - duty);
      const e = u * u * (3 - 2 * u);
      return {
        z: -S / 2 + S * e,
        y: lift * Math.sin(Math.PI * u),
        pitch: lerp(0.5 * (0.5 + 0.5 * s.run), -0.12, smoothstep(0, 0.6, u)),
      };
    };

    // belbogʻ balandligi: yurishda ikki tayanchda eng past, yugurishda tayanch oʻrtasida eng past
    const low = lerp(0, 0.19, s.run);
    const bob = lerp(0.035, 0.05, s.run);
    const gaitHips = lerp(0.96, 0.945, s.run) - (bob * (1 + Math.cos(4 * Math.PI * (s.phase - low)))) / 2;
    const idleHips = 0.99 + 0.003 * breath;
    let hipsY = lerp(idleHips, gaitHips, s.move);
    hipsY = lerp(hipsY, 0.985, s.air) - 0.075 * s.land;
    B.hips.position.y = hipsY;

    // oyoqlar: IK (yerda) ↔ FK (havoda)
    for (const [sfx, side] of [["L", 1], ["R", -1]]) {
      const p = (s.phase + (side > 0 ? 0 : 0.5)) % 1;
      const g = gaitFoot(p);
      const tz = lerp(0, g.z, s.move);
      const ty = DIM.ankleY + lerp(0, g.y, s.move);
      const pitch = lerp(0, g.pitch, s.move);
      const ik = this._solveLeg(hipsY - DIM.hipJointDrop, tz, ty, pitch);

      let airThigh;
      let airKnee;
      let airAnkle;
      const fall = smoothstep(0, -5, vy);
      if (side > 0) {
        airThigh = lerp(-0.62, -0.28, fall);
        airKnee = lerp(1.0, 0.45, fall);
        airAnkle = 0.2;
      } else {
        airThigh = lerp(-0.12, -0.22, fall);
        airKnee = lerp(0.55, 0.4, fall);
        airAnkle = 0.1;
      }
      B["uLeg" + sfx].rotation.set(lerp(ik.thigh, airThigh, s.air), 0, 0);
      B["lLeg" + sfx].rotation.set(lerp(ik.knee, airKnee, s.air), 0, 0);
      B["foot" + sfx].rotation.set(lerp(ik.ankle, airAnkle, s.air), 0, 0);
    }

    // qoʻllar
    const cs = Math.cos(2 * Math.PI * s.phase);
    const armAmp = lerp(0.45, 0.95, s.run) * s.move;
    const elbowBase = 0.15 + s.move * lerp(0.15, 1.0, s.run);
    let aLx = armAmp * cs + 0.02 * breath;
    let aRx = -armAmp * cs - 0.02 * breath;
    let eLx = -(elbowBase + 0.12 * s.move * (0.5 - 0.5 * cs));
    let eRx = -(elbowBase + 0.12 * s.move * (0.5 + 0.5 * cs));
    let aLz = 0.05 + 0.02 * breath;
    let aRz = -0.05 - 0.02 * breath;

    const rise = clamp(vy / 5, -1, 1);
    const airArmX = lerp(-0.55, -1.15, (rise + 1) / 2);
    const airArmZ = 0.5;
    aLx = lerp(aLx, airArmX, s.air);
    aRx = lerp(aRx, airArmX, s.air);
    aLz = lerp(aLz, airArmZ, s.air);
    aRz = lerp(aRz, -airArmZ, s.air);
    eLx = lerp(eLx, -0.5, s.air);
    eRx = lerp(eRx, -0.5, s.air);

    // aloqa (oʻng qoʻl oldinga uzatiladi, “bosish” harakati)
    let leanInteract = 0;
    if (s.interactActive) {
      s.interactT += dt;
      const dur = 0.8;
      const k = clamp(s.interactT / dur, 0, 1);
      const w = Math.sin(Math.PI * k) ** 0.7;
      const w2 = w * (1 - 0.5 * s.air);
      aRx = lerp(aRx, -1.3, w2);
      aRz = lerp(aRz, -0.12, w2);
      eRx = lerp(eRx, -0.45 - 0.35 * Math.sin(k * Math.PI * 2), w2);
      leanInteract = 0.1 * w;
      if (s.interactT >= dur) s.interactActive = false;
    }
    B.uArmL.rotation.set(aLx, 0, aLz);
    B.uArmR.rotation.set(aRx, 0, aRz);
    B.lArmL.rotation.set(eLx, 0, 0);
    B.lArmR.rotation.set(eRx, 0, 0);
    B.handL.rotation.set(0.05, 0, 0);
    B.handR.rotation.set(0.05, 0, 0);

    // gavda: oldinga engashish, burilish, burilishga egilish
    const lean = 0.03 + s.move * lerp(0.02, 0.17, s.run) * (moving ? 1 : 0.3) + leanInteract - 0.04 * s.air * (rise < 0 ? 1 : 0);
    B.spine.rotation.x = lean * 0.55 + 0.006 * breath;
    B.chest.rotation.x = lean * 0.45 + 0.008 * breath;
    const twist = 0.09 * lerp(1, 1.6, s.run) * s.move;
    B.hips.rotation.y = -twist * cs;
    B.chest.rotation.y = twist * 1.5 * cs;
    B.hips.rotation.z = 0.03 * Math.sin(2 * Math.PI * s.phase) * s.move;
    const turnLean = clamp(yawRate * 0.035, -0.16, 0.16) * (moving ? 1 : 0.35);
    B.chest.rotation.z = -turnLean - B.hips.rotation.z * 0.6;
    B.neck.rotation.x = -lean * 0.35;
    B.head.rotation.x = -lean * 0.4 + 0.015 * breath;
    B.head.rotation.y = clamp(yawRate * 0.04, -0.2, 0.2) + 0.05 * Math.sin(s.t * 0.4) * (1 - s.move);
    B.head.rotation.z = turnLean * 0.5;

    // miltillash
    s.blinkIn -= dt;
    if (s.blinkIn <= 0 && s.blinkT < 0) s.blinkT = 0;
    let blink = 1;
    if (s.blinkT >= 0) {
      s.blinkT += dt;
      const k = s.blinkT / 0.14;
      blink = 1 - 0.92 * Math.sin(Math.PI * clamp(k, 0, 1));
      if (k >= 1) {
        s.blinkT = -1;
        s.blinkIn = 2 + ((Math.sin(s.t * 12.9898) + 1) * 0.5) * 3;
      }
    }
    for (const e of this.eyes) e.scale.y = blink;
  }

  /**
   * Ikki boʻgʻinli IK (sagittal tekislik). Qaytaradi: son, tizza, oyoq boʻgʻimi burchaklari (rad).
   * Manfiy X-burilish = oldinga; tizza burilishi musbat (oyoq orqaga bukiladi).
   */
  _solveLeg(hipJointY, targetZ, targetY, footPitch) {
    const dy = targetY - hipJointY;
    const dz = targetZ;
    const D = clamp(Math.hypot(dy, dz), 0.25, LEG - 1e-4);
    const thetaT = Math.atan2(-dz, -dy);
    const a = DIM.thigh;
    const b = DIM.shin;
    const alpha = Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1));
    const beta = Math.acos(clamp((a * a + b * b - D * D) / (2 * a * b), -1, 1));
    const knee = Math.PI - beta;
    const thigh = thetaT - alpha;
    const ankle = footPitch - thigh - knee;
    return { thigh, knee, ankle };
  }

  /** Test va nosozliklarni aniqlash uchun: oyoq boʻgʻimining dunyo balandligi. */
  getAnkleWorldY(side) {
    this.group.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    this.B[side === "L" ? "footL" : "footR"].getWorldPosition(v);
    return v.y;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      ms.forEach((m) => m.dispose());
    });
    this.skeleton.dispose();
  }
}
