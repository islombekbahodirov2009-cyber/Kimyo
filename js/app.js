
"use strict";

/* ============================================================
   OʻKJ — app.js
   Navigatsiya, Supabase, hisoblagichlar va 3D kimyo olami.
   ============================================================ */


/* ===================== SUPABASE ===================== */

const SUPABASE_URL = "https://pepjxxaqptamrznyrpzv.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_8imQOI51iY2Arlhe61shhQ_5OTsBs6m";

const sb = window.supabase
  ? window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    )
  : null;


/* ===================== GLOBAL HOLAT ===================== */

let CUR = null;
let CALC = null;
let CURRENT_USER = null;

const HIST_KEY = "okj_calc_history";
const THEME_KEY = "kimyo_tema";


/* ===================== YORDAMCHI FUNKSIYALAR ===================== */

function setMessage(id, message, isError = true) {
  const el = $(id);
  if (!el) return;

  el.textContent = message;
  el.style.color = isError ? "var(--danger)" : "var(--primary)";
}

function closeMenu() {
  const menu = $("menu");
  if (menu) menu.open = false;
}

function setAuthTab(tab) {
  const login = $("login-form");
  const signup = $("signup-form");

  if (!login || !signup) return;

  const isLogin = tab === "login";

  login.classList.toggle("hidden", !isLogin);
  signup.classList.toggle("hidden", isLogin);

  document.querySelectorAll("[data-auth-tab]").forEach(button => {
    const active = button.dataset.authTab === tab;

    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  setMessage("auth-message", "");
}


/* ===================== MAVZU ===================== */

function initTheme() {
  let theme = "auto";

  try {
    theme = localStorage.getItem(THEME_KEY) || "auto";
  } catch (e) {}

  applyTheme(theme);
}

function applyTheme(theme) {
  const root = document.documentElement;

  if (theme === "light" || theme === "dark") {
    root.setAttribute("data-theme", theme);
  } else {
    root.removeAttribute("data-theme");
    theme = "auto";
  }

  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {}

  const button = $("theme-toggle");

  if (button) {
    const labels = {
      auto: "Mavzu: Avto",
      light: "Mavzu: Kun",
      dark: "Mavzu: Tun"
    };

    button.textContent = labels[theme];
  }
}

function toggleTheme() {
  const current =
    document.documentElement.getAttribute("data-theme") || "auto";

  const next = {
    auto: "light",
    light: "dark",
    dark: "auto"
  };

  applyTheme(next[current] || "auto");
}


/* ===================== SAHIFALAR NAVIGATSIYASI ===================== */

function showPage(id) {
  const pages = document.querySelectorAll(".page");
  const target = $(id);

  if (!target || !target.classList.contains("page")) {
    id = "bosh-sahifa";
  }

  pages.forEach(page => {
    page.classList.toggle("hidden", page.id !== id);
  });

  closeMenu();

  if (id === "hisob") {
    updateProfile();
  }

  if (id === "oyin") {
    initGame();
  }
}

function onHash() {
  const id = decodeURIComponent(
    location.hash.replace(/^#/, "")
  );

  showPage(id || "bosh-sahifa");
}

function initNavigation() {
  window.addEventListener("hashchange", onHash);

  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;

    const id = link.getAttribute("href").slice(1);
    if (!id) return;

    const page = $(id);

    if (page && page.classList.contains("page")) {
      showPage(id);
    }
  });

  onHash();
}


/* ===================== HISOB-KITOBLAR TARIXI ===================== */

function loadHist() {
  try {
    const raw = localStorage.getItem(HIST_KEY);
    const data = raw ? JSON.parse(raw) : [];

    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

function saveHist() {
  if (!CUR) return;

  const history = loadHist();

  history.unshift({
    t: new Date().toLocaleString("uz-UZ"),
    x: CUR.text || ""
  });

  try {
    localStorage.setItem(
      HIST_KEY,
      JSON.stringify(history.slice(0, 50))
    );
  } catch (e) {
    alert("Hisobni saqlash imkoni boʻlmadi.");
  }
}

function clearHist() {
  if (!confirm("Barcha saqlangan hisoblar oʻchirilsinmi?")) {
    return;
  }

  try {
    localStorage.removeItem(HIST_KEY);
  } catch (e) {}

  renderCalc("hist");
}


/* ===================== HISOBLAGICHLAR ===================== */

function renderCalc(name) {
  const root = $("calc-root");

  if (!root) return;

  const view = VIEWS[name];

  if (!view) return;

  CALC = name;
  CUR = null;

  root.innerHTML = view.render();

  if (typeof view.init === "function") {
    view.init();
  }

  root.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function runCalc() {
  if (!CALC || !VIEWS[CALC]) return;

  const view = VIEWS[CALC];

  if (typeof view.run === "function") {
    view.run();
  }
}

function initCalculators() {
  document.addEventListener("click", event => {
    const calcButton = event.target.closest("[data-calc]");

    if (calcButton) {
      renderCalc(calcButton.dataset.calc);
      return;
    }

    const actionButton = event.target.closest("[data-action]");

    if (!actionButton) return;

    const action = actionButton.dataset.action;

    if (action === "menu") {
      location.hash = "hisob-kitoblar";
      return;
    }

    if (action === "copy") {
      if (!CUR || !CUR.text) return;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(CUR.text)
          .then(() => {
            actionButton.textContent = "Nusxalandi";
          })
          .catch(() => {
            alert("Nusxalash amalga oshmadi.");
          });
      } else {
        alert("Brauzer nusxalashni qoʻllab-quvvatlamaydi.");
      }

      return;
    }

    if (action === "save") {
      saveHist();
      actionButton.textContent = "Saqlandi";
      return;
    }

    if (action === "recalc") {
      runCalc();
      return;
    }

    if (action === "hist-clear") {
      clearHist();
    }
  });

  document.addEventListener("submit", event => {
    if (event.target.id !== "calc-form") return;

    event.preventDefault();
    runCalc();
  });

  document.addEventListener("change", event => {
    if (!CALC || !VIEWS[CALC]) return;

    const view = VIEWS[CALC];

    if (typeof view.change === "function") {
      view.change(event);
    }
  });

  document.addEventListener("input", event => {
    if (!CALC || !VIEWS[CALC]) return;

    const view = VIEWS[CALC];

    if (typeof view.input === "function") {
      view.input(event);
    }
  });
}


/* ============================================================
   3D KIMYO OLAMI — O'YIN TIZIMI
   Supabase: questions, question_options,
             question_answer_keys, experiments
   ============================================================ */

let gameScene = null;
let gameCamera = null;
let gameRenderer = null;
let gameAnimationId = null;
let gameResizeObserver = null;
let gameInitialized = false;

let gameSun = null;
let gameSunLight = null;
let gameHemisphere = null;
let gamePlayer = null;

let gameHouses = [];
let currentHouse = null;
let gameScore = 0;
let gameQuestions = [];
let gameUsedQuestions = new Set();
let gameMoveKeys = new Set();
let gameControlsInitialized = false;
let gameLoading = false;

const GAME_HOUSES = {
  problems: {
    name: "Masalalar uyi",
    x: -17,
    z: -13
  },
  theory: {
    name: "Nazariya uyi",
    x: 17,
    z: -13
  },
  reactions: {
    name: "Reaksiyalar uyi",
    x: -17,
    z: 13
  },
  experiments: {
    name: "Tajribaxona",
    x: 17,
    z: 13
  }
};


/* ===================== 3D YORDAMCHI FUNKSIYALAR ===================== */

function createGameLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;

  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "rgba(12, 35, 28, 0.85)";
  ctx.beginPath();
  ctx.roundRect(12, 12, 488, 104, 24);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 38px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 64, 450);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: true
    })
  );

  sprite.scale.set(7, 1.75, 1);
  return sprite;
}


