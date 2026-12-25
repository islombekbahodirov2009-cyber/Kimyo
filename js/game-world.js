"use strict";

/* ============================================================
   O‘KJ — js/game-world.js
   Qishki o‘zbekcha 3D dunyo: 3 ta funksional uy, milliy binolar,
   chashma va buloqlar, tabiiy landshaft, tog‘ tizmalari, qor,
   collision va devordan o‘tmaydigan kamera.
   Barcha geometriya va naqshlar kod bilan yaratiladi.
   ============================================================ */

window.OKJWorld = (function () {
  const HOUSE_CONFIGS = [
    {
      id: "problems",
      title: "MASALALAR UYI",
      subtitle: "Hisoblash va kimyoviy masalalar",
      x: -26,
      z: -20,
      rotationY: Math.PI * 0.22,
      wallColor: 0xe9dec8,
      trimColor: 0x1e6b52,
      roofColor: 0x2b7a9b,
      domeColor: 0x2ca69a,
      style: "peshtoq"
    },
    {
      id: "theory",
      title: "NAZARIYA UYI",
      subtitle: "Kimyoviy qonunlar va tushunchalar",
      x: 26,
      z: -20,
      rotationY: -Math.PI * 0.22,
      wallColor: 0xe6dfd3,
      trimColor: 0x16734f,
      roofColor: 0x1f6f8b,
      domeColor: 0x38a3a5,
      style: "dome_hall"
    },
    {
      id: "adventure",
      title: "KIMYOVIY SARGUZASHT",
      subtitle: "Amaliy tajribaxonalar va kimyoviy kvestlar",
      x: 0,
      z: 28,
      rotationY: Math.PI,
      wallColor: 0xe3e8ef,
      trimColor: 0x2b5b84,
      roofColor: 0x1d4e78,
      domeColor: 0x4ea8de,
      style: "lab_pavilion"
    }
  ];

  const DECO_BUILDINGS = [
    {
      title: "DO‘PPI DO‘KONI",
      x: -36,
      z: 6,
      rotationY: Math.PI * 0.42,
      width: 8.4,
      height: 4.4,
      depth: 6.8,
      wallColor: 0xeadfc8,
      trimColor: 0x1e5631,
      domeColor: 0x2a8c82,
      accentType: "doppi"
    },
    {
      title: "O‘ZBEKCHA KITOB DO‘KONI",
      x: 36,
      z: 6,
      rotationY: -Math.PI * 0.42,
      width: 8.8,
      height: 4.6,
      depth: 7.0,
      wallColor: 0xe7dfd1,
      trimColor: 0x1b4f72,
      domeColor: 0x2874a6,
      accentType: "books"
    },
    {
      title: "MILLIY GUMBZALI PAVILYON",
      x: -22,
      z: 34,
      rotationY: Math.PI * 0.72,
      width: 8.2,
      height: 4.5,
      depth: 7.2,
      wallColor: 0xebe3d5,
      trimColor: 0x146c5c,
      domeColor: 0x1fa39c,
      accentType: "dome"
    },
    {
      title: "HUNARMANDLAR AYVONI",
      x: 22,
      z: 34,
      rotationY: -Math.PI * 0.72,
      width: 8.2,
      height: 4.5,
      depth: 7.2,
      wallColor: 0xebe3d5,
      trimColor: 0x1c5d7a,
      domeColor: 0x2b8cbe,
      accentType: "dome"
    },
    {
      title: "SHARQONA KUZATUV GUMBZI",
      x: 0,
      z: -42,
      rotationY: 0,
      width: 9.2,
      height: 4.8,
      depth: 7.6,
      wallColor: 0xe6decb,
      trimColor: 0x155e4a,
      domeColor: 0x1b9aaa,
      accentType: "dome"
    }
  ];

  // Takrorlanadigan "tasodif": dunyo har safar bir xil quriladi
  function seeded(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  function canvasTexture(width, height, paint, repeat = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"), width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    return tex;
  }

  // Sakkiz qirrali yulduzli milliy naqsh (koshin)
  function girihPainter(bg, line, fill) {
    return (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const star = (cx, cy, r) => {
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const k = i % 2 ? r * 0.62 : r;
          ctx.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = line;
        ctx.lineWidth = w * 0.028;
        ctx.stroke();
      };
      star(w / 2, h / 2, w * 0.36);
      [[0, 0], [w, 0], [0, h], [w, h]].forEach(([x, y]) => star(x, y, w * 0.24));
      ctx.fillStyle = line;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.07, 0, Math.PI * 2);
      ctx.fill();
    };
  }

  // Uchli (sharqona) ravoq shakli, pastki o‘rtasi (0, 0) nuqtada
  function archShape(w, h) {
    const s = new THREE.Shape();
    const spring = h - w * 0.62;
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, spring);
    s.quadraticCurveTo(w / 2, h - w * 0.2, 0, h);
    s.quadraticCurveTo(-w / 2, h - w * 0.2, -w / 2, spring);
    s.closePath();
    return s;
  }

  class ChemistryWorld {
    constructor(scene, camera) {
      this.scene = scene;
      this.camera = camera;

      this.worldGroup = new THREE.Group();
      this.scene.add(this.worldGroup);

      this.colliders = []; // { minX, maxX, minZ, maxZ, low }
      this.houses = [];
      this.doors = [];
      this.animatedProps = [];
      this.snowPoints = null;
      this.snowVelocities = null;
      this.worldBounds = 76;
      this.isDay = true;
      this.time = 0;

      this.sunLight = null;
      this.hemiLight = null;
      this.ambientLight = null;

      // Uzoqdagi tog‘lar ko‘rinishi uchun
      if (camera && camera.far < 420) {
        camera.far = 420;
        camera.updateProjectionMatrix();
      }

      this._initShared();
      this._staticGroup = new THREE.Group(); // keyin material bo‘yicha birlashtiriladi

      this._setupLightingAndSky();
      this._buildTerrainAndPaths();
      this._buildMountains();
      this._buildCentralMonumentAndPond();
      this._buildWinterTreesAndRocks();
      this._buildGardenDetails();
      this._buildThreeHouses();
      this._buildUzbekDecorativeBuildings();
      this._bakeStatic();
      this._buildSnowfall();
    }

    /* ---------- Umumiy geometriya va materiallar ---------- */

    _initShared() {
      const domeProfile = [[0.96, 0], [1.04, 0.2], [1.05, 0.4], [0.97, 0.62], [0.78, 0.84],
        [0.5, 1.02], [0.2, 1.16], [0.001, 1.3]].map(([r, y]) => new THREE.Vector2(r, y));
      this.geo = {
        box: new THREE.BoxGeometry(1, 1, 1),
        cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
        taper: new THREE.CylinderGeometry(0.6, 1, 1, 7),
        disc: new THREE.CylinderGeometry(1, 1, 1, 40),
        ball: new THREE.SphereGeometry(1, 12, 9),
        half: new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        rock: new THREE.DodecahedronGeometry(1, 0),
        dome: new THREE.LatheGeometry(domeProfile, 32),
        ring: new THREE.TorusGeometry(1, 0.06, 8, 40),
        pot: new THREE.LatheGeometry([[0.001, 0], [0.55, 0.02], [0.92, 0.45], [0.82, 0.85], [0.36, 1.2],
          [0.34, 1.45], [0.5, 1.56], [0.001, 1.52]].map(([r, y]) => new THREE.Vector2(r, y)), 14)
      };
      this._matCache = new Map();
      this.glassMat = new THREE.MeshStandardMaterial({
        color: 0x5aa9c4, roughness: 0.15, metalness: 0.35, emissive: 0x000000
      });
      this.waterMat = new THREE.MeshStandardMaterial({
        color: 0x4fc3d9, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.68, depthWrite: false
      });
    }

    _mat(color, roughness = 0.82, extra) {
      const key = color + "|" + roughness + "|" + (extra ? JSON.stringify(extra) : "");
      let m = this._matCache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color, roughness, ...extra });
        this._matCache.set(key, m);
      }
      return m;
    }

    _add(parent, geometry, material, pos = [0, 0, 0], scale = [1, 1, 1], rot, shadow = true) {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(...pos);
      m.scale.set(...scale);
      if (rot) m.rotation.set(...rot);
      m.castShadow = shadow;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }

    _group(x, z, rotationY = 0, parent = this._staticGroup) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotationY;
      parent.add(g);
      return g;
    }

    // Qo‘zg‘almas qismlarni bir material = bir mesh qilib birlashtirish (tezlik uchun)
    _bakeStatic() {
      this._staticGroup.updateMatrixWorld(true);
      const buckets = new Map();
      this._staticGroup.traverse((o) => {
        if (!o.isMesh) return;
        const key = o.material.uuid + (o.castShadow ? "s" : "n");
        if (!buckets.has(key)) buckets.set(key, { material: o.material, shadow: o.castShadow, parts: [] });
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        buckets.get(key).parts.push(g);
      });
      buckets.forEach(({ material, shadow, parts }) => {
        const merged = new THREE.BufferGeometry();
        [["position", 3], ["normal", 3], ["uv", 2], ["color", 3]].forEach(([name, size]) => {
          if (!parts.every((p) => p.attributes[name])) return;
          const total = parts.reduce((n, p) => n + p.attributes[name].array.length, 0);
          const array = new Float32Array(total);
          let offset = 0;
          parts.forEach((p) => {
            array.set(p.attributes[name].array, offset);
            offset += p.attributes[name].array.length;
          });
          merged.setAttribute(name, new THREE.BufferAttribute(array, size));
        });
        parts.forEach((p) => p.dispose());
        const mesh = new THREE.Mesh(merged, material);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        this.worldGroup.add(mesh);
      });
      this._staticGroup = null;
    }

    /* ---------- Yoritish ---------- */

    _setupLightingAndSky() {
      this.scene.background = new THREE.Color(0xcbe6f5);
      this.scene.fog = new THREE.FogExp2(0xcbe6f5, 0.0052);

      this.ambientLight = new THREE.AmbientLight(0xdff0fa, 0.55);
      this.scene.add(this.ambientLight);

      this.hemiLight = new THREE.HemisphereLight(0xeef8ff, 0x9bb3c4, 1.75);
      this.hemiLight.position.set(0, 60, 0);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff5e4, 2.35);
      this.sunLight.position.set(38, 52, 34);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 190;
      const d = 80;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.normalBias = 0.03;
      this.scene.add(this.sunLight);
    }

    applyTimeOfDay(isDay) {
      this.isDay = Boolean(isDay);
      if (this.glassMat) this.glassMat.emissive.setHex(this.isDay ? 0x000000 : 0x8a5a1c); // tunda derazalardan iliq nur
      if (this.isDay) {
        this.scene.background.setHex(0xcbe6f5);
        this.scene.fog.color.setHex(0xcbe6f5);
        if (this.ambientLight) {
          this.ambientLight.color.setHex(0xdff0fa);
          this.ambientLight.intensity = 0.55;
        }
        this.hemiLight.color.setHex(0xeef8ff);
        this.hemiLight.groundColor.setHex(0x9fb8c9);
        this.hemiLight.intensity = 1.75;
        this.sunLight.color.setHex(0xfff5e4);
        this.sunLight.intensity = 2.35;
      } else {
        this.scene.background.setHex(0x0c192c);
        this.scene.fog.color.setHex(0x0c192c);
        if (this.ambientLight) {
          this.ambientLight.color.setHex(0x284066);
          this.ambientLight.intensity = 0.45;
        }
        this.hemiLight.color.setHex(0x5d82bd);
        this.hemiLight.groundColor.setHex(0x223244);
        this.hemiLight.intensity = 0.85;
        this.sunLight.color.setHex(0x9bc0ff);
        this.sunLight.intensity = 0.7;
      }
    }


    /* ---------- Yer, maydon va yo‘laklar ---------- */

    _buildTerrainAndPaths() {
      const ground = new THREE.RingGeometry(0.01, 230, 128, 56);
      ground.rotateX(-Math.PI / 2);
      const pos = ground.attributes.position;
      const colors = [];
      const snow = new THREE.Color(0xe4eef6), shade = new THREE.Color(0xc5d9e8), tmp = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const n = Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.cos(z * 0.13);
        tmp.copy(snow).lerp(shade, Math.max(0, n));
        colors.push(tmp.r, tmp.g, tmp.b);
      }
      ground.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      this._add(this.worldGroup, ground, this._mat(0xffffff, 0.95, { vertexColors: true }), [0, 0, 0], [1, 1, 1], null, false);

      // Markaziy naqshinkor maydon
      const s = this._staticGroup;
      this._add(s, this.geo.disc, this._mat(0xcdbd9f), [0, 0.04, 0], [11, 0.1, 11], null, false);
      const floorMat = new THREE.MeshStandardMaterial({
        map: canvasTexture(256, 256, girihPainter("#d9c9a8", "#8f7b59", "#c7b18a"), 9), roughness: 0.85
      });
      const floor = new THREE.CircleGeometry(9.7, 64);
      this._add(s, floor, floorMat, [0, 0.096, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], false);
      this._add(s, new THREE.RingGeometry(9.7, 10.4, 64), this._mat(0x1e7e79, 0.6), [0, 0.098, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], false);

      // G‘ishtin yo‘laklar va ikki chetida qor uyumlari
      const rnd = seeded(7);
      const tiles = [0xcbb795, 0xbfa985, 0xd6c5a5].map((c) => this._mat(c, 0.9));
      const paths = HOUSE_CONFIGS.map((c) => ({ to: c, width: 4, end: 0.92 }))
        .concat(DECO_BUILDINGS.map((c) => ({ to: c, width: 2.6, end: 0.86 })));
      paths.forEach(({ to, width, end }, index) => {
        const dist = Math.hypot(to.x, to.z);
        const g = this._group(0, 0, Math.atan2(to.x, to.z));
        const cols = Math.round(width / 0.8);
        const step = width / cols;
        for (let d = 10.5, row = 0; d < dist * end; d += 0.62, row++) {
          for (let c = 0; c < cols; c++) {
            this._add(g, this.geo.box, tiles[Math.floor(rnd() * 3)],
              [-width / 2 + step * (c + 0.5) + (row % 2 ? 0.06 : -0.06), 0.02 + index * 0.001, d],
              [step - 0.07, 0.04, 0.55], null, false);
          }
          if (row % 2 === 0) {
            [-1, 1].forEach((side) => {
              this._add(g, this.geo.half, this._mat(0xedf5fb, 0.95),
                [side * (width / 2 + 0.3 + rnd() * 0.15), 0, d],
                [0.34 + rnd() * 0.2, 0.14 + rnd() * 0.12, 0.7], null, false);
            });
          }
        }
      });
    }

    /* ---------- Uzoq ufqdagi tog‘lar ---------- */

    _buildMountains() {
      const layers = [
        { radius: 122, depth: 26, height: 19, phase: 1.3, rock: 0x41586f, snowAt: 0.72 },
        { radius: 165, depth: 34, height: 42, phase: 4.1, rock: 0x6a84a3, snowAt: 0.6 }
      ];
      const snow = new THREE.Color(0xf7fbff);
      const material = this._mat(0xffffff, 1, { vertexColors: true, flatShading: true, side: THREE.DoubleSide });
      layers.forEach((L) => {
        const SEG = 220, ROWS = 8;
        const verts = [], colors = [], index = [];
        const rock = new THREE.Color(L.rock), tmp = new THREE.Color();
        for (let i = 0; i <= SEG; i++) {
          const a = (i / SEG) * Math.PI * 2;
          const peak = 0.5 + 0.26 * Math.sin(a * 7 + L.phase) + 0.18 * Math.sin(a * 17 + L.phase * 3) +
            0.09 * Math.sin(a * 41 + L.phase);
          for (let j = 0; j <= ROWS; j++) {
            const t = j / ROWS; // 0 — etak, 0.5 — qirra, 1 — orqa etak
            const ridge = 1 - Math.abs(t - 0.5) * 2;
            const rough = ridge > 0 ? Math.sin(a * 53 + j * 2.1) * Math.sin(a * 29 - j * 1.7) : 0;
            const h = Math.max(0, L.height * (0.35 + peak) * Math.pow(ridge, 1.25) * (1 + rough * 0.16));
            const r = L.radius + (t - 0.5) * L.depth + rough * 2.2;
            verts.push(Math.sin(a) * r, h - 0.3, Math.cos(a) * r);
            const line = L.height * L.snowAt * (1 + 0.22 * Math.sin(a * 31 + j));
            tmp.copy(rock).lerp(snow, Math.min(1, Math.max(0, (h - line) / (L.height * 0.14))));
            colors.push(tmp.r, tmp.g, tmp.b);
          }
        }
        for (let i = 0; i < SEG; i++) {
          for (let j = 0; j < ROWS; j++) {
            const p = i * (ROWS + 1) + j, q = p + ROWS + 1;
            index.push(p, p + 1, q, q, p + 1, q + 1);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        g.setIndex(index);
        g.computeVertexNormals();
        this._add(this.worldGroup, g, material, [0, 0, 0], [1, 1, 1], null, false);
      });
    }

    /* ---------- Chashma va buloqlar ---------- */

    // Tiniq suv: tubida toshlar, ustida yarim shaffof yuza va to‘lqin halqalari
    _buildPool(x, z, radius, waterY, natural) {
      const rnd = seeded(Math.abs(Math.round(x * 31 + z * 17)) + 11);
      const g = this._group(x, z);
      this._add(g, this.geo.disc, this._mat(0x2f7f8c, 0.7), [0, waterY - 0.22, 0], [radius, 0.1, radius], null, false);
      const pebble = [0x8fa3a6, 0xb9ab8e, 0x6d8488].map((c) => this._mat(c, 0.7));
      for (let i = 0; i < radius * 14; i++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * radius * 0.9;
        const s = 0.08 + rnd() * 0.16;
        this._add(g, this.geo.rock, pebble[i % 3], [Math.cos(a) * r, waterY - 0.15, Math.sin(a) * r],
          [s, s * 0.35, s], [0, a, 0], false);
      }
      const stones = Math.round(radius * 9);
      for (let i = 0; i < stones; i++) {
        const a = (i / stones) * Math.PI * 2;
        if (natural) {
          const s = 0.3 + rnd() * 0.28;
          this._add(g, this.geo.rock, this._mat(i % 3 ? 0x8d939b : 0xa89d8a, 0.92),
            [Math.cos(a) * (radius + 0.15), waterY - 0.08, Math.sin(a) * (radius + 0.15)],
            [s * 1.2, s * 0.85, s], [rnd(), rnd() * 3, rnd()]);
        } else {
          this._add(g, this.geo.box, this._mat(i % 2 ? 0xd9ccb0 : 0xcbbb9b, 0.8),
            [Math.cos(a) * (radius + 0.16), (waterY + 0.12) / 2, Math.sin(a) * (radius + 0.16)],
            [0.36, waterY + 0.12, (Math.PI * 2 * radius) / stones + 0.04], [0, -a, 0]);
        }
      }
      const water = this._add(this.worldGroup, new THREE.CircleGeometry(radius, 48), this.waterMat,
        [x, waterY, z], [1, 1, 1], [-Math.PI / 2, 0, 0], false);
      water.renderOrder = 1;

      const rippleMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.4, depthWrite: false });
      const rippleGeo = new THREE.RingGeometry(0.92, 1, 40);
      for (let i = 0; i < 3; i++) {
        const ripple = this._add(this.worldGroup, rippleGeo, rippleMat.clone(), [x, waterY + 0.012 + i * 0.002, z],
          [1, 1, 1], [-Math.PI / 2, 0, 0], false);
        ripple.renderOrder = 2;
        this.animatedProps.push({ ripple, offset: i / 3, maxR: radius * 0.85 });
      }
      return g;
    }

    // Favvora tomchilari (bitta Points obyekti)
    _buildJets(x, z, jets) {
      const PER = 30;
      const positions = new Float32Array(jets.length * PER * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const points = new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xd8f6ff, size: 0.2, map: this._dotTexture(), transparent: true, depthWrite: false
      }));
      points.position.set(x, 0, z);
      points.frustumCulled = false;
      this.worldGroup.add(points);
      this.animatedProps.push({ jets, points, per: PER });
    }

    _dotTexture() {
      if (!this._dot) {
        this._dot = canvasTexture(32, 32, (ctx) => {
          const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
          grad.addColorStop(0, "rgba(255,255,255,1)");
          grad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 32, 32);
        });
      }
      return this._dot;
    }

    _buildReeds(parent, x, z, seed) {
      const rnd = seeded(seed);
      for (let i = 0; i < 16; i++) {
        const h = 0.7 + rnd() * 0.9;
        const px = x + (rnd() - 0.5) * 1.1, pz = z + (rnd() - 0.5) * 1.1;
        const tilt = (rnd() - 0.5) * 0.3;
        this._add(parent, this.geo.taper, this._mat(0xb99a5b), [px, h / 2, pz], [0.028, h, 0.028], [tilt, 0, tilt]);
        if (i % 3 === 0) {
          this._add(parent, this.geo.ball, this._mat(0x7a5530), [px - tilt * h / 2, h, pz + tilt * h / 2], [0.06, 0.17, 0.06]);
        }
      }
    }

    _buildCentralMonumentAndPond() {
      // Markaz: favvorali gumbazli chashma
      this._buildPool(0, 0, 2.55, 0.46, false);
      const s = this._group(0, 0);
      const stone = this._mat(0xf4efe6, 0.6);
      const gold = this._mat(0xe6b84c, 0.3, { metalness: 0.45 });
      this._add(s, this.geo.cyl, this._mat(0xd8cbb4, 0.75), [0, 0.45, 0], [0.75, 0.9, 0.75]);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const x = Math.cos(a) * 1.65, z = Math.sin(a) * 1.65;
        this._add(s, this.geo.cyl, stone, [x, 1.45, z], [0.15, 2.4, 0.15]);
        this._add(s, this.geo.box, stone, [x, 0.42, z], [0.46, 0.3, 0.46]);
        this._add(s, this.geo.box, gold, [x, 2.66, z], [0.42, 0.14, 0.42]);
      }
      this._add(s, this.geo.disc, stone, [0, 2.82, 0], [1.9, 0.2, 1.9]);
      this._add(s, this.geo.dome, this._mat(0x1e8f8a, 0.3, { metalness: 0.25 }), [0, 2.92, 0], [1.6, 1.45, 1.6]);
      this._add(s, this.geo.ring, gold, [0, 2.95, 0], [1.66, 1.66, 1.66], [Math.PI / 2, 0, 0]);
      this._add(s, this.geo.ball, gold, [0, 4.9, 0], [0.18, 0.26, 0.18]);

      const core = this._add(this.worldGroup, new THREE.OctahedronGeometry(0.5, 0), gold, [0, 1.75, 0]);
      const orbital = this._add(this.worldGroup, new THREE.TorusGeometry(0.85, 0.045, 10, 40),
        this._mat(0x58bd8d, 0.35, { metalness: 0.4 }), [0, 1.75, 0], [1, 1, 1], [Math.PI / 3, 0, 0]);
      this.animatedProps.push({ core, orbital });
      this._buildJets(0, 0, Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return { from: [Math.cos(a) * 2.2, 0.5, Math.sin(a) * 2.2], to: [Math.cos(a) * 1.0, 0.5, Math.sin(a) * 1.0], height: 1.0 };
      }));
      this._addCircleCollider(0, 0, 2.9);

      // Katta hovuz (14, 4)
      const pond = this._buildPool(14, 4, 4.0, 0.4, true);
      this._buildReeds(pond, 3.2, 2.4, 3);
      this._buildReeds(pond, -2.6, -3.0, 5);
      this._buildJets(14, 4, [{ from: [0, 0.4, 0], to: [0.5, 0.4, 0.2], height: 1.5 },
        { from: [0, 0.4, 0], to: [-0.5, 0.4, -0.2], height: 1.5 }]);
      this._addCircleCollider(14, 4, 4.5, true);

      // Tog‘ bulog‘i (-15, 10): tosh qoyadan oqib tushayotgan suv
      const spring = this._buildPool(-15, 10, 2.4, 0.3, true);
      [[-2.3, 0.6, 0, 1.2], [-2.6, 0.4, 1.3, 0.8], [-2.5, 0.4, -1.3, 0.9], [-2.4, 1.55, 0.1, 0.65]].forEach(([x, y, z, r]) => {
        this._add(spring, this.geo.rock, this._mat(0x87909a, 0.95), [x, y, z], [r, r * 0.9, r], [x, z, y]);
        this._add(spring, this.geo.half, this._mat(0xf4f9fc), [x, y + r * 0.66, z], [r * 0.65, r * 0.22, r * 0.65]);
      });
      this._buildReeds(spring, 1.4, -2.2, 9);
      this._buildJets(-15, 10, [-0.12, 0, 0.12].map((dz) => (
        { from: [-1.65, 1.6, dz], to: [-0.5, 0.3, dz * 3], height: 0.25 }
      )));
      this._addCircleCollider(-15, 10, 3.2, true);
    }

    /* ---------- Daraxtlar, butalar va toshlar ---------- */

    _branch(parent, from, dir, length, radius, depth, rnd) {
      const to = from.clone().addScaledVector(dir, length);
      const m = this._add(parent, this.geo.taper, this._mat(0x6b5140, 0.95),
        [(from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2], [radius, length, radius]);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      if (depth <= 0) {
        if (rnd() > 0.45) {
          this._add(parent, this.geo.ball, this._mat(0xf4f9fc), [to.x, to.y, to.z], [0.2, 0.09, 0.2], null, false);
        }
        return;
      }
      const spin = rnd() * Math.PI * 2;
      for (let i = 0; i < 3; i++) {
        const a = spin + (i / 3) * Math.PI * 2;
        const next = new THREE.Vector3(Math.cos(a) * 0.8, 0.45 + rnd() * 0.6, Math.sin(a) * 0.8)
          .add(dir).normalize();
        this._branch(parent, to, next, length * 0.72, radius * 0.6, depth - 1, rnd);
      }
    }

    _buildPoplar(parent, s, rnd) {
      this._add(parent, this.geo.taper, this._mat(0x9a9384), [0, 3.4 * s, 0], [0.26 * s, 6.8 * s, 0.26 * s]);
      for (let i = 0; i < 30; i++) {
        const y = (1.6 + (i / 30) * 4.9) * s;
        const a = i * 2.4;
        const len = (1.7 - (i / 30) * 0.8) * s * (0.8 + rnd() * 0.4);
        const out = 0.36;
        this._add(parent, this.geo.taper, this._mat(0x7d7262),
          [Math.cos(a) * len * out / 2, y + len * 0.45, Math.sin(a) * len * out / 2],
          [0.06 * s, len, 0.06 * s], [Math.sin(a) * out, 0, -Math.cos(a) * out]);
      }
      this._add(parent, this.geo.ball, this._mat(0xf4f9fc), [0, 6.85 * s, 0], [0.16 * s, 0.22 * s, 0.16 * s]);
    }

    _buildWinterTreesAndRocks() {
      const treeCoords = [
        [-14, -36, 1.15], [-44, -14, 1.25], [-48, 18, 1.05], [-34, 46, 1.15],
        [14, -36, 1.1], [44, -14, 1.2], [48, 18, 1.05], [34, 46, 1.15],
        [-15, 22, 0.95], [15, 22, 1.0], [0, -56, 1.3], [0, 52, 1.2],
        [-54, -34, 1.2], [54, -34, 1.2], [-52, 36, 1.1], [52, 36, 1.1]
      ];
      const rnd = seeded(42);
      const up = new THREE.Vector3(0, 1, 0);
      treeCoords.forEach(([x, z, s], i) => {
        const g = this._group(x, z);
        if (i % 3 === 1) this._buildPoplar(g, s, rnd);
        else this._branch(g, new THREE.Vector3(), up, 2.3 * s, 0.34 * s, 3, rnd);
        this._add(g, this.geo.half, this._mat(0xedf5fb, 0.95), [0, 0, 0], [1.1 * s, 0.22, 1.1 * s], null, false);
        this._addCircleCollider(x, z, 0.6 * s);
      });

      // Chegara bo‘ylab teraklar qatori va o‘yin maydonidan tashqaridagi qor tepaliklari
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * Math.PI * 2;
        const r = 80 + rnd() * 9;
        const g = this._group(Math.sin(a) * r, Math.cos(a) * r);
        this._buildPoplar(g, 0.9 + rnd() * 0.5, rnd);
        const h = this._group(Math.sin(a + 0.07) * (r + 12), Math.cos(a + 0.07) * (r + 12));
        this._add(h, this.geo.half, this._mat(0xe6f1f9, 0.97), [0, -0.1, 0],
          [6 + rnd() * 6, 1.5 + rnd() * 2.5, 5 + rnd() * 5], [0, rnd() * 3, 0], false);
      }

      const rockCoords = [
        [-10, 12, 0.8], [10, -10, 0.75], [-28, -4, 0.9], [28, -4, 0.85],
        [-14, 42, 0.95], [14, 42, 0.9], [-42, -26, 1.0], [42, -26, 1.0]
      ];
      rockCoords.forEach(([x, z, s]) => {
        const g = this._group(x, z);
        const rock = this._mat(0x7f8b97, 0.93);
        this._add(g, this.geo.rock, rock, [0, 0.36 * s, 0], [0.9 * s, 0.6 * s, 0.75 * s], [0, x, 0]);
        this._add(g, this.geo.rock, rock, [0.55 * s, 0.18 * s, 0.35 * s], [0.4 * s, 0.32 * s, 0.4 * s], [z, 0, x]);
        this._add(g, this.geo.half, this._mat(0xf4f9fc), [0, 0.72 * s, 0], [0.62 * s, 0.24 * s, 0.52 * s]);
        this._addCircleCollider(x, z, 0.65 * s, true);
      });
    }

    // So‘ri, ko‘zalar, paxsa devorlar, qishki butalar va quruq o‘tlar
    _buildGardenDetails() {
      const rnd = seeded(99);
      const wood = this._mat(0x7b4f2c, 0.75);
      const carpet = new THREE.MeshStandardMaterial({
        map: canvasTexture(128, 128, girihPainter("#8c2f39", "#f0d9a0", "#1f5d68")), roughness: 0.95
      });

      [[-9, 20, 0.5], [9, 20, -0.5]].forEach(([x, z, rot]) => {
        const g = this._group(x, z, rot);
        this._add(g, this.geo.box, wood, [0, 0.55, 0], [2.8, 0.16, 2]);
        this._add(g, this.geo.box, carpet, [0, 0.65, 0], [2.5, 0.05, 1.75]);
        [-1.3, 1.3].forEach((px) => [-0.9, 0.9].forEach((pz) => {
          this._add(g, this.geo.cyl, wood, [px, 0.55, pz], [0.08, 1.1, 0.08]);
        }));
        [-0.9, 1.1].forEach((y) => this._add(g, this.geo.box, wood, [0, Math.abs(y), -0.92], [2.7, 0.08, 0.08]));
        for (let i = -5; i <= 5; i++) this._add(g, this.geo.box, wood, [i * 0.24, 0.9, -0.92], [0.05, 0.42, 0.05]);
        this._add(g, this.geo.box, this._mat(0xa0522d), [0, 0.76, 0], [0.8, 0.16, 0.8]);
        this._add(g, this.geo.pot, this._mat(0x2c7da0, 0.35), [0, 0.84, 0], [0.18, 0.18, 0.18]);
        this._addCircleCollider(x, z, 1.6, true);
      });

      [[-6.8, -8.6], [6.8, -8.6], [-8.8, 6.6], [8.2, 8.4]].forEach(([x, z]) => {
        const g = this._group(x, z);
        this._add(g, this.geo.pot, this._mat(0xb5653b, 0.7), [0, 0.08, 0], [0.55, 0.65, 0.55]);
        this._add(g, this.geo.pot, this._mat(0x2a8c82, 0.4), [0.6, 0.08, 0.3], [0.33, 0.38, 0.33]);
        this._add(g, this.geo.ring, this._mat(0xf0d9a0), [0, 0.46, 0], [0.5, 0.5, 0.5], [Math.PI / 2, 0, 0]);
        this._addCircleCollider(x + 0.2, z + 0.1, 0.65, true);
      });

      // Naqshli paxsa devor bo‘laklari (o‘yin maydoni chetida)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + 0.2;
        const g = this._group(Math.sin(a) * 72, Math.cos(a) * 72, a);
        this._add(g, this.geo.box, this._mat(0xcaa273, 0.95), [0, 0.8, 0], [10, 1.6, 0.6]);
        this._add(g, this.geo.box, this._mat(0xf4f9fc), [0, 1.68, 0], [10.2, 0.18, 0.8]);
        for (let k = -4; k <= 4; k++) {
          this._add(g, this.geo.box, this._mat(0x1e7e79, 0.6), [k * 1.1, 0.95, -0.31], [0.34, 0.34, 0.04], [0, 0, Math.PI / 4]);
        }
      }

      // Butalar va quruq o‘t tutamlari (yo‘laklardan uzoqda)
      const busy = [[0, 0, 12], [14, 4, 6], [-15, 10, 5]]
        .concat(HOUSE_CONFIGS.map((h) => [h.x, h.z, 9]), DECO_BUILDINGS.map((b) => [b.x, b.z, 8]));
      const targets = HOUSE_CONFIGS.concat(DECO_BUILDINGS);
      const nearPath = (x, z) => targets.some((t) => {
        const k = Math.max(0, Math.min(1, (x * t.x + z * t.z) / (t.x * t.x + t.z * t.z)));
        return Math.hypot(x - t.x * k, z - t.z * k) < 3.6;
      });
      for (let placed = 0, tries = 0; placed < 150 && tries < 900; tries++) {
        const x = (rnd() - 0.5) * 140, z = (rnd() - 0.5) * 140;
        if (nearPath(x, z) || busy.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r)) continue;
        const g = this._group(x, z, rnd() * 6);
        if (placed % 3 === 0) {
          const leaf = this._mat(placed % 2 ? 0x8a8f5a : 0xa0703f, 0.95);
          for (let k = 0; k < 4; k++) {
            const r = 0.22 + rnd() * 0.22;
            this._add(g, this.geo.rock, leaf, [(rnd() - 0.5) * 0.7, r * 0.7, (rnd() - 0.5) * 0.7], [r, r * 0.8, r], [rnd(), rnd(), 0]);
          }
          this._add(g, this.geo.half, this._mat(0xf4f9fc), [0, 0.45, 0], [0.35, 0.14, 0.35], null, false);
        } else {
          for (let k = 0; k < 7; k++) {
            const h = 0.25 + rnd() * 0.35;
            this._add(g, this.geo.taper, this._mat(0xc2a366), [(rnd() - 0.5) * 0.35, h / 2, (rnd() - 0.5) * 0.35],
              [0.025, h, 0.025], [(rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7], false);
          }
        }
        placed++;
      }
    }

    /* ---------- Binolar ---------- */

    _createLabelSprite(text, isMainHouse = true) {
      const canvas = document.createElement("canvas");
      canvas.width = 680;
      canvas.height = 144;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = isMainHouse ? "rgba(12, 32, 26, 0.9)" : "rgba(18, 36, 52, 0.84)";
      ctx.beginPath();
      ctx.roundRect(12, 12, 656, 120, 26);
      ctx.fill();

      ctx.strokeStyle = isMainHouse ? "#58bd8d" : "#7cc6fe";
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 36px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 340, 72, 620);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true })
      );
      sprite.scale.set(isMainHouse ? 8.8 : 7.4, isMainHouse ? 1.9 : 1.6, 1);
      return sprite;
    }


    // Koshin hoshiyasi: naqsh cho‘zilmasligi uchun UV o‘lchamga moslanadi
    _tileBox(parent, material, pos, size) {
      const key = "tile" + size.join("x");
      if (!this.geo[key]) {
        const [w, h, d] = size;
        const g = new THREE.BoxGeometry(w, h, d);
        const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          const [fw, fh] = faces[Math.floor(i / 4)];
          uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(fw / 0.55)), uv.getY(i) * Math.max(1, Math.round(fh / 0.55)));
        }
        this.geo[key] = g;
      }
      return this._add(parent, this.geo[key], material, pos);
    }

    _arch(parent, w, h, material, x, y, z) {
      const key = "arch" + w + "x" + h;
      if (!this.geo[key]) this.geo[key] = new THREE.ShapeGeometry(archShape(w, h), 10);
      return this._add(parent, this.geo[key], material, [x, y, z], [1, 1, 1], null, false);
    }

    _window(parent, x, y, z, w, h, trim) {
      this._arch(parent, w + 0.36, h + 0.3, trim, x, y - 0.12, z + 0.02);
      this._arch(parent, w, h, this.glassMat, x, y, z + 0.04);
      const wood = this._mat(0x6b4a2e);
      this._add(parent, this.geo.box, wood, [x, y + h * 0.42, z + 0.06], [0.07, h * 0.84, 0.04]);
      this._add(parent, this.geo.box, wood, [x, y + h * 0.42, z + 0.06], [w, 0.07, 0.04]);
      this._add(parent, this.geo.box, this._mat(0xf4f9fc), [x, y - 0.14, z + 0.14], [w + 0.45, 0.1, 0.26]);
    }

    // Qovurg‘ali feruza gumbaz, poyi (tambur) va oltin uchi bilan
    _dome(parent, x, y, z, r, domeColor, wallMat, trimMat) {
      this._add(parent, this.geo.cyl, wallMat, [x, y + r * 0.22, z], [r, r * 0.44, r]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        this._add(parent, this.geo.box, this.glassMat, [x + Math.sin(a) * r, y + r * 0.22, z + Math.cos(a) * r],
          [r * 0.16, r * 0.28, 0.06], [0, a, 0]);
      }
      this._add(parent, this.geo.cyl, trimMat, [x, y + r * 0.47, z], [r * 1.06, r * 0.08, r * 1.06]);
      const mat = this._mat(domeColor, 0.3, { metalness: 0.25 });
      this._add(parent, this.geo.dome, mat, [x, y + r * 0.5, z], [r, r, r]);
      for (let i = 0; i < 12; i++) {
        const key = "rib";
        if (!this.geo[key]) {
          const pts = this.geo.dome.parameters.points.map((p) => new THREE.Vector3(p.x, p.y, 0));
          this.geo[key] = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.035, 5);
        }
        this._add(parent, this.geo[key], mat, [x, y + r * 0.5, z], [r, r, r], [0, (i / 12) * Math.PI * 2, 0]);
      }
      const gold = this._mat(0xe6b84c, 0.3, { metalness: 0.45 });
      this._add(parent, this.geo.ball, gold, [x, y + r * 1.82, z], [r * 0.09, r * 0.09, r * 0.09]);
      this._add(parent, this.geo.cyl, gold, [x, y + r * 1.98, z], [r * 0.025, r * 0.32, r * 0.025]);
    }

    _buildThreeHouses() {
      const snow = this._mat(0xf4f9fc, 0.88);
      const gold = this._mat(0xe6b84c, 0.3, { metalness: 0.45 });
      const dark = this._mat(0x1b120c, 1);
      const tile = new THREE.MeshStandardMaterial({
        map: canvasTexture(128, 128, girihPainter("#123c66", "#f2e6c4", "#1f9c9a")), roughness: 0.4
      });
      const width = 10.4, height = 5.6, depth = 8.4;

      HOUSE_CONFIGS.forEach((cfg) => {
        const g = this._group(cfg.x, cfg.z, cfg.rotationY);
        const wall = this._mat(cfg.wallColor, 0.82);
        const trim = this._mat(cfg.trimColor, 0.6);
        const top = 0.4 + height;
        const front = depth / 2;

        this._add(g, this.geo.box, this._mat(0x9d9485), [0, 0.2, 0], [width + 1, 0.4, depth + 1]);
        this._add(g, this.geo.box, wall, [0, 0.4 + height / 2, 0], [width, height, depth]);
        this._add(g, this.geo.box, trim, [0, 0.75, 0], [width + 0.1, 0.7, depth + 0.1]);
        this._tileBox(g, tile, [0, top - 0.35, 0], [width + 0.12, 0.5, depth + 0.12]);
        this._add(g, this.geo.box, trim, [0, top + 0.12, 0], [width + 0.5, 0.28, depth + 0.5]);
        this._add(g, this.geo.box, snow, [0, top + 0.34, 0], [width + 0.3, 0.18, depth + 0.3]);

        // Peshtoq: koshin hoshiya va uchli ravoq
        const pH = height + 1.7;
        this._add(g, this.geo.box, wall, [0, 0.4 + pH / 2, front + 0.25], [4.4, pH, 0.7]);
        [-1.92, 1.92].forEach((px) => this._tileBox(g, tile, [px, 0.4 + pH / 2, front + 0.62], [0.52, pH, 0.06]));
        this._tileBox(g, tile, [0, 0.4 + pH - 0.34, front + 0.62], [3.32, 0.68, 0.06]);
        this._add(g, this.geo.box, trim, [0, 0.4 + pH + 0.1, front + 0.25], [4.7, 0.22, 0.95]);
        this._add(g, this.geo.box, snow, [0, 0.4 + pH + 0.27, front + 0.25], [4.6, 0.14, 0.9]);
        this._arch(g, 3.1, 5.55, gold, 0, 0.4, front + 0.615);
        this._arch(g, 2.9, 5.4, trim, 0, 0.4, front + 0.63);
        this._arch(g, 1.7, 3.55, dark, 0, 0.4, front + 0.65);
        this._add(g, this.geo.box, this._mat(0xb8ad9a), [0, 0.2, front + 0.85], [2.6, 0.38, 0.7]);

        // Yon ustunlar (guldasta) va derazalar
        [-1, 1].forEach((side) => {
          const cx = side * (width / 2);
          this._add(g, this.geo.cyl, wall, [cx, 0.4 + (height + 1.2) / 2, front], [0.42, height + 1.2, 0.42]);
          [1.6, 3.8, 5.9].forEach((y) => this._add(g, this.geo.cyl, tile, [cx, y, front], [0.45, 0.3, 0.45]));
          this._add(g, this.geo.dome, this._mat(cfg.domeColor, 0.3, { metalness: 0.25 }),
            [cx, top + 1.2, front], [0.5, 0.55, 0.5]);
          this._window(g, side * 3.5, 2.3, front, 1.25, 2.0, trim);
          [-2, 1.6].forEach((wz) => {
            const sideGroup = new THREE.Group();
            sideGroup.position.set(side * (width / 2), 0, wz);
            sideGroup.rotation.y = side * Math.PI / 2;
            g.add(sideGroup);
            this._window(sideGroup, 0, 2.2, 0, 1.1, 1.8, trim);
          });
        });

        // Gumbazlar har bir uy uslubiga mos
        this._dome(g, 0, top + 0.35, -0.6, cfg.style === "dome_hall" ? 2.7 : 2.2, cfg.domeColor, wall, trim);
        if (cfg.style !== "peshtoq") {
          [-3.6, 3.6].forEach((px) => this._dome(g, px, top + 0.35, -2.2, 1.0, cfg.domeColor, wall, trim));
        }
        if (cfg.style === "lab_pavilion") {
          const glass = this._mat(0x58bd8d, 0.15, { metalness: 0.3 });
          this._add(g, this.geo.ball, glass, [0, top + 2.62, front + 0.25], [0.5, 0.46, 0.3]);
          this._add(g, this.geo.cyl, glass, [0, top + 3.15, front + 0.25], [0.14, 0.7, 0.14]);
          this._add(g, this.geo.cyl, gold, [0, top + 3.52, front + 0.25], [0.2, 0.08, 0.2]);
        }

        // Interaktiv eshik (ravoq oldida, alohida harakatlanadi)
        const holder = this._group(cfg.x, cfg.z, cfg.rotationY, this.worldGroup);
        const doorPivot = new THREE.Group();
        doorPivot.position.set(-0.78, 0.4, front + 0.74);
        holder.add(doorPivot);
        if (!this.geo.door) {
          this.geo.door = new THREE.ExtrudeGeometry(archShape(1.56, 3.4), { depth: 0.14, bevelEnabled: false });
          this.geo.door.translate(0, 0, -0.07);
        }
        this._add(doorPivot, this.geo.door, this._mat(0x5a3319, 0.6), [0.78, 0, 0]);
        [0.5, 1.45, 2.4].forEach((y) => {
          this._add(doorPivot, this.geo.box, this._mat(0x7a4a25, 0.6), [0.78, y, 0.09], [1.1, 0.65, 0.05]);
          this._add(doorPivot, this.geo.rock, gold, [0.78, y, 0.13], [0.11, 0.11, 0.04]);
        });
        this._add(doorPivot, this.geo.ball, gold, [1.34, 1.45, 0.12], [0.07, 0.07, 0.07]);

        const worldDoorFront = new THREE.Vector3(0, 0, depth / 2 + 1.85).applyMatrix4(
          new THREE.Matrix4().makeRotationY(cfg.rotationY).setPosition(cfg.x, 0, cfg.z)
        );

        const label = this._createLabelSprite(cfg.title, true);
        label.position.set(cfg.x, height + 6.2, cfg.z);
        this.worldGroup.add(label);

        this.houses.push({
          id: cfg.id,
          title: cfg.title,
          subtitle: cfg.subtitle,
          x: cfg.x,
          z: cfg.z,
          doorX: worldDoorFront.x,
          doorZ: worldDoorFront.z,
          doorPivot,
          isOpen: false
        });

        const halfW = width / 2 + 0.55;
        const halfD = depth / 2 + 0.65;
        const cos = Math.abs(Math.cos(cfg.rotationY));
        const sin = Math.abs(Math.sin(cfg.rotationY));
        const extX = halfW * cos + halfD * sin;
        const extZ = halfW * sin + halfD * cos;

        this.colliders.push({
          minX: cfg.x - extX,
          maxX: cfg.x + extX,
          minZ: cfg.z - extZ,
          maxZ: cfg.z + extZ
        });
      });
    }

    _buildUzbekDecorativeBuildings() {
      const snow = this._mat(0xf4f9fc, 0.88);
      const wood = this._mat(0x8a5a32, 0.7);

      DECO_BUILDINGS.forEach((b) => {
        const g = this._group(b.x, b.z, b.rotationY);
        const wall = this._mat(b.wallColor, 0.85);
        const trim = this._mat(b.trimColor, 0.65);
        const top = 0.35 + b.height;
        const front = b.depth / 2;

        this._add(g, this.geo.box, this._mat(0x9d9485), [0, 0.175, 0], [b.width + 0.8, 0.35, b.depth + 0.8]);
        this._add(g, this.geo.box, wall, [0, 0.35 + b.height / 2, 0], [b.width, b.height, b.depth]);
        this._add(g, this.geo.box, trim, [0, 0.65, 0], [b.width + 0.1, 0.6, b.depth + 0.1]);
        this._add(g, this.geo.box, trim, [0, top + 0.15, 0], [b.width + 0.5, 0.35, b.depth + 0.5]);
        this._add(g, this.geo.box, snow, [0, top + 0.42, 0], [b.width + 0.3, 0.18, b.depth + 0.3]);
        this._dome(g, 0, top + 0.4, -0.3, 1.6, b.domeColor, wall, trim);

        // O‘yma yog‘och ustunli ayvon
        const porch = b.height * 0.74;
        [-0.47, -0.17, 0.17, 0.47].forEach((k) => {
          const x = k * b.width;
          this._add(g, this.geo.cyl, wood, [x, 0.35 + porch / 2, front + 0.38], [0.11, porch, 0.11]);
          this._add(g, this.geo.pot, this._mat(0xc9b08a), [x, 0.35, front + 0.38], [0.22, 0.2, 0.22]);
          this._add(g, this.geo.box, wood, [x, 0.35 + porch - 0.08, front + 0.38], [0.5, 0.18, 0.3]);
        });
        this._add(g, this.geo.box, wood, [0, 0.45 + porch, front + 0.3], [b.width + 0.3, 0.2, 0.7]);
        this._add(g, this.geo.box, snow, [0, 0.6 + porch, front + 0.3], [b.width + 0.4, 0.12, 0.75]);

        [-2.55, 2.55].forEach((wx) => this._window(g, wx, 1.35, front, 1.1, 1.7, trim));
        this._arch(g, 1.7, 2.9, trim, 0, 0.35, front + 0.02);
        this._arch(g, 1.35, 2.65, wood, 0, 0.35, front + 0.04);
        this._add(g, this.geo.box, this._mat(0x3f2612), [0, 1.4, front + 0.06], [0.05, 2.1, 0.03]);

        if (b.accentType === "doppi") {
          const y = top + 3.9;
          this._add(g, this.geo.cyl, this._mat(0x15181d), [0, y, -0.3], [0.8, 0.4, 0.8]);
          this._add(g, this.geo.half, this._mat(0x15181d), [0, y + 0.2, -0.3], [0.8, 0.45, 0.8]);
          this._add(g, this.geo.ring, snow, [0, y - 0.14, -0.3], [0.82, 0.82, 0.82], [Math.PI / 2, 0, 0]);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            this._add(g, this.geo.rock, snow, [Math.sin(a) * 0.82, y + 0.06, -0.3 + Math.cos(a) * 0.82], [0.1, 0.15, 0.1]);
          }
        } else if (b.accentType === "books") {
          [0x1e6b52, 0x8c2f39, 0x1f5d9a].forEach((color, i) => {
            this._add(g, this.geo.box, this._mat(color, 0.6), [3.2, 0.5 + i * 0.26, front + 0.9 - i * 0.02],
              [1.1 - i * 0.12, 0.24, 0.75], [0, i * 0.18, 0]);
          });
        } else {
          [-3.3, 3.3].forEach((x) => {
            this._add(g, this.geo.pot, this._mat(0xb5653b, 0.7), [x, 0.35, front + 0.75], [0.4, 0.5, 0.4]);
          });
        }

        const label = this._createLabelSprite(b.title, false);
        label.position.set(b.x, b.height + 5.6, b.z);
        this.worldGroup.add(label);

        const halfW = b.width / 2 + 0.5;
        const halfD = b.depth / 2 + 0.5;
        const cos = Math.abs(Math.cos(b.rotationY));
        const sin = Math.abs(Math.sin(b.rotationY));
        const extX = halfW * cos + halfD * sin;
        const extZ = halfW * sin + halfD * cos;

        this.colliders.push({
          minX: b.x - extX,
          maxX: b.x + extX,
          minZ: b.z - extZ,
          maxZ: b.z + extZ
        });
      });
    }

    _buildSnowfall() {
      const count = 900;
      const positions = new Float32Array(count * 3);
      const velocities = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * (this.worldBounds * 1.8);
        positions[i * 3 + 1] = Math.random() * 28 + 1;
        positions[i * 3 + 2] = (Math.random() - 0.5) * (this.worldBounds * 1.8);
        velocities[i] = 1.6 + Math.random() * 1.8;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

      const mat = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.28,
        map: this._dotTexture(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });

      this.snowPoints = new THREE.Points(geo, mat);
      this.snowVelocities = velocities;
      this.worldGroup.add(this.snowPoints);
    }

    setDoorOpen(houseId, open) {
      const h = this.houses.find((item) => item.id === houseId);
      if (h) h.isOpen = Boolean(open);
    }

    findNearbyHouse(playerPos, maxDist = 4.4) {
      let best = null;
      let bestDist = maxDist;

      this.houses.forEach((h) => {
        const d = Math.hypot(playerPos.x - h.doorX, playerPos.z - h.doorZ);
        if (d < bestDist) {
          bestDist = d;
          best = h;
        }
      });

      return best;
    }

    _addCircleCollider(cx, cz, r, low = false) {
      this.colliders.push({
        low,
        minX: cx - r,
        maxX: cx + r,
        minZ: cz - r,
        maxZ: cz + r
      });
    }

    /**
     * Personaj uchun to‘qnashuvni hal qilish (AABB)
     */
    resolveCharacterCollision(x, z, radius = 0.52) {
      let rx = Math.max(-this.worldBounds + radius, Math.min(this.worldBounds - radius, x));
      let rz = Math.max(-this.worldBounds + radius, Math.min(this.worldBounds - radius, z));

      for (let i = 0; i < this.colliders.length; i++) {
        const box = this.colliders[i];
        const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));

        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        }
      }

      return { x: rx, z: rz };
    }

    /**
     * Kamera devor/bino/chegaralardan o‘tib ketmasligini ta'minlash
     */
    updateCamera(dt, targetPos, yaw, pitch, distance = 8.5) {
      const clampedDt = Math.min(dt, 0.05);
      const lookAtPos = new THREE.Vector3(targetPos.x, targetPos.y + 1.55, targetPos.z);

      const cosPitch = Math.cos(pitch);
      const desiredX = lookAtPos.x + Math.sin(yaw) * cosPitch * distance;
      const desiredY = Math.max(1.2, lookAtPos.y + Math.sin(pitch) * distance);
      const desiredZ = lookAtPos.z + Math.cos(yaw) * cosPitch * distance;

      const dirX = desiredX - lookAtPos.x;
      const dirY = desiredY - lookAtPos.y;
      const dirZ = desiredZ - lookAtPos.z;
      const totalDist = Math.hypot(dirX, dirY, dirZ) || 1;
      const ux = dirX / totalDist;
      const uy = dirY / totalDist;
      const uz = dirZ / totalDist;

      let safeDist = Math.min(totalDist, this.worldBounds - 1.2);
      const steps = 18;
      const stepSize = safeDist / steps;

      for (let s = 1; s <= steps; s++) {
        const testDist = s * stepSize;
        const tx = lookAtPos.x + ux * testDist;
        const tz = lookAtPos.z + uz * testDist;

        if (Math.abs(tx) > this.worldBounds - 1 || Math.abs(tz) > this.worldBounds - 1) {
          safeDist = Math.max(1.5, (s - 1) * stepSize);
          break;
        }

        let hitWall = false;
        for (let c = 0; c < this.colliders.length; c++) {
          const box = this.colliders[c];
          if (box.low) continue; // past bezaklar kamerani yaqinlashtirmaydi
          if (tx >= box.minX - 0.35 && tx <= box.maxX + 0.35 && tz >= box.minZ - 0.35 && tz <= box.maxZ + 0.35) {
            hitWall = true;
            break;
          }
        }
        if (hitWall) {
          safeDist = Math.max(1.5, (s - 1) * stepSize);
          break;
        }
      }

      const finalCamPos = new THREE.Vector3(
        lookAtPos.x + ux * safeDist,
        Math.max(1.2, lookAtPos.y + uy * safeDist),
        lookAtPos.z + uz * safeDist
      );

      this.camera.position.lerp(finalCamPos, Math.min(1, clampedDt * 14));
      this.camera.lookAt(lookAtPos);
    }

    update(dt) {
      const clampedDt = Math.min(dt, 0.05);
      this.time += clampedDt;
      const t = this.time;

      this.animatedProps.forEach((prop) => {
        if (prop.core) prop.core.rotation.y += clampedDt * 0.7;
        if (prop.orbital) {
          prop.orbital.rotation.z += clampedDt * 1.1;
          prop.orbital.rotation.x += clampedDt * 0.4;
        }
        if (prop.ripple) {
          const k = (t * 0.28 + prop.offset) % 1;
          const r = 0.2 + k * prop.maxR;
          prop.ripple.scale.set(r, r, 1);
          prop.ripple.material.opacity = 0.45 * (1 - k);
        }
        if (prop.points) {
          const attr = prop.points.geometry.getAttribute("position");
          prop.jets.forEach((jet, j) => {
            for (let i = 0; i < prop.per; i++) {
              const k = (i / prop.per + t * 0.9) % 1;
              attr.setXYZ(j * prop.per + i,
                jet.from[0] + (jet.to[0] - jet.from[0]) * k,
                jet.from[1] + (jet.to[1] - jet.from[1]) * k + Math.sin(k * Math.PI) * jet.height,
                jet.from[2] + (jet.to[2] - jet.from[2]) * k);
            }
          });
          attr.needsUpdate = true;
        }
      });
      this.houses.forEach((h) => {
        const targetAngle = h.isOpen ? -Math.PI * 0.55 : 0;
        h.doorPivot.rotation.y += (targetAngle - h.doorPivot.rotation.y) * Math.min(1, clampedDt * 8);
      });

      if (this.snowPoints && this.snowVelocities) {
        const posAttr = this.snowPoints.geometry.getAttribute("position");
        const arr = posAttr.array;
        const halfSpread = this.worldBounds * 0.9;

        for (let i = 0; i < this.snowVelocities.length; i++) {
          const idx = i * 3;
          arr[idx + 1] -= this.snowVelocities[i] * clampedDt;
          arr[idx] += Math.sin(performance.now() * 0.0008 + i) * 0.25 * clampedDt;

          if (arr[idx + 1] < 0.2) {
            arr[idx + 1] = 28 + Math.random() * 6;
            arr[idx] = (Math.random() - 0.5) * halfSpread * 2;
            arr[idx + 2] = (Math.random() - 0.5) * halfSpread * 2;
          }
        }
        posAttr.needsUpdate = true;
      }
    }

    dispose() {
      const done = new Set();
      const free = (res) => {
        if (res && !done.has(res)) {
          done.add(res);
          res.dispose();
        }
      };
      this.worldGroup.traverse((o) => {
        free(o.geometry);
        if (o.material) {
          free(o.material.map);
          free(o.material);
        }
      });
      Object.values(this.geo).forEach(free);
      this.scene.remove(this.worldGroup);
      [this.sunLight, this.hemiLight, this.ambientLight].forEach((light) => light && this.scene.remove(light));
      this.colliders = [];
      this.houses = [];
      this.doors = [];
      this.animatedProps = [];
      this.snowPoints = null;
      this.snowVelocities = null;
    }
  }

  return {
    ChemistryWorld,
    HOUSE_CONFIGS,
    DECO_BUILDINGS
  };
})();
