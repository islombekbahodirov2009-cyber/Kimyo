/* OʻKJ — asosiy JavaScript fayli
   Supabase uchun faqat publishable/anon kalit ishlating.
*/
"use strict";

const SUPABASE_URL = "https://pepjxxaqptamrznyrpzv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_8imQOI51iY2Arlhe61shhQ_5OTsBs6m";

const $ = (id) => document.getElementById(id);
let db = null;
let currentUser = null;
let gameScore = 0;
let scene = null, camera = null, renderer = null, player = null, clock = null;
let worldObjects = [];
let animationFrame = null;
let activeHouse = "problems";
let nearestHouse = null;
const moveState = { forward: false, back: false, left: false, right: false };

function showMessage(text, isError = false) {
  const el = $("auth-message");
  if (!el) return;
  el.textContent = text;
  el.style.color = isError ? "var(--danger)" : "var(--primary)";
}
function setAuthTab(tab) {
  const login = $("login-form");
  const signup = $("signup-form");
  if (!login || !signup) return;
  const isLogin = tab === "login";
  login.classList.toggle("hidden", !isLogin);
  signup.classList.toggle("hidden", isLogin);
  document.querySelectorAll("[data-auth-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.authTab === tab);
    button.setAttribute("aria-selected", String(button.dataset.authTab === tab));
  });
  showMessage("");
}
function showAuth() {
  $("site")?.classList.add("hidden");
  $("auth-screen")?.classList.remove("hidden");
}
function showSite() {
  $("auth-screen")?.classList.add("hidden");
  $("site")?.classList.remove("hidden");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function requireSupabase() {
  if (!db) {
    showMessage("Supabase kutubxonasi yoki publishable key sozlanmagan.", true);
    return false;
  }
  return true;
}

/* AUTENTIFIKATSIYA */
async function signIn(event) {
  event.preventDefault();
  if (!requireSupabase()) return;
  const email = $("login-email")?.value.trim() || "";
  const password = $("login-password")?.value || "";
  if (!email || !password) return showMessage("Email va parolni kiriting.", true);

  const button = $("login-form")?.querySelector('[type="submit"]');
  if (button) button.disabled = true;
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (button) button.disabled = false;
  if (error) return showMessage(error.message, true);
  await loadSession();
}
async function signUp(event) {
  event.preventDefault();
  if (!requireSupabase()) return;
  const first_name = $("signup-first")?.value.trim() || "";
  const last_name = $("signup-last")?.value.trim() || "";
  const email = $("signup-email")?.value.trim() || "";
  const password = $("signup-password")?.value || "";
  const confirmation = $("signup-confirm")?.value || "";

  if (!first_name || !last_name || !email || !password || !confirmation) {
    return showMessage("Barcha maydonlarni toʻldiring.", true);
  }
  if (password !== confirmation) return showMessage("Parollar bir xil emas.", true);
  if (password.length < 8) return showMessage("Parol kamida 8 belgidan iborat boʻlsin.", true);

  const button = $("signup-form")?.querySelector('[type="submit"]');
  if (button) button.disabled = true;
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: { data: { first_name, last_name } }
  });
  if (button) button.disabled = false;
  if (error) return showMessage(error.message, true);

  if (!data.session) {
    showMessage("Tasdiqlash xati emailingizga yuborildi. Emailni tasdiqlagach, tizimga kiring.");
    return;
  }
  await loadSession();
}
async function loadSession() {
  if (!db) return showAuth();
  const { data, error } = await db.auth.getSession();
  if (error) {
    showMessage(error.message, true);
    return showAuth();
  }
  if (!data.session) {
    currentUser = null;
    return showAuth();
  }
  currentUser = data.session.user;
  showSite();
  await loadProfile();
  await loadScore();
  showRoute();
}
async function loadProfile() {
  if (!currentUser || !db) return;
  const { data, error } = await db.from("profiles")
    .select("first_name,last_name")
    .eq("id", currentUser.id)
    .maybeSingle();

  const fullName = data
    ? `${data.first_name || ""} ${data.last_name || ""}`.trim()
    : "";
  const displayName = fullName || currentUser.email || "Foydalanuvchi";
  if ($("user-short")) $("user-short").textContent = displayName;
  if ($("profile-name")) $("profile-name").textContent = displayName;
  if ($("profile-email")) $("profile-email").textContent = currentUser.email || "";
  if (error) console.warn("Profil maʼlumotini olishda xatolik:", error.message);
}
async function loadScore() {
  if (!currentUser || !db) return;
  const { data, error } = await db.from("score_events")
    .select("awarded_score")
    .eq("user_id", currentUser.id);
  if (error) {
    console.warn("Baho yuklanmadi:", error.message);
    return;
  }
  gameScore = (data || []).reduce((sum, row) => sum + Number(row.awarded_score || 0), 0);
  if ($("game-score")) $("game-score").textContent = String(gameScore);
  if ($("personal-score")) $("personal-score").textContent = `${gameScore} baho`;
}
async function signOut() {
  if (db) await db.auth.signOut();
  currentUser = null;
  showAuth();
}

