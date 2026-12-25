"use strict";

/* ============================================================
   O‘KJ — js/game-character.js
   3-bosqich: Qishki va milliy uslubdagi 8 ta 3D avatar
   (4 o‘g‘il bola, 4 ro‘molli qiz bola; ikkita avatar da aniq
   ko‘rinadigan ikki xil do‘ppi), 3D aylantirib ko‘rish va
   tanlash/tasdiqlash oynasi, saqlash hamda skelet animatsiyalar
   ============================================================ */

window.OKJCharacter = (function () {
  const AVATAR_STORAGE_KEY = "okj_selected_avatar_id_v1";

  const AVATAR_PRESETS = [
    // --- O‘G‘IL BOLALAR (4 ta) — qishki milliy kiyim, to‘liq qizil yo‘q ---
    {
      id: "boy-1",
      gender: "boy",
      name: "Bobur",
      roleLabel: "O‘g‘il bola · Chust do‘ppi va qishki chopon",
      headgearType: "chust_doppi",
      hairStyle: "short_side",
      skinHex: 0xe8ba90,
      hairHex: 0x241b15,
      doppiHex: 0x15181c,      // Qora Chust do‘ppi
      doppiTrimHex: 0xf4f7f5,  // Oq bodom/kashta naqshi
      topHex: 0x1b5e8a,        // Qishki to‘q ko‘k milliy chopon/kurtka
      accentHex: 0xd9a74a,     // Milliy kamar/yoqa bezagi
      pantsHex: 0x1e293b,      // Qishki uzun shim
      shoeHex: 0x2b1d14,       // Qishki etik/poyabzal
      browTilt: 0.05
    },
    {
      id: "boy-2",
      gender: "boy",
      name: "Sardor",
      roleLabel: "O‘g‘il bola · Buxoro do‘ppi va zumrad chopon",
      headgearType: "buxoro_doppi",
      hairStyle: "textured_top",
      skinHex: 0xdfad82,
      hairHex: 0x1a1512,
      doppiHex: 0x14533c,      // Zumrad-yashil Buxoro uslubidagi do‘ppi
      doppiTrimHex: 0xe6b84c,  // Tilla/oltin kashta hoshiya
      topHex: 0x16734f,        // Issiq zumrad milliy ustki kiyim
      accentHex: 0xe6b84c,
      pantsHex: 0x2d3748,      // Uzun kulrang shim
      shoeHex: 0x1f242b,
      browTilt: -0.04
    },
    {
      id: "boy-3",
      gender: "boy",
      name: "Javohir",
      roleLabel: "O‘g‘il bola · Qishki zaytun-jigarrang libos",
      headgearType: "none",
      hairStyle: "curled_crop",
      skinHex: 0xecc19b,
      hairHex: 0x3b2618,
      topHex: 0x3b5249,        // Qishki zaytun-yashil ustki kiyim
      accentHex: 0xc89d54,
      pantsHex: 0x3e2c20,      // Uzun jigarrang shim
      shoeHex: 0x231912,
      browTilt: 0.03
    },
    {
      id: "boy-4",
      gender: "boy",
      name: "Temur",
      roleLabel: "O‘g‘il bola · Qishki ko‘k-kulrang olim",
      headgearType: "none",
      hairStyle: "clean_part",
      skinHex: 0xd9a479,
      hairHex: 0x141212,
      topHex: 0x2c4763,        // Qishki ko‘k-kulrang ustki kiyim
      accentHex: 0x8ab4d8,
      pantsHex: 0x1b2430,      // Uzun to‘q shim
      shoeHex: 0x12161c,
      browTilt: 0.0
    },

    // --- QIZ BOLALAR (4 ta) — barchasida ro‘mol, uzun yeng va uzun yopiq qishki libos ---
    {
      id: "girl-1",
      gender: "girl",
      name: "Madina",
      roleLabel: "Qiz bola · Feruza ro‘mol va qishki uzun libos",
      hijabHex: 0x1e8f8a,
      hijabTrimHex: 0xd9a74a,
      skinHex: 0xecc19c,
      hairHex: 0x231812,
      dressHex: 0x145250,
      coatHex: 0xe9f2f0,
      shoeHex: 0x241d18,
      browTilt: -0.04
    },
    {
      id: "girl-2",
      gender: "girl",
      name: "Nilufar",
      roleLabel: "Qiz bola · Moviy-binafsha ro‘mol va qishki libos",
      hijabHex: 0x2b547e,
      hijabTrimHex: 0x93c5fd,
      skinHex: 0xe5b58d,
      hairHex: 0x1b1412,
      dressHex: 0x1f385c,
      coatHex: 0xdbe6f4,
      shoeHex: 0x1c2230,
      browTilt: 0.04
    },
    {
      id: "girl-3",
      gender: "girl",
      name: "Zarina",
      roleLabel: "Qiz bola · Zumrad ro‘mol va uzun yashil libos",
      hijabHex: 0x16734f,
      hijabTrimHex: 0x68d391,
      skinHex: 0xf0c7a5,
      hairHex: 0x2d1e16,
      dressHex: 0x124732,
      coatHex: 0xe3f1ea,
      shoeHex: 0x1a2621,
      browTilt: -0.02
    },
    {
      id: "girl-4",
      gender: "girl",
      name: "Saida",
      roleLabel: "Qiz bola · Qum-oltin ro‘mol va qishki uzun libos",
      hijabHex: 0x9c6b30,
      hijabTrimHex: 0xf3e5ab,
      skinHex: 0xdfb088,
      hairHex: 0x211712,
      dressHex: 0x4a3525,
      coatHex: 0xf4ece0,
      shoeHex: 0x291d14,
      browTilt: 0.02
    }
  ];

  function getSupabaseClient() {
    if (window.sb) return window.sb;
    if (window.supabase && typeof window.supabase.createClient === "function") {
      return window.supabase.createClient(
        "https://pepjxxaqptamrznyrpzv.supabase.co",
        "sb_publishable_8imQOI51iY2Arlhe61shhQ_5OTsBs6m"
      );
    }
    return null;
  }

  function loadSavedAvatarId() {
    try {
      const saved = localStorage.getItem(AVATAR_STORAGE_KEY);
      if (saved && AVATAR_PRESETS.some((a) => a.id === saved)) {
        return saved;
      }
    } catch (_e) {}
    return AVATAR_PRESETS[0].id;
  }

  function saveAvatarIdLocal(id) {
    try {
      localStorage.setItem(AVATAR_STORAGE_KEY, id);
    } catch (_e) {}
  }

  async function saveAvatarToSupabase(avatarId) {
    try {
      const sb = getSupabaseClient();
      if (!sb || !sb.auth) return;
      const { data: sess } = await sb.auth.getSession();
      const user = sess?.session?.user;
      if (!user) return;

      await sb.auth.updateUser({
        data: { okj_avatar_id: avatarId }
      });
    } catch (_e) {}
  }

  async function loadAvatarFromSupabase() {
    try {
      const sb = getSupabaseClient();
      if (!sb || !sb.auth) return null;
      const { data: sess } = await sb.auth.getSession();
      const remoteId = sess?.session?.user?.user_metadata?.okj_avatar_id;
      if (remoteId && AVATAR_PRESETS.some((a) => a.id === remoteId)) {
        saveAvatarIdLocal(remoteId);
        return remoteId;
      }
    } catch (_e) {}
    return null;
  }

  /**
   * 8 ta avatardan birini quruvchi yordamchi guruh
   */
  function createAvatarRig(preset) {
    const root = new THREE.Group();
    const parts = {};

    const skinMat = new THREE.MeshStandardMaterial({
      color: preset.skinHex,
      roughness: 0.72,
      metalness: 0.02
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: preset.hairHex,
      roughness: 0.85
    });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x18222f,
      roughness: 0.2
    });

    const isGirl = preset.gender === "girl";
    const mainClothingHex = isGirl ? preset.dressHex : preset.pantsHex;
    const outerClothingHex = isGirl ? preset.coatHex : preset.topHex;
    const sleeveHex = isGirl ? preset.coatHex : preset.topHex;
    const trimHex = isGirl ? preset.hijabTrimHex : preset.accentHex;

    const lowerMat = new THREE.MeshStandardMaterial({
      color: mainClothingHex,
      roughness: 0.84
    });
    const upperMat = new THREE.MeshStandardMaterial({
      color: outerClothingHex,
      roughness: 0.76
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: sleeveHex,
      roughness: 0.78
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.58
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: preset.shoeHex,
      roughness: 0.65
    });

    // Pelvis / Bel
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.96, 0);
    root.add(pelvis);
    parts.pelvis = pelvis;

    const hipMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isGirl ? 0.23 : 0.215, 0.14, 8, 16),
      lowerMat
    );
    hipMesh.rotation.z = Math.PI / 2;
    hipMesh.castShadow = true;
    pelvis.add(hipMesh);

    // Milliy kamar / belbog‘ bezagi
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(isGirl ? 0.235 : 0.22, isGirl ? 0.24 : 0.225, 0.075, 20),
      trimMat
    );
    belt.position.set(0, 0.08, 0);
    belt.castShadow = true;
    pelvis.add(belt);

    // Qiz bolalar uchun uzun yopiq qishki ko‘ylak etagi
    if (isGirl) {
      const longSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.37, 0.82, 22),
        lowerMat
      );
      longSkirt.position.set(0, -0.38, 0);
      longSkirt.castShadow = true;
      longSkirt.receiveShadow = true;
      pelvis.add(longSkirt);

      const hemTrim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.365, 0.38, 0.075, 22),
        trimMat
      );
      hemTrim.position.set(0, -0.77, 0);
      pelvis.add(hemTrim);
      parts.skirt = longSkirt;
    }

    // Torso / Qishki issiq milliy ustki kiyim
    const torso = new THREE.Group();
    torso.position.set(0, 0.1, 0);
    pelvis.add(torso);
    parts.torso = torso;

    const chestMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isGirl ? 0.245 : 0.27, 0.44, 10, 18),
      upperMat
    );
    chestMesh.position.y = 0.28;
    chestMesh.castShadow = true;
    torso.add(chestMesh);

    // Milliy yoqa / old bezak
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.34, 0.54),
      trimMat
    );
    collar.position.set(0, 0.29, 0.01);
    torso.add(collar);

    // Bo‘yin
    const neckMat = isGirl
      ? new THREE.MeshStandardMaterial({ color: preset.hijabHex, roughness: 0.78 })
      : skinMat;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.11, 0.14, 14),
      neckMat
    );
    neck.position.set(0, 0.6, 0);
    neck.castShadow = true;
    torso.add(neck);

    // Bosh guruhi
    const head = new THREE.Group();
    head.position.set(0, 0.72, 0.02);
    torso.add(head);
    parts.head = head;

    const skull = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 24, 24),
      skinMat
    );
    skull.scale.set(0.92, 1.05, 0.98);
    skull.position.y = 0.14;
    skull.castShadow = true;
    head.add(skull);

    if (isGirl) {
      // Ro‘mol (boshni va bo‘yin/yelkani yopib turuvchi milliy ro‘mol)
      const hijabMat = new THREE.MeshStandardMaterial({
        color: preset.hijabHex,
        roughness: 0.76
      });

      const hijabCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.242, 24, 22, 0, Math.PI * 2, 0, Math.PI * 0.68),
        hijabMat
      );
      hijabCap.scale.set(0.98, 1.08, 1.04);
      hijabCap.position.set(0, 0.145, -0.01);
      hijabCap.castShadow = true;
      head.add(hijabCap);

      const hijabFrame = new THREE.Mesh(
        new THREE.TorusGeometry(0.212, 0.032, 12, 28, Math.PI * 1.15),
        hijabMat
      );
      hijabFrame.position.set(0, 0.13, 0.03);
      hijabFrame.rotation.z = -Math.PI * 0.075;
      hijabFrame.rotation.x = 0.12;
      head.add(hijabFrame);

      const hijabBack = new THREE.Mesh(
        new THREE.ConeGeometry(0.25, 0.56, 18),
        hijabMat
      );
      hijabBack.position.set(0, -0.08, -0.08);
      hijabBack.rotation.x = 0.12;
      hijabBack.castShadow = true;
      head.add(hijabBack);

      const hijabTrimBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.228, 0.014, 8, 24),
        trimMat
      );
      hijabTrimBand.position.set(0, 0.17, 0.01);
      hijabTrimBand.rotation.x = Math.PI / 2 - 0.15;
      head.add(hijabTrimBand);
    } else {
      // O‘g‘il bolalar soch turmaklari
      if (preset.hairStyle === "short_side") {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.228, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
          hairMat
        );
        cap.position.set(0, 0.155, -0.01);
        head.add(cap);
      } else if (preset.hairStyle === "textured_top") {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.226, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
          hairMat
        );
        cap.position.set(0, 0.155, -0.01);
        head.add(cap);
      } else if (preset.hairStyle === "curled_crop") {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.236, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
          hairMat
        );
        cap.position.set(0, 0.17, -0.01);
        cap.castShadow = true;
        head.add(cap);

        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const curl = new THREE.Mesh(
            new THREE.SphereGeometry(0.065, 10, 10),
            hairMat
          );
          curl.position.set(Math.cos(ang) * 0.17, 0.31, Math.sin(ang) * 0.17);
          head.add(curl);
        }
      } else {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.232, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
          hairMat
        );
        cap.position.set(0, 0.16, -0.01);
        cap.castShadow = true;
        head.add(cap);

        const crownWave = new THREE.Mesh(
          new THREE.CylinderGeometry(0.19, 0.22, 0.09, 16),
          hairMat
        );
        crownWave.position.set(-0.02, 0.31, 0.0);
        crownWave.rotation.z = 0.06;
        head.add(crownWave);
      }

      // Ikkita avatarda aniq ko‘rinadigan ikki xil milliy do‘ppi
      if (preset.headgearType === "chust_doppi") {
        const doppiGroup = new THREE.Group();
        doppiGroup.position.set(0, 0.33, 0.01);
        doppiGroup.rotation.x = -0.08;

        const doppiMat = new THREE.MeshStandardMaterial({
          color: preset.doppiHex,
          roughness: 0.72
        });
        const patternMat = new THREE.MeshStandardMaterial({
          color: preset.doppiTrimHex,
          roughness: 0.5
        });

        // Chust do‘ppi: kengroq asos va yuqoriga qarab torayuvchi/kvadratsimon shakl
        const baseBand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.235, 0.245, 0.11, 20),
          doppiMat
        );
        baseBand.position.y = 0.04;
        baseBand.castShadow = true;
        doppiGroup.add(baseBand);

        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(0.31, 0.11, 0.31),
          doppiMat
        );
        crown.position.y = 0.13;
        crown.castShadow = true;
        doppiGroup.add(crown);

        // Do‘ppi hoshiyasi (oq-qora kashta chizig‘i)
        const trimRing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.242, 0.248, 0.028, 24),
          patternMat
        );
        trimRing.position.y = 0.02;
        doppiGroup.add(trimRing);

        // Ustki qismda aniq ko‘rinadigan bodom/kashta bezak
        const topMotif = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.055, 0),
          patternMat
        );
        topMotif.scale.set(1.2, 0.35, 1.5);
        topMotif.position.y = 0.19;
        doppiGroup.add(topMotif);

        head.add(doppiGroup);
      } else if (preset.headgearType === "buxoro_doppi") {
        const doppiGroup = new THREE.Group();
        doppiGroup.position.set(0, 0.33, 0.01);
        doppiGroup.rotation.x = -0.06;

        const doppiMat = new THREE.MeshStandardMaterial({
          color: preset.doppiHex,
          roughness: 0.65
        });
        const goldTrimMat = new THREE.MeshStandardMaterial({
          color: preset.doppiTrimHex,
          roughness: 0.38,
          metalness: 0.25
        });

        // Buxoro uslubidagi do‘ppi: dumaloq gumbazsimon tepa + zardo‘zi hoshiya
        const rim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.245, 0.1, 24),
          doppiMat
        );
        rim.position.y = 0.04;
        rim.castShadow = true;
        doppiGroup.add(rim);

        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.225, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
          doppiMat
        );
        dome.position.y = 0.085;
        dome.castShadow = true;
        doppiGroup.add(dome);

        const goldBand = new THREE.Mesh(
          new THREE.TorusGeometry(0.242, 0.018, 10, 28),
          goldTrimMat
        );
        goldBand.rotation.x = Math.PI / 2;
        goldBand.position.y = 0.025;
        doppiGroup.add(goldBand);

        const crest = new THREE.Mesh(
          new THREE.SphereGeometry(0.052, 14, 14),
          goldTrimMat
        );
        crest.position.y = 0.31;
        doppiGroup.add(crest);

        head.add(doppiGroup);
      }
    }

    // Yuz detallari (ko‘zlar, qoshlar, burun, og‘iz)
    [-0.072, 0.072].forEach((xPos, idx) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(xPos, 0.15, 0.195);

      const sclera = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 12, 12),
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
      brow.rotation.z = idx === 0 ? preset.browTilt : -preset.browTilt;
      eyeGroup.add(brow);

      head.add(eyeGroup);
    });

    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.027, 0.072, 8),
      skinMat
    );
    nose.position.set(0, 0.125, 0.222);
    nose.rotation.x = Math.PI * 0.42;
    nose.castShadow = true;
    head.add(nose);

    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.014, 0.015),
      new THREE.MeshStandardMaterial({ color: 0x9e5b52, roughness: 0.6 })
    );
    mouth.position.set(0, 0.065, 0.205);
    head.add(mouth);

    // Qo‘llar (uzun yengli qishki libos)
    parts.leftArm = createArm(-0.32, 0.52, sleeveMat, skinMat);
    parts.rightArm = createArm(0.32, 0.52, sleeveMat, skinMat);
    torso.add(parts.leftArm.shoulder, parts.rightArm.shoulder);

    // Oyoqlar
    parts.leftLeg = createLeg(-0.13, -0.02, lowerMat, shoeMat);
    parts.rightLeg = createLeg(0.13, -0.02, lowerMat, shoeMat);
    pelvis.add(parts.leftLeg.hip, parts.rightLeg.hip);

    return { root, parts };
  }

  function createArm(x, y, sleeveMat, handMat) {
    const shoulder = new THREE.Group();
    shoulder.position.set(x, y, 0);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.082, 0.24, 8, 12),
      sleeveMat
    );
    upperArm.position.y = -0.16;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.32, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.072, 0.22, 8, 12),
      sleeveMat
    );
    forearm.position.y = -0.14;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.066, 12, 12),
      handMat
    );
    hand.scale.set(0.85, 1.05, 1.1);
    hand.position.y = -0.27;
    elbow.add(hand);

    return { shoulder, elbow, hand };
  }

  function createLeg(x, y, pantsMat, shoeMat) {
    const hip = new THREE.Group();
    hip.position.set(x, y, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.34, 8, 14),
      pantsMat
    );
    thigh.position.y = -0.23;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.46, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.092, 0.34, 8, 14),
      pantsMat
    );
    calf.position.y = -0.22;
    calf.castShadow = true;
    knee.add(calf);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 0.3),
      shoeMat
    );
    shoe.position.set(0, -0.43, 0.05);
    shoe.castShadow = true;
    knee.add(shoe);

    return { hip, knee, shoe };
  }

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

      // Anatomik o‘lchamlar
      this.radius = 0.52;
      this.height = 1.95;

      this._buildAnatomy();
      this.root.position.set(0, 0, 6);
      this.scene.add(this.root);

      loadAvatarFromSupabase().then((remoteId) => {
        if (remoteId && remoteId !== this.currentAvatarId) {
          this.setAvatar(remoteId, false);
        }
      });
    }

    getPresetById(id) {
      return AVATAR_PRESETS.find((a) => a.id === id) || AVATAR_PRESETS[0];
    }

    _buildAnatomy() {
      while (this.pivot.children.length > 0) {
        this.pivot.remove(this.pivot.children[0]);
      }
      const preset = this.getPresetById(this.currentAvatarId);
      const rig = createAvatarRig(preset);
      this.parts = rig.parts;
      this.pivot.add(rig.root);
    }

    async setAvatar(avatarId, persist = true) {
      const target = AVATAR_PRESETS.find((a) => a.id === avatarId);
      if (!target) return;
      this.currentAvatarId = target.id;
      this._buildAnatomy();

      if (persist) {
        saveAvatarIdLocal(target.id);
        await saveAvatarToSupabase(target.id);
      }
    }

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

    update(dt, moveInput, cameraYaw, isRunning, resolveCollision) {
      const clampedDt = Math.min(dt, 0.05);
      this.animTime += clampedDt;

      if (this.interactTimer > 0) {
        this.interactTimer = Math.max(0, this.interactTimer - clampedDt);
      }
      if (this.turnTimer > 0) {
        this.turnTimer = Math.max(0, this.turnTimer - clampedDt);
      }

      let dirX = 0;
      let dirZ = 0;
      const mag = Math.hypot(moveInput.x, moveInput.z);

      if (mag > 0.05) {
        const forwardX = -Math.sin(cameraYaw);
        const forwardZ = -Math.cos(cameraYaw);
        const rightX = Math.cos(cameraYaw);
        const rightZ = -Math.sin(cameraYaw);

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

      this.velocity.y += this.gravity * clampedDt;
      let nextY = this.root.position.y + this.velocity.y * clampedDt;
      if (nextY <= 0) {
        nextY = 0;
        this.velocity.y = 0;
        this.isGrounded = true;
      }

      let nextX = this.root.position.x + this.velocity.x * clampedDt;
      let nextZ = this.root.position.z + this.velocity.z * clampedDt;

      if (typeof resolveCollision === "function") {
        const resolved = resolveCollision(nextX, nextZ, this.radius);
        nextX = resolved.x;
        nextZ = resolved.z;
      }

      this.root.position.set(nextX, nextY, nextZ);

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
      if (!pelvis || !torso || !head || !leftArm || !rightArm || !leftLeg || !rightLeg) return;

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

  /**
   * 3D Avatar tanlash va aylantirib ko‘rish oynasi (modal)
   */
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
      this.previewRotY = 0.35;
      this.previewRotX = 0.05;
      this.isDragging = false;
      this.lastX = 0;
      this.lastY = 0;
    }

    _ensureStyles() {
      if (document.getElementById("okj-avatar-modal-styles")) return;
      const style = document.createElement("style");
      style.id = "okj-avatar-modal-styles";
      style.textContent = `
        .okj-av-overlay {
          position: fixed;
          inset: 0;
          z-index: 10050;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 14px;
          background: rgba(6, 15, 22, 0.78);
          backdrop-filter: blur(10px);
        }
        .okj-av-overlay.hidden { display: none !important; }
        .okj-av-card {
          width: min(860px, 100%);
          max-height: 92vh;
          overflow-y: auto;
          background: #10232f;
          color: #f1f7fa;
          border: 1px solid rgba(124, 198, 254, 0.28);
          border-radius: 20px;
          padding: 20px;
          box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
        }
        .okj-av-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
          padding-bottom: 10px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        }
        .okj-av-head h3 { margin: 0; font-size: 1.15rem; }
        .okj-av-close {
          border: 1px solid rgba(255,255,255,0.2);
          background: rgba(255,255,255,0.08);
          color: #fff;
          border-radius: 999px;
          padding: 6px 12px;
          cursor: pointer;
          font-weight: 700;
        }
        .okj-av-body {
          display: grid;
          grid-template-columns: 290px 1fr;
          gap: 18px;
          align-items: start;
        }
        @media (max-width: 720px) {
          .okj-av-body { grid-template-columns: 1fr; }
        }
        .okj-av-stage-box {
          background: linear-gradient(180deg, #1b3b4e, #0d1d27);
          border-radius: 16px;
          padding: 12px;
          border: 1px solid rgba(255,255,255,0.14);
          text-align: center;
        }
        .okj-av-canvas {
          width: 100%;
          height: 280px;
          border-radius: 12px;
          display: block;
          cursor: grab;
          touch-action: none;
        }
        .okj-av-canvas:active { cursor: grabbing; }
        .okj-av-hint {
          font-size: 0.78rem;
          color: #b7d2e3;
          margin-top: 8px;
        }
        .okj-av-selected-name {
          margin-top: 8px;
          font-weight: 800;
          color: #7ee8be;
          font-size: 0.98rem;
        }
        .okj-av-group-title {
          font-size: 0.85rem;
          font-weight: 800;
          color: #9bd3f5;
          margin: 6px 0 8px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .okj-av-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
          margin-bottom: 12px;
        }
        @media (max-width: 480px) {
          .okj-av-grid { grid-template-columns: 1fr; }
        }
        .okj-av-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 12px;
          border: 1.5px solid rgba(255,255,255,0.14);
          background: rgba(255,255,255,0.05);
          color: #f1f7fa;
          cursor: pointer;
          text-align: left;
          transition: border-color 0.15s, background 0.15s;
        }
        .okj-av-item:hover {
          border-color: rgba(126, 232, 190, 0.6);
          background: rgba(255,255,255,0.09);
        }
        .okj-av-item.active {
          border-color: #58bd8d;
          background: rgba(88, 189, 141, 0.18);
        }
        .okj-av-swatch {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          flex: 0 0 24px;
          border: 2px solid rgba(255,255,255,0.65);
        }
        .okj-av-item strong { display: block; font-size: 0.92rem; }
        .okj-av-item span { display: block; font-size: 0.75rem; color: #c4d9e6; }
        .okj-av-footer {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 14px;
          padding-top: 12px;
          border-top: 1px solid rgba(255,255,255,0.12);
        }
        .okj-av-btn-cancel {
          padding: 10px 16px;
          border-radius: 10px;
          border: 1px solid rgba(255,255,255,0.22);
          background: transparent;
          color: #e2eef5;
          font-weight: 700;
          cursor: pointer;
        }
        .okj-av-btn-confirm {
          padding: 10px 20px;
          border-radius: 10px;
          border: none;
          background: #1b8a5a;
          color: #fff;
          font-weight: 800;
          cursor: pointer;
        }
        .okj-av-btn-confirm:hover { background: #22a36b; }
      `;
      document.head.appendChild(style);
    }

    _buildDOM() {
      this._ensureStyles();
      if (this.overlayEl) return;

      const boys = AVATAR_PRESETS.filter((a) => a.gender === "boy");
      const girls = AVATAR_PRESETS.filter((a) => a.gender === "girl");

      const renderList = (arr) =>
        arr
          .map((item) => {
            const hexColor = "#" + (item.doppiHex || item.hijabHex || item.topHex).toString(16).padStart(6, "0");
            return `
              <button type="button" class="okj-av-item ${item.id === this.selectedId ? "active" : ""}" data-avatar-id="${item.id}">
                <span class="okj-av-swatch" style="background:${hexColor}"></span>
                <div>
                  <strong>${item.name}</strong>
                  <span>${item.roleLabel}</span>
                </div>
              </button>
            `;
          })
          .join("");

      const div = document.createElement("div");
      div.id = "okj-avatar-selector-overlay";
      div.className = "okj-av-overlay hidden";
      div.innerHTML = `
        <div class="okj-av-card" role="dialog" aria-modal="true" aria-label="3D Avatar tanlash">
          <div class="okj-av-head">
            <h3>3D Avatar tanlash (Qishki milliy ko‘rinish)</h3>
            <button type="button" class="okj-av-close" id="okj-av-close-btn">✕</button>
          </div>
          <div class="okj-av-body">
            <div class="okj-av-stage-box">
              <canvas id="okj-av-preview-canvas" class="okj-av-canvas"></canvas>
              <div class="okj-av-selected-name" id="okj-av-selected-title"></div>
              <div class="okj-av-hint">Sichqoncha yoki barmoq bilan aylantirib tekshiring</div>
            </div>
            <div>
              <div class="okj-av-group-title">O‘g‘il bolalar avatarlari (4 ta)</div>
              <div class="okj-av-grid">${renderList(boys)}</div>
              <div class="okj-av-group-title">Qiz bolalar avatarlari — ro‘molli va yopiq libosda (4 ta)</div>
              <div class="okj-av-grid">${renderList(girls)}</div>
            </div>
          </div>
          <div class="okj-av-footer">
            <button type="button" class="okj-av-btn-cancel" id="okj-av-cancel-btn">Bekor qilish</button>
            <button type="button" class="okj-av-btn-confirm" id="okj-av-confirm-btn">Tasdiqlash</button>
          </div>
        </div>
      `;
      document.body.appendChild(div);
      this.overlayEl = div;
      this.previewCanvas = div.querySelector("#okj-av-preview-canvas");

      div.querySelectorAll(".okj-av-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-avatar-id");
          if (!id) return;
          this.selectedId = id;
          div.querySelectorAll(".okj-av-item").forEach((el) => {
            el.classList.toggle("active", el.getAttribute("data-avatar-id") === id);
          });
          this._updateSelectedLabel();
          this._rebuildPreviewRig();
        });
      });

      div.querySelector("#okj-av-close-btn")?.addEventListener("click", () => this.close());
      div.querySelector("#okj-av-cancel-btn")?.addEventListener("click", () => this.close());
      div.querySelector("#okj-av-confirm-btn")?.addEventListener("click", async () => {
        await this.character.setAvatar(this.selectedId, true);
        if (typeof this.onConfirm === "function") {
          this.onConfirm(this.selectedId);
        }
        this.close();
      });

      this.previewCanvas?.addEventListener("pointerdown", (e) => {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
      window.addEventListener("pointermove", (e) => {
        if (!this.isDragging || this.overlayEl?.classList.contains("hidden")) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.previewRotY += dx * 0.012;
        this.previewRotX = Math.max(-0.35, Math.min(0.45, this.previewRotX + dy * 0.008));
      });
      window.addEventListener("pointerup", () => {
        this.isDragging = false;
      });
    }

    _updateSelectedLabel() {
      const el = this.overlayEl?.querySelector("#okj-av-selected-title");
      const preset = AVATAR_PRESETS.find((a) => a.id === this.selectedId) || AVATAR_PRESETS[0];
      if (el) el.textContent = `${preset.name} — ${preset.roleLabel}`;
    }

    _initPreview3D() {
      if (this.previewRenderer || typeof THREE === "undefined" || !this.previewCanvas) return;

      const w = this.previewCanvas.clientWidth || 266;
      const h = this.previewCanvas.clientHeight || 280;

      this.previewScene = new THREE.Scene();
      this.previewScene.background = new THREE.Color(0x163142);

      this.previewCamera = new THREE.PerspectiveCamera(40, w / Math.max(1, h), 0.1, 30);
      this.previewCamera.position.set(0, 1.38, 3.6);
      this.previewCamera.lookAt(0, 1.15, 0);

      this.previewRenderer = new THREE.WebGLRenderer({
        canvas: this.previewCanvas,
        antialias: true,
        alpha: false
      });
      this.previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.previewRenderer.setSize(w, h);
      this.previewRenderer.outputColorSpace = THREE.SRGBColorSpace;

      const hemi = new THREE.HemisphereLight(0xf0f8ff, 0x38586b, 1.8);
      this.previewScene.add(hemi);

      const dir = new THREE.DirectionalLight(0xfff5e4, 2.0);
      dir.position.set(2.5, 4.0, 3.5);
      this.previewScene.add(dir);

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.02, 0.08, 28),
        new THREE.MeshStandardMaterial({ color: 0xd9e8f2, roughness: 0.7 })
      );
      disc.position.y = -0.04;
      this.previewScene.add(disc);

      this.previewRigGroup = new THREE.Group();
      this.previewScene.add(this.previewRigGroup);
      this._rebuildPreviewRig();
    }

    _rebuildPreviewRig() {
      if (!this.previewRigGroup) return;
      while (this.previewRigGroup.children.length > 0) {
        this.previewRigGroup.remove(this.previewRigGroup.children[0]);
      }
      const preset = AVATAR_PRESETS.find((a) => a.id === this.selectedId) || AVATAR_PRESETS[0];
      const rig = createAvatarRig(preset);
      this.previewRigGroup.add(rig.root);
    }

    open() {
      this._buildDOM();
      this.selectedId = this.character.currentAvatarId || loadSavedAvatarId();
      this.overlayEl.querySelectorAll(".okj-av-item").forEach((el) => {
        el.classList.toggle("active", el.getAttribute("data-avatar-id") === this.selectedId);
      });
      this._updateSelectedLabel();
      this.overlayEl.classList.remove("hidden");

      this._initPreview3D();
      this._rebuildPreviewRig();

      if (this.previewRaf) cancelAnimationFrame(this.previewRaf);
      const renderPreview = () => {
        if (!this.overlayEl || this.overlayEl.classList.contains("hidden")) return;
        this.previewRaf = requestAnimationFrame(renderPreview);
        if (this.previewRigGroup) {
          if (!this.isDragging) {
            this.previewRotY += 0.008;
          }
          this.previewRigGroup.rotation.y = this.previewRotY;
          this.previewRigGroup.rotation.x = this.previewRotX;
        }
        if (this.previewRenderer && this.previewScene && this.previewCamera) {
          this.previewRenderer.render(this.previewScene, this.previewCamera);
        }
      };
      renderPreview();
    }

    close() {
      if (this.previewRaf) {
        cancelAnimationFrame(this.previewRaf);
        this.previewRaf = null;
      }
      if (this.overlayEl) {
        this.overlayEl.classList.add("hidden");
      }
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