/* ===================== YER VA YO'LAKLAR ===================== */

function createGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({
      color: 0x78ad63,
      roughness: 1
    })
  );

  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;

  gameScene.add(ground);
}

function createPathSegment(x1, z1, x2, z2, width = 3.2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.sqrt(dx * dx + dz * dz);

  const path = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.12, length),
    new THREE.MeshStandardMaterial({
      color: 0xd6c6a2,
      roughness: 1
    })
  );

  path.position.set(
    (x1 + x2) / 2,
    0.02,
    (z1 + z2) / 2
  );

  path.rotation.y = Math.atan2(dx, dz);
  path.receiveShadow = true;

  gameScene.add(path);
}

function createPaths() {
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(7, 48),
    new THREE.MeshStandardMaterial({
      color: 0xd6c6a2,
      roughness: 1
    })
  );

  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.035;
  plaza.receiveShadow = true;

  gameScene.add(plaza);

  createPathSegment(0, 0, -17, -13);
  createPathSegment(0, 0, 17, -13);
  createPathSegment(0, 0, -17, 13);
  createPathSegment(0, 0, 17, 13);
}


/* ===================== DARAXTLAR ===================== */

function createTree(x, z, scale = 1) {
  const tree = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.25 * scale,
      0.38 * scale,
      2.2 * scale,
      7
    ),
    new THREE.MeshStandardMaterial({
      color: 0x795033
    })
  );

  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  const colors = [0x39834b, 0x4d9955, 0x2e7544];

  for (let i = 0; i < 3; i++) {
    const leaves = new THREE.Mesh(
      new THREE.IcosahedronGeometry(
        (1.45 - i * 0.15) * scale,
        1
      ),
      new THREE.MeshStandardMaterial({
        color: colors[i],
        roughness: 1
      })
    );

    leaves.position.y = (2.6 + i * 0.85) * scale;
    leaves.position.x = (i % 2 ? 0.2 : -0.15) * scale;
    leaves.castShadow = true;

    tree.add(leaves);
  }

  tree.position.set(x, 0, z);
  gameScene.add(tree);
}

function createTrees() {
  const positions = [
    [-31, -28, 1.2], [-24, -34, 0.9],
    [-37, -12, 1], [-31, 27, 1.1],
    [-24, 35, 0.9], [-38, 14, 1],
    [31, -28, 1.1], [25, -35, 1],
    [38, -12, 0.9], [31, 28, 1],
    [25, 35, 1.1], [38, 14, 0.9],
    [-10, -39, 1], [10, -40, 1.1],
    [-10, 40, 0.9], [10, 39, 1]
  ];

  positions.forEach(([x, z, scale]) => {
    createTree(x, z, scale);
  });
}


/* ===================== BINOLAR ===================== */