/* SAHIFALAR VA MENYU */
function showRoute() {
  const pageId = (location.hash || "#bosh-sahifa").slice(1);
  document.querySelectorAll("main .page").forEach((page) => {
    page.classList.toggle("hidden", page.id !== pageId);
  });
  if ($("menu")) $("menu").open = false;

  if (pageId === "oyin") {
    startWorld();
    updateWorldClock();
  } else {
    stopWorld();
  }
  if (pageId === "hisob") {
    loadScore();
    loadLeaderboard();
  }
}
function toggleTheme() {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const button = $("theme-toggle");
  if (button) button.textContent = dark ? "Mavzu: Tun" : "Mavzu: Kun";
}

/* HISOB-KITOBLAR */
function positiveNumber(id) {
  const value = Number($(id)?.value);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Qiymatlarni noldan katta sonlarda kiriting.");
  }
  return value;
}
function calculateAcidBase() {
  try {
    const vb = positiveNumber("acid-vb");
    const cb = positiveNumber("acid-cb");
    const va = positiveNumber("acid-va");
    const n = positiveNumber("acid-n");
    const ca = cb * vb / (n * va);
    $("acid-result").textContent =
      `C(kislota) = ${ca.toPrecision(5)} mol/L`;
  } catch (error) {
    if ($("acid-result")) $("acid-result").textContent = error.message;
  }
}
const ATOMIC_MASSES = {
  H:1.008, He:4.003, Li:6.94, Be:9.012, B:10.81, C:12.011, N:14.007,
  O:15.999, F:18.998, Ne:20.180, Na:22.990, Mg:24.305, Al:26.982,
  Si:28.085, P:30.974, S:32.06, Cl:35.45, Ar:39.948, K:39.098,
  Ca:40.078, Cr:51.996, Mn:54.938, Fe:55.845, Co:58.933, Ni:58.693,
  Cu:63.546, Zn:65.38, Br:79.904, Ag:107.868, I:126.904, Ba:137.327,
  Hg:200.592, Pb:207.2
};
function molarMass(formula) {
  const text = String(formula).replace(/\s/g, "");
  if (!text) throw new Error("Kimyoviy formulani kiriting.");

  // Gidratlar uchun nuqta yoki oʻrta nuqta bilan ajratilgan qismlar.
  const parts = text.split(/[·.]/);
  let total = 0;

  for (const part of parts) {
    if (!part) continue;
    const match = part.match(/^(\d*)(.+)$/);
    if (!match) throw new Error("Formula notoʻgʻri.");
    const coefficient = match[1] ? Number(match[1]) : 1;
    const formulaPart = match[2];
    let index = 0;

    function readNumber() {
      const start = index;
      while (index < formulaPart.length && /\d/.test(formulaPart[index])) index++;
      return start === index ? 1 : Number(formulaPart.slice(start, index));
    }
    function parseGroup() {
      let mass = 0;
      while (index < formulaPart.length && formulaPart[index] !== ")") {
        if (formulaPart[index] === "(") {
          index++;
          const innerMass = parseGroup();
          if (formulaPart[index] !== ")") throw new Error("Qavs yopilmagan.");
          index++;
          mass += innerMass * readNumber();
        } else if (/[A-Z]/.test(formulaPart[index])) {
          let symbol = formulaPart[index++];
          if (index < formulaPart.length && /[a-z]/.test(formulaPart[index])) {
            symbol += formulaPart[index++];
          }
          if (!(symbol in ATOMIC_MASSES)) throw new Error(`Nomaʼlum element: ${symbol}`);
          mass += ATOMIC_MASSES[symbol] * readNumber();
        } else {
          throw new Error("Kimyoviy formula notoʻgʻri yozilgan.");
        }
      }
      return mass;
    }

    total += coefficient * parseGroup();
    if (index !== formulaPart.length) throw new Error("Formula oxirigacha oʻqilmadi.");
  }
  return total;
}
function calculateSolution() {
  try {
    const formula = $("formula")?.value.trim() || "";
    const concentration = positiveNumber("solution-c");
    const volumeL = positiveNumber("solution-v") / 1000;
    const purity = positiveNumber("purity");
    if (purity > 100) throw new Error("Tozalik 100% dan oshmasligi kerak.");
    const M = molarMass(formula);
    const amount = concentration * volumeL;
    const requiredMass = amount * M * 100 / purity;
    $("solution-result").textContent =
      `M(${formula}) = ${M.toFixed(4)} g/mol; n = ${amount.toPrecision(5)} mol; tortib olinadigan massa = ${requiredMass.toPrecision(5)} g.`;
  } catch (error) {
    if ($("solution-result")) $("solution-result").textContent = error.message;
  }
}

