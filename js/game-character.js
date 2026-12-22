"use strict";

/* ============================================================
   O‘KJ — js/game-character.js
   Anatomik 3D personaj, bo‘g‘in/skelet animatsiyalari va GLTF qo‘llab-quvvatlash
   ============================================================ */

window.OKJCharacter = (function () {
  class ChemistryCharacter {
    constructor(scene) {
      this.scene = scene;
      this.root = new THREE.Group();
      this.pivot = new THREE.Group();
      this.root.add(this.pivot);

      this.parts = {};
      this.mixer = null;
      this.externalActions = {};
      this.activeExternalAction = null;

      // Harakat va animatsiya holatlari
      this.state = "idle"; // idle | walk | run | jump | turn | interact
      this.animTime = 0;
      this.turnTimer = 0;
      this.interactTimer = 0;

      // Fizika holati
      this.velocity = new THREE.Vector3(0, 0, 0);
      this.isGrounded = true;
      this.gravity = -26;
      this.jumpSpeed = 10.2;
      this.walkSpeed = 6.2;
      this.runSpeed = 11.5;

      // Anatomik o‘lchamlar (collision radius va balandlik uchun)
      this.radius = 0.52;
      this.height = 1.95;

      this._buildAnatomy();
      this.root.position.set(0, 0, 6);
      this.scene.add(this.root);
    }

    _buildAnatomy() {
      const skinMat = new THREE.MeshStandardMaterial({
        color: 0xe8ba90,
        roughness: 0.72,
        metalness: 0.02
      });
      const hairMat = new THREE.MeshStandardMaterial({
        color: 0x231b16,
        roughness: 0.85
      });
      const coatMat = new THREE.MeshStandardMaterial({
        color: 0xf4f7f5,
        roughness: 0.65
      });
      const shirtMat = new THREE.MeshStandardMaterial({
        color: 0x16734f,
        roughness: 0.75
      });
      const pantsMat = new THREE.MeshStandardMaterial({
        color: 0x243447,
        roughness: 0.85
      });
      const shoeMat = new THREE.MeshStandardMaterial({
        color: 0x1a1e24,
        roughness: 0.6
      });
      const eyeWhiteMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.3
      });
      const pupilMat = new THREE.MeshStandardMaterial({
        color: 0x18222f,
        roughness: 0.2
      });

      // Pelvis / Bel (asosiy markaz)
      const pelvis = new THREE.Group();
      pelvis.position.set(0, 0.96, 0);
      this.pivot.add(pelvis);
      this.parts.pelvis = pelvis;

      const hipMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 0.14, 8, 16),
        pantsMat
      );
      hipMesh.rotation.z = Math.PI / 2;
      hipMesh.castShadow = true;
      pelvis.add(hipMesh);

      // Torso / Ko‘krak va kimyo xalati
      const torso = new THREE.Group();
      torso.position.set(0, 0.1, 0);
      pelvis.add(torso);
      this.parts.torso = torso;

      const chestMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.26, 0.42, 10, 18),
        coatMat
      );
      chestMesh.position.y = 0.28;
      chestMesh.castShadow = true;
      torso.add(chestMesh);

      // Ichki ko‘ylak yoqasi va bezak (O‘KJ yashil)
      const collarAccent = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.36, 0.54),
        shirtMat
      );
      collarAccent.position.set(0, 0.3, 0.01);
      torso.add(collarAccent);

      // Bo‘yin
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.11, 0.14, 14),
        skinMat
      );
      neck.position.set(0, 0.6, 0);
      neck.castShadow = true;
      torso.add(neck);

      // Bosh guruhi
      const head = new THREE.Group();
      head.position.set(0, 0.72, 0.02);
      torso.add(head);
      this.parts.head = head;

      const skull = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 24, 24),
        skinMat
      );
      skull.scale.set(0.92, 1.06, 0.98);
      skull.position.y = 0.14;
      skull.castShadow = true;
      head.add(skull);

      // Soch
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.232, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hairCap.position.set(0, 0.16, -0.01);
      hairCap.castShadow = true;
      head.add(hairCap);

      // Yuz detallari: ko‘zlar, qoshlar, burun, og‘iz
      [-0.072, 0.072].forEach((xPos, idx) => {
        const eyeGroup = new THREE.Group();
        eyeGroup.position.set(xPos, 0.15, 0.195);

        const sclera = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 12, 12),
          eyeWhiteMat
        );
        sclera.scale.set(1.15, 0.85, 0.5);
        eyeGroup.add(sclera);

        const pupil = new THREE.Mesh(
          new THREE.SphereGeometry(0.02, 10, 10),
          pupilMat
        );
        pupil.position.set(0, 0, 0.014);
        eyeGroup.add(pupil);

        const brow = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.016, 0.02),
          hairMat
        );
        brow.position.set(0, 0.052, 0.008);
        brow.rotation.z = idx === 0 ? 0.08 : -0.08;
        eyeGroup.add(brow);

        head.add(eyeGroup);
      });

      const nose = new THREE.Mesh(
        new THREE.ConeGeometry(0.028, 0.075, 8),
        skinMat
      );
      nose.position.set(0, 0.125, 0.225);
      nose.rotation.x = Math.PI * 0.42;
      nose.castShadow = true;
      head.add(nose);

      const mouth = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.014, 0.015),
        new THREE.MeshStandardMaterial({ color: 0x9e5b52, roughness: 0.6 })
      );
      mouth.position.set(0, 0.065, 0.205);
      head.add(mouth);

      // Qo‘llar (chap va o‘ng — yelka + tirsak + kaft)
      this.parts.leftArm = this._createArm(-0.32, 0.52, coatMat, skinMat);
      this.parts.rightArm = this._createArm(0.32, 0.52, coatMat, skinMat);
      torso.add(this.parts.leftArm.shoulder, this.parts.rightArm.shoulder);

      // Oyoqlar (chap va o‘ng — son + boldir + oyoq kiyim)
      this.parts.leftLeg = this._createLeg(-0.13, -0.02, pantsMat, shoeMat);
      this.parts.rightLeg = this._createLeg(0.13, -0.02, pantsMat, shoeMat);
      pelvis.add(this.parts.leftLeg.hip, this.parts.rightLeg.hip);
    }

    _createArm(x, y, sleeveMat, handMat) {
      const shoulder = new THREE.Group();
      shoulder.position.set(x, y, 0);

      const upperArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.075, 0.24, 8, 12),
        sleeveMat
      );
      upperArm.position.y = -0.16;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.32, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.065, 0.22, 8, 12),
        handMat
      );
      forearm.position.y = -0.14;
      forearm.castShadow = true;
      elbow.add(forearm);

      const hand = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 12, 12),
        handMat
      );
      hand.scale.set(0.85, 1.1, 1.15);
      hand.position.y = -0.28;
      elbow.add(hand);

      return { shoulder, elbow, hand };
    }

    _createLeg(x, y, pantsMat, shoeMat) {
      const hip = new THREE.Group();
      hip.position.set(x, y, 0);

      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.105, 0.34, 8, 14),
        pantsMat
      );
      thigh.position.y = -0.23;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.46, 0);
      hip.add(knee);

      const calf = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.088, 0.34, 8, 14),
        pantsMat
      );
      calf.position.y = -0.22;
      calf.castShadow = true;
      knee.add(calf);

      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.11, 0.29),
        shoeMat
      );
      shoe.position.set(0, -0.43, 0.05);
      shoe.castShadow = true;
      knee.add(shoe);

      return { hip, knee, shoe };
    }

    /**
     * Ixtiyoriy tashqi GLB/GLTF modelni yuklash (masalan Ready Player Me yoki Mixamo)
     */
    async loadExternalGLTF(url) {
      if (typeof THREE.GLTFLoader === "undefined") {
        throw new Error("GLTFLoader kutubxonasi topilmadi.");
      }
      return new Promise((resolve, reject) => {
        const loader = new THREE.GLTFLoader();
        loader.load(
          url,
          (gltf) => {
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
                const key = clip.name.toLowerCase();
                this.externalActions[key] = this.mixer.clipAction(clip);
              });
              this.playExternal("idle");
            }
            resolve(model);
          },
          undefined,
          reject
        );
      });
    }

    playExternal(name) {
      if (!this.mixer || !this.externalActions) return;
      const action =
        this.externalActions[name] ||
        this.externalActions[Object.keys(this.externalActions)[0]];
      if (!action || action === this.activeExternalAction) return;

      action.reset().fadeIn(0.2).play();
      if (this.activeExternalAction) {
        this.activeExternalAction.fadeOut(0.2);
      }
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

    /**
     * Har kadrda personaj harakati, collision va animatsiyasini yangilash
     * @param {number} dt - delta time (sekund)
     * @param {{x: number, z: number}} moveInput - normallashtirilgan harakat yo‘nalishi (-1..1)
     * @param {number} cameraYaw - kameraning gorizontal burchagi (radian)
     * @param {boolean} isRunning - Shift yoki mobil Run tugmasi bosilganmi
     * @param {Function} resolveCollision - (nextX, nextZ, radius) => {x, z}
     */
    update(dt, moveInput, cameraYaw, isRunning, resolveCollision) {
      const clampedDt = Math.min(dt, 0.05);
      this.animTime += clampedDt;

      if (this.interactTimer > 0) {
        this.interactTimer = Math.max(0, this.interactTimer - clampedDt);
      }
      if (this.turnTimer > 0) {
        this.turnTimer = Math.max(0, this.turnTimer - clampedDt);
      }

      // Gorizontal yo‘nalishni kamera burchagiga nisbatan hisoblash
      let dirX = 0;
      let dirZ = 0;
      const mag = Math.hypot(moveInput.x, moveInput.z);

      if (mag > 0.05) {
        const forwardX = -Math.sin(cameraYaw);
        const forwardZ = -Math.cos(cameraYaw);
        const rightX = Math.cos(cameraYaw);
        const rightZ = -Math.sin(cameraYaw);

        // moveInput.z: -1 = oldinga, +1 = orqaga
        const forwardAmount = -moveInput.z;
        const rightAmount = moveInput.x;

        dirX = forwardX * forwardAmount + rightX * rightAmount;
        dirZ = forwardZ * forwardAmount + rightZ * rightAmount;
        const len = Math.hypot(dirX, dirZ) || 1;
        dirX /= len;
        dirZ /= len;
      }

      const speed = isRunning ? this.runSpeed : this.walkSpeed;
      const hasMove = mag > 0.05;

      if (hasMove) {
        this.velocity.x = dirX * speed;
        this.velocity.z = dirZ * speed;

        // Silliq burilish (sun'iy siljishsiz)
        const targetYaw = Math.atan2(dirX, dirZ);
        let diff = targetYaw - this.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        if (Math.abs(diff) > 0.65) {
          this.turnTimer = 0.2;
        }
        this.root.rotation.y += diff * Math.min(1, clampedDt * 12);
      } else {
        this.velocity.x *= Math.pow(0.001, clampedDt);
        this.velocity.z *= Math.pow(0.001, clampedDt);
        if (Math.abs(this.velocity.x) < 0.05) this.velocity.x = 0;
        if (Math.abs(this.velocity.z) < 0.05) this.velocity.z = 0;
      }

      // Vertikal gravitatsiya va sakrash
      this.velocity.y += this.gravity * clampedDt;
      let nextY = this.root.position.y + this.velocity.y * clampedDt;
      if (nextY <= 0) {
        nextY = 0;
        this.velocity.y = 0;
        this.isGrounded = true;
      }

      // Gorizontal siljish + to‘qnashuvni tekshirish
      let nextX = this.root.position.x + this.velocity.x * clampedDt;
      let nextZ = this.root.position.z + this.velocity.z * clampedDt;

      if (typeof resolveCollision === "function") {
        const resolved = resolveCollision(nextX, nextZ, this.radius);
        nextX = resolved.x;
        nextZ = resolved.z;
      }

      this.root.position.set(nextX, nextY, nextZ);

      // Joriy animatsiya holatini aniqlash
      if (!this.isGrounded) {
        this.state = "jump";
      } else if (this.interactTimer > 0) {
        this.state = "interact";
      } else if (hasMove) {
        this.state = isRunning ? "run" : "walk";
      } else if (this.turnTimer > 0) {
        this.state = "turn";
      } else {
        this.state = "idle";
      }

      if (this.mixer) {
        this.mixer.update(clampedDt);
        this.playExternal(this.state);
      } else {
        this._animateProcedural(clampedDt);
      }
    }

    _animateProcedural(dt) {
      const { pelvis, torso, head, leftArm, rightArm, leftLeg, rightLeg } = this.parts;
      const t = this.animTime;

      const lerp = (current, target, rate = 12) =>
        current + (target - current) * Math.min(1, dt * rate);

      if (this.state === "idle") {
        const breath = Math.sin(t * 2.4);
        pelvis.position.y = lerp(pelvis.position.y, 0.96 + breath * 0.015, 10);
        torso.rotation.x = lerp(torso.rotation.x, 0.02, 8);
        torso.rotation.z = lerp(torso.rotation.z, 0, 8);
        head.rotation.x = lerp(head.rotation.x, breath * 0.03, 8);
        head.rotation.y = lerp(head.rotation.y, Math.sin(t * 0.9) * 0.08, 6);

        leftArm.shoulder.rotation.x = lerp(leftArm.shoulder.rotation.x, -0.05 + breath * 0.02, 8);
        leftArm.shoulder.rotation.z = lerp(leftArm.shoulder.rotation.z, 0.08, 8);
        leftArm.elbow.rotation.x = lerp(leftArm.elbow.rotation.x, -0.18, 8);

        rightArm.shoulder.rotation.x = lerp(rightArm.shoulder.rotation.x, -0.05 - breath * 0.02, 8);
        rightArm.shoulder.rotation.z = lerp(rightArm.shoulder.rotation.z, -0.08, 8);
        rightArm.elbow.rotation.x = lerp(rightArm.elbow.rotation.x, -0.18, 8);

        leftLeg.hip.rotation.x = lerp(leftLeg.hip.rotation.x, 0, 10);
        leftLeg.knee.rotation.x = lerp(leftLeg.knee.rotation.x, 0, 10);
        rightLeg.hip.rotation.x = lerp(rightLeg.hip.rotation.x, 0, 10);
        rightLeg.knee.rotation.x = lerp(rightLeg.knee.rotation.x, 0, 10);
      } else if (this.state === "walk" || this.state === "run") {
        const isRun = this.state === "run";
        const freq = isRun ? 13.5 : 8.5;
        const swing = isRun ? 0.95 : 0.62;
        const phase = t * freq;

        const sinP = Math.sin(phase);
        const cosP = Math.cos(phase);

        // Tana muvozanati va vertikal tebranish (oyoqlar yerga tabiiy tegishi bilan)
        pelvis.position.y = lerp(
          pelvis.position.y,
          0.96 + Math.abs(sinP) * (isRun ? 0.07 : 0.035),
          16
        );
        torso.rotation.x = lerp(torso.rotation.x, isRun ? 0.18 : 0.07, 12);
        torso.rotation.y = lerp(torso.rotation.y, -sinP * 0.1, 12);
        torso.rotation.z = lerp(torso.rotation.z, cosP * 0.04, 12);
        head.rotation.x = lerp(head.rotation.x, isRun ? -0.12 : -0.04, 12);
        head.rotation.y = lerp(head.rotation.y, sinP * 0.06, 10);

        // Oyoqlar harakati
        leftLeg.hip.rotation.x = lerp(leftLeg.hip.rotation.x, sinP * swing, 16);
        leftLeg.knee.rotation.x = lerp(
          leftLeg.knee.rotation.x,
          Math.max(0, -cosP) * (isRun ? 1.15 : 0.72),
          16
        );

        rightLeg.hip.rotation.x = lerp(rightLeg.hip.rotation.x, -sinP * swing, 16);
        rightLeg.knee.rotation.x = lerp(
          rightLeg.knee.rotation.x,
          Math.max(0, cosP) * (isRun ? 1.15 : 0.72),
          16
        );

        // Qo‘llar muvofiqlashgan harakati
        leftArm.shoulder.rotation.x = lerp(leftArm.shoulder.rotation.x, -sinP * swing * 0.85, 16);
        leftArm.elbow.rotation.x = lerp(leftArm.elbow.rotation.x, isRun ? -0.85 : -0.35, 14);

        rightArm.shoulder.rotation.x = lerp(rightArm.shoulder.rotation.x, sinP * swing * 0.85, 16);
        rightArm.elbow.rotation.x = lerp(rightArm.elbow.rotation.x, isRun ? -0.85 : -0.35, 14);
      } else if (this.state === "jump") {
        pelvis.position.y = lerp(pelvis.position.y, 1.02, 12);
        torso.rotation.x = lerp(torso.rotation.x, -0.08, 10);
        leftLeg.hip.rotation.x = lerp(leftLeg.hip.rotation.x, 0.55, 12);
        leftLeg.knee.rotation.x = lerp(leftLeg.knee.rotation.x, 0.75, 12);
        rightLeg.hip.rotation.x = lerp(rightLeg.hip.rotation.x, -0.35, 12);
        rightLeg.knee.rotation.x = lerp(rightLeg.knee.rotation.x, 0.45, 12);

        leftArm.shoulder.rotation.x = lerp(leftArm.shoulder.rotation.x, -0.75, 12);
        leftArm.shoulder.rotation.z = lerp(leftArm.shoulder.rotation.z, 0.35, 12);
        rightArm.shoulder.rotation.x = lerp(rightArm.shoulder.rotation.x, -0.75, 12);
        rightArm.shoulder.rotation.z = lerp(rightArm.shoulder.rotation.z, -0.35, 12);
      } else if (this.state === "interact") {
        // Obyekt / eshik bilan o‘zaro aloqa (o‘ng qo‘l oldinga uzatiladi)
        torso.rotation.x = lerp(torso.rotation.x, 0.12, 12);
        rightArm.shoulder.rotation.x = lerp(rightArm.shoulder.rotation.x, -1.25, 14);
        rightArm.elbow.rotation.x = lerp(rightArm.elbow.rotation.x, -0.25, 14);
        leftArm.shoulder.rotation.x = lerp(leftArm.shoulder.rotation.x, -0.2, 10);
      } else if (this.state === "turn") {
        torso.rotation.y = lerp(torso.rotation.y, 0.18, 12);
      }
    }

setHeldItemVisual(colorHex = 0xffffff) {
      this.clearHeldItemVisual();
      const hand = this.parts?.rightArm?.hand;
      if (!hand) return;

      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12),
        new THREE.MeshStandardMaterial({
          color: colorHex,
          roughness: 0.35
        })
      );
      bottle.position.set(0, -0.14, 0.04);
      bottle.name = "heldBottleMesh";
      hand.add(bottle);
    }

    clearHeldItemVisual() {
      const hand = this.parts?.rightArm?.hand;
      if (!hand) return;
      const existing = hand.getObjectByName("heldBottleMesh");
      if (existing) {
        hand.remove(existing);
      }
    }
     
    dispose() {
      if (this.mixer) {
        this.mixer.stopAllAction();
      }
      if (this.root && this.scene) {
        this.scene.remove(this.root);
      }
    }
  }

  return {
    ChemistryCharacter
  };
})();