function createHouse(config) {
  const group = new THREE.Group();

  const wallMaterial = new THREE.MeshStandardMaterial({
    color: config.color,
    roughness: 0.85
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(9, 5.2, 7),
    wallMaterial
  );

  body.position.y = 2.6;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(6.9, 3.8, 4),
    new THREE.MeshStandardMaterial({
      color: config.roof,
      roughness: 0.9
    })
  );

  roof.position.y = 7.1;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 2.65, 0.16),
    new THREE.MeshStandardMaterial({
      color: 0x563b29
    })
  );

  door.position.set(0, 1.325, 3.58);
  group.add(door);

  const windowMaterial = new THREE.MeshStandardMaterial({
    color: 0x9dd9e9,
    roughness: 0.25,
    metalness: 0.1
  });

  [-2.8, 2.8].forEach(x => {
    const windowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 1.45, 0.18),
      windowMaterial
    );

    windowMesh.position.set(x, 3.1, 3.59);
    group.add(windowMesh);
  });

  const label = createGameLabel(config.name);
  label.position.set(0, 9.5, 0);
  group.add(label);

  group.position.set(config.x, 0, config.z);

  group.rotation.y = Math.atan2(
    -config.x,
    -config.z
  );

  gameScene.add(group);

  gameHouses.push({
    id: config.id,
    name: config.name,
    x: config.x,
    z: config.z,
    object: group
  });
}

function createHouses() {
  createHouse({
    id: "problems",
    name: "MASALALAR UYI",
    x: -17,
    z: -13,
    color: 0xe7d6b7,
    roof: 0x9c5438
  });

  createHouse({
    id: "theory",
    name: "NAZARIYA UYI",
    x: 17,
    z: -13,
    color: 0xe5e9d4,
    roof: 0x547d83
  });

  createHouse({
    id: "reactions",
    name: "REAKSIYALAR UYI",
    x: -17,
    z: 13,
    color: 0xe5d9e9,
    roof: 0x74528e
  });

  createHouse({
    id: "experiments",
    name: "TAJRIBAXONA",
    x: 17,
    z: 13,
    color: 0xd7e7e9,
    roof: 0x427a83
  });
}


/* ===================== O'YINCHI ===================== */

function createPlayer() {
  gamePlayer = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.65, 1.1, 4, 8),
    new THREE.MeshStandardMaterial({
      color: 0x286b9b,
      roughness: 0.8
    })
  );

  body.position.y = 1.05;
  body.castShadow = true;
  gamePlayer.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 20, 20),
    new THREE.MeshStandardMaterial({
      color: 0xe5b98e,
      roughness: 0.9
    })
  );

  head.position.y = 2.1;
  head.castShadow = true;
  gamePlayer.add(head);

  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.18, 20),
    new THREE.MeshStandardMaterial({
      color: 0x263c35
    })
  );

  hat.position.y = 2.57;
  gamePlayer.add(hat);

  gamePlayer.position.set(0, 0, 4);
  gameScene.add(gamePlayer);
}


/* ===================== MARKAZIY BEZAK ===================== */

function createCentralObject() {
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(3.1, 3.4, 0.55, 32),
    new THREE.MeshStandardMaterial({
      color: 0xe6e1d2,
      roughness: 0.8
    })
  );

  base.position.y = 0.28;
  base.castShadow = true;
  base.receiveShadow = true;
  gameScene.add(base);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.55, 0),
    new THREE.MeshStandardMaterial({
      color: 0x64c8d0,
      roughness: 0.3,
      metalness: 0.25
    })
  );

  crystal.position.y = 2.1;
  crystal.castShadow = true;
  gameScene.add(crystal);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.09, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0xd9b85c,
      metalness: 0.65,
      roughness: 0.35
    })
  );

  ring.position.y = 1.3;
  ring.rotation.x = Math.PI / 2.6;
  gameScene.add(ring);
}


/* ===================== KUN-TUN MUHITI ===================== */

function createLighting() {
  gameScene.background = new THREE.Color(0x9bd5f2);
  gameScene.fog = new THREE.Fog(0x9bd5f2, 65, 125);

  gameHemisphere = new THREE.HemisphereLight(
    0xdff4ff,
    0x718b53,
    2.1
  );

  gameScene.add(gameHemisphere);

  gameSunLight = new THREE.DirectionalLight(
    0xfff1d0,
    3
  );

  gameSunLight.position.set(-35, 48, -25);
  gameSunLight.castShadow = true;

  gameSunLight.shadow.mapSize.set(2048, 2048);
  gameSunLight.shadow.camera.left = -65;
  gameSunLight.shadow.camera.right = 65;
  gameSunLight.shadow.camera.top = 65;
  gameSunLight.shadow.camera.bottom = -65;
  gameSunLight.shadow.normalBias = 0.04;

  gameScene.add(gameSunLight);

  gameSun = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffe5a0
    })
  );

  gameSun.position.set(-35, 43, -28);
  gameScene.add(gameSun);

  updateGameTime();
}