/* 3D OʻYIN DUNYOSI */
const houses = [
  { id:"problems", name:"Masalalar uyi", x:-5, z:-3, color:0x3c9b6d },
  { id:"theory", name:"Nazariya uyi", x:5, z:-3, color:0x4c83bd },
  { id:"reactions", name:"Reaksiyalar uyi", x:-5, z:5, color:0xc28a45 },
  { id:"experiments", name:"Tajribaxona", x:5, z:5, color:0x9471b8 }
];
function makeHouse(house) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: house.color });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2, 2.2), material);
  body.position.y = 1;
  group.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 1.25, 4),
    new THREE.MeshStandardMaterial({ color: 0x754b36 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.62;
  group.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 1.1, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x382b23 })
  );
  door.position.set(0, 0.55, 1.15);
  group.add(door);

  const lamp = new THREE.PointLight(0xffd78a, 0, 5);
  lamp.position.set(0, 1.7, 1.6);
  group.add(lamp);
  group.position.set(house.x, 0, house.z);
  group.userData = { ...house, lamp };
  scene.add(group);
  worldObjects.push(group);
}
function startWorld() {
  const mount = $("game-canvas");
  if (renderer) return;
  if (!mount) return;
  if (!window.THREE) {
    const hint = $("game-hint");
    if (hint) hint.textContent = "3D kutubxonasi yuklanmadi. Internet aloqasini tekshiring.";
    return;
  }
  const width = Math.max(mount.clientWidth, 320);
  const height = Math.max(mount.clientHeight, 240);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ed0e8);
  scene.fog = new THREE.Fog(0x9ed0e8, 22, 65);
  camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 100);
  camera.position.set(0, 9, 13);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  mount.replaceChildren(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x58705c, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(8, 15, 5);
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 70),
    new THREE.MeshStandardMaterial({ color: 0x6ea66f })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const pathMaterial = new THREE.MeshStandardMaterial({ color: 0xcdbb91 });
  [[0,0,2,20],[-5,0,2,16],[5,0,2,16]].forEach(([x,y,z,w]) => {
    const path = new THREE.Mesh(new THREE.PlaneGeometry(w, 20), pathMaterial);
    path.rotation.x = -Math.PI / 2;
    path.position.set(x, 0.012, z);
    scene.add(path);
  });

  player = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 1, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x245b9a })
  );
  body.position.y = 0.85;
  player.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xe5b78e })
  );
  head.position.y = 1.55;
  player.add(head);
  scene.add(player);

  worldObjects = [];
  houses.forEach(makeHouse);

  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * 9 - 13;
    const z = Math.floor(i / 4) * 8 - 12;
    if (Math.abs(x) < 6 && Math.abs(z) < 6) continue;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 1, 7),
      new THREE.MeshStandardMaterial({ color: 0x76523a })
    );
    trunk.position.set(x, 0.5, z);
    scene.add(trunk);
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x287b4c })
    );
    crown.position.set(x, 1.55, z);
    scene.add(crown);
  }

  clock = new THREE.Clock();
  window.addEventListener("resize", resizeWorld);
  updateWorldClock();
  animateWorld();
}
function resizeWorld() {
  const mount = $("game-canvas");
  if (!renderer || !mount || !camera) return;
  const width = Math.max(mount.clientWidth, 320);
  const height = Math.max(mount.clientHeight, 240);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}
