"use strict";

/* ============================================================
   O‘KJ — js/game-world.js
   3D muhit, 3 ta asosiy uy, eshiklar, collision va devordan o‘tmaydigan kamera
   ============================================================ */

window.OKJWorld = (function () {
  const HOUSE_CONFIGS = [
    {
      id: "problems",
      title: "MASALALAR UYI",
      subtitle: "Hisoblash va kimyoviy masalalar",
      x: -22,
      z: -16,
      rotationY: Math.PI * 0.22,
      wallColor: 0xe6d5b5,
      trimColor: 0x8d492d,
      roofColor: 0xa64b2a,
      style: "acad" // Klassik akademik bino (ustunlar + piramidal tom)
    },
    {
      id: "theory",
      title: "NAZARIYA UYI",
      subtitle: "Kimyoviy qonunlar va tushunchalar",
      x: 22,
      z: -16,
      rotationY: -Math.PI * 0.22,
      wallColor: 0xdce8e2,
      trimColor: 0x16734f,
      roofColor: 0x2b6cb0,
      style: "pavilion" // Zamonaviy pavilyon (ikki nishabli tom + gumbaz/shisha)
    },
    {
      id: "adventure",
      title: "KIMYOVIY SARGUZASHT",
      subtitle: "Amaliy tajribaxonalar va kimyoviy kvestlar",
      x: 0,
      z: 22,
      rotationY: Math.PI,
      wallColor: 0xe4daf0,
      trimColor: 0x5b3a82,
      roofColor: 0x6d439c,
      style: "lab" // Laboratoriya uslubidagi bino (silindrik minora + kimyo bezaklari)
    }
  ];

  class ChemistryWorld {
    constructor(scene, camera) {
      this.scene = scene;
      this.camera = camera;

      this.worldGroup = new THREE.Group();
      this.scene.add(this.worldGroup);

      this.colliders = []; // { minX, maxX, minZ, maxZ }
      this.houses = [];
      this.doors = [];
      this.animatedProps = [];
      this.worldBounds = 52;

      this.sunLight = null;
      this.hemiLight = null;
      this.skyMesh = null;

      this._setupLightingAndSky();
      this._buildTerrainAndPaths();
      this._buildCentralMonument();
      this._buildTreesAndRocks();
      this._buildThreeHouses();
    }

    _setupLightingAndSky() {
      this.scene.background = new THREE.Color(0x93d1f2);
      this.scene.fog = new THREE.FogExp2(0x93d1f2, 0.0085);

      this.hemiLight = new THREE.HemisphereLight(0xe6f6ff, 0x5e7d4c, 1.9);
      this.hemiLight.position.set(0, 50, 0);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff2d6, 2.8);
      this.sunLight.position.set(32, 46, 28);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 140;
      const d = 55;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.normalBias = 0.03;
      this.scene.add(this.sunLight);
    }

    applyTimeOfDay(isDay) {
      if (isDay) {
        this.scene.background.setHex(0x93d1f2);
        this.scene.fog.color.setHex(0x93d1f2);
        this.hemiLight.color.setHex(0xe6f6ff);
        this.hemiLight.groundColor.setHex(0x5e7d4c);
        this.hemiLight.intensity = 1.9;
        this.sunLight.color.setHex(0xfff2d6);
        this.sunLight.intensity = 2.8;
      } else {
        this.scene.background.setHex(0x0d1829);
        this.scene.fog.color.setHex(0x0d1829);
        this.hemiLight.color.setHex(0x5b7bb2);
        this.hemiLight.groundColor.setHex(0x18261e);
        this.hemiLight.intensity = 0.7;
        this.sunLight.color.setHex(0x8fb3ff);
        this.sunLight.intensity = 0.55;
      }
    }

    _buildTerrainAndPaths() {
      // Asosiy maysazor
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(this.worldBounds + 12, 64),
        new THREE.MeshStandardMaterial({ color: 0x6ca858, roughness: 0.95 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = 0;
      ground.receiveShadow = true;
      this.worldGroup.add(ground);

      // Markaziy maydon
      const plaza = new THREE.Mesh(
        new THREE.CylinderGeometry(7.5, 7.8, 0.08, 40),
        new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.9 })
      );
      plaza.position.y = 0.04;
      plaza.receiveShadow = true;
      this.worldGroup.add(plaza);

      // 3 ta uyga olib boruvchi yo‘laklar
      HOUSE_CONFIGS.forEach((cfg) => {
        const dx = cfg.x;
        const dz = cfg.z;
        const dist = Math.hypot(dx, dz);
        const path = new THREE.Mesh(
          new THREE.BoxGeometry(3.4, 0.06, dist),
          new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.92 })
        );
        path.position.set(dx / 2, 0.03, dz / 2);
        path.rotation.y = Math.atan2(dx, dz);
        path.receiveShadow = true;
        this.worldGroup.add(path);
      });
    }

    _buildCentralMonument() {
      const group = new THREE.Group();

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.5, 0.6, 24),
        new THREE.MeshStandardMaterial({ color: 0xe5e0d5, roughness: 0.7 })
      );
      pedestal.position.y = 0.3;
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;
      group.add(pedestal);

      // Molekula / Kristall markaziy haykali
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshStandardMaterial({
          color: 0x16734f,
          roughness: 0.25,
          metalness: 0.3
        })
      );
      core.position.y = 2.1;
      core.castShadow = true;
      group.add(core);

      const orbital = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.06, 12, 48),
        new THREE.MeshStandardMaterial({
          color: 0xd9a74a,
          roughness: 0.35,
          metalness: 0.65
        })
      );
      orbital.position.y = 2.1;
      orbital.rotation.x = Math.PI / 3;
      group.add(orbital);

      this.worldGroup.add(group);
      this.animatedProps.push({ core, orbital });

      this._addCircleCollider(0, 0, 2.5);
    }

    _buildTreesAndRocks() {
      const treeCoords = [
        [-12, -28, 1.1], [-32, -8, 1.2], [-34, 12, 0.95],
        [12, -28, 1.05], [32, -8, 1.15], [34, 12, 1.0],
        [-18, 18, 0.9], [18, 18, 1.0], [0, -34, 1.25],
        [-28, -28, 1.1], [28, -28, 1.1], [-18, 34, 0.95], [18, 34, 1.05]
      ];

      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x388246, roughness: 0.85 });

      treeCoords.forEach(([x, z, s]) => {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22 * s, 0.34 * s, 2.2 * s, 8),
          trunkMat
        );
        trunk.position.y = 1.1 * s;
        trunk.castShadow = true;
        tree.add(trunk);

        const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.45 * s, 2.4 * s, 8), leafMat);
        crown1.position.y = 2.9 * s;
        crown1.castShadow = true;
        tree.add(crown1);

        const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.15 * s, 2.0 * s, 8), leafMat);
        crown2.position.y = 4.1 * s;
        crown2.castShadow = true;
        tree.add(crown2);

        tree.position.set(x, 0, z);
        this.worldGroup.add(tree);

        this._addCircleCollider(x, z, 0.55 * s);
      });
    }

    _createLabelSprite(text) {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 140;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "rgba(13, 28, 22, 0.88)";
      ctx.beginPath();
      ctx.roundRect(12, 12, 616, 116, 26);
      ctx.fill();

      ctx.strokeStyle = "#58bd8d";
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 40px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 320, 70, 580);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true })
      );
      sprite.scale.set(8.2, 1.8, 1);
      return sprite;
    }

    _buildThreeHouses() {
      const wallMatMap = {};
      const roofMatMap = {};
      const trimMatMap = {};

      HOUSE_CONFIGS.forEach((cfg) => {
        const houseGroup = new THREE.Group();
        houseGroup.position.set(cfg.x, 0, cfg.z);
        houseGroup.rotation.y = cfg.rotationY;

        const wallMat = new THREE.MeshStandardMaterial({ color: cfg.wallColor, roughness: 0.78 });
        const trimMat = new THREE.MeshStandardMaterial({ color: cfg.trimColor, roughness: 0.65 });
        const roofMat = new THREE.MeshStandardMaterial({ color: cfg.roofColor, roughness: 0.7 });
        const glassMat = new THREE.MeshStandardMaterial({
          color: 0x99d9ea,
          roughness: 0.15,
          metalness: 0.2
        });

        wallMatMap[cfg.id] = wallMat;
        trimMatMap[cfg.id] = trimMat;
        roofMatMap[cfg.id] = roofMat;

        const width = 9.6;
        const height = 5.4;
        const depth = 8.0;

        // Poydevor
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.8, 0.35, depth + 0.8),
          trimMat
        );
        base.position.y = 0.175;
        base.receiveShadow = true;
        houseGroup.add(base);

        // Asosiy devorlar
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(width, height, depth),
          wallMat
        );
        body.position.y = 0.35 + height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        houseGroup.add(body);

        // Arxitekturaviy farqlar (har bir uy o‘ziga xos)
        if (cfg.style === "acad") {
          // Masalalar uyi: old qismida 2 ta ustun va piramidal tom
          [-3.4, 3.4].forEach((px) => {
            const pillar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.28, 0.32, height, 14),
              trimMat
            );
            pillar.position.set(px, 0.35 + height / 2, depth / 2 + 0.45);
            pillar.castShadow = true;
            houseGroup.add(pillar);
          });
          const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.6, 4), roofMat);
          roof.position.y = 0.35 + height + 1.8;
          roof.rotation.y = Math.PI / 4;
          roof.castShadow = true;
          houseGroup.add(roof);
        } else if (cfg.style === "pavilion") {
          // Nazariya uyi: yon devorlarda keng derazalar va prizma tom
          const roof = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, width + 0.6, 3), roofMat);
          roof.rotation.z = Math.PI / 2;
          roof.rotation.y = Math.PI / 2;
          roof.scale.set(0.55, 1, 1);
          roof.position.y = 0.35 + height + 1.4;
          roof.castShadow = true;
          houseGroup.add(roof);
        } else {
          // Reaksiyalar uyi: ustida kimyoviy reaktor/kolba minorasi
          const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.6, depth + 0.4), roofMat);
          roof.position.y = 0.35 + height + 0.3;
          roof.castShadow = true;
          houseGroup.add(roof);

          const dome = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 2.4, 20), trimMat);
          dome.position.set(0, 0.35 + height + 1.7, -0.5);
          dome.castShadow = true;
          houseGroup.add(dome);
        }

        // Derazalar
        [-3.1, 3.1].forEach((wx) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.16), glassMat);
          win.position.set(wx, 3.2, depth / 2 + 0.05);
          houseGroup.add(win);
        });

        // Interaktiv eshik (pivot old chekkasida — ochilganda buriladi)
        const doorPivot = new THREE.Group();
        doorPivot.position.set(-0.75, 0.35, depth / 2 + 0.08);
        houseGroup.add(doorPivot);

        const doorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 2.7, 0.18),
          new THREE.MeshStandardMaterial({ color: 0x4b2e1d, roughness: 0.7 })
        );
        doorMesh.position.set(0.75, 1.35, 0);
        doorMesh.castShadow = true;
        doorPivot.add(doorMesh);

        // Eshik oldi nuqtasining dunyo koordinatalari
        const localDoorFront = new THREE.Vector3(0, 0, depth / 2 + 1.6);
        const worldDoorFront = localDoorFront.clone().applyMatrix4(
          new THREE.Matrix4().makeRotationY(cfg.rotationY).setPosition(cfg.x, 0, cfg.z)
        );

        // Bino nomi lavhasi
        const label = this._createLabelSprite(cfg.title);
        label.position.set(0, height + 3.8, 0);
        houseGroup.add(label);

        this.worldGroup.add(houseGroup);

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

        // Binoning AABB collision qutisi
        const halfW = width / 2 + 0.4;
        const halfD = depth / 2 + 0.4;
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

    setDoorOpen(houseId, open) {
      const h = this.houses.find((item) => item.id === houseId);
      if (h) h.isOpen = Boolean(open);
    }

    findNearbyHouse(playerPos, maxDist = 4.2) {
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

    _addCircleCollider(cx, cz, r) {
      this.colliders.push({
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

      // Kamera nurini (ray) qadamlab tekshirish — bino/devor ichiga kirmasligi uchun
      const dirX = desiredX - lookAtPos.x;
      const dirY = desiredY - lookAtPos.y;
      const dirZ = desiredZ - lookAtPos.z;
      const totalDist = Math.hypot(dirX, dirY, dirZ) || 1;
      const ux = dirX / totalDist;
      const uy = dirY / totalDist;
      const uz = dirZ / totalDist;

      let safeDist = Math.min(totalDist, this.worldBounds - 1.2);
      const steps = 16;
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

      this.animatedProps.forEach((prop) => {
        if (prop.core) prop.core.rotation.y += clampedDt * 0.7;
        if (prop.orbital) {
          prop.orbital.rotation.z += clampedDt * 1.1;
          prop.orbital.rotation.x += clampedDt * 0.4;
        }
      });

      this.houses.forEach((h) => {
        const targetAngle = h.isOpen ? -Math.PI * 0.55 : 0;
        h.doorPivot.rotation.y += (targetAngle - h.doorPivot.rotation.y) * Math.min(1, clampedDt * 8);
      });
    }

    dispose() {
      this.colliders = [];
      this.houses = [];
      this.doors = [];
      this.animatedProps = [];
    }
  }

  return {
    ChemistryWorld,
    HOUSE_CONFIGS
  };
})();