function updateGameTime() {
  if (!gameScene) return;

  const now = new Date();

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now);

  const hour = Number(
    parts.find(part => part.type === "hour")?.value || 12
  );

  const minute = Number(
    parts.find(part => part.type === "minute")?.value || 0
  );

  const totalMinutes = hour * 60 + minute;
  const isDay = totalMinutes >= 420 && totalMinutes < 1020;

  const wrap = $("game-wrap");
  const timeLabel = $("world-time");

  if (timeLabel) {
    timeLabel.textContent =
      `${String(hour).padStart(2, "0")}:` +
      `${String(minute).padStart(2, "0")} — ` +
      (isDay ? "Kunduzgi muhit" : "Tungi muhit");
  }

  if (wrap) {
    wrap.classList.toggle("is-day", isDay);
    wrap.classList.toggle("is-night", !isDay);
  }

  if (isDay) {
    gameScene.background.set(0x9bd5f2);
    gameScene.fog.color.set(0x9bd5f2);
    gameHemisphere.intensity = 2.1;
    gameSunLight.intensity = 3;
    gameSun.visible = true;
  } else {
    gameScene.background.set(0x101b32);
    gameScene.fog.color.set(0x101b32);
    gameHemisphere.intensity = 0.55;
    gameSunLight.intensity = 0.35;
    gameSunLight.color.set(0x9db8ff);
    gameSun.visible = false;
  }
}


/* ===================== 3D SAHNANI YARATISH ===================== */

function createGameScene() {
  const container = $("game-canvas");
  if (!container) return;

  if (typeof THREE === "undefined") {
    container.textContent =
      "Three.js yuklanmadi. Internet aloqasini tekshiring.";
    return;
  }

  try {
    gameScene = new THREE.Scene();

    gameCamera = new THREE.PerspectiveCamera(
      48,
      1,
      0.1,
      250
    );

    gameCamera.position.set(0, 19, 27);
    gameCamera.lookAt(0, 0, 0);

    gameRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false
    });

    gameRenderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 2)
    );

    gameRenderer.shadowMap.enabled = true;
    gameRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    gameRenderer.outputColorSpace = THREE.SRGBColorSpace;
    gameRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    gameRenderer.toneMappingExposure = 1.1;

    container.innerHTML = "";
    container.style.width = "100%";
    container.style.height = "100%";
    container.style.minHeight = "480px";
    container.style.position = "relative";
    container.style.overflow = "hidden";

    gameRenderer.domElement.style.display = "block";
    gameRenderer.domElement.style.width = "100%";
    gameRenderer.domElement.style.height = "100%";

    container.appendChild(gameRenderer.domElement);

    gameHouses = [];

    createLighting();
    createGround();
    createPaths();
    createTrees();
    createHouses();
    createCentralObject();
    createPlayer();

    resizeGame();

    gameInitialized = true;

    if (gameResizeObserver) {
      gameResizeObserver.disconnect();
    }

    if (typeof ResizeObserver !== "undefined") {
      gameResizeObserver = new ResizeObserver(resizeGame);
      gameResizeObserver.observe(container);
    }

    window.addEventListener("resize", resizeGame);

    if (gameAnimationId !== null) {
      cancelAnimationFrame(gameAnimationId);
    }

    animateGame();

  } catch (error) {
    console.error("3D sahnani yaratishda xatolik:", error);

    container.innerHTML =
      '<p style="padding:20px;color:#b42318;">' +
      "3D manzarani yaratib bo‘lmadi. Console bo‘limini tekshiring." +
      "</p>";
  }
}


/* ===================== EKRAN O'LCHAMI ===================== */

function resizeGame() {
  if (!gameRenderer || !gameCamera) return;

  const container = $("game-canvas");
  if (!container) return;

  const width = container.clientWidth;
  const height = container.clientHeight;

  if (!width || !height) return;

  gameCamera.aspect = width / height;
  gameCamera.updateProjectionMatrix();

  gameRenderer.setSize(width, height, false);
}


/* ===================== O'YINCHI HARAKATI ===================== */

function movePlayer(dx, dz) {
  if (!gamePlayer) return;

  const speed = 1.1;

  const nextX = gamePlayer.position.x + dx * speed;
  const nextZ = gamePlayer.position.z + dz * speed;

  gamePlayer.position.x = Math.max(-48, Math.min(48, nextX));
  gamePlayer.position.z = Math.max(-48, Math.min(48, nextZ));

  if (dx !== 0 || dz !== 0) {
    gamePlayer.rotation.y = Math.atan2(dx, dz);
  }

  updateNearbyHouse();
}

function updateNearbyHouse() {
  if (!gamePlayer) return;

  let nearest = null;
  let nearestDistance = Infinity;

  gameHouses.forEach(house => {
    const dx = gamePlayer.position.x - house.x;
    const dz = gamePlayer.position.z - house.z;
    const distance = Math.sqrt(dx * dx + dz * dz);

    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = house;
    }
  });

  const closeEnough = nearest && nearestDistance < 10;
  currentHouse = closeEnough ? nearest.id : null;

  document.querySelectorAll(".house-card").forEach(card => {
    card.classList.toggle(
      "is-nearby",
      closeEnough && card.dataset.house === currentHouse
    );
  });

  const hint = $("game-hint");

  if (hint) {
    hint.textContent = closeEnough
      ? `${nearest.name}ga yaqin turibsiz. Enter tugmasini bosing.`
      : "Yo‘nalish tugmalari bilan harakatlaning. Uyga yaqinlashib, Enter tugmasini bosing.";
  }
}

function handleGameKeyDown(event) {
  const page = $("oyin");

  if (!page || page.classList.contains("hidden")) return;

  if (
    event.target.matches("input, textarea, select") ||
    event.target.isContentEditable
  ) {
    return;
  }

  const keyMap = {
    ArrowUp: "forward",
    w: "forward",
    W: "forward",
    ArrowDown: "back",
    s: "back",
    S: "back",
    ArrowLeft: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    d: "right",
    D: "right"
  };

  if (keyMap[event.key]) {
    event.preventDefault();
    gameMoveKeys.add(keyMap[event.key]);
  }

  if (event.key === "Enter") {
    event.preventDefault();
    enterCurrentHouse();
  }
}