function updateWorldClock() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Tashkent" }));
  const hour = now.getHours();
  const isDay = hour >= 7 && hour < 17;
  const timeText = now.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
  if ($("world-time")) $("world-time").textContent =
    `Toshkent vaqti: ${timeText} · ${isDay ? "Kunduz" : "Tun"}`;

  if (!scene) return;
  scene.background.set(isDay ? 0x9ed0e8 : 0x101a35);
  scene.fog.color.set(isDay ? 0x9ed0e8 : 0x101a35);
  scene.children.forEach((object) => {
    if (object.isDirectionalLight) object.intensity = isDay ? 2 : 0.25;
  });
  worldObjects.forEach((house) => {
    if (house.userData.lamp) house.userData.lamp.intensity = isDay ? 0 : 2.2;
  });
}
function animateWorld() {
  if (!renderer || !player || !clock) return;
  animationFrame = requestAnimationFrame(animateWorld);
  const step = Math.min(clock.getDelta(), 0.05) * 5;
  if (moveState.forward) player.position.z -= step;
  if (moveState.back) player.position.z += step;
  if (moveState.left) player.position.x -= step;
  if (moveState.right) player.position.x += step;
  player.position.x = Math.max(-12, Math.min(12, player.position.x));
  player.position.z = Math.max(-12, Math.min(12, player.position.z));

  camera.position.lerp(
    new THREE.Vector3(player.position.x, player.position.y + 8, player.position.z + 11),
    0.08
  );
  camera.lookAt(player.position.x, player.position.y + 0.5, player.position.z);

  nearestHouse = null;
  let closest = Infinity;
  worldObjects.forEach((house) => {
    const distance = player.position.distanceTo(house.position);
    if (distance < 4 && distance < closest) {
      closest = distance;
      nearestHouse = house.userData;
    }
  });
  if ($("game-hint")) {
    $("game-hint").textContent = nearestHouse
      ? `${nearestHouse.name}ga yaqinlashdingiz. Enter tugmasini bosing.`
      : "Yoʻnalish tugmalari bilan harakatlaning. Uyga yaqinlashib, Enter tugmasini bosing.";
  }
  renderer.render(scene, camera);
}
function stopWorld() {
  if (animationFrame !== null) cancelAnimationFrame(animationFrame);
  animationFrame = null;
}
function enterHouse() {
  if (nearestHouse) openHouse(nearestHouse.id);
  else if ($("game-hint")) {
    $("game-hint").textContent = "Avval uylardan biriga yaqinlashing yoki pastdagi uy tugmasini tanlang.";
  }
}

