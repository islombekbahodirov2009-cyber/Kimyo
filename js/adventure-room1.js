"use strict";

/* ============================================================
   O‘KJ — js/adventure-room1.js
   1-Tajribaxona: NaCl eritmasini tayyorlash (alohida 3D xona)
   ============================================================ */

window.OKJAdventureRoom1 = (function () {
  class AdventureRoom1 {
    constructor({ scene, camera, character, roomConfig, api }) {
      this.scene = scene;
      this.camera = camera;
      this.character = character;
      this.config = roomConfig;
      this.api = api;

      this.group = new THREE.Group();
      this.scene.add(this.group);

      this.colliders = []; // { minX, maxX, minZ, maxZ }
      this.stations = {};
      this.doorPivot = null;
      this.doorOpen = false;
      this.waterLiquidMesh = null;
      this.crystalMesh = null;

      // Eritish va 10 soniyalik taymer holati
      this.phase = "idle"; // idle | dissolving | waiting_10s | completed
      this.dissolveElapsed = 0;
      this.waitRemaining = 0;
      this.completed = false;

      this._buildRoom();
      this._placeCharacterAtStart();
    }

    _placeCharacterAtStart() {
      if (!this.character) return;
      this.character.root.position.set(0, 0, 7.5);
      this.character.root.rotation.y = 0;
      this.character.velocity.set(0, 0, 0);
      this.character.isGrounded = true;
    }

    _addWallBox(x, y, z, w, h, d, mat, blocksMovement = true) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);

      if (blocksMovement) {
        this.colliders.push({
          minX: x - w / 2,
          maxX: x + w / 2,
          minZ: z - d / 2,
          maxZ: z + d / 2
        });
      }
      return mesh;
    }

    _makeTexture(drawFn, width = 1024, height = 512) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      drawFn(ctx, width, height);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    _buildRoom() {
      const halfW = 11;
      const halfD = 11;
      const wallH = 5.2;

      const floorMat = new THREE.MeshStandardMaterial({ color: 0xdbe5e0, roughness: 0.75 });
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xeef3f0, roughness: 0.85 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x16734f, roughness: 0.65 });
      const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2a3642, roughness: 0.45, metalness: 0.4 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4e2d, roughness: 0.75 });

      // Pol
      const floor = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.2, halfD * 2), floorMat);
      floor.position.set(0, -0.1, 0);
      floor.receiveShadow = true;
      this.group.add(floor);

      // Orqa devor (z = -halfD) — markazida chiqish eshigi, yonlari to'liq to'siq devor
      this._addWallBox(-6.2, wallH / 2, -halfD, 9.6, wallH, 0.4, wallMat, true);
      this._addWallBox(6.2, wallH / 2, -halfD, 9.6, wallH, 0.4, wallMat, true);
      this._addWallBox(0, 4.35, -halfD, 2.8, 1.7, 0.4, wallMat, true);

      // Old devor (z = +halfD), chap devor (x = -halfW), o'ng devor (x = +halfW)
      this._addWallBox(0, wallH / 2, halfD, halfW * 2 + 0.8, wallH, 0.4, wallMat, true);
      this._addWallBox(-halfW, wallH / 2, 0, 0.4, wallH, halfD * 2, wallMat, true);
      this._addWallBox(halfW, wallH / 2, 0, 0.4, wallH, halfD * 2, wallMat, true);

      // Chiqish eshigi (z = -halfD, x = 0)
      this.doorPivot = new THREE.Group();
      this.doorPivot.position.set(-1.35, 0, -halfD);
      this.group.add(this.doorPivot);

      const doorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 3.5, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x3d5a73, roughness: 0.5 })
      );
      doorMesh.position.set(1.35, 1.75, 0);
      doorMesh.castShadow = true;
      this.doorPivot.add(doorMesh);

      // Topshiriq lavhasi eshik tepasida
      const taskTex = this._makeTexture((ctx, w, h) => {
        ctx.fillStyle = "#0e221b";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#58bd8d";
        ctx.lineWidth = 8;
        ctx.strokeRect(12, 12, w - 24, h - 24);

        ctx.fillStyle = "#58bd8d";
        ctx.font = "bold 32px sans-serif";
        ctx.fillText("1-TAJRIBAXONA TOPSHIRIQI", 40, 68);

        ctx.fillStyle = "#ffffff";
        ctx.font = "600 30px sans-serif";
        const line1 = "0,5 M li NaCl eritmasini (zichlik = 1,17 g/ml) tayyorlang.";
        const line2 = "Sizda 100 ml suv bor. Massani verguldan keyingi";
        const line3 = "uchta raqamini inobatga oling.";
        ctx.fillText(line1, 40, 140, w - 80);
        ctx.fillText(line2, 40, 195, w - 80);
        ctx.fillText(line3, 40, 250, w - 80);
      }, 1024, 320);

      const taskBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 2.25),
        new THREE.MeshBasicMaterial({ map: taskTex })
      );
      taskBoard.position.set(0, 4.35, -halfD + 0.25);
      this.group.add(taskBoard);

      // Chap devorda: Suv zichligi jadvali + Raqamli issiqbilar (25 °C)
      const densityTex = this._makeTexture((ctx, w, h) => {
        ctx.fillStyle = "#10241d";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#76b89a";
        ctx.lineWidth = 8;
        ctx.strokeRect(14, 14, w - 28, h - 28);

        ctx.fillStyle = "#e8f5ee";
        ctx.font = "bold 34px sans-serif";
        ctx.fillText("SUV ZICHLIGINING HARORATGA BOG'LIQLIGI", 42, 74);

        ctx.font = "bold 30px sans-serif";
        ctx.fillStyle = "#8ce0b8";
        ctx.fillText("Harorat", 60, 145);
        ctx.fillText("Suv zichligi", 420, 145);

        const rows = [
          ["4 °C", "1,000 g/ml"],
          ["15 °C", "0,999 g/ml"],
          ["25 °C", "0,997 g/ml"],
          ["30 °C", "0,996 g/ml"]
        ];
        ctx.fillStyle = "#ffffff";
        ctx.font = "600 32px monospace";
        rows.forEach(([tStr, dStr], idx) => {
          const y = 215 + idx * 62;
          ctx.fillText(tStr, 60, y);
          ctx.fillText(dStr, 420, y);
        });
      }, 860, 500);

      const densityBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 3.0),
        new THREE.MeshBasicMaterial({ map: densityTex })
      );
      densityBoard.position.set(-halfW + 0.25, 2.7, -3.5);
      densityBoard.rotation.y = Math.PI / 2;
      this.group.add(densityBoard);

      // Jadval yonidagi raqamli issiqbilar (soatga o'xshash elektron displey — 25 °C)
      const thermoTex = this._makeTexture((ctx, w, h) => {
        ctx.fillStyle = "#09110e";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#22c55e";
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, w - 20, h - 20);

        ctx.fillStyle = "#86efac";
        ctx.font = "bold 26px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("HARORAT", w / 2, 54);

        ctx.fillStyle = "#22c55e";
        ctx.font = "bold 74px monospace";
        ctx.fillText(`${this.config.roomTempC} °C`, w / 2, 142);
      }, 360, 180);

      const thermoDisplay = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 1.05),
        new THREE.MeshBasicMaterial({ map: thermoTex })
      );
      thermoDisplay.position.set(-halfW + 0.25, 2.8, 1.3);
      thermoDisplay.rotation.y = Math.PI / 2;
      this.group.add(thermoDisplay);

      // 1. Reagentlar javoni (faqat moddalarning idishlari ko'rinadi)
      const shelfX = -7.2;
      const shelfZ = -6.8;
      this._addWallBox(shelfX, 1.4, shelfZ, 3.4, 2.8, 1.1, woodMat, true);

      const bottleColors = [0xffffff, 0xcbd5e1, 0xfef3c7, 0xe0f2fe];
      bottleColors.forEach((col, i) => {
        const bx = shelfX - 1.05 + i * 0.7;
        const bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.42, 12),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
        );
        bottle.position.set(bx, 3.01, shelfZ);
        bottle.castShadow = true;
        this.group.add(bottle);
      });
      this.stations.shelf = { x: shelfX, z: shelfZ + 1.45, radius: 2.5 };

      // 2. Chiqindi chelagi
      const binX = 7.6;
      const binZ = 6.5;
      const binMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.55, 1.1, 18), darkMetalMat);
      binMesh.position.set(binX, 0.55, binZ);
      binMesh.castShadow = true;
      this.group.add(binMesh);
      this._addWallBox(binX, 0.55, binZ, 1.2, 1.1, 1.2, darkMetalMat, true);
      this.stations.trash = { x: binX - 1.2, z: binZ - 1.1, radius: 2.3 };

      // 3. Tahliliy tarozi
      const scaleX = 7.2;
      const scaleZ = -4.5;
      this._addWallBox(scaleX, 0.6, scaleZ, 2.2, 1.2, 1.6, woodMat, true);
      const scaleBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.9), trimMat);
      scaleBody.position.set(scaleX, 1.38, scaleZ);
      scaleBody.castShadow = true;
      this.group.add(scaleBody);
      this.stations.scale = { x: scaleX - 1.6, z: scaleZ, radius: 2.4 };

      // 4. 100 ml suv solingan idish (eritish stansiyasi)
      const waterX = 0;
      const waterZ = -2.2;
      this._addWallBox(waterX, 0.6, waterZ, 2.4, 1.2, 1.6, woodMat, true);

      const beaker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 1.15, 20, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0xbfefff,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide
        })
      );
      beaker.position.set(waterX, 1.78, waterZ);
      this.group.add(beaker);

      this.waterLiquidMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 0.72, 20),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.72,
          roughness: 0.15
        })
      );
      this.waterLiquidMesh.position.set(waterX, 1.58, waterZ);
      this.group.add(this.waterLiquidMesh);

      this.crystalMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
      );
      this.crystalMesh.position.set(waterX, 2.15, waterZ);
      this.crystalMesh.visible = false;
      this.group.add(this.crystalMesh);

      this.stations.water = { x: waterX, z: waterZ + 1.55, radius: 2.5 };
    }

    resolveCollision(x, z, radius = 0.52) {
      const limit = 10.4;
      let rx = Math.max(-limit, Math.min(limit, x));
      let rz = Math.max(-limit, Math.min(limit, z));

      // Agar topshiriq bajarilgan va eshik ochiq bo'lsa, eshik tirqishidan (x in [-1.2, 1.2], z <= -10.6) o'tishga ruxsat
      const doorPassable = this.completed && Math.abs(rx) < 1.15 && rz < -10.2;
      if (doorPassable) {
        rz = Math.max(-13.5, rz);
      }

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

    getNearbyContext(playerPos) {
      const distTo = (st) => Math.hypot(playerPos.x - st.x, playerPos.z - st.z);

      if (this.completed && playerPos.z <= -10.4 && Math.abs(playerPos.x) < 1.4) {
        return { type: "exit_door", label: "Keyingi tajribaxonaga o‘tish" };
      }

      const dShelf = distTo(this.stations.shelf);
      if (dShelf <= this.stations.shelf.radius) {
        return { type: "shelf", label: "Javon" };
      }

      const dTrash = distTo(this.stations.trash);
      if (dTrash <= this.stations.trash.radius) {
        return { type: "trash", label: "Chiqindi chelagi" };
      }

      const dScale = distTo(this.stations.scale);
      if (dScale <= this.stations.scale.radius) {
        return { type: "scale", label: "Tahliliy tarozi" };
      }

      const dWater = distTo(this.stations.water);
      if (dWater <= this.stations.water.radius) {
        return { type: "water", label: "100 ml suv idishi" };
      }

      return null;
    }

    startDissolutionProcess() {
      if (this.phase === "dissolving" || this.phase === "waiting_10s" || this.completed) {
        return;
      }
      this.phase = "dissolving";
      this.dissolveElapsed = 0;
      if (this.crystalMesh) {
        this.crystalMesh.visible = true;
        this.crystalMesh.scale.setScalar(1);
      }
      this.api?.onStatusMessage?.("NaCl kristallari suvda erimoqda...", "info");
    }

    update(dt, playerPos) {
      const clampedDt = Math.min(dt, 0.05);

      if (this.phase === "dissolving") {
        this.dissolveElapsed += clampedDt;
        const prog = Math.min(1, this.dissolveElapsed / (this.config.dissolveAnimDurationSec || 2.0));
        if (this.crystalMesh) {
          this.crystalMesh.rotation.y += clampedDt * 5;
          this.crystalMesh.position.y = 2.15 - prog * 0.45;
          this.crystalMesh.scale.setScalar(Math.max(0.01, 1 - prog));
        }
        if (prog >= 1) {
          if (this.crystalMesh) this.crystalMesh.visible = false;
          this.phase = "waiting_10s";
          this.waitRemaining = this.config.postDissolveWaitSec || 10;
          this.api?.onTimerTick?.(Math.ceil(this.waitRemaining));
        }
      } else if (this.phase === "waiting_10s") {
        this.waitRemaining = Math.max(0, this.waitRemaining - clampedDt);
        this.api?.onTimerTick?.(Math.ceil(this.waitRemaining));
        if (this.waitRemaining <= 0) {
          this.phase = "completed";
          this.completed = true;
          this.doorOpen = true;
          this.api?.onTimerTick?.(null);
          this.api?.onRoom1Completed?.();
        }
      }

      if (this.doorPivot) {
        const targetRot = this.doorOpen ? -Math.PI * 0.52 : 0;
        this.doorPivot.rotation.y += (targetRot - this.doorPivot.rotation.y) * Math.min(1, clampedDt * 7);
      }

      return this.getNearbyContext(playerPos);
    }

    updateCamera(dt, targetPos, yaw, pitch, distance = 6.8) {
      const clampedDt = Math.min(dt, 0.05);
      const lookAtPos = new THREE.Vector3(targetPos.x, targetPos.y + 1.5, targetPos.z);
      const cosPitch = Math.cos(pitch);

      let desiredX = lookAtPos.x + Math.sin(yaw) * cosPitch * distance;
      let desiredY = Math.max(1.2, lookAtPos.y + Math.sin(pitch) * distance);
      let desiredZ = lookAtPos.z + Math.cos(yaw) * cosPitch * distance;

      // Xona devorlari ichiga kirmaslik
      const wallPad = 0.65;
      desiredX = Math.max(-11 + wallPad, Math.min(11 - wallPad, desiredX));
      desiredZ = Math.max(-11 + wallPad, Math.min(11 - wallPad, desiredZ));

      this.camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, clampedDt * 14));
      this.camera.lookAt(lookAtPos);
    }

    dispose() {
      if (this.group && this.scene) {
        this.scene.remove(this.group);
      }
      this.colliders = [];
    }
  }

  return {
    AdventureRoom1
  };
})();