function handleGameKeyUp(event) {
  const keyMap = {
    ArrowUp: "forward",
    w: "forward",
    W: "forward",
    ArrowDown: "back",
    s: "back",
    S: "back",
    ArrowLeft: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    d: "right",
    D: "right"
  };

  if (keyMap[event.key]) {
    gameMoveKeys.delete(keyMap[event.key]);
  }
}

function updatePlayerMovement() {
  if (!gamePlayer || gameMoveKeys.size === 0) return;

  let dx = 0;
  let dz = 0;

  if (gameMoveKeys.has("left")) dx -= 1;
  if (gameMoveKeys.has("right")) dx += 1;
  if (gameMoveKeys.has("forward")) dz -= 1;
  if (gameMoveKeys.has("back")) dz += 1;

  if (dx && dz) {
    dx *= 0.707;
    dz *= 0.707;
  }

  movePlayer(dx * 0.18, dz * 0.18);
}


/* ===================== ANIMATSIYA ===================== */

function animateGame() {
  if (!gameRenderer || !gameScene || !gameCamera) return;

  gameAnimationId = requestAnimationFrame(animateGame);

  updatePlayerMovement();

  const crystal = gameScene.children.find(
    object =>
      object.geometry &&
      object.geometry.type === "OctahedronGeometry"
  );

  if (crystal) {
    crystal.rotation.y += 0.004;
    crystal.rotation.x += 0.001;
  }

  if (gameSun) {
    gameSun.position.y = 43 + Math.sin(
      performance.now() * 0.00015
    ) * 1.2;
  }

  if (gamePlayer) {
    const target = new THREE.Vector3(
      gamePlayer.position.x,
      0,
      gamePlayer.position.z
    );

    const cameraTarget = new THREE.Vector3(
      gamePlayer.position.x,
      19,
      gamePlayer.position.z + 27
    );

    gameCamera.position.lerp(cameraTarget, 0.045);
    gameCamera.lookAt(target);
  }

  gameRenderer.render(gameScene, gameCamera);
}


/* ===================== SUPABASE SAVOL VA JAVOBLARI ===================== */

async function loadGameQuestions(type, difficulty) {
  if (!sb) {
    throw new Error("Supabase bilan bog‘lanish mavjud emas.");
  }

  let query = sb
    .from("questions")
    .select("id, question_type, topic, difficulty, question_text, points")
    .eq("is_active", true)
    .eq("question_type", type);

  if (difficulty) {
    query = query.eq("difficulty", difficulty);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error("Savollarni yuklashda xatolik: " + error.message);
  }

  return data || [];
}

function normalizeAnswer(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/,/g, ".")
    .replace(/\s+/g, " ");
}

function answersMatch(userAnswer, correctAnswer) {
  const user = normalizeAnswer(userAnswer);
  const correct = normalizeAnswer(correctAnswer);

  if (!user || !correct) return false;
  if (user === correct) return true;

  const userNumber = Number(user);
  const correctNumber = Number(correct);

  if (
    Number.isFinite(userNumber) &&
    Number.isFinite(correctNumber)
  ) {
    return Math.abs(userNumber - correctNumber) < 1e-8;
  }

  return false;
}

function updateGameScore() {
  const scoreElement = $("game-score");

  if (scoreElement) {
    scoreElement.textContent = String(gameScore);
  }
}

function renderGameMessage(message) {
  const task = $("game-task");
  if (!task) return;

  task.classList.remove("hidden");
  task.innerHTML = "";

  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  task.appendChild(paragraph);
}

function renderDifficultySelection(type) {
  const task = $("game-task");
  if (!task) return;

  task.classList.remove("hidden");
  task.innerHTML = `
    <h3>Qiyinlik darajasini tanlang</h3>
    <p>Har bir darajadagi savollar Supabase bazasidan olinadi.</p>
    <div>
      <button class="btn" data-game-difficulty="1">1-daraja</button>
      <button class="btn" data-game-difficulty="2">2-daraja</button>
      <button class="btn" data-game-difficulty="3">3-daraja</button>
    </div>
    <button class="btn secondary" data-game-close>Yopish</button>
  `;

  task.querySelectorAll("[data-game-difficulty]").forEach(button => {
    button.addEventListener("click", () => {
      const difficulty = Number(button.dataset.gameDifficulty);
      startQuestion(type, difficulty);
    });
  });

  task.querySelector("[data-game-close]")?.addEventListener(
    "click",
    closeGameTask
  );
}

async function startQuestion(type, difficulty) {
  if (gameLoading) return;

  gameLoading = true;
  renderGameMessage("Savollar yuklanmoqda...");

  try {
    const questions = await loadGameQuestions(type, difficulty);

    if (!questions.length) {
      renderGameMessage(
        "Bu darajada hozircha faol savollar topilmadi."
      );
      return;
    }

    const available = questions.filter(
      question => !gameUsedQuestions.has(question.id)
    );

    if (!available.length) {
      questions.forEach(question => {
        gameUsedQuestions.delete(question.id);
      });
    }

    const pool = questions.filter(
      question => !gameUsedQuestions.has(question.id)
    );

    const question = pool[
      Math.floor(Math.random() * pool.length)
    ];

    gameUsedQuestions.add(question.id);

    await renderQuestion(question);

  } catch (error) {
    console.error(error);
    renderGameMessage(error.message);
  } finally {
    gameLoading = false;
  }
}

