"use strict";

/* ============================================================
   O‘KJ — js/game-character.js
   Kod bilan quriladigan 8 ta stilizatsiyalangan 3D avatar
   (4 o‘g‘il bola, 4 ro‘molli qiz bola; Chust va Buxoro do‘ppilari),
   3D tanlash oynasi, saqlash va bo‘g‘in animatsiyalari
   ============================================================ */

window.OKJCharacter = (function () {
  const AVATAR_STORAGE_KEY = "okj_selected_avatar_id_v1";

  const AVATAR_PRESETS = [
    // --- O‘G‘IL BOLALAR ---
    {
      id: "boy-1", gender: "boy", name: "Bobur",
      roleLabel: "O‘g‘il bola · Chust do‘ppi va yo‘l-yo‘l chopon",
      headgearType: "chust_doppi", hairStyle: "short_side", outfit: "chopon",
      skinHex: 0xebb98e, hairHex: 0x231913, eyeHex: 0x4a2e1c,
      doppiHex: 0x16191e, doppiTrimHex: 0xf4f7f5,
      topHex: 0x1b5e8a, stripeHex: 0x123f63, accentHex: 0xd9a74a,
      pantsHex: 0x1e293b, shoeHex: 0x2b1d14, browTilt: 0.05
    },
    {
      id: "boy-2", gender: "boy", name: "Sardor",
      roleLabel: "O‘g‘il bola · Buxoro do‘ppi va zumrad chopon",
      headgearType: "buxoro_doppi", hairStyle: "textured_top", outfit: "chopon",
      skinHex: 0xe0ad82, hairHex: 0x1a1512, eyeHex: 0x2f1e14,
      doppiHex: 0x14533c, doppiTrimHex: 0xe6b84c,
      topHex: 0x16734f, stripeHex: 0x0f5339, accentHex: 0xe6b84c,
      pantsHex: 0x2d3748, shoeHex: 0x1f242b, browTilt: -0.04
    },
    {
      id: "boy-3", gender: "boy", name: "Javohir",
      roleLabel: "O‘g‘il bola · Jingalak soch va qalin zaytun kurtka",
      headgearType: "none", hairStyle: "curled_crop", outfit: "kurtka",
      skinHex: 0xecc099, hairHex: 0x3b2618, eyeHex: 0x4d6b45,
      topHex: 0x4a6355, accentHex: 0xc89d54,
      pantsHex: 0x4a3626, shoeHex: 0x231912, browTilt: 0.03
    },
    {
      id: "boy-4", gender: "boy", name: "Temur",
      roleLabel: "O‘g‘il bola · Ko‘k-kulrang kurtka va sharf",
      headgearType: "none", hairStyle: "clean_part", outfit: "kurtka", scarf: true,
      skinHex: 0xd9a479, hairHex: 0x141212, eyeHex: 0x2b2a33,
      topHex: 0x34577a, accentHex: 0x9cc4e4,
      pantsHex: 0x1b2430, shoeHex: 0x12161c, browTilt: 0.0
    },
    // --- QIZ BOLALAR ---
    {
      id: "girl-1", gender: "girl", name: "Madina",
      roleLabel: "Qiz bola · Feruza ro‘mol va qishki uzun libos",
      hijabHex: 0x1e8f8a, hijabTrimHex: 0xd9a74a,
      skinHex: 0xecc09a, hairHex: 0x231812, eyeHex: 0x3d2a1d,
      dressHex: 0x145250, coatHex: 0xdcebe8, shoeHex: 0x241d18, browTilt: -0.04
    },
    {
      id: "girl-2", gender: "girl", name: "Nilufar",
      roleLabel: "Qiz bola · Moviy ro‘mol va qishki libos",
      hijabHex: 0x2b547e, hijabTrimHex: 0x93c5fd,
      skinHex: 0xe5b58d, hairHex: 0x1b1412, eyeHex: 0x2c3f63,
      dressHex: 0x1f385c, coatHex: 0xcfdcf0, shoeHex: 0x1c2230, browTilt: 0.04
    },
    {
      id: "girl-3", gender: "girl", name: "Zarina",
      roleLabel: "Qiz bola · Zumrad ro‘mol va uzun yashil libos",
      hijabHex: 0x16734f, hijabTrimHex: 0x8fe0ac,
      skinHex: 0xf0c7a5, hairHex: 0x2d1e16, eyeHex: 0x3f5a39,
      dressHex: 0x124732, coatHex: 0xd5ebde, shoeHex: 0x1a2621, browTilt: -0.02
    },
    {
      id: "girl-4", gender: "girl", name: "Saida",
      roleLabel: "Qiz bola · Qum-oltin ro‘mol va qishki uzun libos",
      hijabHex: 0x9c6b30, hijabTrimHex: 0xf3e5ab,
      skinHex: 0xdfb088, hairHex: 0x211712, eyeHex: 0x503318,
      dressHex: 0x4a3525, coatHex: 0xefe3d0, shoeHex: 0x291d14, browTilt: 0.02
    }
  ];

  /* ---------- Saqlash ---------- */

  let fallbackClient = null;
  function getSupabaseClient() {
    if (window.sb) return window.sb;
    if (fallbackClient) return fallbackClient;
    if (window.supabase && typeof window.supabase.createClient === "function") {
      fallbackClient = window.supabase.createClient(
        "https://pepjxxaqptamrznyrpzv.supabase.co",
        "sb_publishable_8imQOI51iY2Arlhe61shhQ_5OTsBs6m"
      );
    }
    return fallbackClient;
  }

  const isValidId = (id) => AVATAR_PRESETS.some((a) => a.id === id);
  const findPreset = (id) => AVATAR_PRESETS.find((a) => a.id === id) || AVATAR_PRESETS[0];

  function loadSavedAvatarId() {
    try {
      const saved = localStorage.getItem(AVATAR_STORAGE_KEY);
      if (saved && isValidId(saved)) return saved;
    } catch (_e) {}
    return AVATAR_PRESETS[0].id;
  }

  function saveAvatarIdLocal(id) {
    try { localStorage.setItem(AVATAR_STORAGE_KEY, id); } catch (_e) {}
  }

  async function saveAvatarToSupabase(avatarId) {
    try {
      const sb = getSupabaseClient();
      if (!sb || !sb.auth) return;
      const { data: sess } = await sb.auth.getSession();
      if (!sess?.session?.user) return;
      await sb.auth.updateUser({ data: { okj_avatar_id: avatarId } });
    } catch (_e) {}
  }

  async function loadAvatarFromSupabase() {
    try {
      const sb = getSupabaseClient();
      if (!sb || !sb.auth) return null;
      const { data: sess } = await sb.auth.getSession();
      const remoteId = sess?.session?.user?.user_metadata?.okj_avatar_id;
      if (remoteId && isValidId(remoteId)) {
        saveAvatarIdLocal(remoteId);
        return remoteId;
      }
    } catch (_e) {}
    return null;
  }

  /* ---------- Geometriya yordamchilari ---------- */

  const mat = (color, roughness = 0.75, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

  function addMesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function ball(parent, material, sx, sy, sz, x = 0, y = 0, z = 0, seg = 28) {
    const m = addMesh(parent, new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.75)), material, x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  }

  // Nuqtalar doim pastdan yuqoriga beriladi: aks holda normallar ichkariga
  // qarab, kiyim "shaffof" bo‘lib ko‘rinadi.
  function lathe(parent, points, material, segments = 48) {
    const pts = points.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
    if (pts[0].y > pts[pts.length - 1].y) pts.reverse();
    return addMesh(parent, new THREE.LatheGeometry(pts, segments), material);
  }

  // Ikki uchi yumaloq, torayib boruvchi qo‘l/oyoq (y = 0 dan y = -len gacha)
  function limb(parent, material, rTop, rBottom, len) {
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
      pts.push([Math.cos(a) * rBottom, -len + Math.sin(a) * rBottom * 0.7]);
    }
    pts.push([(rTop + rBottom) * 0.53, -len * 0.5]);
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      pts.push([Math.cos(a) * rTop, Math.sin(a) * rTop * 0.7]);
    }
    return lathe(parent, pts, material, 28);
  }

  function tube(parent, material, points, radius, closed = false) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
    const m = addMesh(parent, new THREE.TubeGeometry(curve, Math.max(16, points.length * 6), radius, 8, closed), material);
    if (!closed) {
      [points[0], points[points.length - 1]].forEach((p) => ball(parent, material, radius, radius, radius, ...p, 10));
    }
    return m;
  }

  // Elliptik kesimli gorizontal halqa (belbog‘, etak hoshiyasi, choklar)
  function ring(parent, material, rx, rz, y, thickness) {
    const pts = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      pts.push([Math.cos(a) * rx, y, Math.sin(a) * rz]);
    }
    return tube(parent, material, pts, thickness, true);
  }

  // Chopon uchun yo‘l-yo‘l mato (tashqi rasmsiz, uchlik ranglari orqali)
  function stripedMaterial(mesh, baseHex, stripeHex) {
    const base = new THREE.Color(baseHex);
    const stripe = new THREE.Color(stripeHex);
    const pos = mesh.geometry.attributes.position;
    const colors = [];
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getX(i), pos.getZ(i));
      const c = Math.sin(a * 16) > 0.45 ? stripe : base;
      colors.push(c.r, c.g, c.b);
    }
    mesh.geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    mesh.material = mat(0xffffff, 0.82, { vertexColors: true });
  }

  /* ---------- Bosh va yuz ---------- */

  const HEAD = { a: 0.235, b: 0.245, c: 0.222, y: 0.22 };
  const jawX = (ny) => (ny < 0 ? 1 - 0.2 * ny * ny : 1);
  const jawZ = (ny) => (ny < 0 ? 1 - 0.08 * ny * ny : 1);

  // Bosh yuzasidagi z koordinatasi (yuz qismlari aniq yuzaga o‘tirishi uchun)
  function faceZ(x, y) {
    const ny = y / HEAD.b;
    const nx = x / (HEAD.a * jawX(ny));
    return HEAD.c * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * jawZ(ny);
  }

  function headGeometry(radiusAt, widthSeg = 72, heightSeg = 56) {
    const geo = new THREE.SphereGeometry(1, widthSeg, heightSeg);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i), ny = pos.getY(i), nz = pos.getZ(i);
      const k = radiusAt ? radiusAt(nx, ny, nz) : 1;
      pos.setXYZ(i, nx * HEAD.a * jawX(ny) * k, ny * HEAD.b * k, nz * HEAD.c * jawZ(ny) * k);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function buildSkull(head, preset) {
    const geo = headGeometry();
    const pos = geo.attributes.position;
    const skin = new THREE.Color(preset.skinHex);
    const blush = new THREE.Color(0xe77f73);
    const colors = [];
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const d = Math.hypot(Math.abs(x) - 0.13, y + 0.055);
      const w = z > 0 ? Math.max(0, 1 - d / 0.075) : 0;
      tmp.copy(skin).lerp(blush, w * w * (preset.gender === "girl" ? 0.6 : 0.4));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    addMesh(head, geo, mat(0xffffff, 0.66, { vertexColors: true }), 0, HEAD.y, 0);
  }

  function buildFace(head, preset, skinMat) {
    const isGirl = preset.gender === "girl";
    const white = mat(0xfdfbf7, 0.25);
    const iris = mat(preset.eyeHex, 0.2);
    const dark = mat(0x140d0a, 0.3);
    const lash = mat(preset.hairHex, 0.6);
    const lip = mat(isGirl ? 0xc4605f : 0xa45c50, 0.45);
    const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const face = new THREE.Group();
    face.position.y = HEAD.y;
    head.add(face);
    const on = (x, y, lift) => [x, y, faceZ(x, y) + lift];

    [-1, 1].forEach((s) => {
      const x = s * 0.083, y = 0.004;
      const z = faceZ(x, y) - 0.012;
      const eye = new THREE.Group();
      eye.position.set(x, y, z);
      eye.rotation.y = s * 0.2;
      face.add(eye);
      ball(eye, white, 0.047, 0.053, 0.022);
      ball(eye, iris, 0.03, 0.035, 0.01, -s * 0.004, -0.003, 0.018);
      ball(eye, dark, 0.017, 0.021, 0.006, -s * 0.004, -0.003, 0.027);
      ball(eye, glint, 0.0085, 0.0085, 0.004, 0.008, 0.012, 0.033, 12);
      ball(eye, glint, 0.0038, 0.0038, 0.002, -0.012, -0.013, 0.033, 8);
      // Yuqori qovoq chizig‘i
      tube(eye, lash, [[-0.047, 0.018, 0.012], [-0.025, 0.047, 0.022], [0.004, 0.056, 0.024],
        [0.03, 0.046, 0.022], [0.047, 0.018, 0.012]], isGirl ? 0.0065 : 0.0045);
      if (isGirl) tube(eye, lash, [[s * 0.043, 0.028, 0.014], [s * 0.062, 0.046, 0.006]], 0.0035);
      // Qosh
      const t = preset.browTilt;
      tube(face, lash, [
        on(s * 0.045, 0.076 - t * 0.14, 0.008),
        on(s * 0.085, 0.093, 0.009),
        on(s * 0.124, 0.079 + t * 0.14, 0.008)
      ], isGirl ? 0.0065 : 0.01);
    });

    ball(face, skinMat, 0.026, 0.024, 0.028, ...on(0, -0.052, 0.002));
    // Tabassum
    tube(face, lip, [
      on(-0.052, -0.103, 0.003), on(-0.028, -0.119, 0.005), on(0, -0.125, 0.006),
      on(0.028, -0.119, 0.005), on(0.052, -0.103, 0.003)
    ], isGirl ? 0.0085 : 0.007);
  }

  /* ---------- Soch, do‘ppi, ro‘mol ---------- */

  function buildHair(head, preset, skinMat) {
    const hairMat = mat(preset.hairHex, 0.62);
    const smooth = (a, b, v) => {
      const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const thick = preset.headgearType === "none" ? 1.065 : 1.035;
    const geo = headGeometry((nx, ny, nz) => {
      // Peshona oldida baland, chakka va ensada pastroq soch chizig‘i
      const line = nz > 0 ? -0.05 + 0.62 * smooth(0.25, 0.8, nz) : -0.05 + 0.5 * nz;
      return 0.93 + (thick - 0.93) * smooth(line - 0.05, line + 0.05, ny);
    }, 144, 112);
    addMesh(head, geo, hairMat, 0, HEAD.y, 0);

    [-1, 1].forEach((s) => {
      ball(head, skinMat, 0.03, 0.056, 0.042, s * 0.228, HEAD.y - 0.01, -0.005);
      ball(head, mat(0xc98670, 0.7), 0.012, 0.03, 0.022, s * 0.253, HEAD.y - 0.012, 0.004, 14);
    });

    const lock = (x, y, z, sx, sy, sz, rz = 0, rx = 0) => {
      const m = ball(head, hairMat, sx, sy, sz, x, HEAD.y + y, z, 22);
      m.rotation.set(rx, 0, rz);
    };

    if (preset.hairStyle === "short_side") {
      lock(-0.04, 0.155, 0.145, 0.13, 0.045, 0.06, 0.18);
      lock(0.09, 0.14, 0.14, 0.085, 0.04, 0.055, -0.4);
    } else if (preset.hairStyle === "textured_top") {
      [-0.1, -0.035, 0.035, 0.1].forEach((x, i) => {
        lock(x, 0.145 + (i % 2) * 0.012, 0.15, 0.04, 0.062, 0.045, -x * 2.5, 0.5);
      });
    } else if (preset.hairStyle === "curled_crop") {
      // Bosh ustida tekis taqsimlangan jingalaklar
      for (let i = 0; i < 70; i++) {
        const ny = 1 - (i / 69) * 0.82;
        const r = Math.sqrt(1 - ny * ny);
        const a = i * 2.39996;
        const nx = Math.cos(a) * r, nz = Math.sin(a) * r;
        if (nz > 0.35 && ny < 0.6) continue;
        lock(nx * 0.243, ny * 0.253, nz * 0.23, 0.052, 0.05, 0.052);
      }
      [-0.09, -0.03, 0.035, 0.095].forEach((x) => lock(x, 0.152, faceZ(x, 0.152) + 0.004, 0.04, 0.038, 0.035));
    } else {
      lock(-0.045, 0.19, 0.06, 0.17, 0.09, 0.16, 0.22);
      lock(-0.07, 0.165, 0.14, 0.12, 0.055, 0.07, 0.3);
      lock(0.12, 0.17, 0.08, 0.08, 0.055, 0.11, -0.55);
    }
  }

  function buildDoppi(head, preset) {
    const isChust = preset.headgearType === "chust_doppi";
    const group = new THREE.Group();
    group.position.set(0, HEAD.y + 0.125, -0.008);
    group.rotation.x = -0.1;
    head.add(group);

    const cloth = mat(preset.doppiHex, isChust ? 0.85 : 0.7, { side: THREE.DoubleSide });
    const thread = isChust
      ? mat(preset.doppiTrimHex, 0.55)
      : mat(preset.doppiTrimHex, 0.32, { metalness: 0.45 });

    const profile = [[0.224, 0], [0.226, 0.055], [0.208, 0.105], [0.16, 0.14], [0.085, 0.163], [0.001, 0.17]];
    const cap = lathe(group, profile, cloth, 64);

    // Chust do‘ppisi yuqoriga qarab to‘rt qirrali shaklga o‘tadi
    const squareness = (y) => Math.min(1, y / 0.09);
    const squareK = (a, y) => {
      const sq = 1 / Math.pow(Math.pow(Math.abs(Math.sin(a)), 4) + Math.pow(Math.abs(Math.cos(a)), 4), 0.25);
      return 1 + (sq - 1) * 0.85 * squareness(y);
    };
    if (isChust) {
      const pos = cap.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const k = squareK(Math.atan2(x, z), y);
        pos.setXYZ(i, x * k, y, z * k);
      }
      cap.geometry.computeVertexNormals();
    }
    const radiusAt = (y) => {
      for (let i = 1; i < profile.length; i++) {
        const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
        if (y <= y1) return r0 + (r1 - r0) * ((y - y0) / (y1 - y0));
      }
      return 0;
    };
    const surf = (a, y, lift = 0.005) => {
      const r = radiusAt(y) * (isChust ? squareK(a, y) : 1) + lift;
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    };
    const band = (y, t) => {
      const pts = [];
      for (let i = 0; i < 64; i++) pts.push(surf((i / 64) * Math.PI * 2, y));
      tube(group, thread, pts, t, true);
    };
    band(0.006, 0.009);
    band(0.047, 0.005);

    for (let i = 0; i < 24; i++) {
      ball(group, thread, 0.007, 0.007, 0.007, ...surf((i / 24) * Math.PI * 2, 0.027), 8);
    }

    if (isChust) {
      // To‘rtta "qalampir" naqshi va qirra choklari
      for (let q = 0; q < 4; q++) {
        const a = q * Math.PI / 2;
        const pepper = new THREE.CatmullRomCurve3([[-0.08, 0.064], [0.13, 0.072], [0.17, 0.1],
          [0.05, 0.126], [-0.19, 0.136]].map(([da, y]) => new THREE.Vector3(da, y, 0)));
        for (let i = 0; i <= 20; i++) {
          const p = pepper.getPoint(i / 20);
          const size = 0.017 * (1 - i / 24);
          ball(group, thread, size, size, size, ...surf(a + p.x, p.y, 0.001), 8);
        }
        tube(group, thread, [0.052, 0.095, 0.135, 0.162].map((y) => surf(a + Math.PI / 4, y)), 0.004);
      }
    } else {
      // Buxoro zarduzi gullari va yaproqlari
      for (let q = 0; q < 8; q++) {
        const a = (q / 8) * Math.PI * 2;
        ball(group, thread, 0.011, 0.011, 0.011, ...surf(a, 0.09), 10);
        for (let p = 0; p < 5; p++) {
          const t = (p / 5) * Math.PI * 2;
          ball(group, thread, 0.0085, 0.0085, 0.0085, ...surf(a + Math.cos(t) * 0.13, 0.09 + Math.sin(t) * 0.025), 8);
        }
        tube(group, thread, [surf(a + 0.12, 0.052), surf(a + 0.39, 0.09), surf(a + 0.39, 0.125), surf(a + 0.55, 0.148)], 0.0045);
      }
      ball(group, thread, 0.024, 0.02, 0.024, 0, 0.176, 0);
    }
  }

  // Ro‘mol: yuz uchun ochiq oval qoldirilgan yaxlit sirt
  function buildHijabHood(head, preset) {
    const cloth = mat(preset.hijabHex, 0.82, { side: THREE.DoubleSide });
    const trim = mat(preset.hijabTrimHex, 0.5);
    const OPEN = 1.02, SEG = 72, RINGS = 30;
    const point = (t, p) => {
      const back = Math.max(0, -Math.cos(t));
      const swell = 1 + back * 0.07;
      const low = Math.max(0, -Math.sin(p)); // iyak ostida cho‘ziqroq buklam
      return [
        Math.sin(t) * Math.cos(p) * 0.262 * swell,
        HEAD.y + 0.004 + Math.sin(t) * Math.sin(p) * (0.274 + 0.045 * low) * swell - back * 0.012,
        Math.cos(t) * 0.25 * swell - 0.004
      ];
    };
    const verts = [], index = [];
    for (let j = 0; j <= RINGS; j++) {
      const t = OPEN + (j / RINGS) * (Math.PI - OPEN);
      for (let i = 0; i <= SEG; i++) verts.push(...point(t, (i / SEG) * Math.PI * 2));
    }
    for (let j = 0; j < RINGS; j++) {
      for (let i = 0; i < SEG; i++) {
        const a = j * (SEG + 1) + i, b = a + SEG + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    addMesh(head, geo, cloth);

    const rim = (t, r) => {
      const pts = [];
      for (let i = 0; i < 48; i++) pts.push(point(t, (i / 48) * Math.PI * 2));
      tube(head, r > 0.012 ? cloth : trim, pts, r, true);
    };
    rim(OPEN, 0.016);
    // Chakkadagi naqshli to‘g‘nog‘ich
    const pin = point(OPEN + 0.24, 0.55);
    ball(head, trim, 0.022, 0.022, 0.012, pin[0], pin[1], pin[2] + 0.006, 14);
  }

  function buildHead(preset, skinMat) {
    const head = new THREE.Group();
    head.position.set(0, 0.56, 0.01);
    buildSkull(head, preset);
    buildFace(head, preset, skinMat);
    if (preset.gender === "girl") {
      buildHijabHood(head, preset);
    } else {
      buildHair(head, preset, skinMat);
      if (preset.headgearType !== "none") buildDoppi(head, preset);
    }
    return head;
  }

  /* ---------- Qo‘l, oyoq, kiyim ---------- */

  function createArm(side, sleeveMat, cuffMat, handMat) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 0.405, 0);
    shoulder.rotation.z = side * 0.16;
    ball(shoulder, sleeveMat, 0.105, 0.1, 0.1, -side * 0.012, 0, 0);
    limb(shoulder, sleeveMat, 0.096, 0.076, 0.25);

    const elbow = new THREE.Group();
    elbow.position.y = -0.25;
    shoulder.add(elbow);
    limb(elbow, sleeveMat, 0.078, 0.07, 0.19);
    ring(elbow, cuffMat, 0.073, 0.073, -0.2, 0.017);

    const hand = new THREE.Group();
    hand.position.y = -0.265;
    elbow.add(hand);
    ball(hand, handMat, 0.05, 0.062, 0.047);
    ball(hand, handMat, 0.044, 0.035, 0.038, 0, -0.035, 0.008);
    const thumb = ball(hand, handMat, 0.02, 0.038, 0.022, -side * 0.033, -0.004, 0.034, 16);
    thumb.rotation.set(-0.45, 0, -side * 0.45);

    return { shoulder, elbow, hand };
  }

  function createLeg(side, pantsMat, shoeMat) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, -0.02, 0);
    limb(hip, pantsMat, 0.112, 0.092, 0.45);

    const knee = new THREE.Group();
    knee.position.y = -0.45;
    hip.add(knee);
    limb(knee, pantsMat, 0.092, 0.074, 0.34);

    // Qishki etik
    const shoe = new THREE.Group();
    shoe.position.set(0, -0.4, 0);
    knee.add(shoe);
    lathe(shoe, [[0.001, -0.05], [0.082, -0.04], [0.086, 0.04], [0.092, 0.11], [0.072, 0.125], [0.001, 0.126]], shoeMat, 28);
    ball(shoe, shoeMat, 0.09, 0.065, 0.135, 0, -0.022, 0.045);
    ball(shoe, mat(0x0d0a09, 0.9), 0.096, 0.026, 0.143, 0, -0.064, 0.045);
    ring(shoe, mat(0x8a7a68, 0.95), 0.084, 0.084, 0.115, 0.016);

    return { hip, knee, shoe };
  }

  // Belbog‘: halqa, tugun, ikki uch va uchburchak qiyiq
  function buildBelbog(pelvis, preset) {
    const sash = mat(preset.accentHex, 0.68);
    ring(pelvis, sash, 0.276, 0.242, 0.085, 0.032);
    ring(pelvis, sash, 0.278, 0.244, 0.125, 0.022);
    ball(pelvis, sash, 0.052, 0.045, 0.034, -0.06, 0.095, 0.262);
    [-1, 1].forEach((s) => {
      const tail = ball(pelvis, sash, 0.034, 0.1, 0.016, -0.06 + s * 0.035, 0.0, 0.284);
      tail.rotation.set(-0.12, 0, s * 0.22);
    });
    const kerchief = addMesh(pelvis, new THREE.ConeGeometry(0.1, 0.17, 4), sash, 0.155, 0.01, 0.222);
    kerchief.rotation.set(Math.PI, 0.55, 0);
    kerchief.scale.z = 0.22;
  }

  function buildBoyOutfit(pelvis, torso, preset, clothMat, trimMat) {
    const isChopon = preset.outfit === "chopon";
    const skirt = lathe(pelvis,
      isChopon
        ? [[0.001, -0.3], [0.305, -0.31], [0.292, -0.2], [0.262, 0.02], [0.248, 0.12], [0.001, 0.13]]
        : [[0.001, -0.12], [0.268, -0.125], [0.282, -0.06], [0.262, 0.03], [0.248, 0.12], [0.001, 0.13]],
      clothMat, 96);
    skirt.scale.z = 0.9;

    const body = lathe(torso,
      [[0.001, -0.01], [0.246, 0], [0.254, 0.14], [0.285, 0.3], [0.292, 0.39], [0.235, 0.47],
        [0.125, 0.52], [0.001, 0.53]],
      clothMat, 96);
    body.scale.z = 0.86;

    if (isChopon) {
      stripedMaterial(skirt, preset.topHex, preset.stripeHex);
      stripedMaterial(body, preset.topHex, preset.stripeHex);
      // Milliy yoqa va old hoshiya (jiyak)
      [-1, 1].forEach((s) => {
        tube(torso, trimMat, [[s * 0.098, 0.522, 0.078], [s * 0.076, 0.44, 0.222], [s * 0.036, 0.31, 0.254],
          [s * 0.022, 0.16, 0.232], [s * 0.022, 0.01, 0.228]], 0.02);
        tube(pelvis, trimMat, [[s * 0.022, 0.08, 0.236], [s * 0.028, -0.1, 0.258], [s * 0.038, -0.3, 0.282]], 0.02);
      });
      ring(pelvis, trimMat, 0.308, 0.278, -0.302, 0.017);
      buildBelbog(pelvis, preset);
      ring(torso, trimMat, 0.112, 0.106, 0.52, 0.022);
    } else {
      // Qalin qavilgan kurtka
      [[0.256, 0.222, 0.11], [0.27, 0.235, 0.22], [0.287, 0.249, 0.325]].forEach(([rx, rz, y]) => {
        ring(torso, clothMat, rx, rz, y, 0.027);
      });
      ring(pelvis, clothMat, 0.264, 0.238, -0.085, 0.034);
      ring(pelvis, trimMat, 0.258, 0.232, 0.08, 0.02);
      tube(torso, trimMat, [[0, 0.02, 0.246], [0, 0.22, 0.266], [0, 0.33, 0.274], [0, 0.44, 0.225], [0, 0.515, 0.12]], 0.012);
      ball(torso, trimMat, 0.014, 0.028, 0.012, 0, 0.415, 0.256, 12);
      ring(torso, clothMat, 0.128, 0.122, 0.515, 0.045);
      [-1, 1].forEach((s) => {
        tube(torso, trimMat, [[s * 0.11, 0.2, 0.239], [s * 0.17, 0.12, 0.19]], 0.01);
      });
      if (preset.scarf) {
        const wool = mat(preset.accentHex, 0.95);
        ring(torso, wool, 0.128, 0.126, 0.538, 0.042);
        const end = ball(torso, wool, 0.052, 0.14, 0.026, 0.085, 0.39, 0.248);
        end.rotation.set(-0.12, 0, 0.14);
      }
    }
    return skirt;
  }

  function buildGirlOutfit(pelvis, torso, preset, dressMat, coatMat, trimMat) {
    // Etak pastdan ham yopiq disk bilan tugaydi: ichi ko‘rinmaydi
    const skirt = lathe(pelvis,
      [[0.001, -0.815], [0.405, -0.82], [0.392, -0.74], [0.34, -0.5], [0.286, -0.22], [0.252, 0], [0.235, 0.12], [0.001, 0.13]],
      dressMat, 96);
    // Yumshoq mato burmalari
    const pos = skirt.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const depth = Math.min(1, Math.max(0, -y / 0.7));
      const k = 1 + Math.sin(Math.atan2(x, z) * 14) * 0.028 * depth;
      pos.setXYZ(i, x * k, y, z * k);
    }
    skirt.geometry.computeVertexNormals();

    ring(pelvis, trimMat, 0.41, 0.41, -0.775, 0.014);
    ring(pelvis, trimMat, 0.38, 0.38, -0.66, 0.008);
    const motifs = 20;
    for (let i = 0; i < motifs; i++) {
      const a = (i / motifs) * Math.PI * 2;
      const m = addMesh(pelvis, new THREE.SphereGeometry(1, 4, 2), trimMat,
        Math.sin(a) * 0.4, -0.717, Math.cos(a) * 0.4);
      m.scale.set(0.028, 0.038, 0.012);
      m.rotation.y = a;
    }

    const body = lathe(torso,
      [[0.001, -0.01], [0.24, 0], [0.228, 0.14], [0.258, 0.3], [0.265, 0.39], [0.215, 0.47],
        [0.12, 0.52], [0.001, 0.53]],
      coatMat);
    body.scale.z = 0.86;

    ring(pelvis, trimMat, 0.248, 0.224, 0.1, 0.026);
    ball(pelvis, trimMat, 0.042, 0.034, 0.022, 0, 0.1, 0.242);
    tube(torso, trimMat, [[0, 0.01, 0.214], [0, 0.14, 0.204], [0, 0.3, 0.23]], 0.016);
    [0.07, 0.15, 0.23].forEach((y) => ball(torso, mat(preset.hijabHex, 0.4), 0.015, 0.015, 0.012, 0, y, 0.228, 12));

    // Yelka va ko‘krakni yopuvchi ro‘mol etagi
    const cloth = mat(preset.hijabHex, 0.82);
    const drape = lathe(torso,
      [[0.001, 0.24], [0.3, 0.255], [0.318, 0.3], [0.312, 0.38], [0.272, 0.46], [0.222, 0.52], [0.19, 0.575], [0.16, 0.615], [0.001, 0.625]],
      cloth, 96);
    // Matoning yumshoq burmalari
    const fold = drape.geometry.attributes.position;
    for (let i = 0; i < fold.count; i++) {
      const x = fold.getX(i), y = fold.getY(i), z = fold.getZ(i);
      const w = Math.max(0, (0.5 - y) / 0.26);
      const a = Math.atan2(x, z);
      const f = 1 + Math.sin(a * 11) * 0.03 * w;
      fold.setXYZ(i, x * f, y - Math.max(0, Math.cos(a)) * 0.045 * w, z * f);
    }
    drape.geometry.computeVertexNormals();
    drape.scale.z = 0.84;
    ball(torso, cloth, 0.2, 0.2, 0.09, 0, 0.36, -0.2);
    return skirt;
  }

  function createAvatarRig(preset) {
    const root = new THREE.Group();
    const parts = {};
    const isGirl = preset.gender === "girl";

    const skinMat = mat(preset.skinHex, 0.66);
    const lowerMat = mat(isGirl ? preset.dressHex : preset.pantsHex, 0.86);
    const coatMat = mat(isGirl ? preset.coatHex : preset.topHex, 0.8);
    const trimMat = mat(isGirl ? preset.hijabTrimHex : preset.accentHex, 0.55);
    const shoeMat = mat(preset.shoeHex, 0.55);

    const pelvis = new THREE.Group();
    pelvis.position.y = 0.96;
    root.add(pelvis);
    parts.pelvis = pelvis;
    ball(pelvis, lowerMat, 0.225, 0.13, 0.17);

    const torso = new THREE.Group();
    torso.position.y = 0.1;
    pelvis.add(torso);
    parts.torso = torso;

    const skirt = isGirl
      ? buildGirlOutfit(pelvis, torso, preset, lowerMat, coatMat, trimMat)
      : buildBoyOutfit(pelvis, torso, preset, coatMat, trimMat);
    if (isGirl) parts.skirt = skirt;

    addMesh(torso, new THREE.CylinderGeometry(0.078, 0.092, 0.14, 24),
      isGirl ? mat(preset.hijabHex, 0.82) : skinMat, 0, 0.56, 0);

    parts.head = buildHead(preset, skinMat);
    torso.add(parts.head);

    parts.leftArm = createArm(-1, coatMat, trimMat, skinMat);
    parts.rightArm = createArm(1, coatMat, trimMat, skinMat);
    torso.add(parts.leftArm.shoulder, parts.rightArm.shoulder);

    parts.leftLeg = createLeg(-1, lowerMat, shoeMat);
    parts.rightLeg = createLeg(1, lowerMat, shoeMat);
    pelvis.add(parts.leftLeg.hip, parts.rightLeg.hip);

    return { root, parts };
  }

  // GPU xotirasini bo‘shatish
  function disposeTree(object) {
    object.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.dispose();
      [].concat(child.material).forEach((m) => m.dispose());
    });
  }

  function clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeTree(child);
    }
  }

  /* ---------- O‘yin qahramoni ---------- */

  class ChemistryCharacter {
    constructor(scene) {
      this.scene = scene;
      this.root = new THREE.Group();
      this.pivot = new THREE.Group();
      this.root.add(this.pivot);

      this.currentAvatarId = loadSavedAvatarId();
      this.parts = {};
      this.mixer = null;
      this.externalActions = {};
      this.activeExternalAction = null;
      this.heldColor = null;

      this.state = "idle";
      this.animTime = 0;
      this.turnTimer = 0;
      this.interactTimer = 0;

      this.velocity = new THREE.Vector3(0, 0, 0);
      this.isGrounded = true;
      this.gravity = -26;
      this.jumpSpeed = 10.2;
      this.walkSpeed = 6.2;
      this.runSpeed = 11.5;

      this.radius = 0.52;
      this.height = 1.95;

      this._buildAnatomy();
      this.root.position.set(0, 0, 6);
      this.scene.add(this.root);

      const initialId = this.currentAvatarId;
      loadAvatarFromSupabase().then((remoteId) => {
        // Foydalanuvchi shu orada o‘zi tanlagan bo‘lsa, ustidan yozilmaydi
        if (remoteId && this.currentAvatarId === initialId && remoteId !== initialId) {
          this.setAvatar(remoteId, false);
        }
      });
    }

    getPresetById(id) {
      return findPreset(id);
    }

    _buildAnatomy() {
      clearGroup(this.pivot);
      const rig = createAvatarRig(this.getPresetById(this.currentAvatarId));
      this.parts = rig.parts;
      this.pivot.add(rig.root);
      if (this.heldColor !== null) this.setHeldItemVisual(this.heldColor);
    }

    async setAvatar(avatarId, persist = true) {
      if (!isValidId(avatarId)) return;
      this.currentAvatarId = avatarId;
      this._buildAnatomy();
      if (persist) {
        saveAvatarIdLocal(avatarId);
        await saveAvatarToSupabase(avatarId);
      }
    }

    async loadExternalGLTF(url) {
      if (typeof THREE.GLTFLoader === "undefined") {
        throw new Error("GLTFLoader kutubxonasi topilmadi.");
      }
      return new Promise((resolve, reject) => {
        new THREE.GLTFLoader().load(url, (gltf) => {
          this.pivot.visible = false;
          const model = gltf.scene;
          model.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          this.root.add(model);
          this.externalModel = model;
          if (gltf.animations && gltf.animations.length > 0) {
            this.mixer = new THREE.AnimationMixer(model);
            gltf.animations.forEach((clip) => {
              this.externalActions[clip.name.toLowerCase()] = this.mixer.clipAction(clip);
            });
            this.playExternal("idle");
          }
          resolve(model);
        }, undefined, reject);
      });
    }

    playExternal(name) {
      if (!this.mixer || !this.externalActions) return;
      const action = this.externalActions[name] || this.externalActions[Object.keys(this.externalActions)[0]];
      if (!action || action === this.activeExternalAction) return;
      action.reset().fadeIn(0.2).play();
      if (this.activeExternalAction) this.activeExternalAction.fadeOut(0.2);
      this.activeExternalAction = action;
    }

    triggerJump() {
      if (this.isGrounded) {
        this.velocity.y = this.jumpSpeed;
        this.isGrounded = false;
        this.state = "jump";
      }
    }

    triggerInteract() {
      this.interactTimer = 0.65;
      this.state = "interact";
    }

    update(dt, moveInput, cameraYaw, isRunning, resolveCollision) {
      const step = Math.min(dt, 0.05);
      this.animTime += step;
      this.interactTimer = Math.max(0, this.interactTimer - step);
      this.turnTimer = Math.max(0, this.turnTimer - step);

      let dirX = 0;
      let dirZ = 0;
      const hasMove = Math.hypot(moveInput.x, moveInput.z) > 0.05;

      if (hasMove) {
        const sin = Math.sin(cameraYaw), cos = Math.cos(cameraYaw);
        const forward = -moveInput.z, right = moveInput.x;
        dirX = -sin * forward + cos * right;
        dirZ = -cos * forward - sin * right;
        const len = Math.hypot(dirX, dirZ) || 1;
        dirX /= len;
        dirZ /= len;

        const speed = isRunning ? this.runSpeed : this.walkSpeed;
        this.velocity.x = dirX * speed;
        this.velocity.z = dirZ * speed;

        let diff = Math.atan2(dirX, dirZ) - this.root.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        if (Math.abs(diff) > 0.65) this.turnTimer = 0.2;
        this.root.rotation.y += diff * Math.min(1, step * 12);
      } else {
        this.velocity.x *= Math.pow(0.001, step);
        this.velocity.z *= Math.pow(0.001, step);
        if (Math.abs(this.velocity.x) < 0.05) this.velocity.x = 0;
        if (Math.abs(this.velocity.z) < 0.05) this.velocity.z = 0;
      }

      this.velocity.y += this.gravity * step;
      let nextY = this.root.position.y + this.velocity.y * step;
      if (nextY <= 0) {
        nextY = 0;
        this.velocity.y = 0;
        this.isGrounded = true;
      }

      let nextX = this.root.position.x + this.velocity.x * step;
      let nextZ = this.root.position.z + this.velocity.z * step;
      if (typeof resolveCollision === "function") {
        const resolved = resolveCollision(nextX, nextZ, this.radius);
        nextX = resolved.x;
        nextZ = resolved.z;
      }
      this.root.position.set(nextX, nextY, nextZ);

      if (!this.isGrounded) this.state = "jump";
      else if (this.interactTimer > 0) this.state = "interact";
      else if (hasMove) this.state = isRunning ? "run" : "walk";
      else if (this.turnTimer > 0) this.state = "turn";
      else this.state = "idle";

      if (this.mixer) {
        this.mixer.update(step);
        this.playExternal(this.state);
      } else {
        this._animateProcedural(step);
      }
    }

    _animateProcedural(dt) {
      const { pelvis, torso, head, leftArm, rightArm, leftLeg, rightLeg } = this.parts;
      if (!pelvis || !torso || !head || !leftArm || !rightArm || !leftLeg || !rightLeg) return;

      const t = this.animTime;
      // Har kadrda to‘liq poza beriladi, oldingi holatdan qoldiq burilish qolmaydi
      const pose = {
        y: 0.96, tx: 0.02, ty: 0, tz: 0, hx: 0, hy: 0,
        laX: -0.04, laZ: -0.16, leX: -0.16,
        raX: -0.04, raZ: 0.16, reX: -0.16,
        llX: 0, lkX: 0, rlX: 0, rkX: 0
      };
      let rate = 10;

      if (this.state === "idle") {
        const breath = Math.sin(t * 2.4);
        pose.y += breath * 0.01;
        pose.hx = breath * 0.025;
        pose.hy = Math.sin(t * 0.9) * 0.09;
        pose.laX += breath * 0.025;
        pose.raX -= breath * 0.025;
      } else if (this.state === "walk" || this.state === "run") {
        const run = this.state === "run";
        const phase = t * (run ? 13.5 : 8.5);
        const s = Math.sin(phase), c = Math.cos(phase);
        const swing = run ? 0.9 : 0.58;
        const bend = run ? 1.15 : 0.7;
        rate = 16;
        pose.y += Math.abs(c) * (run ? 0.065 : 0.03);
        pose.tx = run ? 0.17 : 0.06;
        pose.ty = -s * 0.1;
        pose.tz = c * 0.03;
        pose.hx = run ? -0.11 : -0.035;
        pose.hy = s * 0.05;
        pose.llX = s * swing;
        pose.rlX = -s * swing;
        pose.lkX = Math.max(0, -c) * bend;
        pose.rkX = Math.max(0, c) * bend;
        pose.laX = -s * swing * 0.85;
        pose.raX = s * swing * 0.85;
        pose.leX = pose.reX = run ? -1.05 : -0.35;
      } else if (this.state === "jump") {
        rate = 12;
        Object.assign(pose, {
          y: 1.0, tx: -0.07, hx: -0.06,
          llX: -0.55, lkX: 0.85, rlX: 0.2, rkX: 0.55,
          laX: -0.7, raX: -0.7, laZ: -0.6, raZ: 0.6, leX: -0.5, reX: -0.5
        });
      } else if (this.state === "interact") {
        rate = 14;
        Object.assign(pose, { tx: 0.12, ty: -0.12, hx: 0.08, raX: -1.3, reX: -0.3, laX: -0.2 });
      } else if (this.state === "turn") {
        pose.ty = 0.18;
        pose.hy = 0.22;
      }

      // Uzun libos ostida qadam kichikroq: oyoq etakdan chiqib ketmaydi
      if (this.parts.skirt) {
        pose.llX *= 0.4;
        pose.rlX *= 0.4;
        pose.lkX *= 0.35;
        pose.rkX *= 0.35;
      }

      const k = Math.min(1, dt * rate);
      const to = (obj, key, value) => { obj[key] += (value - obj[key]) * k; };
      to(pelvis.position, "y", pose.y);
      to(torso.rotation, "x", pose.tx);
      to(torso.rotation, "y", pose.ty);
      to(torso.rotation, "z", pose.tz);
      to(head.rotation, "x", pose.hx);
      to(head.rotation, "y", pose.hy);
      to(leftArm.shoulder.rotation, "x", pose.laX);
      to(leftArm.shoulder.rotation, "z", pose.laZ);
      to(leftArm.elbow.rotation, "x", pose.leX);
      to(rightArm.shoulder.rotation, "x", pose.raX);
      to(rightArm.shoulder.rotation, "z", pose.raZ);
      to(rightArm.elbow.rotation, "x", pose.reX);
      to(leftLeg.hip.rotation, "x", pose.llX);
      to(leftLeg.knee.rotation, "x", pose.lkX);
      to(rightLeg.hip.rotation, "x", pose.rlX);
      to(rightLeg.knee.rotation, "x", pose.rkX);
    }

    setHeldItemVisual(colorHex = 0xffffff) {
      this.clearHeldItemVisual();
      this.heldColor = colorHex;
      const hand = this.parts?.rightArm?.hand;
      if (!hand) return;

      const bottle = new THREE.Group();
      bottle.name = "heldBottleMesh";
      bottle.position.set(0, -0.09, 0.055);
      lathe(bottle, [[0.001, -0.1], [0.068, -0.095], [0.072, -0.07], [0.03, 0.04], [0.026, 0.1], [0.001, 0.102]],
        mat(colorHex, 0.25, { metalness: 0.1 }), 28);
      ring(bottle, mat(0xf2f7fa, 0.3), 0.028, 0.028, 0.1, 0.008);
      hand.add(bottle);
    }

    clearHeldItemVisual() {
      this.heldColor = null;
      const hand = this.parts?.rightArm?.hand;
      const existing = hand?.getObjectByName("heldBottleMesh");
      if (existing) {
        hand.remove(existing);
        disposeTree(existing);
      }
    }

    dispose() {
      if (this.mixer) this.mixer.stopAllAction();
      if (this.root && this.scene) this.scene.remove(this.root);
      clearGroup(this.pivot);
    }
  }

  /* ---------- Avatar tanlash oynasi ---------- */

  class AvatarSelectorModal {
    constructor({ character, onConfirm }) {
      this.character = character;
      this.onConfirm = onConfirm;
      this.selectedId = character.currentAvatarId || loadSavedAvatarId();
      this.overlayEl = null;
      this.previewCanvas = null;
      this.previewRenderer = null;
      this.previewScene = null;
      this.previewCamera = null;
      this.previewRigGroup = null;
      this.previewRaf = null;
      this.previewRotY = 0.25;
      this.previewRotX = 0.04;
      this.isDragging = false;
      this.lastX = 0;
      this.lastY = 0;
    }

    _ensureStyles() {
      if (document.getElementById("okj-avatar-modal-styles")) return;
      const style = document.createElement("style");
      style.id = "okj-avatar-modal-styles";
      style.textContent = `
        .okj-av-overlay { position: fixed; inset: 0; z-index: 10050; display: flex; align-items: center;
          justify-content: center; padding: 14px; background: rgba(6,15,22,.78); backdrop-filter: blur(10px); }
        .okj-av-overlay.hidden { display: none !important; }
        .okj-av-card { width: min(880px, 100%); max-height: 92vh; overflow-y: auto; background: #10232f;
          color: #f1f7fa; border: 1px solid rgba(124,198,254,.28); border-radius: 20px; padding: 20px;
          box-shadow: 0 24px 64px rgba(0,0,0,.55); }
        .okj-av-head { display: flex; align-items: center; justify-content: space-between; gap: 12px;
          margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,.12); }
        .okj-av-head h3 { margin: 0; font-size: 1.15rem; }
        .okj-av-close { border: 1px solid rgba(255,255,255,.2); background: rgba(255,255,255,.08); color: #fff;
          border-radius: 999px; padding: 6px 12px; cursor: pointer; font-weight: 700; }
        .okj-av-body { display: grid; grid-template-columns: 300px 1fr; gap: 18px; align-items: start; }
        .okj-av-stage-box { background: linear-gradient(180deg,#1b3b4e,#0d1d27); border-radius: 16px;
          padding: 12px; border: 1px solid rgba(255,255,255,.14); text-align: center; }
        .okj-av-canvas { width: 100%; height: 360px; border-radius: 12px; display: block; cursor: grab;
          touch-action: none; }
        .okj-av-canvas:active { cursor: grabbing; }
        .okj-av-hint { font-size: .78rem; color: #b7d2e3; margin-top: 8px; }
        .okj-av-selected-name { margin-top: 8px; font-weight: 800; color: #7ee8be; font-size: .95rem; }
        .okj-av-group-title { font-size: .9rem; font-weight: 800; color: #9bd3f5; margin: 6px 0 8px; }
        .okj-av-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; margin-bottom: 12px; }
        .okj-av-item { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px;
          border: 1.5px solid rgba(255,255,255,.14); background: rgba(255,255,255,.05); color: #f1f7fa;
          cursor: pointer; text-align: left; transition: border-color .15s, background .15s; }
        .okj-av-item:hover { border-color: rgba(126,232,190,.6); background: rgba(255,255,255,.09); }
        .okj-av-item.active { border-color: #58bd8d; background: rgba(88,189,141,.18); }
        .okj-av-swatch { width: 24px; height: 24px; border-radius: 50%; flex: 0 0 24px;
          border: 2px solid rgba(255,255,255,.65); }
        .okj-av-item strong { display: block; font-size: .92rem; }
        .okj-av-item small { display: block; font-size: .75rem; color: #c4d9e6; }
        .okj-av-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px;
          padding-top: 12px; border-top: 1px solid rgba(255,255,255,.12); }
        .okj-av-btn-cancel { padding: 10px 16px; border-radius: 10px; border: 1px solid rgba(255,255,255,.22);
          background: transparent; color: #e2eef5; font-weight: 700; cursor: pointer; }
        .okj-av-btn-confirm { padding: 10px 20px; border-radius: 10px; border: none; background: #1b8a5a;
          color: #fff; font-weight: 800; cursor: pointer; }
        .okj-av-btn-confirm:hover { background: #22a36b; }
        @media (max-width: 720px) { .okj-av-body { grid-template-columns: 1fr; } }
        @media (max-width: 480px) { .okj-av-grid { grid-template-columns: 1fr; } }
      `;
      document.head.appendChild(style);
    }

    _buildDOM() {
      this._ensureStyles();
      if (this.overlayEl) return;

      const renderList = (gender) =>
        AVATAR_PRESETS.filter((a) => a.gender === gender).map((item) => {
          const hex = "#" + (item.doppiHex ?? item.hijabHex ?? item.topHex).toString(16).padStart(6, "0");
          return `
            <button type="button" class="okj-av-item" data-avatar-id="${item.id}">
              <span class="okj-av-swatch" style="background:${hex}"></span>
              <span><strong>${item.name}</strong><small>${item.roleLabel}</small></span>
            </button>`;
        }).join("");

      const div = document.createElement("div");
      div.id = "okj-avatar-selector-overlay";
      div.className = "okj-av-overlay hidden";
      div.innerHTML = `
        <div class="okj-av-card" role="dialog" aria-modal="true" aria-label="3D Avatar tanlash">
          <div class="okj-av-head">
            <h3>3D Avatar tanlash (qishki milliy ko‘rinish)</h3>
            <button type="button" class="okj-av-close" id="okj-av-close-btn" aria-label="Yopish">✕</button>
          </div>
          <div class="okj-av-body">
            <div class="okj-av-stage-box">
              <canvas id="okj-av-preview-canvas" class="okj-av-canvas"></canvas>
              <div class="okj-av-selected-name" id="okj-av-selected-title"></div>
              <div class="okj-av-hint">Sichqoncha yoki barmoq bilan aylantirib ko‘ring</div>
            </div>
            <div>
              <div class="okj-av-group-title">O‘g‘il bolalar avatarlari (4 ta)</div>
              <div class="okj-av-grid">${renderList("boy")}</div>
              <div class="okj-av-group-title">Qiz bolalar avatarlari (4 ta)</div>
              <div class="okj-av-grid">${renderList("girl")}</div>
            </div>
          </div>
          <div class="okj-av-footer">
            <button type="button" class="okj-av-btn-cancel" id="okj-av-cancel-btn">Bekor qilish</button>
            <button type="button" class="okj-av-btn-confirm" id="okj-av-confirm-btn">Tasdiqlash</button>
          </div>
        </div>`;
      document.body.appendChild(div);
      this.overlayEl = div;
      this.previewCanvas = div.querySelector("#okj-av-preview-canvas");

      div.querySelectorAll(".okj-av-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.selectedId = btn.getAttribute("data-avatar-id");
          this._markActive();
          this._updateSelectedLabel();
          this._rebuildPreviewRig();
        });
      });

      div.querySelector("#okj-av-close-btn")?.addEventListener("click", () => this.close());
      div.querySelector("#okj-av-cancel-btn")?.addEventListener("click", () => this.close());
      div.querySelector("#okj-av-confirm-btn")?.addEventListener("click", async () => {
        await this.character.setAvatar(this.selectedId, true);
        if (typeof this.onConfirm === "function") this.onConfirm(this.selectedId);
        this.close();
      });

      this.previewCanvas?.addEventListener("pointerdown", (e) => {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
      window.addEventListener("pointermove", (e) => {
        if (!this.isDragging || this.overlayEl?.classList.contains("hidden")) return;
        this.previewRotY += (e.clientX - this.lastX) * 0.012;
        this.previewRotX = Math.max(-0.25, Math.min(0.35, this.previewRotX + (e.clientY - this.lastY) * 0.008));
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
      const stopDrag = () => { this.isDragging = false; };
      window.addEventListener("pointerup", stopDrag);
      window.addEventListener("pointercancel", stopDrag);
    }

    _markActive() {
      this.overlayEl?.querySelectorAll(".okj-av-item").forEach((el) => {
        el.classList.toggle("active", el.getAttribute("data-avatar-id") === this.selectedId);
      });
    }

    _updateSelectedLabel() {
      const el = this.overlayEl?.querySelector("#okj-av-selected-title");
      const preset = findPreset(this.selectedId);
      if (el) el.textContent = `${preset.name} — ${preset.roleLabel}`;
    }

    _initPreview3D() {
      if (this.previewRenderer || typeof THREE === "undefined" || !this.previewCanvas) return;
      const w = this.previewCanvas.clientWidth || 276;
      const h = this.previewCanvas.clientHeight || 360;

      this.previewScene = new THREE.Scene();
      this.previewScene.background = new THREE.Color(0x1d3d52);

      this.previewCamera = new THREE.PerspectiveCamera(32, w / Math.max(1, h), 0.1, 30);
      this.previewCamera.position.set(0, 1.35, 4.3);
      this.previewCamera.lookAt(0, 1.03, 0);

      this.previewRenderer = new THREE.WebGLRenderer({ canvas: this.previewCanvas, antialias: true, alpha: false });
      this.previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.previewRenderer.setSize(w, h, false);
      this.previewRenderer.outputColorSpace = THREE.SRGBColorSpace;

      this.previewScene.add(new THREE.HemisphereLight(0xfff6ee, 0x55718a, 1.7));
      const key = new THREE.DirectionalLight(0xfff0da, 1.7);
      key.position.set(2.2, 3.5, 3.5);
      this.previewScene.add(key);
      const rim = new THREE.DirectionalLight(0x9fd0ff, 1.1);
      rim.position.set(-2.5, 2.5, -3);
      this.previewScene.add(rim);

      addMesh(this.previewScene, new THREE.CylinderGeometry(0.78, 0.86, 0.08, 64), mat(0xe4f0f8, 0.8), 0, -0.04, 0);

      this.previewRigGroup = new THREE.Group();
      this.previewScene.add(this.previewRigGroup);
      this._rebuildPreviewRig();
    }

    _rebuildPreviewRig() {
      if (!this.previewRigGroup) return;
      clearGroup(this.previewRigGroup);
      this.previewRigGroup.add(createAvatarRig(findPreset(this.selectedId)).root);
    }

    open() {
      this._buildDOM();
      this.selectedId = this.character.currentAvatarId || loadSavedAvatarId();
      this._markActive();
      this._updateSelectedLabel();
      this.overlayEl.classList.remove("hidden");

      this._initPreview3D();
      if (this.previewRenderer) {
        const w = this.previewCanvas.clientWidth || 276;
        const h = this.previewCanvas.clientHeight || 360;
        this.previewRenderer.setSize(w, h, false);
        this.previewCamera.aspect = w / h;
        this.previewCamera.updateProjectionMatrix();
      }
      this._rebuildPreviewRig();

      if (this.previewRaf) cancelAnimationFrame(this.previewRaf);
      const renderPreview = () => {
        if (!this.overlayEl || this.overlayEl.classList.contains("hidden")) return;
        this.previewRaf = requestAnimationFrame(renderPreview);
        if (!this.previewRenderer) return;
        if (!this.isDragging) this.previewRotY += 0.008;
        this.previewRigGroup.rotation.set(this.previewRotX, this.previewRotY, 0);
        this.previewRenderer.render(this.previewScene, this.previewCamera);
      };
      renderPreview();
    }

    close() {
      this.isDragging = false;
      if (this.previewRaf) {
        cancelAnimationFrame(this.previewRaf);
        this.previewRaf = null;
      }
      this.overlayEl?.classList.add("hidden");
    }
  }

  return {
    ChemistryCharacter,
    AvatarSelectorModal,
    AVATAR_PRESETS,
    loadSavedAvatarId,
    saveAvatarIdLocal,
    saveAvatarToSupabase,
    loadAvatarFromSupabase
  };
})();
