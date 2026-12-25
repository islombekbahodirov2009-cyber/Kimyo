"use strict";

/* ============================================================
   O‘KJ — js/game-world.js
   2-bosqich: Kengaytirilgan qishki va o‘zbekcha 3D dunyo,
   3 ta funksional uy, milliy bezak binolari, qor zarralari,
   collision va devordan o‘tmaydigan kamera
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
      this.snowPoints = null;
      this.snowVelocities = null;
      this.worldBounds = 76;
      this.isDay = true;

      this.sunLight = null;
      this.hemiLight = null;
      this.ambientLight = null;

      this._setupLightingAndSky();
      this._buildTerrainAndPaths();
      this._buildCentralMonumentAndPond();
      this._buildWinterTreesAndRocks();
      this._buildThreeHouses();
      this._buildUzbekDecorativeBuildings();
      this._buildSnowfall();
    }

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

    _buildTerrainAndPaths() {
      // Qishki qor bilan qoplangan asosiy maydon
      const snowGround = new THREE.Mesh(
        new THREE.CircleGeometry(this.worldBounds + 18, 72),
        new THREE.MeshStandardMaterial({ color: 0xf0f6fa, roughness: 0.92 })
      );
      snowGround.rotation.x = -Math.PI / 2;
      snowGround.position.y = 0;
      snowGround.receiveShadow = true;
      this.worldGroup.add(snowGround);

      // Tashqi qishki adir/qor halqasi
      const outerSnow = new THREE.Mesh(
        new THREE.RingGeometry(this.worldBounds + 2, this.worldBounds + 34, 64),
        new THREE.MeshStandardMaterial({ color: 0xdce8f0, roughness: 0.96 })
      );
      outerSnow.rotation.x = -Math.PI / 2;
      outerSnow.position.y = 0.01;
      outerSnow.receiveShadow = true;
      this.worldGroup.add(outerSnow);

      // Markaziy o‘zbekcha naqshinkor maydon
      const plaza = new THREE.Mesh(
        new THREE.CylinderGeometry(10.5, 11.0, 0.1, 48),
        new THREE.MeshStandardMaterial({ color: 0xd9ccb4, roughness: 0.85 })
      );
      plaza.position.y = 0.05;
      plaza.receiveShadow = true;
      this.worldGroup.add(plaza);

      // Feruza rangli milliy maydon hoshiyasi
      const borderRing = new THREE.Mesh(
        new THREE.RingGeometry(9.6, 10.3, 48),
        new THREE.MeshStandardMaterial({ color: 0x1e7e79, roughness: 0.7 })
      );
      borderRing.rotation.x = -Math.PI / 2;
      borderRing.position.y = 0.105;
      borderRing.receiveShadow = true;
      this.worldGroup.add(borderRing);

      const pathMat = new THREE.MeshStandardMaterial({ color: 0xd8cbb4, roughness: 0.88 });
      const edgeMat = new THREE.MeshStandardMaterial({ color: 0xeef5f9, roughness: 0.95 });

      // 3 ta asosiy uyga tozalangan yo‘laklar va yonida qor uyum hoshiyalari
      HOUSE_CONFIGS.forEach((cfg) => {
        const dx = cfg.x;
        const dz = cfg.z;
        const dist = Math.hypot(dx, dz);
        const angle = Math.atan2(dx, dz);

        const path = new THREE.Mesh(
          new THREE.BoxGeometry(4.0, 0.07, dist),
          pathMat
        );
        path.position.set(dx / 2, 0.035, dz / 2);
        path.rotation.y = angle;
        path.receiveShadow = true;
        this.worldGroup.add(path);

        [-2.25, 2.25].forEach((sideOffset) => {
          const bank = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.18, dist * 0.92),
            edgeMat
          );
          const perpX = Math.cos(angle) * sideOffset;
          const perpZ = -Math.sin(angle) * sideOffset;
          bank.position.set(dx / 2 + perpX, 0.09, dz / 2 + perpZ);
          bank.rotation.y = angle;
          bank.receiveShadow = true;
          this.worldGroup.add(bank);
        });
      });

      // Bezak binolariga ham kichik yo‘lakchalar
      DECO_BUILDINGS.forEach((b) => {
        const dist = Math.hypot(b.x, b.z);
        const angle = Math.atan2(b.x, b.z);
        const subPath = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 0.05, dist * 0.82),
          pathMat
        );
        subPath.position.set(b.x * 0.55, 0.025, b.z * 0.55);
        subPath.rotation.y = angle;
        subPath.receiveShadow = true;
        this.worldGroup.add(subPath);
      });
    }

    _buildCentralMonumentAndPond() {
      const group = new THREE.Group();

      // Markaziy milliy gumbazli-kristall kompozitsiya
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 3.0, 0.55, 24),
        new THREE.MeshStandardMaterial({ color: 0xd8cbb4, roughness: 0.75 })
      );
      base.position.y = 0.275;
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const archColMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.65 });
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.2, 2.2, 12),
          archColMat
        );
        col.position.set(Math.cos(a) * 1.65, 1.55, Math.sin(a) * 1.65);
        col.castShadow = true;
        group.add(col);
      }

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.95, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: 0x1e8f8a,
          roughness: 0.35,
          metalness: 0.2
        })
      );
      dome.position.y = 2.6;
      dome.castShadow = true;
      group.add(dome);

      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 0),
        new THREE.MeshStandardMaterial({
          color: 0xe6b84c,
          roughness: 0.3,
          metalness: 0.45
        })
      );
      core.position.y = 1.65;
      core.castShadow = true;
      group.add(core);

      const orbital = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.05, 12, 40),
        new THREE.MeshStandardMaterial({
          color: 0x58bd8d,
          roughness: 0.35,
          metalness: 0.4
        })
      );
      orbital.position.y = 1.65;
      orbital.rotation.x = Math.PI / 3;
      group.add(orbital);

      this.worldGroup.add(group);
      this.animatedProps.push({ core, orbital });
      this._addCircleCollider(0, 0, 2.9);

      // Muzlagan kichik suv havzasi (markaziy maydon chetida, x: 14, z: 4)
      const pondX = 14;
      const pondZ = 4;
      const pondGroup = new THREE.Group();
      pondGroup.position.set(pondX, 0, pondZ);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.7, 0.35, 32),
        new THREE.MeshStandardMaterial({ color: 0xc9bca3, roughness: 0.8 })
      );
      rim.position.y = 0.175;
      rim.castShadow = true;
      rim.receiveShadow = true;
      pondGroup.add(rim);

      const iceSurface = new THREE.Mesh(
        new THREE.CylinderGeometry(4.0, 4.0, 0.24, 32),
        new THREE.MeshStandardMaterial({
          color: 0x9fd3e8,
          roughness: 0.18,
          metalness: 0.15
        })
      );
      iceSurface.position.y = 0.24;
      iceSurface.receiveShadow = true;
      pondGroup.add(iceSurface);

      this.worldGroup.add(pondGroup);
      this._addCircleCollider(pondX, pondZ, 4.5);
    }

    _buildWinterTreesAndRocks() {
      const treeCoords = [
        [-14, -36, 1.15], [-44, -14, 1.25], [-48, 18, 1.05], [-34, 46, 1.15],
        [14, -36, 1.1], [44, -14, 1.2], [48, 18, 1.05], [34, 46, 1.15],
        [-15, 22, 0.95], [15, 22, 1.0], [0, -56, 1.3], [0, 52, 1.2],
        [-54, -34, 1.2], [54, -34, 1.2], [-52, 36, 1.1], [52, 36, 1.1]
      ];

      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 });
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d5e43, roughness: 0.88 });
      const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4f9fc, roughness: 0.85 });

      treeCoords.forEach(([x, z, s]) => {
        const tree = new THREE.Group();

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24 * s, 0.36 * s, 2.3 * s, 8),
          trunkMat
        );
        trunk.position.y = 1.15 * s;
        trunk.castShadow = true;
        tree.add(trunk);

        const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.55 * s, 2.5 * s, 8), foliageMat);
        crown1.position.y = 3.0 * s;
        crown1.castShadow = true;
        tree.add(crown1);

        const snow1 = new THREE.Mesh(new THREE.ConeGeometry(1.32 * s, 1.35 * s, 8), snowCapMat);
        snow1.position.y = 3.55 * s;
        tree.add(snow1);

        const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.2 * s, 2.1 * s, 8), foliageMat);
        crown2.position.y = 4.3 * s;
        crown2.castShadow = true;
        tree.add(crown2);

        const snow2 = new THREE.Mesh(new THREE.ConeGeometry(0.98 * s, 1.15 * s, 8), snowCapMat);
        snow2.position.y = 4.78 * s;
        tree.add(snow2);

        tree.position.set(x, 0, z);
        this.worldGroup.add(tree);

        this._addCircleCollider(x, z, 0.6 * s);
      });

      // Qishki toshlar va kichik qor uyumlari
      const rockCoords = [
        [-10, 12, 0.8], [10, -10, 0.75], [-28, -4, 0.9], [28, -4, 0.85],
        [-14, 42, 0.95], [14, 42, 0.9], [-42, -26, 1.0], [42, -26, 1.0]
      ];
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x7b8794, roughness: 0.9 });

      rockCoords.forEach(([x, z, s]) => {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * s, 0), rockMat);
        rock.position.set(x, 0.4 * s, z);
        rock.scale.set(1.2, 0.75, 1.0);
        rock.castShadow = true;
        rock.receiveShadow = true;
        this.worldGroup.add(rock);

        const snowTop = new THREE.Mesh(
          new THREE.SphereGeometry(0.55 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          snowCapMat
        );
        snowTop.position.set(x, 0.62 * s, z);
        snowTop.scale.set(1.1, 0.45, 0.95);
        this.worldGroup.add(snowTop);

        this._addCircleCollider(x, z, 0.65 * s);
      });
    }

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

    _buildThreeHouses() {
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9fc, roughness: 0.88 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x9bd7ea,
        roughness: 0.16,
        metalness: 0.2
      });

      HOUSE_CONFIGS.forEach((cfg) => {
        const houseGroup = new THREE.Group();
        houseGroup.position.set(cfg.x, 0, cfg.z);
        houseGroup.rotation.y = cfg.rotationY;

        const wallMat = new THREE.MeshStandardMaterial({ color: cfg.wallColor, roughness: 0.78 });
        const trimMat = new THREE.MeshStandardMaterial({ color: cfg.trimColor, roughness: 0.62 });
        const domeMat = new THREE.MeshStandardMaterial({
          color: cfg.domeColor,
          roughness: 0.35,
          metalness: 0.2
        });

        const width = 10.4;
        const height = 5.6;
        const depth = 8.4;

        // Poydevor
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(width + 1.0, 0.4, depth + 1.0),
          trimMat
        );
        base.position.y = 0.2;
        base.receiveShadow = true;
        houseGroup.add(base);

        // Asosiy devor
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(width, height, depth),
          wallMat
        );
        body.position.y = 0.4 + height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        houseGroup.add(body);

        // O‘zbekcha milliy peshtoq va ustunlar
        const peshtoq = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, height + 1.3, 0.7),
          trimMat
        );
        peshtoq.position.set(0, 0.4 + (height + 1.3) / 2, depth / 2 + 0.25);
        peshtoq.castShadow = true;
        houseGroup.add(peshtoq);

        [-3.6, 3.6].forEach((px) => {
          const col = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.34, height, 14),
            trimMat
          );
          col.position.set(px, 0.4 + height / 2, depth / 2 + 0.45);
          col.castShadow = true;
          houseGroup.add(col);
        });

        // Tom va qor qatlami
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.6, 0.55, depth + 0.6),
          trimMat
        );
        roof.position.y = 0.4 + height + 0.275;
        roof.castShadow = true;
        houseGroup.add(roof);

        const roofSnow = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.4, 0.24, depth + 0.4),
          snowMat
        );
        roofSnow.position.y = 0.4 + height + 0.65;
        houseGroup.add(roofSnow);

        // Milliy gumbaz (har bir uyda o‘ziga xos)
        const domeBase = new THREE.Mesh(
          new THREE.CylinderGeometry(2.3, 2.4, 0.7, 24),
          wallMat
        );
        domeBase.position.set(0, 0.4 + height + 0.9, -0.4);
        domeBase.castShadow = true;
        houseGroup.add(domeBase);

        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(2.2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
          domeMat
        );
        dome.position.set(0, 0.4 + height + 1.25, -0.4);
        dome.castShadow = true;
        houseGroup.add(dome);

        const domeSnow = new THREE.Mesh(
          new THREE.SphereGeometry(2.24, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.34),
          snowMat
        );
        domeSnow.position.set(0, 0.4 + height + 1.25, -0.4);
        houseGroup.add(domeSnow);

        // Derazalar
        [-2.8, 2.8].forEach((wx) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.45, 0.16), glassMat);
          win.position.set(wx, 3.3, depth / 2 + 0.06);
          houseGroup.add(win);
        });

        // Interaktiv eshik (pivot old chekkasida)
        const doorPivot = new THREE.Group();
        doorPivot.position.set(-0.78, 0.4, depth / 2 + 0.12);
        houseGroup.add(doorPivot);

        const doorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.56, 2.75, 0.18),
          new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.68 })
        );
        doorMesh.position.set(0.78, 1.375, 0);
        doorMesh.castShadow = true;
        doorPivot.add(doorMesh);

        // Eshik oldi nuqtasining dunyo koordinatalari
        const localDoorFront = new THREE.Vector3(0, 0, depth / 2 + 1.85);
        const worldDoorFront = localDoorFront.clone().applyMatrix4(
          new THREE.Matrix4().makeRotationY(cfg.rotationY).setPosition(cfg.x, 0, cfg.z)
        );

        const label = this._createLabelSprite(cfg.title, true);
        label.position.set(0, height + 4.4, 0);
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
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9fc, roughness: 0.88 });
      const winMat = new THREE.MeshStandardMaterial({
        color: 0x9cd6ea,
        roughness: 0.2,
        metalness: 0.15
      });

      DECO_BUILDINGS.forEach((b) => {
        const group = new THREE.Group();
        group.position.set(b.x, 0, b.z);
        group.rotation.y = b.rotationY;

        const wallMat = new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.8 });
        const trimMat = new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.65 });
        const domeMat = new THREE.MeshStandardMaterial({
          color: b.domeColor,
          roughness: 0.35,
          metalness: 0.2
        });

        const base = new THREE.Mesh(
          new THREE.BoxGeometry(b.width + 0.8, 0.35, b.depth + 0.8),
          trimMat
        );
        base.position.y = 0.175;
        base.receiveShadow = true;
        group.add(base);

        const body = new THREE.Mesh(
          new THREE.BoxGeometry(b.width, b.height, b.depth),
          wallMat
        );
        body.position.y = 0.35 + b.height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(b.width + 0.5, 0.45, b.depth + 0.5),
          trimMat
        );
        roof.position.y = 0.35 + b.height + 0.225;
        roof.castShadow = true;
        group.add(roof);

        const snow = new THREE.Mesh(
          new THREE.BoxGeometry(b.width + 0.3, 0.2, b.depth + 0.3),
          snowMat
        );
        snow.position.y = 0.35 + b.height + 0.55;
        group.add(snow);

        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(1.75, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
          domeMat
        );
        dome.position.y = 0.35 + b.height + 0.65;
        dome.castShadow = true;
        group.add(dome);

        // Vitrina / bezak detallari
        [-2.1, 2.1].forEach((wx) => {
          const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.25, 0.14), winMat);
          win.position.set(wx, 2.35, b.depth / 2 + 0.05);
          group.add(win);
        });

        if (b.accentType === "doppi") {
          // Do‘ppi do‘koni ustida rang-barang do‘ppi timsoli
          const doppiCap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.65, 0.82, 0.45, 16),
            new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.7 })
          );
          doppiCap.position.set(0, 0.35 + b.height + 2.65, 0);
          doppiCap.castShadow = true;
          group.add(doppiCap);
        } else if (b.accentType === "books") {
          // Kitob do‘koni oldida kitob bezagi
          const bookBlock = new THREE.Mesh(
            new THREE.BoxGeometry(1.3, 0.35, 0.9),
            new THREE.MeshStandardMaterial({ color: 0x1e6b52, roughness: 0.6 })
          );
          bookBlock.position.set(0, 1.35, b.depth / 2 + 0.45);
          bookBlock.castShadow = true;
          group.add(bookBlock);
        }

        const label = this._createLabelSprite(b.title, false);
        label.position.set(0, b.height + 3.8, 0);
        group.add(label);

        this.worldGroup.add(group);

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
