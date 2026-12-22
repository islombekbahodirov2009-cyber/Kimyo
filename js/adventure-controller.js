"use strict";

/* ============================================================
   O‘KJ — js/adventure-controller.js
   «Kimyoviy Sarguzasht»: oqim, inventar, modallar,
   klaviatura to‘qnashuvlarini bloklash va xonalar o‘rtasida o‘tish
   ============================================================ */

window.OKJAdventureController = (function () {
  class AdventureController {
    constructor({ scene, camera, character, mainWorld, sb, onReturnToMainWorld, onExitGame, onAwardScore }) {
      this.scene = scene;
      this.camera = camera;
      this.character = character;
      this.mainWorld = mainWorld;
      this.sb = sb;
      this.onReturnToMainWorld = onReturnToMainWorld;
      this.onExitGame = onExitGame;
      this.onAwardScore = onAwardScore;
      this.scoreAwardedForRoom1 = false;

      this.active = false;
      this.currentRoom = null;
      this.currentRoomId = "room_1_nacl";
      this.progress = { current_room_id: "room_1_nacl", completed_rooms: [] };

      // Qo'lda ushlab turilgan buyum: { substanceId, formula, name, molarMass, weighedMassG } | null
      this.heldItem = null;

      // Ochiq UI rejimi: "none" | "shelf" | "scale" | "unavailable"
      this.uiMode = "none";
      this.nearbyContext = null;
      this.statusTimer = null;

      this._ensureUI();
      this._bindUIEvents();
    }

    _ensureUI() {
      const root = document.getElementById("okj-game-root");
      if (!root) return;

      if (!document.getElementById("okj-adv-hud")) {
        const hud = document.createElement("div");
        hud.id = "okj-adv-hud";
        hud.className = "okj-adv-hud hidden";
        hud.innerHTML = `
          <div class="okj-adv-pill" id="okj-adv-held-pill">Qo‘lda: <strong>Bo‘sh</strong></div>
          <div class="okj-adv-pill hidden" id="okj-adv-timer-pill">Kutish: <strong id="okj-adv-timer-val">10s</strong></div>
          <div class="okj-adv-nav-btns">
            <button type="button" id="okj-adv-back-main-btn" class="okj-adv-btn">Qaytish</button>
            <button type="button" id="okj-adv-exit-site-btn" class="okj-adv-btn danger">Chiqish</button>
          </div>
        `;
        root.appendChild(hud);
      }

      if (!document.getElementById("okj-adv-action-bar")) {
        const actions = document.createElement("div");
        actions.id = "okj-adv-action-bar";
        actions.className = "okj-adv-action-bar hidden";
        actions.style.cssText =
          "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:35;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:94vw;";
        root.appendChild(actions);
      }

      if (!document.getElementById("okj-adv-toast")) {
        const toast = document.createElement("div");
        toast.id = "okj-adv-toast";
        toast.className = "okj-adv-toast hidden";
        root.appendChild(toast);
      }

      if (!document.getElementById("okj-adv-modal")) {
        const modal = document.createElement("div");
        modal.id = "okj-adv-modal";
        modal.className = "okj-modal-overlay hidden";
        modal.innerHTML = `<div id="okj-adv-modal-card" class="okj-modal-card"></div>`;
        root.appendChild(modal);
      }
    }

    _bindUIEvents() {
      document.getElementById("okj-adv-back-main-btn")?.addEventListener("click", () => {
        this.returnToMainWorld();
      });

      document.getElementById("okj-adv-exit-site-btn")?.addEventListener("click", () => {
        this.exitToSite();
      });
    }

    showToast(msg, durationMs = 3200) {
      const el = document.getElementById("okj-adv-toast");
      if (!el) return;
      el.textContent = msg;
      el.classList.remove("hidden");
      if (this.statusTimer) clearTimeout(this.statusTimer);
      this.statusTimer = setTimeout(() => {
        el.classList.add("hidden");
      }, durationMs);
    }

    _syncHeldUI() {
      const pill = document.getElementById("okj-adv-held-pill");
      if (!pill) return;
      if (!this.heldItem) {
        pill.innerHTML = `Qo‘lda: <strong>Bo‘sh</strong>`;
        return;
      }
      const massPart =
        typeof this.heldItem.weighedMassG === "number"
          ? ` (${this.heldItem.weighedMassG.toFixed(3).replace(".", ",")} g)`
          : "";
      pill.innerHTML = `Qo‘lda: <strong>${this.heldItem.formula}${massPart}</strong>`;
    }

    _setTimerUI(seconds) {
      const pill = document.getElementById("okj-adv-timer-pill");
      const val = document.getElementById("okj-adv-timer-val");
      if (!pill || !val) return;
      if (seconds === null || seconds === undefined) {
        pill.classList.add("hidden");
      } else {
        pill.classList.remove("hidden");
        val.textContent = `${seconds}s`;
      }
    }

    async open() {
      const dataMod = window.OKJAdventureData;
      const storMod = window.OKJAdventureStorage;
      if (!dataMod || !storMod) return;

      this.active = true;
      this.heldItem = null;
      this.uiMode = "none";
      this._syncHeldUI();
      this._setTimerUI(null);
      this._syncActionBar();
      this._closeModal();

      // Asosiy tashqi olam obyektlarini yashirish
      if (this.mainWorld?.worldGroup) {
        this.mainWorld.worldGroup.visible = false;
      }

      document.getElementById("okj-adv-hud")?.classList.remove("hidden");

      this.progress = await storMod.loadProgress(this.sb);
      const completed = Array.isArray(this.progress.completed_rooms) ? this.progress.completed_rooms : [];

      let targetRoomId = "room_1_nacl";
      if (completed.includes("room_1_nacl")) {
        targetRoomId = this.progress.current_room_id && this.progress.current_room_id !== "room_1_nacl"
          ? this.progress.current_room_id
          : "room_2";
      }

      await this.enterRoom(targetRoomId);
    }

    async enterRoom(roomId) {
      const dataMod = window.OKJAdventureData;
      const roomCfg = dataMod.getRoomById(roomId);
      this.currentRoomId = roomCfg.id;

      if (this.currentRoom) {
        this.currentRoom.dispose();
        this.currentRoom = null;
      }

      if (!roomCfg.ready) {
        this._openUnavailableModal(roomCfg.unavailableMessage || "Ikkinchi tajribaxona tayyor emas.");
        return;
      }

      if (roomCfg.id === "room_1_nacl" && window.OKJAdventureRoom1) {
        this.currentRoom = new window.OKJAdventureRoom1.AdventureRoom1({
          scene: this.scene,
          camera: this.camera,
          character: this.character,
          roomConfig: roomCfg,
          api: {
            onStatusMessage: (msg) => this.showToast(msg, 3500),
            onTimerTick: (sec) => this._setTimerUI(sec),
            onRoom1Completed: async () => {
              this.showToast("Topshiriq bajarildi! Chiqish eshigi ochildi.", 4000);
              if (!this.scoreAwardedForRoom1) {
                this.scoreAwardedForRoom1 = true;
                if (typeof this.onAwardScore === "function") {
                  this.onAwardScore(600);
                }
              }
              const storMod = window.OKJAdventureStorage;
              if (storMod) {
                const res = await storMod.markRoomCompleted("room_1_nacl", roomCfg.nextRoomId || "room_2", this.sb);
                this.progress = res.state;
              }
            }
          }
        });
      }
    }

    isModalOpen() {
      return this.uiMode !== "none";
    }

    async triggerAction(action) {
      if (!this.active || this.uiMode !== "none") return false;
      const ctx = this.nearbyContext;
      if (!ctx) return false;

      if (action === "open_shelf" && ctx.type === "shelf") {
        this._openShelfModal();
        return true;
      }

      if (action === "return_held" && ctx.type === "shelf") {
        if (!this.heldItem) {
          this.showToast("Qaytarish uchun qo‘lingizda modda yo‘q.");
          return true;
        }
        this.heldItem = null;
        this._syncHeldUI();
        this._syncActionBar();
        this.showToast("Modda javonga qaytarildi.");
        return true;
      }

      if (action === "trash_item" && ctx.type === "trash") {
        if (!this.heldItem) {
          this.showToast("Uloqtirish uchun qo‘lingizda buyum yo‘q.");
          return true;
        }
        this.heldItem = null;
        this._syncHeldUI();
        this._syncActionBar();
        this.showToast("Buyum chiqindi chelagiga tashlandi.");
        return true;
      }

      if (action === "open_scale" && ctx.type === "scale") {
        if (!this.heldItem) {
          this.showToast("Avval javondan modda oling.");
          return true;
        }
        this._openScaleModal();
        return true;
      }

      if (action === "dissolve" && ctx.type === "water") {
        const evalRes = window.OKJAdventureData.evaluateRoom1Preparation({
          heldItem: this.heldItem,
          atWaterStation: true,
          roomConfig: this.currentRoom?.config
        });
        if (!evalRes.ok) {
          this.showToast(evalRes.message, 3500);
          return true;
        }
        this.heldItem = null;
        this._syncHeldUI();
        this._syncActionBar();
        this.currentRoom?.startDissolutionProcess();
        return true;
      }

      if (action === "next_room" && ctx.type === "exit_door") {
        const nextId = this.currentRoom?.config?.nextRoomId || "room_2";
        await this.enterRoom(nextId);
        return true;
      }

      return false;
    }

    _syncActionBar() {
      const bar = document.getElementById("okj-adv-action-bar");
      if (!bar) return;

      if (!this.active || this.uiMode !== "none" || !this.nearbyContext) {
        bar.classList.add("hidden");
        bar.innerHTML = "";
        return;
      }

      const buttons = [];
      const t = this.nearbyContext.type;

      if (t === "shelf") {
        buttons.push({ action: "open_shelf", label: "Ochish" });
        if (this.heldItem) {
          buttons.push({ action: "return_held", label: "Qaytarish" });
        }
      } else if (t === "trash") {
        if (this.heldItem) {
          buttons.push({ action: "trash_item", label: "Uloqtirish" });
        }
      } else if (t === "scale") {
        if (this.heldItem) {
          buttons.push({ action: "open_scale", label: "Tarozi" });
        }
      } else if (t === "water") {
        buttons.push({ action: "dissolve", label: "Eritish" });
      } else if (t === "exit_door") {
        buttons.push({ action: "next_room", label: "Keyingi xona" });
      }

      if (buttons.length === 0) {
        bar.classList.add("hidden");
        bar.innerHTML = "";
        return;
      }

      bar.innerHTML = buttons
        .map(
          (b) => `
            <button type="button" class="okj-btn primary" data-adv-action="${b.action}"
              style="touch-action:manipulation;padding:10px 16px;font-weight:700;border-radius:12px;">
              ${b.label}
            </button>
          `
        )
        .join("");
      bar.classList.remove("hidden");

      bar.querySelectorAll("[data-adv-action]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this.triggerAction(btn.dataset.advAction);
        });
      });
    }

    /**
     * Klaviatura boshqaruvi: modal ochiq bo'lsa faqat shu modalning tugmalari ishlaydi
     */
    handleKeyDown(e) {
      if (!this.active) return false;
      if (!e || typeof e.key !== "string") return false;

      const key = e.key.toLowerCase();

      if (this.uiMode !== "none") {
        if (e.key === "Escape") {
          e.preventDefault();
          this._closeModal();
        }
        return true; // Boshqa o'yin tugmalarini bloklaydi
      }

      const ctx = this.nearbyContext;
      if (!ctx) return false;

      if (ctx.type === "shelf" && key === "o") {
        e.preventDefault();
        this.triggerAction("open_shelf");
        return true;
      }

      if (ctx.type === "shelf" && key === "q") {
        e.preventDefault();
        this.triggerAction("return_held");
        return true;
      }

      if (ctx.type === "trash" && key === "u") {
        e.preventDefault();
        this.triggerAction("trash_item");
        return true;
      }

      if (ctx.type === "scale" && key === "t") {
        e.preventDefault();
        if (!this.heldItem) {
          return true; // Qo'li bo'sh bo'lsa T hech narsa bajarmaydi
        }
        this.triggerAction("open_scale");
        return true;
      }

      if (ctx.type === "water" && key === "e") {
        e.preventDefault();
        this.triggerAction("dissolve");
        return true;
      }

      if (ctx.type === "exit_door" && key === "e") {
        e.preventDefault();
        this.triggerAction("next_room");
        return true;
      }

      return false;
    }

    _openShelfModal() {
      const modal = document.getElementById("okj-adv-modal");
      const card = document.getElementById("okj-adv-modal-card");
      if (!modal || !card) return;

      this.uiMode = "shelf";
      this._syncActionBar();
      const ids = this.currentRoom?.config?.shelfSubstanceIds || ["NaCl", "AgNO3", "KBr", "NaNO3"];
      const rowsHtml = ids
        .map((id) => {
          const sub = window.OKJAdventureData.getSubstance(id);
          if (!sub) return "";
          const mStr = sub.molarMass.toFixed(2).replace(".", ",");
          return `
            <button type="button" class="okj-option-btn" data-pick-sub="${sub.id}">
              <strong>${sub.formula}</strong> — ${sub.name} (${mStr} g/mol)
            </button>
          `;
        })
        .join("");

      card.innerHTML = `
        <div class="okj-modal-header">
          <h3>Reagentlar javoni</h3>
          <button type="button" class="okj-btn" id="okj-adv-modal-close">✕</button>
        </div>
        <p>${
          this.heldItem
            ? `Qo‘lingiz band (${this.heldItem.formula}). Avval qo‘lingizdagi moddani qaytaring yoki uloqtiring.`
            : "Kerakli moddani tanlang (bir vaqtda faqat bitta buyum ushlash mumkin):"
        }</p>
        <div>${rowsHtml}</div>
      `;

      modal.classList.remove("hidden");

      card.querySelector("#okj-adv-modal-close")?.addEventListener("click", () => this._closeModal());
      card.querySelectorAll("[data-pick-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (this.heldItem) {
            this.showToast("Qo‘lingiz band! Avval moddani joyiga qo‘ying yoki uloqtiring.");
            return;
          }
          const sub = window.OKJAdventureData.getSubstance(btn.dataset.pickSub);
          if (!sub) return;
          this.heldItem = {
            substanceId: sub.id,
            formula: sub.formula,
            name: sub.name,
            molarMass: sub.molarMass,
            weighedMassG: null
          };
          this._syncHeldUI();
          this._closeModal();
          this.showToast(`${sub.formula} idishi qo‘lingizga olindi.`);
        });
      });
    }

    _openScaleModal() {
      const modal = document.getElementById("okj-adv-modal");
      const card = document.getElementById("okj-adv-modal-card");
      if (!modal || !card || !this.heldItem) return;

      this.uiMode = "scale";
      this._syncActionBar();
      const currentVal = typeof this.heldItem.weighedMassG === "number" ? String(this.heldItem.weighedMassG) : "";

      card.innerHTML = `
        <div class="okj-modal-header">
          <h3>Tahliliy tarozi — ${this.heldItem.formula}</h3>
          <button type="button" class="okj-btn" id="okj-adv-modal-close">✕</button>
        </div>
        <p>Modda: <strong>${this.heldItem.name} (${this.heldItem.formula})</strong></p>
        <label for="okj-scale-mass-input" style="display:block;margin:10px 0 6px;font-weight:700;">
          Massani kiriting (g):
        </label>
        <input id="okj-scale-mass-input" type="number" step="0.001" min="0" value="${currentVal}"
          placeholder="Masalan: 1.500"
          style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border,#cbd5e1);font-size:1rem;" />
        <div style="margin-top:16px;display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" class="okj-btn primary" id="okj-scale-take-btn">Ushbu massadagi moddani olish</button>
        </div>
      `;

      modal.classList.remove("hidden");
      const inputEl = card.querySelector("#okj-scale-mass-input");
      inputEl?.focus();

      card.querySelector("#okj-adv-modal-close")?.addEventListener("click", () => this._closeModal());
      card.querySelector("#okj-scale-take-btn")?.addEventListener("click", () => {
        const raw = String(inputEl?.value || "").replace(",", ".").trim();
        const mass = Number(raw);
        if (!Number.isFinite(mass) || mass <= 0) {
          this.showToast("To‘g‘ri massa qiymatini kiriting.");
          return;
        }
        this.heldItem.weighedMassG = Number(mass.toFixed(4));
        this._syncHeldUI();
        this._closeModal();
        this.showToast(`${this.heldItem.formula} — ${this.heldItem.weighedMassG.toFixed(3).replace(".", ",")} g tortib olindi.`);
      });
    }

    _openUnavailableModal(messageText) {
      const modal = document.getElementById("okj-adv-modal");
      const card = document.getElementById("okj-adv-modal-card");
      if (!modal || !card) return;

      this.uiMode = "unavailable";
      this._syncActionBar();
      card.innerHTML = `
        <div class="okj-modal-header">
          <h3>Kimyoviy Sarguzasht</h3>
        </div>
        <p style="font-size:1.05rem;font-weight:700;margin:12px 0 20px;">${messageText}</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <button type="button" class="okj-btn primary" id="okj-unavail-main-btn">Asosiy maydonga qaytish</button>
          <button type="button" class="okj-btn danger" id="okj-unavail-exit-btn">Chiqish</button>
        </div>
      `;

      modal.classList.remove("hidden");

      card.querySelector("#okj-unavail-main-btn")?.addEventListener("click", () => {
        this._closeModal();
        this.returnToMainWorld();
      });
      card.querySelector("#okj-unavail-exit-btn")?.addEventListener("click", () => {
        this._closeModal();
        this.exitToSite();
      });
    }

    _closeModal() {
      this.uiMode = "none";
      const modal = document.getElementById("okj-adv-modal");
      if (modal) modal.classList.add("hidden");
      this._syncActionBar();
    }

    getPromptInfo() {
      if (!this.active || this.uiMode !== "none" || !this.nearbyContext) return null;

      const t = this.nearbyContext.type;
      if (t === "shelf") {
        return this.heldItem
          ? `O — Ochish · Q — Qaytarish (${this.heldItem.formula})`
          : "O — Ochish";
      }
      if (t === "trash") {
        return this.heldItem ? "U — Uloqtirish" : "Chiqindi chelagi (qo‘l bo‘sh)";
      }
      if (t === "scale") {
        return this.heldItem ? "T — Tarozi" : null;
      }
      if (t === "water") {
        return "E — Eritish";
      }
      if (t === "exit_door") {
        return "E — Keyingi tajribaxonaga o‘tish";
      }
      return null;
    }

    update(dt, moveVec, camYaw, running, camPitch, camDistance) {
      if (!this.active || !this.currentRoom) return;

      const modalOpen = this.isModalOpen();
      const effectiveMove = modalOpen ? { x: 0, z: 0 } : moveVec;
      const effectiveRun = !modalOpen && running;

      this.character.update(
        dt,
        effectiveMove,
        camYaw,
        effectiveRun,
        (nx, nz, r) => this.currentRoom.resolveCollision(nx, nz, r)
      );

      this.nearbyContext = this.currentRoom.update(dt, this.character.root.position);
      this._syncActionBar();
      this.currentRoom.updateCamera(dt, this.character.root.position, camYaw, camPitch, camDistance);
    }

    returnToMainWorld() {
      this.active = false;
      this.heldItem = null;
      this._syncHeldUI();
      this._setTimerUI(null);
      this._syncActionBar();
      this._closeModal();

      if (this.currentRoom) {
        this.currentRoom.dispose();
        this.currentRoom = null;
      }

      document.getElementById("okj-adv-hud")?.classList.add("hidden");
      document.getElementById("okj-adv-toast")?.classList.add("hidden");

      if (this.mainWorld?.worldGroup) {
        this.mainWorld.worldGroup.visible = true;
      }

      if (this.character) {
        this.character.root.position.set(0, 0, 6);
        this.character.root.rotation.y = 0;
      }

      if (typeof this.onReturnToMainWorld === "function") {
        this.onReturnToMainWorld();
      }
    }

    exitToSite() {
      this.returnToMainWorld();
      if (typeof this.onExitGame === "function") {
        this.onExitGame();
      }
    }
  }

  return {
    AdventureController
  };
})();