async function renderQuestion(question) {
  const task = $("game-task");
  if (!task) return;

  task.classList.remove("hidden");
  task.innerHTML = "";

  const heading = document.createElement("h3");
  heading.textContent = question.question_text;

  const metadata = document.createElement("p");
  metadata.className = "muted";
  metadata.textContent =
    `Mavzu: ${question.topic || "Ko‘rsatilmagan"} · ` +
    `Daraja: ${question.difficulty} · ` +
    `Ball: ${question.points}`;

  task.append(heading, metadata);

  if (question.question_type === "theory") {
    await renderTheoryOptions(task, question);
  } else {
    renderCalculationInput(task, question);
  }

  const closeButton = document.createElement("button");
  closeButton.className = "btn secondary";
  closeButton.textContent = "Yopish";
  closeButton.addEventListener("click", closeGameTask);

  task.appendChild(closeButton);
}

async function renderTheoryOptions(task, question) {
  const { data: options, error } = await sb
    .from("question_options")
    .select("option_text, position")
    .eq("question_id", question.id)
    .order("position", { ascending: true });

  if (error) {
    throw new Error("Javob variantlarini yuklab bo‘lmadi: " + error.message);
  }

  if (!options || !options.length) {
    throw new Error("Bu savol uchun javob variantlari topilmadi.");
  }

  const optionContainer = document.createElement("div");

  options.forEach(option => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "game-option";
    button.textContent = option.option_text;

    button.addEventListener("click", () => {
      checkGameAnswer(question, option.option_text, task);
    });

    optionContainer.appendChild(button);
  });

  task.appendChild(optionContainer);
}

function renderCalculationInput(task, question) {
  const form = document.createElement("form");
  form.className = "game-answer-form";

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Javobingizni kiriting";
  input.required = true;
  input.autocomplete = "off";

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "btn";
  submit.textContent = "Javobni tekshirish";

  form.append(input, submit);

  form.addEventListener("submit", event => {
    event.preventDefault();

    if (!input.value.trim()) return;

    checkGameAnswer(question, input.value, task);
  });

  task.appendChild(form);
}

async function checkGameAnswer(question, userAnswer, task) {
  if (task.dataset.checked === "true") return;

  task.dataset.checked = "true";

  task.querySelectorAll("button, input").forEach(element => {
    element.disabled = true;
  });

  const { data: answerKey, error } = await sb
    .from("question_answer_keys")
    .select("correct_answer, explanation")
    .eq("question_id", question.id)
    .maybeSingle();

  if (error || !answerKey) {
    task.dataset.checked = "false";

    const errorMessage = document.createElement("p");
    errorMessage.className = "game-feedback incorrect";
    errorMessage.textContent =
      "To‘g‘ri javobni olishda xatolik yuz berdi. " +
      (error?.message || "");

    task.appendChild(errorMessage);
    return;
  }

  const correct = answersMatch(
    userAnswer,
    answerKey.correct_answer
  );

  const feedback = document.createElement("div");
  feedback.className =
    "game-feedback " + (correct ? "correct" : "incorrect");

  const result = document.createElement("h4");
  result.textContent = correct ? "To‘g‘ri javob!" : "Noto‘g‘ri javob.";

  const correctAnswer = document.createElement("p");
  correctAnswer.textContent =
    "To‘g‘ri javob: " + answerKey.correct_answer;

  const explanation = document.createElement("p");
  explanation.textContent =
    answerKey.explanation || "Izoh mavjud emas.";

  feedback.append(result, correctAnswer, explanation);
  task.appendChild(feedback);

  if (correct) {
    gameScore += Number(question.points) || 0;
    updateGameScore();
  }

  const nextButton = document.createElement("button");
  nextButton.className = "btn";
  nextButton.textContent = "Keyingi savol";

  nextButton.addEventListener("click", () => {
    startQuestion(
      question.question_type,
      question.difficulty
    );
  });

  task.appendChild(nextButton);
}


/* ===================== TAJRIBAXONA ===================== */

async function openExperiments() {
  renderGameMessage("Tajribalar yuklanmoqda...");

  try {
    const { data: experiments, error } = await sb
      .from("experiments")
      .select(
        "id, title, topic, difficulty, objective, materials, steps, expected_observation, scientific_explanation, safety_notes"
      )
      .eq("is_active", true)
      .order("difficulty", { ascending: true });

    if (error) {
      throw new Error("Tajribalarni yuklab bo‘lmadi: " + error.message);
    }

    renderExperiments(experiments || []);

  } catch (error) {
    console.error(error);
    renderGameMessage(error.message);
  }
}

