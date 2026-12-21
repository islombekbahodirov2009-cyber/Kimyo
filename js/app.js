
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
   3D KIMYO OLAMI — BIRINCHI BOSQICH
   Manzara, yer, osmon, quyosh, daraxtlar va binolar.
   ============================================================ */

let gameScene = null;
let gameCamera = null;
let gameRenderer = null;
let gameAnimationId = null;
let gameResizeObserver = null;
let gameInitialized = false;
let gameSun = null;


/* ===================== MATNLI BELGILAR ===================== */

function createGameLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;

  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "rgba(12, 35, 28, 0.82)";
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

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true
  });

  const sprite = new THREE.Sprite(material);
  sprite.scale.set(7, 1.75, 1);

  return sprite;
}


/* ===================== YER VA YOʻLAKLAR ===================== */

function createGround() {
  const groundGeometry = new THREE.PlaneGeometry(180, 180);

  const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x78ad63,
    roughness: 1
  });

  const ground = new THREE.Mesh(
    groundGeometry,
    groundMaterial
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

  const geometry = new THREE.BoxGeometry(
    width,
    0.12,
    length
  );

  const material = new THREE.MeshStandardMaterial({
    color: 0xd6c6a2,
    roughness: 1
  });

  const path = new THREE.Mesh(geometry, material);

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
  const plazaGeometry = new THREE.CircleGeometry(7, 48);

  const plazaMaterial = new THREE.MeshStandardMaterial({
    color: 0xd6c6a2,
    roughness: 1
  });

  const plaza = new THREE.Mesh(
    plazaGeometry,
    plazaMaterial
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

  const trunkGeometry = new THREE.CylinderGeometry(
    0.25 * scale,
    0.38 * scale,
    2.2 * scale,
    7
  );

  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: 0x795033,
    roughness: 1
  });

  const trunk = new THREE.Mesh(
    trunkGeometry,
    trunkMaterial
  );

  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  const leafColors = [0x39834b, 0x4d9955, 0x2e7544];

  for (let i = 0; i < 3; i++) {
    const leaves = new THREE.Mesh(
      new THREE.IcosahedronGeometry(
        (1.45 - i * 0.15) * scale,
        1
      ),
      new THREE.MeshStandardMaterial({
        color: leafColors[i],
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
    [-31, -28, 1.2], [-24, -34, 0.9], [-37, -12, 1],
    [-31, 27, 1.1], [-24, 35, 0.9], [-38, 14, 1],
    [31, -28, 1.1], [25, -35, 1], [38, -12, 0.9],
    [31, 28, 1], [25, 35, 1.1], [38, 14, 0.9],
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

  const roofMaterial = new THREE.MeshStandardMaterial({
    color: config.roof,
    roughness: 0.9
  });

  // Bino devorlari
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(9, 5.2, 7),
    wallMaterial
  );

  body.position.y = 2.6;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Tom
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(6.9, 3.8, 4),
    roofMaterial
  );

  roof.position.y = 7.1;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);

  // Eshik
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 2.65, 0.16),
    new THREE.MeshStandardMaterial({
      color: 0x563b29
    })
  );

  door.position.set(0, 1.325, 3.58);
  group.add(door);

  // Derazalar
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

  // Bino nomi
  const label = createGameLabel(config.name);
  label.position.set(0, 9.5, 0);
  group.add(label);

  group.position.set(config.x, 0, config.z);

  // Binoning old tomoni markazga qaraydi
  group.rotation.y = Math.atan2(
    -config.x,
    -config.z
  );

  gameScene.add(group);
}

function createHouses() {
  createHouse({
    name: "MASALALAR UYI",
    x: -17,
    z: -13,
    color: 0xe7d6b7,
    roof: 0x9c5438
  });

  createHouse({
    name: "NAZARIYA UYI",
    x: 17,
    z: -13,
    color: 0xe5e9d4,
    roof: 0x547d83
  });

  createHouse({
    name: "REAKSIYALAR UYI",
    x: -17,
    z: 13,
    color: 0xe5d9e9,
    roof: 0x74528e
  });

  createHouse({
    name: "TAJRIBAXONA",
    x: 17,
    z: 13,
    color: 0xd7e7e9,
    roof: 0x427a83
  });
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


/* ===================== OS MON VA YORUGʻLIK ===================== */

function createLighting() {
  gameScene.background = new THREE.Color(0x9bd5f2);
  gameScene.fog = new THREE.Fog(0x9bd5f2, 65, 125);

  const hemisphere = new THREE.HemisphereLight(
    0xdff4ff,
    0x718b53,
    2.1
  );

  gameScene.add(hemisphere);

  const sunlight = new THREE.DirectionalLight(
    0xfff1d0,
    3
  );

  sunlight.position.set(-35, 48, -25);
  sunlight.castShadow = true;

  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -65;
  sunlight.shadow.camera.right = 65;
  sunlight.shadow.camera.top = 65;
  sunlight.shadow.camera.bottom = -65;

  sunlight.shadow.normalBias = 0.04;

  gameScene.add(sunlight);

  gameSun = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffe5a0
    })
  );

  gameSun.position.set(-35, 43, -28);
  gameScene.add(gameSun);
}


/* ===================== 3D SAHNANI YARATISH ===================== */

function createGameScene() {
  const container = $("game-canvas");

  if (!container) return;

  if (typeof THREE === "undefined") {
    container.textContent =
      "Three.js yuklanmadi. Internet aloqasi va kutubxona havolasini tekshiring.";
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

    gameCamera.position.set(35, 31, 43);
    gameCamera.lookAt(0, 2, 0);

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

    createLighting();
    createGround();
    createPaths();
    createTrees();
    createHouses();
    createCentralObject();

    resizeGame();

    gameInitialized = true;

    if (gameResizeObserver) {
      gameResizeObserver.disconnect();
    }

    if (typeof ResizeObserver !== "undefined") {
      gameResizeObserver = new ResizeObserver(() => {
        resizeGame();
      });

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
      "3D manzarani yaratib boʻlmadi. Brauzer Console bo‘limini tekshiring." +
      "</p>";
  }
}


/* ===================== EKRAN OʻLCHAMI ===================== */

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


/* ===================== ANIMATSIYA ===================== */

function animateGame() {
  if (!gameRenderer || !gameScene || !gameCamera) return;

  gameAnimationId = requestAnimationFrame(animateGame);

  // Markazdagi kristallning sekin aylanishi
  const crystal = gameScene.children.find(
    object =>
      object.geometry &&
      object.geometry.type === "OctahedronGeometry"
  );

  if (crystal) {
    crystal.rotation.y += 0.004;
    crystal.rotation.x += 0.001;
  }

  // Quyoshning juda sekin harakati
  if (gameSun) {
    gameSun.position.y = 43 + Math.sin(
      performance.now() * 0.00015
    ) * 1.2;
  }

  gameRenderer.render(gameScene, gameCamera);
}


/* ===================== OʻYINNI ISHGA TUSHIRISH ===================== */

function initGame() {
  if (gameInitialized) {
    resizeGame();
    return;
  }

  createGameScene();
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
  initAuth();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
