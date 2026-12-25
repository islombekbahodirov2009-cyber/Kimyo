"use strict";

/* ============================================================
   OʻKJ — app.js
   Navigatsiya, Supabase, autentifikatsiya, hisoblagichlar
   va yangi 3D kimyo olami integratsiyasi.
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

window.sb = sb;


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

    button.textContent = labels[theme] || "Mavzu: Avto";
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


/* ===================== MANBALAR VA ILMIY TADQIQOTLAR ===================== */

function renderResources() {
  const root = $("resources-root");
  if (!root || typeof VIEWS === "undefined" || !VIEWS.resources) return;

  root.innerHTML = VIEWS.resources.render();
}

function renderResearch() {
  const root = $("research-root");
  if (!root || typeof VIEWS === "undefined" || !VIEWS.research) return;

  root.innerHTML = VIEWS.research.render();
}

function initResourcesAndResearch() {
  renderResources();
  renderResearch();

  document.addEventListener("click", event => {
    const sectionBtn = event.target.closest("[data-res-section]");
    if (!sectionBtn || typeof RESOURCES_STATE === "undefined") return;

    RESOURCES_STATE.section = sectionBtn.dataset.resSection || "all";
    renderResources();
  });

  document.addEventListener("change", event => {
    const target = event.target;
    if (!target || !target.id) return;

    if (target.id === "res-subject" || target.id === "res-sort") {
      if (VIEWS && VIEWS.resources && typeof VIEWS.resources.change === "function") {
        VIEWS.resources.change(event);
      }
    }
  });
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

  if (id === "manbalar") {
    renderResources();
  }

  if (id === "ilmiy-tadqiqotlar") {
    renderResearch();
  }

  if (id === "hisob") {
    updateProfile();
    if (window.OKJGame && typeof window.OKJGame.loadAccountDashboard === "function") {
      window.OKJGame.loadAccountDashboard();
    }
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
   3D KIMYO OLAMI — YANGI MODULLAR BILAN INTEGRATSIYA
   ============================================================ */

function initGame() {
  if (window.OKJGame && typeof window.OKJGame.open === "function") {
    window.OKJGame.open();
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
  initResourcesAndResearch();
  initCalculators();
  initEvents();
  initAuth();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