function renderExperiments(experiments) {
  const task = $("game-task");
  if (!task) return;

  task.classList.remove("hidden");
  task.innerHTML = "";

  const heading = document.createElement("h3");
  heading.textContent = "Tajribaxona";

  const intro = document.createElement("p");
  intro.textContent =
    "Quyidagi virtual tajribalarni tanlab, ularning maqsadi va ilmiy izohlarini o‘rganing.";

  task.append(heading, intro);

  if (!experiments.length) {
    const empty = document.createElement("p");
    empty.textContent = "Hozircha faol tajribalar mavjud emas.";
    task.appendChild(empty);
    return;
  }

  experiments.forEach(experiment => {
    const card = document.createElement("div");
    card.className = "game-feedback";

    const title = document.createElement("h4");
    title.textContent = experiment.title;

    const topic = document.createElement("p");
    topic.textContent =
      `Mavzu: ${experiment.topic} · ` +
      `Daraja: ${experiment.difficulty}`;

    const objective = document.createElement("p");
    objective.textContent =
      "Maqsad: " + (experiment.objective || "Ko‘rsatilmagan");

    const button = document.createElement("button");
    button.className = "btn";
    button.textContent = "Tajribani ko‘rish";

    button.addEventListener("click", () => {
      renderExperimentDetails(experiment);
    });

    card.append(title, topic, objective, button);
    task.appendChild(card);
  });

  const closeButton = document.createElement("button");
  closeButton.className = "btn secondary";
  closeButton.textContent = "Yopish";
  closeButton.addEventListener("click", closeGameTask);

  task.appendChild(closeButton);
}

function renderExperimentDetails(experiment) {
  const task = $("game-task");
  if (!task) return;

  task.innerHTML = "";

  const title = document.createElement("h3");
  title.textContent = experiment.title;

  const objective = document.createElement("p");
  objective.textContent =
    "Maqsad: " + (experiment.objective || "");

  task.append(title, objective);

  function addSection(name, content) {
    const heading = document.createElement("h4");
    heading.textContent = name;
    task.appendChild(heading);

    if (Array.isArray(content)) {
      const list = document.createElement("ul");
      list.className = "experiment-steps";

      content.forEach(item => {
        const li = document.createElement("li");
        li.textContent = item;
        list.appendChild(li);
      });

      task.appendChild(list);
    } else {
      const paragraph = document.createElement("p");
      paragraph.textContent = content || "Ma’lumot berilmagan.";
      task.appendChild(paragraph);
    }
  }

  addSection("Kerakli materiallar", experiment.materials);
  addSection("Bajarilish bosqichlari", experiment.steps);
  addSection("Kutiladigan kuzatuv", experiment.expected_observation);
  addSection("Ilmiy izoh", experiment.scientific_explanation);
  addSection("Xavfsizlik", experiment.safety_notes);

  const backButton = document.createElement("button");
  backButton.className = "btn secondary";
  backButton.textContent = "Tajribalar ro‘yxatiga qaytish";
  backButton.addEventListener("click", openExperiments);

  task.appendChild(backButton);
}


/* ===================== UYLARGA KIRISH ===================== */

function closeGameTask() {
  const task = $("game-task");

  if (task) {
    task.classList.add("hidden");
    task.innerHTML = "";
    delete task.dataset.checked;
  }
}

function enterCurrentHouse() {
  if (!currentHouse) {
    const hint = $("game-hint");

    if (hint) {
      hint.textContent =
        "Avval uylardan biriga yaqinlashing.";
    }

    return;
  }

  openGameHouse(currentHouse);
}

function openGameHouse(id) {
  const task = $("game-task");
  if (!task) return;

  task.classList.remove("hidden");

  document.querySelectorAll(".house-card").forEach(card => {
    card.classList.toggle(
      "is-active",
      card.dataset.house === id
    );
  });

  if (id === "problems") {
    renderDifficultySelection("calculation");
    return;
  }

  if (id === "theory") {
    renderDifficultySelection("theory");
    return;
  }

  if (id === "experiments") {
    openExperiments();
    return;
  }

  if (id === "reactions") {
    renderGameMessage(
      "Reaksiyalar uyi hozircha tayyorlanmoqda. " +
      "Supabase bazasida reaksiyalar uchun alohida jadval yaratilmagan."
    );
  }
}


/* ===================== O'YIN BOSHQARUVLARI ===================== */

function initGameControls() {
  if (gameControlsInitialized) return;

  gameControlsInitialized = true;

  document.addEventListener("keydown", handleGameKeyDown);
  document.addEventListener("keyup", handleGameKeyUp);

  window.addEventListener("blur", () => {
    gameMoveKeys.clear();
  });

  document.querySelectorAll("[data-move]").forEach(button => {
    button.addEventListener("click", () => {
      const direction = button.dataset.move;

      const movements = {
        forward: [0, -1],
        back: [0, 1],
        left: [-1, 0],
        right: [1, 0]
      };

      const movement = movements[direction];

      if (movement) {
        movePlayer(movement[0], movement[1]);
      }
    });
  });

  $("enter-house")?.addEventListener(
    "click",
    enterCurrentHouse
  );

  document.querySelectorAll(".house-card").forEach(card => {
    card.addEventListener("click", () => {
      openGameHouse(card.dataset.house);
    });
  });
}


/* ===================== O'YINNI ISHGA TUSHIRISH ===================== */

function initGame() {
  initGameControls();

  if (gameInitialized) {
    resizeGame();
    updateGameTime();
    return;
  }

  createGameScene();
  updateGameScore();

  // Har daqiqada Toshkent vaqti bo‘yicha muhitni tekshirish.
  if (!window.gameTimeInterval) {
    window.gameTimeInterval = setInterval(updateGameTime, 60000);
  }
}



/* ===================== FOYDALANUVCHI PROFILI ===================== */