/* OʻYIN TOPSHIRIQLARI */
function openHouse(id) {
  activeHouse = id;
  const panel = $("game-task");
  if (!panel) return;
  panel.classList.remove("hidden");
  panel.innerHTML = "<h3>Yuklanmoqda…</h3>";
  if (id === "experiments") return loadExperiments();
  if (id === "reactions") return loadReaction();
  return loadQuestion(id === "problems" ? "calculation" : "theory");
}
async function loadQuestion(type) {
  const panel = $("game-task");
  if (!panel) return;
  if (!db) {
    panel.innerHTML = "<h3>Supabase sozlanmagan</h3>";
    return;
  }
  const { data, error } = await db.from("questions")
    .select("id,topic,difficulty,question_text,points")
    .eq("question_type", type)
    .eq("is_active", true);

  if (error) {
    panel.innerHTML = `<h3>Savollar yuklanmadi</h3><p>${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!data?.length) {
    panel.innerHTML = "<h3>Hozircha savollar yoʻq</h3><p>Supabase jadvaliga savollar kiritilgach, shu yerda koʻrinadi.</p>";
    return;
  }
  const question = data[Math.floor(Math.random() * data.length)];
  panel.innerHTML = `
    <div class="eyebrow">${type === "calculation" ? "MASALA" : "NAZARIYA"} · ${escapeHtml(question.topic)}</div>
    <h3>${escapeHtml(question.question_text)}</h3>
    <p class="muted">Daraja: ${escapeHtml(question.difficulty ?? "—")} · Mukofot: ${escapeHtml(question.points)} baho</p>
    <label for="answer-entry">Javobingiz</label>
    <input id="answer-entry" placeholder="Javobni yozing">
    <button id="submit-answer" class="btn" type="button">Javobni yuborish</button>
    <p class="muted">Javoblarni tekshirish va baho berish uchun serverdagi xavfsiz tekshiruv funksiyasi ulanishi kerak.</p>`;
  $("submit-answer")?.addEventListener("click", () => {
    const answer = $("answer-entry")?.value.trim();
    if (!answer) alert("Avval javob kiriting.");
    else alert("Javob kiritildi. Avtomatik tekshiruv hozircha ulanmagan.");
  });
}
async function loadReaction() {
  const panel = $("game-task");
  if (!panel) return;
  if (!db) {
    panel.innerHTML = "<h3>Supabase sozlanmagan</h3>";
    return;
  }
  const { data, error } = await db.from("reactions")
    .select("id,topic,reactant_1,reactant_2,conditions,points")
    .eq("is_active", true);
  if (error) {
    panel.innerHTML = `<h3>Reaksiyalar yuklanmadi</h3><p>${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!data?.length) {
    panel.innerHTML = "<h3>Hozircha reaksiyalar yoʻq</h3>";
    return;
  }
  const reaction = data[Math.floor(Math.random() * data.length)];
  panel.innerHTML = `
    <div class="eyebrow">REAKSIYA · ${escapeHtml(reaction.topic)}</div>
    <h3>${escapeHtml(reaction.reactant_1)} + ${escapeHtml(reaction.reactant_2)} → ?</h3>
    <p>${escapeHtml(reaction.conditions || "Sharoit koʻrsatilmagan")}</p>
    <p class="muted">Mukofot: ${escapeHtml(reaction.points)} baho</p>
    <p>Reaksiya javoblarini tekshirish uchun server funksiyasi ulanishi kerak.</p>`;
}
async function loadExperiments() {
  const panel = $("game-task");
  if (!panel) return;
  if (!db) {
    panel.innerHTML = "<h3>Supabase sozlanmagan</h3>";
    return;
  }
  const { data, error } = await db.from("experiments")
    .select("title,topic,difficulty,objective,materials,steps,expected_observation,scientific_explanation,safety_notes")
    .eq("is_active", true);
  if (error) {
    panel.innerHTML = `<h3>Tajribalar yuklanmadi</h3><p>${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!data?.length) {
    panel.innerHTML = "<h3>Hozircha tajribalar yoʻq</h3>";
    return;
  }
  const experiment = data[Math.floor(Math.random() * data.length)];
  const materials = Array.isArray(experiment.materials) ? experiment.materials : [];
  const steps = Array.isArray(experiment.steps) ? experiment.steps : [];
  panel.innerHTML = `
    <div class="eyebrow">${escapeHtml(experiment.topic)} · ${escapeHtml(experiment.difficulty)}-daraja</div>
    <h3>${escapeHtml(experiment.title)}</h3>
    <p><b>Maqsad:</b> ${escapeHtml(experiment.objective)}</p>
    <p><b>Kerakli jihoz va moddalar:</b></p>
    <ul>${materials.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    <p><b>Bajarish tartibi:</b></p>
    <ol>${steps.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>
    <p><b>Kuzatish:</b> ${escapeHtml(experiment.expected_observation)}</p>
    <p><b>Ilmiy izoh:</b> ${escapeHtml(experiment.scientific_explanation)}</p>
    <div class="notice"><b>Xavfsizlik:</b> ${escapeHtml(experiment.safety_notes)}</div>`;
}
async function loadLeaderboard() {
  const list = $("leaderboard");
  if (!list) return;
  list.innerHTML = "<li>Umumiy reyting xavfsiz server koʻrinishi ulangach faollashadi.</li>";
}

/* BARCHA HODISALARNI ULASH */
function initEventListeners() {
  // Delegatsiya: tab tugmalari HTML keyinroq yangilansa ham ishlaydi.
  document.addEventListener("click", (event) => {
    const tabButton = event.target.closest("[data-auth-tab]");
    if (tabButton) {
      event.preventDefault();
      setAuthTab(tabButton.dataset.authTab);
    }
  });

  $("login-form")?.addEventListener("submit", signIn);
  $("signup-form")?.addEventListener("submit", signUp);
  $("logout-button")?.addEventListener("click", signOut);
  $("theme-toggle")?.addEventListener("click", toggleTheme);
  $("acid-calc")?.addEventListener("click", calculateAcidBase);
  $("solution-calc")?.addEventListener("click", calculateSolution);
  $("enter-house")?.addEventListener("click", enterHouse);

  window.addEventListener("hashchange", showRoute);

  document.querySelectorAll("[data-move]").forEach((button) => {
    const direction = button.dataset.move;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      moveState[direction] = true;
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((name) => {
      button.addEventListener(name, () => { moveState[direction] = false; });
    });
  });

  const keyMap = {
    ArrowUp:"forward", w:"forward", ArrowDown:"back", s:"back",
    ArrowLeft:"left", a:"left", ArrowRight:"right", d:"right"
  };
  window.addEventListener("keydown", (event) => {
    if (keyMap[event.key]) moveState[keyMap[event.key]] = true;
    if (event.key === "Enter" && location.hash === "#oyin") enterHouse();
  });
  window.addEventListener("keyup", (event) => {
    if (keyMap[event.key]) moveState[keyMap[event.key]] = false;
  });

  document.querySelectorAll("[data-house]").forEach((button) => {
    button.addEventListener("click", () => openHouse(button.dataset.house));
  });
}
function initSupabase() {
  if (!window.supabase?.createClient) {
    console.error("Supabase JS kutubxonasi topilmadi.");
    showMessage("Supabase kutubxonasi yuklanmadi. Internet yoki script manzilini tekshiring.", true);
    showAuth();
    return;
  }
  if (!SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY.includes("BU_YERGA")) {
    showMessage("Avval js/app.js faylidagi SUPABASE_PUBLISHABLE_KEY qiymatini kiriting.", true);
    showAuth();
    return;
  }

  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  db.auth.onAuthStateChange((_event, session) => {
    if (session?.user && session.user.id !== currentUser?.id) {
      currentUser = session.user;
      loadSession();
    } else if (!session) {
      currentUser = null;
      showAuth();
    }
  });
  loadSession();
}
function init() {
  initEventListeners();
  setAuthTab("login");
  initSupabase();
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
