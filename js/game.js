"use strict";

/* ============================================================
   O‘KJ — js/game.js
   Asosiy 3D o‘yin boshqaruvchisi, Fullscreen, Avatar tanlash,
   Multiplayer, boshqaruv va holatni saqlash
   ============================================================ */

window.OKJGame = (function () {
  const STATE_STORAGE_KEY = "okj_3d_game_state_v1";

  let isOpened = false;
  let isInitialized = false;
  let rafId = null;
  let lastFrameTime = 0;

  let scene = null;
  let camera = null;
  let renderer = null;
  let world = null;
  let character = null;
  let avatarModal = null;
  let multiplayer = null;
  let questionsManager = null;
  let reportDashboard = null;
  let adventureController = null;

  let score = 0;
  let nearbyHouse = null;
  let activeHouseId = null;

  // Kamera burchaklari (yaw: gorizontal, pitch: vertikal)
  let camYaw = 0;
  let camPitch = 0.38;
  const camDistance = 8.5;

  // Klaviatura va mobil boshqaruv holati
  const keysDown = new Set();
  const joystickVec = { x: 0, z: 0 };
  let mobileRunActive = false;
  let isDraggingPointer = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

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

  function saveLocalGameState() {
    if (!character) return;
    try {
      const payload = {
        score,
        x: Number(character.root.position.x.toFixed(2)),
        y: Number(character.root.position.y.toFixed(2)),
        z: Number(character.root.position.z.toFixed(2)),
        rotY: Number(character.root.rotation.y.toFixed(2)),
        camYaw: Number(camYaw.toFixed(2)),
        camPitch: Number(camPitch.toFixed(2))
      };
      localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(payload));
    } catch (_e) {}
  }

  function restoreLocalGameState() {
    try {
      const raw = localStorage.getItem(STATE_STORAGE_KEY);
      if (!raw) return;
      const st = JSON.parse(raw);
      if (typeof st.score === "number") score = st.score;
      if (character && typeof st.x === "number" && typeof st.z === "number") {
        const safe = world ? world.resolveCharacterCollision(st.x, st.z, character.radius) : { x: st.x, z: st.z };
        character.root.position.set(safe.x, 0, safe.z);
        if (typeof st.rotY === "number") character.root.rotation.y = st.rotY;
      }
      if (typeof st.camYaw === "number") camYaw = st.camYaw;
      if (typeof st.camPitch === "number") camPitch = Math.max(0.12, Math.min(1.1, st.camPitch));
    } catch (_e) {}
  }

  function updateScoreUI() {
    const scoreEl = document.getElementById("okj-game-score");
    if (scoreEl) scoreEl.textContent = String(score);
  }

  function updateAvatarBadgeUI() {
    const btn = document.getElementById("okj-avatar-btn");
    if (!btn || !character || !window.OKJCharacter?.AVATAR_PRESETS) return;
    const preset = window.OKJCharacter.AVATAR_PRESETS.find((a) => a.id === character.currentAvatarId);
    if (preset) {
      btn.textContent = `Avatar: ${preset.name}`;
    }
  }

  function isDaytimeInTashkent() {
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tashkent",
        hour: "2-digit",
        hourCycle: "h23"
      }).formatToParts(new Date());
      const hr = Number(parts.find((p) => p.type === "hour")?.value || 12);
      return hr >= 7 && hr < 18;
    } catch (_e) {
      return true;
    }
  }

  function _ensureGameDOM() {
    const section = document.getElementById("oyin");
    if (!section) return null;

    let root = section.querySelector(".okj-game-root");
    if (!root) {
      section.innerHTML = `
        <div class="okj-game-root" id="okj-game-root">
          <div id="okj-3d-container"></div>

          <div id="okj-game-loader" class="okj-loader">
            <div class="okj-spinner"></div>
            <div>3D Kimyo olami tayyorlanmoqda...</div>
          </div>

          <div class="okj-hud-top">
            <div class="okj-hud-group">
              <div class="okj-hud-pill">
                <span>Baho:</span>
                <strong id="okj-game-score">0</strong>
              </div>
              <div class="okj-hud-pill" id="okj-world-mode">
                <span>Muhit:</span>
                <strong id="okj-time-label">Kunduz</strong>
              </div>
              <button type="button" id="okj-avatar-btn" class="okj-hud-pill" style="cursor:pointer;">
                Avatar
              </button>
            </div>

            <button type="button" id="okj-exit-game-btn" class="okj-exit-btn">
              ✕ Chiqish
            </button>
          </div>

          <div id="okj-interact-prompt" class="okj-interact-prompt">
            <span class="okj-key-badge">E</span>
            <span id="okj-interact-text">Kirish</span>
          </div>

          <div class="okj-controls-hint">
            W/A/S/D — Yurish · Shift — Yugurish · Space — Sakrash · Sichqoncha — Kamera · E — Eshikka kirish
          </div>

          <div class="okj-mobile-controls" id="okj-mobile-controls">
            <div class="okj-joystick" id="okj-joystick">
              <div class="okj-joystick-knob" id="okj-joystick-knob"></div>
            </div>

            <div class="okj-action-pad">
              <button type="button" class="okj-action-btn" id="okj-mob-jump">SAKRASH</button>
              <button type="button" class="okj-action-btn" id="okj-mob-run">YUGURISH</button>
              <button type="button" class="okj-action-btn okj-btn-enter" id="okj-mob-enter">E — KIRISH</button>
            </div>
          </div>

          <div id="okj-question-overlay" class="okj-modal-overlay hidden" role="dialog" aria-modal="true">
            <div id="okj-question-card" class="okj-modal-card"></div>
          </div>
        </div>
      `;
      root = section.querySelector(".okj-game-root");
    }

    return { section, root };
  }

  function _initThreeScene(containerEl) {
    const sb = getSupabaseClient();

    if (typeof THREE === "undefined") {
      containerEl.innerHTML = `<div style="padding:24px;color:#fff;">Three.js kutubxonasi yuklanmadi.</div>`;
      return false;
    }

    scene = new THREE.Scene();

    const width = containerEl.clientWidth || window.innerWidth;
    const height = containerEl.clientHeight || window.innerHeight;

    camera = new THREE.PerspectiveCamera(55, width / Math.max(1, height), 0.1, 240);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    containerEl.innerHTML = "";
    containerEl.appendChild(renderer.domElement);

    world = new window.OKJWorld.ChemistryWorld(scene, camera);
    character = new window.OKJCharacter.ChemistryCharacter(scene);
    updateAvatarBadgeUI();

    if (window.OKJMultiplayer?.MultiplayerManager && sb) {
      multiplayer = new window.OKJMultiplayer.MultiplayerManager({
        scene,
        character,
        sb
      });
    }

    if (window.OKJCharacter?.AvatarSelectorModal) {
      avatarModal = new window.OKJCharacter.AvatarSelectorModal({
        character,
        onConfirm: () => {
          updateAvatarBadgeUI();
          multiplayer?.onLocalAvatarChanged();
        }
      });
    }

    if (window.OKJAdventureController?.AdventureController) {
      adventureController = new window.OKJAdventureController.AdventureController({
        scene,
        camera,
        character,
        mainWorld: world,
        sb,
        onReturnToMainWorld: () => {
          const promptEl = document.getElementById("okj-interact-prompt");
          if (promptEl) promptEl.classList.remove("visible");
        },
        onExitGame: exitGame,
        onAwardScore: addScore
      });
    }

    const isDay = isDaytimeInTashkent();
    world.applyTimeOfDay(isDay);
    const timeLabel = document.getElementById("okj-time-label");
    if (timeLabel) timeLabel.textContent = isDay ? "Kunduz" : "Tun";

    restoreLocalGameState();
    updateScoreUI();

    questionsManager = new window.OKJQuestions.QuestionSessionManager({
      sb,
      overlayEl: document.getElementById("okj-question-overlay"),
      cardEl: document.getElementById("okj-question-card"),
      onScoreUpdated: (delta) => {
        score += Number(delta) || 0;
        updateScoreUI();
        saveLocalGameState();
        if (reportDashboard) reportDashboard.refresh();
      },
      onClose: (houseId) => {
        if (houseId && world) {
          world.setDoorOpen(houseId, false);
        }
        activeHouseId = null;
      }
    });

    const loader = document.getElementById("okj-game-loader");
    if (loader) {
      setTimeout(() => loader.classList.add("hidden"), 250);
    }

    return true;
  }

  function _bindInputEvents(containerEl) {
    document.getElementById("okj-exit-game-btn")?.addEventListener("click", exitGame);

    document.getElementById("okj-avatar-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      keysDown.clear();
      joystickVec.x = 0;
      joystickVec.z = 0;
      avatarModal?.open();
    });

    window.addEventListener("keydown", (e) => {
      if (!isOpened) return;
      const avOverlay = document.getElementById("okj-avatar-selector-overlay");
      if (avOverlay && !avOverlay.classList.contains("hidden")) {
        if (e.key === "Escape") avatarModal?.close();
        return;
      }
      if (adventureController?.active) {
        const handled = adventureController.handleKeyDown(e);
        if (handled) return;
      }
      const overlay = document.getElementById("okj-question-overlay");
      const modalOpen = overlay && !overlay.classList.contains("hidden");
      if (modalOpen) {
        if (e.key === "Escape") questionsManager?.close();
        return;
      }

      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift"].includes(k)) {
        e.preventDefault();
      }
      keysDown.add(k);

      if (e.code === "Space") {
        character?.triggerJump();
        multiplayer?.broadcastNow(true);
      } else if (k === "e") {
        interactWithNearbyHouse();
      }
    });

    window.addEventListener("keyup", (e) => {
      keysDown.delete(e.key.toLowerCase());
    });

    window.addEventListener("blur", () => {
      keysDown.clear();
      joystickVec.x = 0;
      joystickVec.z = 0;
    });

    // Sichqoncha yoki barmoq bilan kamerani aylantirish
    containerEl.addEventListener("pointerdown", (e) => {
      isDraggingPointer = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    });

    window.addEventListener("pointermove", (e) => {
      if (!isOpened || !isDraggingPointer) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      camYaw -= dx * 0.0065;
      camPitch = Math.max(0.14, Math.min(1.12, camPitch + dy * 0.0055));
    });

    window.addEventListener("pointerup", () => {
      isDraggingPointer = false;
    });

    // Mobil virtual joystick
    const joystick = document.getElementById("okj-joystick");
    const knob = document.getElementById("okj-joystick-knob");
    if (joystick && knob) {
      let joyActive = false;
      const maxRadius = 38;

      const handleJoyMove = (clientX, clientY) => {
        const rect = joystick.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxRadius) {
          dx = (dx / dist) * maxRadius;
          dy = (dy / dist) * maxRadius;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        joystickVec.x = dx / maxRadius;
        joystickVec.z = dy / maxRadius;
      };

      const resetJoy = () => {
        joyActive = false;
        knob.style.transform = "translate(0px, 0px)";
        joystickVec.x = 0;
        joystickVec.z = 0;
      };

      joystick.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        joyActive = true;
        handleJoyMove(e.clientX, e.clientY);
      });

      joystick.addEventListener("pointermove", (e) => {
        if (!joyActive) return;
        e.stopPropagation();
        handleJoyMove(e.clientX, e.clientY);
      });

      joystick.addEventListener("pointerup", resetJoy);
      joystick.addEventListener("pointercancel", resetJoy);
    }

    // Mobil tugmalar
    document.getElementById("okj-mob-jump")?.addEventListener("click", (e) => {
      e.stopPropagation();
      character?.triggerJump();
      multiplayer?.broadcastNow(true);
    });

    const runBtn = document.getElementById("okj-mob-run");
    runBtn?.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      mobileRunActive = true;
      runBtn.classList.add("active");
    });
    const releaseRun = () => {
      mobileRunActive = false;
      runBtn?.classList.remove("active");
    };
    runBtn?.addEventListener("pointerup", releaseRun);
    runBtn?.addEventListener("pointercancel", releaseRun);
    runBtn?.addEventListener("pointerleave", releaseRun);

    document.getElementById("okj-mob-enter")?.addEventListener("click", (e) => {
      e.stopPropagation();
      interactWithNearbyHouse();
    });

    window.addEventListener("resize", handleResize);
    document.addEventListener("fullscreenchange", handleResize);
  }

  function handleResize() {
    if (!isOpened || !renderer || !camera) return;
    const container = document.getElementById("okj-3d-container");
    if (!container) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function interactWithNearbyHouse() {
    if (!character || !world) return;
    const targetHouse = world.findNearbyHouse(character.root.position, 4.5);
    if (!targetHouse) return;

    character.triggerInteract();
    multiplayer?.broadcastNow(true);
    activeHouseId = targetHouse.id;
    world.setDoorOpen(targetHouse.id, true);

    if (targetHouse.id === "adventure" && adventureController) {
      setTimeout(() => {
        adventureController.open();
      }, 240);
      return;
    }

    if (questionsManager) {
      setTimeout(() => {
        questionsManager.openHouse(targetHouse.id);
      }, 240);
    }
  }

  function _getCombinedMoveInput() {
    let x = joystickVec.x;
    let z = joystickVec.z;

    if (keysDown.has("a") || keysDown.has("arrowleft")) x -= 1;
    if (keysDown.has("d") || keysDown.has("arrowright")) x += 1;
    if (keysDown.has("w") || keysDown.has("arrowup")) z -= 1;
    if (keysDown.has("s") || keysDown.has("arrowdown")) z += 1;

    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  function _startLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    lastFrameTime = performance.now();

    const loop = (now) => {
      if (!isOpened) return;
      rafId = requestAnimationFrame(loop);

      const dt = (now - lastFrameTime) / 1000;
      lastFrameTime = now;

      const overlay = document.getElementById("okj-question-overlay");
      const avOverlay = document.getElementById("okj-avatar-selector-overlay");
      const modalOpen =
        (overlay && !overlay.classList.contains("hidden")) ||
        (avOverlay && !avOverlay.classList.contains("hidden"));

      const moveVec = modalOpen ? { x: 0, z: 0 } : _getCombinedMoveInput();
      const running = !modalOpen && (keysDown.has("shift") || mobileRunActive);

      if (character && world) {
        const promptEl = document.getElementById("okj-interact-prompt");
        const promptText = document.getElementById("okj-interact-text");

        if (adventureController?.active) {
          adventureController.update(dt, moveVec, camYaw, running, camPitch, camDistance);
          const advPrompt = adventureController.getPromptInfo();
          if (promptEl && promptText) {
            if (advPrompt) {
              promptText.textContent = advPrompt;
              promptEl.classList.add("visible");
            } else {
              promptEl.classList.remove("visible");
            }
          }
        } else {
          character.update(
            dt,
            moveVec,
            camYaw,
            running,
            (nx, nz, r) => world.resolveCharacterCollision(nx, nz, r)
          );
          world.update(dt);
          world.updateCamera(dt, character.root.position, camYaw, camPitch, camDistance);
          multiplayer?.update(dt);

          nearbyHouse = world.findNearbyHouse(character.root.position, 4.5);
          if (promptEl && promptText) {
            if (nearbyHouse && !modalOpen) {
              promptText.textContent = `${nearbyHouse.title} — Kirish`;
              promptEl.classList.add("visible");
            } else {
              promptEl.classList.remove("visible");
            }
          }
        }
      }

      if (renderer && scene && camera) {
        renderer.render(scene, camera);
      }
    };

    rafId = requestAnimationFrame(loop);
  }

  async function open() {
    const dom = _ensureGameDOM();
    if (!dom) return;

    const { section } = dom;
    section.classList.remove("hidden");
    section.classList.add("game-fullscreen");
    document.body.classList.add("okj-in-game");
    isOpened = true;

    const containerEl = document.getElementById("okj-3d-container");

    if (!isInitialized) {
      const ok = _initThreeScene(containerEl);
      if (ok) {
        _bindInputEvents(containerEl);
        isInitialized = true;
      }
    } else {
      restoreLocalGameState();
      updateScoreUI();
      updateAvatarBadgeUI();
      const loader = document.getElementById("okj-game-loader");
      if (loader) loader.classList.add("hidden");
    }

    await multiplayer?.connect();
    handleResize();
    _startLoop();
  }

  async function exitGame() {
    isOpened = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    multiplayer?.disconnect();
    questionsManager?.close();
    avatarModal?.close();
    saveLocalGameState();

    const section = document.getElementById("oyin");
    if (section) {
      section.classList.remove("game-fullscreen");
      section.classList.add("hidden");
    }
    document.body.classList.remove("okj-in-game");

    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen().catch(() => {});
      }
    } catch (_fsErr) {}

    if (location.hash === "#oyin") {
      location.hash = "#bosh-sahifa";
    } else if (typeof window.showPage === "function") {
      window.showPage("bosh-sahifa");
    }
  }

  async function recordAttemptInSupabase(points, meta = {}) {
    try {
      const sb = getSupabaseClient();
      if (!sb) {
        console.warn("Supabase client topilmadi");
        return;
      }

      const { data: sessRes, error: sessErr } = await sb.auth.getSession();
      if (sessErr) {
        console.warn("getSession xatosi:", sessErr.message);
      }

      let user = sessRes?.session?.user || null;
      if (!user) {
        const { data: userRes, error: authErr } = await sb.auth.getUser();
        if (authErr) {
          console.warn("getUser xatosi:", authErr.message);
        }
        user = userRes?.user || null;
      }
      if (!user) {
        console.warn("Foydalanuvchi aniqlanmadi (user null) — game_attempts yozilmadi");
        return;
      }

      const payload = {
        user_id: user.id,
        house_type: meta.houseType || "adventure",
        topic: meta.topic || "1-tajribaxona: NaCl eritmasi",
        difficulty: Number.isFinite(Number(meta.difficulty)) ? Number(meta.difficulty) : 2,
        is_correct: true,
        score_earned: points,
        max_score: meta.maxScore || points,
        time_spent_sec: Number(meta.timeSpentSec) || 0
      };

      const { data, error } = await sb.from("game_attempts").insert(payload).select();
      if (error) {
        console.warn("game_attempts yozishda xato:", error.message, error.details, error.hint);
      } else {
        console.log("game_attempts yozildi:", data);
      }
    } catch (err) {
      console.warn("game_attempts yozishda kutilmagan xato:", err);
    }
  }

  function addScore(delta, meta = {}) {
    const num = Number(delta) || 0;
    if (num === 0) return;

    score += num;
    updateScoreUI();
    saveLocalGameState();

    recordAttemptInSupabase(num, meta).then(() => {
      if (reportDashboard) reportDashboard.refresh();
    });
  }

  function loadAccountDashboard() {
    const dashContainer = document.getElementById("okj-game-dashboard");
    if (!dashContainer || !window.OKJReport) return;

    if (!reportDashboard) {
      reportDashboard = new window.OKJReport.GameReportDashboard({
        sb: getSupabaseClient(),
        containerEl: dashContainer
      });
    }
    reportDashboard.refresh();
  }

  return {
    open,
    exitGame,
    addScore,
    loadAccountDashboard
  };
})();