function updateProfile() {
  if (!CURRENT_USER) return;

  const metadata = CURRENT_USER.user_metadata || {};

  const first = metadata.first_name || "";
  const last = metadata.last_name || "";

  const fullName = `${first} ${last}`.trim();

  if ($("profile-name")) {
    $("profile-name").textContent = fullName || "Foydalanuvchi";
  }

  if ($("profile-email")) {
    $("profile-email").textContent = CURRENT_USER.email || "";
  }

  if ($("user-short")) {
    $("user-short").textContent =
      first || CURRENT_USER.email || "";
  }
}


/* ===================== AUTENTIFIKATSIYA UI ===================== */

function showAuthenticatedSite(user) {
  CURRENT_USER = user;

  $("auth-screen")?.classList.add("hidden");
  $("site")?.classList.remove("hidden");

  updateProfile();
}

function showAuthScreen() {
  CURRENT_USER = null;

  $("site")?.classList.add("hidden");
  $("auth-screen")?.classList.remove("hidden");

  if ($("user-short")) {
    $("user-short").textContent = "";
  }
}

function initAuthTabs() {
  document.querySelectorAll("[data-auth-tab]").forEach(button => {
    button.addEventListener("click", () => {
      setAuthTab(button.dataset.authTab);
    });
  });

  setAuthTab("login");
}


/* ===================== KIRISH ===================== */

async function handleLogin(event) {
  event.preventDefault();

  if (!sb) {
    setMessage("auth-message", "Supabase bilan bogʻlanib boʻlmadi.");
    return;
  }

  const email = $("login-email").value.trim();
  const password = $("login-password").value;

  const button = $("login-form").querySelector('[type="submit"]');

  button.disabled = true;
  button.textContent = "Tekshirilmoqda...";

  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setMessage("auth-message", error.message);
      return;
    }

    showAuthenticatedSite(data.user);

  } catch (error) {
    setMessage("auth-message", error.message || "Kirishda xatolik yuz berdi.");
  } finally {
    button.disabled = false;
    button.textContent = "Kirish";
  }
}


/* ===================== ROʻYXATDAN OʻTISH ===================== */

async function handleSignup(event) {
  event.preventDefault();

  if (!sb) {
    setMessage("auth-message", "Supabase bilan bogʻlanib boʻlmadi.");
    return;
  }

  const first = $("signup-first").value.trim();
  const last = $("signup-last").value.trim();
  const email = $("signup-email").value.trim();
  const password = $("signup-password").value;
  const confirmPassword = $("signup-confirm").value;

  if (password.length < 8) {
    setMessage(
      "auth-message",
      "Parol kamida 8 belgidan iborat boʻlishi kerak."
    );
    return;
  }

  if (password !== confirmPassword) {
    setMessage("auth-message", "Parollar bir xil emas.");
    return;
  }

  const button = $("signup-form").querySelector('[type="submit"]');

  button.disabled = true;
  button.textContent = "Hisob yaratilmoqda...";

  try {
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: first,
          last_name: last
        }
      }
    });

    if (error) {
      setMessage("auth-message", error.message);
      return;
    }

    if (data.session && data.user) {
      showAuthenticatedSite(data.user);
    } else {
      setMessage(
        "auth-message",
        "Roʻyxatdan oʻtish yakunlandi. Email manzilingizga yuborilgan tasdiqlash havolasini tekshiring.",
        false
      );
    }

  } catch (error) {
    setMessage(
      "auth-message",
      error.message || "Roʻyxatdan oʻtishda xatolik yuz berdi."
    );
  } finally {
    button.disabled = false;
    button.textContent = "Hisob yaratish";
  }
}


/* ===================== CHIQISH ===================== */

async function handleLogout() {
  if (!sb) return;

  const { error } = await sb.auth.signOut();

  if (error) {
    alert("Hisobdan chiqishda xatolik: " + error.message);
    return;
  }

  showAuthScreen();
  location.hash = "bosh-sahifa";
}


/* ===================== SUPABASE AUTH HOLATI ===================== */

async function initAuth() {
  if (!sb) {
    showAuthScreen();

    setMessage(
      "auth-message",
      "Supabase kutubxonasi yuklanmadi. Internet aloqasini tekshiring."
    );

    return;
  }

  try {
    const { data, error } = await sb.auth.getSession();

    if (error) {
      showAuthScreen();
      setMessage("auth-message", error.message);
      return;
    }

    if (data.session && data.session.user) {
      showAuthenticatedSite(data.session.user);
    } else {
      showAuthScreen();
    }

    sb.auth.onAuthStateChange((_event, session) => {
      if (session && session.user) {
        showAuthenticatedSite(session.user);
      } else {
        showAuthScreen();
      }
    });

  } catch (error) {
    showAuthScreen();
    setMessage(
      "auth-message",
      error.message || "Supabase bilan bogʻlanishda xatolik."
    );
  }
}


/* ===================== MENYU ===================== */

function initMenu() {
  const menu = $("menu");

  if (!menu) return;

  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) {
      menu.open = false;
    }
  });

  menu.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      menu.open = false;
    });
  });

  $("logout-button")?.addEventListener("click", handleLogout);
}


/* ===================== EVENTLARNI ULASH ===================== */

function initEvents() {
  $("theme-toggle")?.addEventListener("click", toggleTheme);

  $("login-form")?.addEventListener("submit", handleLogin);

  $("signup-form")?.addEventListener("submit", handleSignup);
}


/* ===================== ISHGA TUSHIRISH ===================== */

function initApp() {
  initTheme();
  initNavigation();
  initMenu();
  initAuthTabs();
  initCalculators();
  initEvents();
  initGameControls();
  initAuth();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
