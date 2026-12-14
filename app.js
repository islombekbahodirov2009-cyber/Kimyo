"use strict";
/* =====================================================================
   app.js: navigatsiya, mavzu (Kun/Tun/Avto), uch nuqta menyusi, hodisalar
   ===================================================================== */

let CUR = null;     // oxirgi natija (nusxalash / saqlash uchun)
let CALC = null;    // ochiq hisoblagich nomi

const HIST_KEY = "kimyo_h";
const THEME_KEY = "kimyo_tema";


/* ---------- Saqlangan hisoblar ---------- */
function loadHist() {
  try { return JSON.parse(localStorage.getItem(HIST_KEY) || "[]"); } catch (e) { return []; }
}

function saveCur() {
  const b = $("sv");
  if (!CUR || !b) return;
  try {
    const h = loadHist();
    if (h.some(x => x.x === CUR.text)) { b.textContent = "Allaqachon saqlangan"; return; }
    h.unshift({t: new Date().toLocaleString("uz"), x: CUR.text});
    localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(0, 30)));
    b.textContent = "Saqlandi ✓";
  } catch (e) {
    b.textContent = "Saqlab boʻlmadi";
  }
}

function copyCur() {
  const b = $("cp");
  if (!CUR || !b) return;
  const t = CUR.text;
  const ok = () => { b.textContent = "Nusxalandi ✓"; };
  const fallback = () => {
    const a = document.createElement("textarea");
    a.value = t;
    document.body.appendChild(a);
    a.select();
    try { document.execCommand("copy"); ok(); } catch (e) { b.textContent = "Nusxalab boʻlmadi"; }
    a.remove();
  };
  try {
    navigator.clipboard.writeText(t).then(ok, fallback);
  } catch (e) {
    fallback();
  }
}


/* ---------- Hisoblagichlarni ochish / yopish ---------- */
function openCalc(id) {
  const v = VIEWS[id];
  if (!v) return;
  CALC = id;
  CUR = null;
  $("calc-root").innerHTML = v.render();
  const nav = document.querySelector("#hisob-kitoblar nav");
  if (nav) nav.hidden = true;
  if (v.init) v.init();
  window.scrollTo(0, 0);
}

function closeCalc() {
  CALC = null;
  CUR = null;
  const root = $("calc-root");
  if (root) root.innerHTML = "";
  const nav = document.querySelector("#hisob-kitoblar nav");
  if (nav) nav.hidden = false;
}

function runCurrent() {
  const v = CALC && VIEWS[CALC];
  if (v && v.run) v.run();
}


/* ---------- Hodisalar (butun hujjat boʻyicha) ---------- */
document.addEventListener("click", e => {
  const c = e.target.closest("[data-calc]");
  if (c) { openCalc(c.dataset.calc); return; }

  const a = e.target.closest("[data-action]");
  if (!a) return;
  switch (a.dataset.action) {
    case "menu":       closeCalc(); break;
    case "copy":       copyCur(); break;
    case "save":       saveCur(); break;
    case "recalc":     runCurrent(); break;
    case "hist-clear":
      try { localStorage.removeItem(HIST_KEY); } catch (x) {}
      openCalc("hist");
      break;
  }
});

document.addEventListener("submit", e => {
  if (e.target.id === "calc-form") {
    e.preventDefault();      // Enter tugmasi ham hisoblaydi
    runCurrent();
  }
});

document.addEventListener("change", e => {
  const v = CALC && VIEWS[CALC];
  if (v && v.change) v.change(e);
});

document.addEventListener("input", e => {
  const v = CALC && VIEWS[CALC];
  if (v && v.input) v.input(e);
});


/* ---------- Mavzu: Avto → Kun → Tun ---------- */
const THEME_COLORS = {light: "#F2FBF6", dark: "#0A1411"};
const THEME_LABELS = {auto: "Mavzu: Avto", light: "Mavzu: Kun", dark: "Mavzu: Tun"};

function getTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "auto";
  } catch (e) {
    return "auto";
  }
}

function applyTheme(t) {
  const root = document.documentElement;
  if (t === "auto") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", t);

  const label = $("theme-label");
  if (label) label.textContent = THEME_LABELS[t];

  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    if (!m.dataset.def) m.dataset.def = m.content;
    m.content = t === "auto" ? m.dataset.def : THEME_COLORS[t];
  });
}

function initTheme() {
  applyTheme(getTheme());
  const btn = $("theme-toggle");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const next = {auto: "light", light: "dark", dark: "auto"}[getTheme()];
    try {
      if (next === "auto") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch (e) {}
    applyTheme(next);
  });
}


/* ---------- Uch nuqta menyusi ---------- */
function initMenu() {
  const menu = $("menu");
  if (!menu) return;
  const summary = menu.querySelector("summary");
  const links = Array.from(menu.querySelectorAll("a"));

  const close = focusBack => {
    if (menu.open) {
      menu.open = false;
      if (focusBack) summary.focus();
    }
  };

  menu.addEventListener("toggle", () => summary.setAttribute("aria-expanded", String(menu.open)));
  summary.setAttribute("aria-expanded", "false");

  /* Tashqariga bosish */
  document.addEventListener("click", e => {
    if (menu.open && !menu.contains(e.target)) close(false);
  });

  /* Esc va yoʻnalish tugmalari */
  document.addEventListener("keydown", e => {
    if (!menu.open) return;
    if (e.key === "Escape") { close(true); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const i = links.indexOf(document.activeElement);
      const n = e.key === "ArrowDown"
        ? (i + 1) % links.length
        : (i <= 0 ? links.length - 1 : i - 1);
      links[n].focus();
    }
  });

  /* Boʻlim tanlanganda menyu yopiladi */
  links.forEach(a => a.addEventListener("click", () => {
    close(false);
    /* Allaqachon shu boʻlimda boʻlsa va hisoblagich ochiq boʻlsa, roʻyxatga qaytadi */
    if (a.getAttribute("href") === "#hisob-kitoblar" && location.hash === "#hisob-kitoblar") closeCalc();
  }));
}


/* ---------- Manzillar (hash) ---------- */
const LEGACY = {
  "#home": "#bosh-sahifa", "#about": "#bosh-sahifa",
  "#research": "#ilmiy-tadqiqotlar", "#resources": "#ilmiy-manbalar",
  "#calculations": "#hisob-kitoblar",
  "#acid": "#hisob-kitoblar", "#base": "#hisob-kitoblar", "#lab": "#hisob-kitoblar",
  "#chloride": "#hisob-kitoblar", "#hist": "#hisob-kitoblar", "#tests": "#hisob-kitoblar"
};

function onHash() {
  const h = location.hash;
  if (LEGACY[h]) {
    location.replace(location.pathname + location.search + LEGACY[h]);
    return;
  }
  if (h !== "#hisob-kitoblar") closeCalc();
  if (!h || /^#(bosh-sahifa|ilmiy-tadqiqotlar|ilmiy-manbalar|hisob-kitoblar)$/.test(h)) window.scrollTo(0, 0);
}


/* ---------- Ishga tushirish ---------- */
initTheme();
initMenu();
window.addEventListener("hashchange", onHash);
onHash();
