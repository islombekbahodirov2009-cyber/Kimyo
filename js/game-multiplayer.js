"use strict";

/* ============================================================
   O‘KJ — js/game-multiplayer.js
   Supabase Realtime (Presence + Broadcast) orqali boshqa
   o‘yinchilarni 3D dunyoda ko‘rsatish, avatar/ism/harakatni
   sinxronlash va "So‘zxona" funksiyasi
   ============================================================ */

window.OKJMultiplayer = (function () {
  const CHANNEL_NAME = "okj-3d-chemistry-world-v1";
  const BROADCAST_INTERVAL_MS = 90;
  const MAX_MESSAGE_LEN = 160;
  const MAX_HISTORY_ITEMS = 40;

  function sanitizeName(raw, fallback = "Ishtirokchi") {
    if (typeof raw !== "string") return fallback;
    const cleaned = raw.replace(/\s+/g, " ").trim().slice(0, 32);
    return cleaned || fallback;
  }

  function sanitizeMessage(raw) {
    if (typeof raw !== "string") return "";
    return raw.replace(/\s+/g, " ").trim().slice(0, MAX_MESSAGE_LEN);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function extractUserName(user) {
    if (!user) return "Mehmon kimyogar";
    const meta = user.user_metadata || {};
    const fromMeta =
      meta.full_name ||
      meta.name ||
      meta.display_name ||
      meta.username ||
      meta.ism ||
      meta.first_name;
    if (fromMeta && String(fromMeta).trim()) {
      return sanitizeName(String(fromMeta));
    }
    if (user.email && typeof user.email === "string") {
      const prefix = user.email.split("@")[0];
      if (prefix) return sanitizeName(prefix);
    }
    return "Ishtirokchi";
  }

  function createNameTagSprite(labelText) {
    const text = sanitizeName(labelText, "Ishtirokchi");
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "rgba(10, 26, 38, 0.82)";
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 84, 24);
    ctx.fill();

    ctx.strokeStyle = "rgba(124, 198, 254, 0.75)";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#f4f9fc";
    ctx.font = "bold 34px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 56, 456);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true })
    );
    sprite.scale.set(2.5, 0.56, 1);
    sprite.position.set(0, 2.28, 0);
    return sprite;
  }

  function createRemotePlayerRig(avatarId, playerName) {
    const preset =
      window.OKJCharacter?.AVATAR_PRESETS?.find((a) => a.id === avatarId) ||
      window.OKJCharacter?.AVATAR_PRESETS?.[0];

    const root = new THREE.Group();
    const avatarGroup = new THREE.Group();
    root.add(avatarGroup);

    const isGirl = preset?.gender === "girl";
    const skinHex = preset?.skinHex ?? 0xebb98e;
    const hairHex = preset?.hairHex ?? 0x231913;
    const topHex = isGirl ? (preset?.coatHex ?? 0xdcebe8) : (preset?.topHex ?? 0x1b5e8a);
    const lowerHex = isGirl ? (preset?.dressHex ?? 0x145250) : (preset?.pantsHex ?? 0x1e293b);
    const trimHex = isGirl ? (preset?.hijabTrimHex ?? 0xd9a74a) : (preset?.accentHex ?? 0xd9a74a);
    const shoeHex = preset?.shoeHex ?? 0x2b1d14;

    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.68 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.75 });
    const topMat = new THREE.MeshStandardMaterial({ color: topHex, roughness: 0.78 });
    const lowerMat = new THREE.MeshStandardMaterial({ color: lowerHex, roughness: 0.84 });
    const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.55 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: shoeHex, roughness: 0.6 });

    const pelvis = new THREE.Group();
    pelvis.position.y = 0.96;
    avatarGroup.add(pelvis);

    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16), lowerMat);
    hip.scale.set(1.05, 0.62, 0.8);
    hip.castShadow = true;
    pelvis.add(hip);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.08, 20), trimMat);
    belt.position.y = 0.09;
    pelvis.add(belt);

    if (isGirl) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 0.84, 24), lowerMat);
      skirt.position.y = -0.38;
      skirt.castShadow = true;
      pelvis.add(skirt);
    }

    const torso = new THREE.Group();
    torso.position.y = 0.1;
    pelvis.add(torso);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.52, 20), topMat);
    chest.position.y = 0.27;
    chest.castShadow = true;
    torso.add(chest);

    const head = new THREE.Group();
    head.position.set(0, 0.68, 0.01);
    torso.add(head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 20), skinMat);
    skull.scale.set(0.96, 1.04, 0.96);
    skull.position.y = 0.14;
    skull.castShadow = true;
    head.add(skull);

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.25 });
    [-0.075, 0.075].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), eyeMat);
      eye.position.set(ex, 0.15, 0.195);
      head.add(eye);
    });

    if (isGirl) {
      const hijabMat = new THREE.MeshStandardMaterial({
        color: preset?.hijabHex ?? 0x1e8f8a,
        roughness: 0.78
      });
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.245, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.64),
        hijabMat
      );
      cap.position.set(0, 0.15, -0.025);
      cap.castShadow = true;
      head.add(cap);
    } else {
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.23, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        hairMat
      );
      hairCap.position.set(0, 0.155, -0.01);
      head.add(hairCap);

      if (preset?.headgearType === "chust_doppi" || preset?.headgearType === "buxoro_doppi") {
        const doppiMat = new THREE.MeshStandardMaterial({
          color: preset.doppiHex ?? 0x16191e,
          roughness: 0.7
        });
        const isChust = preset.headgearType === "chust_doppi";
        const doppiGeo = isChust
          ? new THREE.CylinderGeometry(0.17, 0.225, 0.14, 4)
          : new THREE.SphereGeometry(0.225, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
        const doppi = new THREE.Mesh(doppiGeo, doppiMat);
        doppi.position.set(0, isChust ? 0.36 : 0.23, 0);
        if (isChust) doppi.rotation.y = Math.PI / 4;
        doppi.castShadow = true;
        head.add(doppi);
      }
    }

    const makeLimb = (x, y, matRef, len, r) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 12), matRef);
      mesh.position.y = -len * 0.5;
      mesh.castShadow = true;
      pivot.add(mesh);
      return pivot;
    };

    const leftArm = makeLimb(-0.3, 0.48, topMat, 0.36, 0.072);
    const rightArm = makeLimb(0.3, 0.48, topMat, 0.36, 0.072);
    torso.add(leftArm, rightArm);

    const leftLeg = makeLimb(-0.115, -0.02, lowerMat, 0.68, 0.09);
    const rightLeg = makeLimb(0.115, -0.02, lowerMat, 0.68, 0.09);
    const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.24), shoeMat);
    leftShoe.position.set(0, -0.72, 0.04);
    leftLeg.add(leftShoe);

    const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.24), shoeMat);
    rightShoe.position.set(0, -0.72, 0.04);
    rightLeg.add(rightShoe);
    pelvis.add(leftLeg, rightLeg);

    const nameTag = createNameTagSprite(playerName);
    root.add(nameTag);

    return {
      root,
      avatarGroup,
      pelvis,
      torso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      nameTag,
      avatarId: avatarId || preset?.id || "boy-1",
      name: sanitizeName(playerName, "Ishtirokchi"),
      targetPos: new THREE.Vector3(),
      targetRotY: 0,
      state: "idle",
      animTime: Math.random() * 10
    };
  }

  function disposeRemoteRig(rig) {
    if (!rig?.root) return;
    rig.root.traverse((obj) => {
      if (obj.isMesh || obj.isSprite) {
        obj.geometry?.dispose();
        const mats = [].concat(obj.material || []);
        mats.forEach((m) => {
          m?.map?.dispose();
          m?.dispose();
        });
      }
    });
  }

  class MultiplayerManager {
    constructor({ scene, character, sb }) {
      this.scene = scene;
      this.character = character;
      this.sb = sb;

      this.channel = null;
      this.connected = false;

      let tabId = null;
      try {
        tabId = sessionStorage.getItem("okj_mp_tab_id");
        if (!tabId) {
          tabId = Math.random().toString(36).slice(2, 9);
          sessionStorage.setItem("okj_mp_tab_id", tabId);
        }
      } catch (_e) {
        tabId = Math.random().toString(36).slice(2, 9);
      }

      this.clientId = `guest_${tabId}`;
      this.playerName = "Mehmon kimyogar";
      this.remotes = new Map();
      this.lastBroadcastAt = 0;

      // So‘zxona holati va UI elementlari
      this.chatOpen = false;
      this.messages = [];
      this.uiBuilt = false;
      this.triggerBtn = null;
      this.panelEl = null;
      this.listEl = null;
      this.inputEl = null;
      this.sendBtn = null;
      this.badgeEl = null;
      this.unreadCount = 0;
    }

    _ensureSozxonaStyles() {
      if (document.getElementById("okj-sozxona-styles")) return;
      const style = document.createElement("style");
      style.id = "okj-sozxona-styles";
      style.textContent = `
        .okj-sozxona-trigger {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
        }
        .okj-sozxona-badge {
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: 999px;
          background: #22a36b;
          color: #ffffff;
          font-size: 0.72rem;
          font-weight: 800;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .okj-sozxona-badge.hidden {
          display: none !important;
        }
        .okj-sozxona-panel {
          position: fixed;
          left: 16px;
          bottom: 72px;
          z-index: 10020;
          width: min(360px, calc(100vw - 32px));
          max-height: 310px;
          display: flex;
          flex-direction: column;
          background: rgba(11, 27, 39, 0.92);
          color: #f2f8fc;
          border: 1px solid rgba(124, 198, 254, 0.32);
          border-radius: 16px;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
          backdrop-filter: blur(8px);
          overflow: hidden;
        }
        .okj-sozxona-panel.hidden {
          display: none !important;
        }
        .okj-sozxona-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          font-weight: 800;
          font-size: 0.92rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.04);
        }
        .okj-sozxona-close {
          border: none;
          background: rgba(255, 255, 255, 0.1);
          color: #fff;
          border-radius: 8px;
          padding: 3px 8px;
          cursor: pointer;
          font-weight: 700;
        }
        .okj-sozxona-list {
          flex: 1 1 auto;
          overflow-y: auto;
          padding: 10px 14px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-height: 120px;
          max-height: 190px;
          font-size: 0.85rem;
        }
        .okj-sozxona-empty {
          color: #9ec0d6;
          font-size: 0.8rem;
          text-align: center;
          padding: 16px 6px;
        }
        .okj-sozxona-msg {
          line-height: 1.35;
          word-break: break-word;
        }
        .okj-sozxona-author {
          font-weight: 800;
          color: #7ee8be;
          margin-right: 6px;
        }
        .okj-sozxona-text {
          color: #f2f8fc;
        }
        .okj-sozxona-form {
          display: flex;
          gap: 6px;
          padding: 10px;
          border-top: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(6, 16, 24, 0.65);
        }
        .okj-sozxona-input {
          flex: 1 1 auto;
          min-width: 0;
          border: 1px solid rgba(124, 198, 254, 0.35);
          border-radius: 10px;
          padding: 8px 10px;
          background: rgba(255, 255, 255, 0.08);
          color: #ffffff;
          font-size: 0.86rem;
          outline: none;
        }
        .okj-sozxona-input:focus {
          border-color: #7ee8be;
          background: rgba(255, 255, 255, 0.13);
        }
        .okj-sozxona-send {
          border: none;
          border-radius: 10px;
          padding: 8px 12px;
          background: #1b8a5a;
          color: #ffffff;
          font-weight: 800;
          font-size: 0.84rem;
          cursor: pointer;
          flex: 0 0 auto;
        }
        .okj-sozxona-send:hover {
          background: #22a36b;
        }
      `;
      document.head.appendChild(style);
    }

    _buildSozxonaDOM() {
      this._ensureSozxonaStyles();
      const gameRoot = document.getElementById("okj-game-root") || document.body;

      if (!this.triggerBtn) {
        const hudGroup = document.querySelector("#okj-game-root .okj-hud-group");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.id = "okj-sozxona-btn";
        btn.className = "okj-hud-pill okj-sozxona-trigger";
        btn.setAttribute("aria-label", "So‘zxona");
        btn.innerHTML = `
          <span>So‘zxona</span>
          <span id="okj-sozxona-badge" class="okj-sozxona-badge hidden">0</span>
        `;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.toggleChat();
        });
        if (hudGroup) {
          hudGroup.appendChild(btn);
        } else {
          gameRoot.appendChild(btn);
        }
        this.triggerBtn = btn;
        this.badgeEl = btn.querySelector("#okj-sozxona-badge");
      }

      if (!this.panelEl) {
        const panel = document.createElement("div");
        panel.id = "okj-sozxona-panel";
        panel.className = "okj-sozxona-panel hidden";
        panel.setAttribute("role", "region");
        panel.setAttribute("aria-label", "So‘zxona");
        panel.innerHTML = `
          <div class="okj-sozxona-head">
            <span>So‘zxona</span>
            <button type="button" id="okj-sozxona-close" class="okj-sozxona-close" aria-label="So‘zxonani yopish">✕</button>
          </div>
          <div id="okj-sozxona-list" class="okj-sozxona-list">
            <div class="okj-sozxona-empty">Xabarlar shu yerda ko‘rinadi.</div>
          </div>
          <form id="okj-sozxona-form" class="okj-sozxona-form" autocomplete="off">
            <input
              type="text"
              id="okj-sozxona-input"
              class="okj-sozxona-input"
              maxlength="${MAX_MESSAGE_LEN}"
              placeholder="Xabar yozing..."
              aria-label="So‘zxonada xabar yozish"
            />
            <button type="submit" id="okj-sozxona-send" class="okj-sozxona-send">Yuborish</button>
          </form>
        `;

        // Input ichida bosilgan tugmalar o‘yin boshqaruviga (W/A/S/D, Space, E, Shift) o‘tmasligi uchun
        const stopGameKeys = (e) => {
          e.stopPropagation();
        };
        panel.addEventListener("pointerdown", (e) => e.stopPropagation());
        panel.addEventListener("keydown", stopGameKeys);
        panel.addEventListener("keyup", stopGameKeys);

        panel.querySelector("#okj-sozxona-close")?.addEventListener("click", (e) => {
          e.stopPropagation();
          this.setChatOpen(false);
        });

        const form = panel.querySelector("#okj-sozxona-form");
        const input = panel.querySelector("#okj-sozxona-input");
        form?.addEventListener("submit", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!input) return;
          const clean = sanitizeMessage(input.value);
          if (!clean) return;
          this.sendChatMessage(clean);
          input.value = "";
        });

        gameRoot.appendChild(panel);
        this.panelEl = panel;
        this.listEl = panel.querySelector("#okj-sozxona-list");
        this.inputEl = input;
        this.sendBtn = panel.querySelector("#okj-sozxona-send");
      }

      this.uiBuilt = true;
    }

    isTypingInChat() {
      if (!this.chatOpen || !this.inputEl) return false;
      return document.activeElement === this.inputEl;
    }

    setChatOpen(open) {
      this._buildSozxonaDOM();
      this.chatOpen = Boolean(open);
      if (!this.panelEl) return;

      if (this.chatOpen) {
        this.panelEl.classList.remove("hidden");
        this.unreadCount = 0;
        this._updateBadge();
        setTimeout(() => this.inputEl?.focus(), 20);
      } else {
        this.panelEl.classList.add("hidden");
        if (document.activeElement === this.inputEl) {
          this.inputEl?.blur();
        }
      }
    }

    toggleChat() {
      this.setChatOpen(!this.chatOpen);
    }

    _updateBadge() {
      if (!this.badgeEl) return;
      if (!this.chatOpen && this.unreadCount > 0) {
        this.badgeEl.textContent = String(Math.min(this.unreadCount, 99));
        this.badgeEl.classList.remove("hidden");
      } else {
        this.badgeEl.textContent = "0";
        this.badgeEl.classList.add("hidden");
      }
    }

    _renderMessages() {
      if (!this.listEl) return;
      if (!this.messages.length) {
        this.listEl.innerHTML = `<div class="okj-sozxona-empty">Xabarlar shu yerda ko‘rinadi.</div>`;
        return;
      }

      this.listEl.innerHTML = this.messages
        .map(
          (m) => `
            <div class="okj-sozxona-msg">
              <span class="okj-sozxona-author">${escapeHtml(m.senderName)}:</span>
              <span class="okj-sozxona-text">${escapeHtml(m.text)}</span>
            </div>
          `
        )
        .join("");
      this.listEl.scrollTop = this.listEl.scrollHeight;
    }

    _appendMessage(senderName, text, isIncoming = false) {
      const cleanText = sanitizeMessage(text);
      if (!cleanText) return;
      const cleanAuthor = sanitizeName(senderName, "Ishtirokchi");

      this._buildSozxonaDOM();
      this.messages.push({ senderName: cleanAuthor, text: cleanText });
      if (this.messages.length > MAX_HISTORY_ITEMS) {
        this.messages.shift();
      }
      this._renderMessages();

      if (isIncoming && !this.chatOpen) {
        this.unreadCount += 1;
        this._updateBadge();
      }
    }

    sendChatMessage(text) {
      const cleanText = sanitizeMessage(text);
      if (!cleanText) return;

      this._appendMessage(this.playerName, cleanText, false);

      if (this.connected && this.channel) {
        this.channel.send({
          type: "broadcast",
          event: "sozxona_msg",
          payload: {
            id: this.clientId,
            senderName: this.playerName,
            text: cleanText
          }
        });
      }
    }

    async _resolveIdentity() {
      let user = null;
      try {
        if (this.sb?.auth?.getSession) {
          const { data } = await this.sb.auth.getSession();
          user = data?.session?.user || null;
        }
        if (!user && this.sb?.auth?.getUser) {
          const { data } = await this.sb.auth.getUser();
          user = data?.user || null;
        }
      } catch (_e) {}

      let tabId = null;
      try {
        tabId = sessionStorage.getItem("okj_mp_tab_id");
        if (!tabId) {
          tabId = Math.random().toString(36).slice(2, 9);
          sessionStorage.setItem("okj_mp_tab_id", tabId);
        }
      } catch (_e) {
        tabId = Math.random().toString(36).slice(2, 9);
      }

      this.clientId = user?.id ? `${user.id}_${tabId}` : `guest_${tabId}`;
      this.playerName = extractUserName(user);
    }

    _ensureRemote(id, avatarId, playerName) {
      if (!id || id === this.clientId) return null;
      const safeName = sanitizeName(playerName, "Ishtirokchi");
      const safeAvatar = avatarId || "boy-1";

      let rig = this.remotes.get(id);
      if (!rig) {
        rig = createRemotePlayerRig(safeAvatar, safeName);
        if (this.character?.root) {
          rig.root.position.copy(this.character.root.position);
          rig.targetPos.copy(this.character.root.position);
        }
        this.scene.add(rig.root);
        this.remotes.set(id, rig);
      } else if (rig.avatarId !== safeAvatar) {
        const oldPos = rig.root.position.clone();
        const oldTarget = rig.targetPos.clone();
        const oldRotY = rig.targetRotY;
        this.scene.remove(rig.root);
        disposeRemoteRig(rig);

        rig = createRemotePlayerRig(safeAvatar, safeName);
        rig.root.position.copy(oldPos);
        rig.targetPos.copy(oldTarget);
        rig.targetRotY = oldRotY;
        this.scene.add(rig.root);
        this.remotes.set(id, rig);
      } else if (rig.name !== safeName) {
        rig.name = safeName;
        rig.root.remove(rig.nameTag);
        rig.nameTag.material?.map?.dispose();
        rig.nameTag.material?.dispose();
        rig.nameTag = createNameTagSprite(safeName);
        rig.root.add(rig.nameTag);
      }
      return rig;
    }

    _removeRemote(id) {
      const rig = this.remotes.get(id);
      if (!rig) return;
      this.scene.remove(rig.root);
      disposeRemoteRig(rig);
      this.remotes.delete(id);
    }

    async connect() {
      this._buildSozxonaDOM();
      if (this.connected || !this.sb || typeof this.sb.channel !== "function") return;
      await this._resolveIdentity();

      this.channel = this.sb.channel(CHANNEL_NAME, {
        config: {
          presence: { key: this.clientId },
          broadcast: { ack: false }
        }
      });

      this.channel.on("presence", { event: "join" }, ({ key, newPresences }) => {
        const p = Array.isArray(newPresences) ? newPresences[0] : newPresences;
        if (key && key !== this.clientId) {
          const rig = this._ensureRemote(key, p?.avatarId, p?.name);
          if (rig && typeof p?.x === "number" && typeof p?.z === "number") {
            rig.targetPos.set(p.x, p.y || 0, p.z);
            rig.root.position.copy(rig.targetPos);
            rig.targetRotY = Number(p.rotY) || 0;
          }
        }
      });

      this.channel.on("presence", { event: "leave" }, ({ key }) => {
        if (key && key !== this.clientId) {
          this._removeRemote(key);
        }
      });

      this.channel.on("broadcast", { event: "player_state" }, ({ payload }) => {
        if (!payload || !payload.id || payload.id === this.clientId) return;
        const rig = this._ensureRemote(payload.id, payload.avatarId, payload.name);
        if (!rig) return;

        rig.targetPos.set(
          Number(payload.x) || 0,
          Number(payload.y) || 0,
          Number(payload.z) || 0
        );
        rig.targetRotY = Number(payload.rotY) || 0;
        rig.state = payload.state || "idle";
      });

      this.channel.on("broadcast", { event: "sozxona_msg" }, ({ payload }) => {
        if (!payload || !payload.text) return;
        if (payload.id && payload.id === this.clientId) return;
        this._appendMessage(payload.senderName || payload.name, payload.text, true);
      });

      this.channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          this.connected = true;
          await this._trackPresence();
          this.broadcastNow();
        }
      });
    }

    async _trackPresence() {
      if (!this.channel || !this.character) return;
      try {
        await this.channel.track({
          id: this.clientId,
          name: this.playerName,
          avatarId: this.character.currentAvatarId,
          x: Number(this.character.root.position.x.toFixed(2)),
          y: Number(this.character.root.position.y.toFixed(2)),
          z: Number(this.character.root.position.z.toFixed(2)),
          rotY: Number(this.character.root.rotation.y.toFixed(2))
        });
      } catch (_e) {}
    }

    broadcastNow(force = false) {
      if (!this.connected || !this.channel || !this.character) return;
      const now = performance.now();
      if (!force && now - this.lastBroadcastAt < BROADCAST_INTERVAL_MS) return;
      this.lastBroadcastAt = now;

      this.channel.send({
        type: "broadcast",
        event: "player_state",
        payload: {
          id: this.clientId,
          name: this.playerName,
          avatarId: this.character.currentAvatarId,
          x: Number(this.character.root.position.x.toFixed(2)),
          y: Number(this.character.root.position.y.toFixed(2)),
          z: Number(this.character.root.position.z.toFixed(2)),
          rotY: Number(this.character.root.rotation.y.toFixed(2)),
          state: this.character.state || "idle"
        }
      });
    }

    onLocalAvatarChanged() {
      this._trackPresence();
      this.broadcastNow(true);
    }

    update(dt) {
      const step = Math.min(dt, 0.05);
      this.broadcastNow(false);

      this.remotes.forEach((rig) => {
        rig.animTime += step;
        rig.root.position.lerp(rig.targetPos, Math.min(1, step * 12));

        let diff = rig.targetRotY - rig.avatarGroup.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        rig.avatarGroup.rotation.y += diff * Math.min(1, step * 12);

        const isMoving = rig.state === "walk" || rig.state === "run";
        const speed = rig.state === "run" ? 13 : 8.5;
        const swing = isMoving ? Math.sin(rig.animTime * speed) * (rig.state === "run" ? 0.75 : 0.45) : 0;

        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
        rig.leftArm.rotation.x = -swing * 0.75;
        rig.rightArm.rotation.x = swing * 0.75;
        rig.pelvis.position.y = 0.96 + (isMoving ? Math.abs(Math.cos(rig.animTime * speed)) * 0.04 : 0);

        if (this.character?.root) {
          rig.nameTag.lookAt(
            this.character.root.position.x,
            rig.nameTag.getWorldPosition(new THREE.Vector3()).y,
            this.character.root.position.z
          );
        }
      });
    }

    disconnect() {
      this.setChatOpen(false);
      if (this.channel && this.sb && typeof this.sb.removeChannel === "function") {
        try {
          this.sb.removeChannel(this.channel);
        } catch (_e) {}
      }
      this.channel = null;
      this.connected = false;
      Array.from(this.remotes.keys()).forEach((id) => this._removeRemote(id));
    }
  }

  return {
    MultiplayerManager
  };
})();
