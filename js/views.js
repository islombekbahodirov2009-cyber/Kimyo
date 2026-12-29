"use strict";
/* =====================================================================
   views.js: sahifalar (HTML) va hisoblagich formalari
   Natija hisoblash chem.js dagi funksiyalardan olinadi.
   ===================================================================== */


/* ---------- Yordamchi funksiyalar ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const SUBS = "₀₁₂₃₄₅₆₇₈₉", RX = /([A-Za-z)])(\d+)/g;
const fm = s => esc(s).replace(RX, "$1<sub>$2</sub>");                               // HTML: H2O → H₂O (pastki indeks)
const pl = s => s.replace(RX, (m, a, d) => a + d.replace(/\d/g, x => SUBS[x]));     // oddiy matn: H₂O

const opt = (arr, fn) => arr.map((x, i) => `<option value="${i}">${esc(fn(x))}</option>`).join("");
const fld = (id, label, extra) =>
  `<label for="${id}">${label}</label><input id="${id}" inputmode="decimal" autocomplete="off" ${extra || ""}>`;
const head = t =>
  `<button type="button" class="back" data-action="menu">← Hisob-kitoblarga qaytish</button><h3 class="calc-title">${t}</h3>`;

const tabsHTML = active => {
  const on = 'style="background:var(--pr);color:var(--prt)" aria-pressed="true"';
  return `<div class="hi">
    <button type="button" class="btn s" data-calc="acid" ${active === "acid" ? on : 'aria-pressed="false"'}>Kislotani aniqlash</button>
    <button type="button" class="btn s" data-calc="base" ${active === "base" ? on : 'aria-pressed="false"'}>Asosni aniqlash</button>
  </div>`;
};


/* ---------- Manbalar (Darsliklar va Olimpiada) ma'lumotlari ---------- */
const RESOURCE_ITEMS = [
  {
    id: "harvey-tahliliy-kimyo",
    category: "darsliklar",
    categoryLabel: "Darsliklar",
    subject: "Tahliliy kimyo",
    title: "Devid Harvey. Tahliliy Kimyo",
    author: "Devid Harvey (David Harvey)",
    year: 2000,
    summary: "Tahliliy kimyo asoslari, usullari va amaliy hisob-kitoblari yoritilgan oʻquv qoʻllanma/darslik.",
    fileName: "AnalChem.pdf",
    filePath: "https://collection.bccampus.ca/textbook/88UtgKQX/",
    isExternal: true,
    format: "PDF (Tashqi manba)",
    sizeLabel: "~95 MB",
    sizeBytes: 99614720,
    license: "CC BY NC-SA",
    note: "Fayl hajmi katta (~90–100 MB) boʻlgani sababli darslik tashqi rasmiy manba (BCcampus) orqali ochiladi."
  }
];

const RESEARCH_ITEMS = [
  {
    id: "plastik-maqola",
    title: "Plastik",
    author: "Ashurali oʻgʻli Andijoniy",
    year: "2026-yil, 21-dekabr",
    summary: "Plastik va mikroplastikni tushuntiruvchi ilmiy-ommabop maqola.",
    fileName: "Plastik.pdf",
    filePath: "manbalar/maqolalar/Plastik.pdf",
    format: "PDF",
    sizeBytes: 0,
    license: "Mualliflik huquqi asosida"
  },
  {
    id: "ddt-maqola",
    title: "DDT pestitsidi",
    author: "Ashurali oʻgʻli Andijoniy",
    year: "2026-yil, 29-dekabr",
    summary: "DDT pestitsidining tarixi, nerv impulslari va natriy kanallariga taʼsiri, yogʻda eruvchanligi, Oʻzbekiston tuproqlaridagi qoldiqlari hamda zararsizlantirish usullari haqidagi ilmiy maqola.",
    fileName: "DDT.pdf",
    filePath: "manbalar/maqolalar/DDT.pdf",
    format: "PDF",
    sizeBytes: 0,
    license: "Mualliflik huquqi asosida"
  }
];

const RESEARCH_STATE = {
  order: "latest" // "oldest" ("Avval oldingi") | "latest" ("Avval oxirgi")
};

function rerenderResearchView() {
  const host = $("research-list") || $("research-view") || $("view");
  if (host && VIEWS.research) {
    if (host.id === "research-list") {
      const items = getOrderedResearchItems();
      host.innerHTML = items.map(renderResearchCard).join("");
    } else if (host.id === "research-view") {
      host.innerHTML = VIEWS.research.render();
    } else if (typeof window.renderResearch === "function") {
      window.renderResearch();
    }
  } else if (typeof window.renderResearch === "function") {
    window.renderResearch();
  }
}

function getOrderedResearchItems() {
  const list = RESEARCH_ITEMS.slice();
  if (RESEARCH_STATE.order === "oldest") {
    return list;
  }
  return list.reverse();
}

function renderResearchCard(item) {
  const yearStr = String(item.year);
  const yearLabel = yearStr.includes("-yil") ? yearStr : `${yearStr}-yil`;
  return `
    <article class="card resource-card">
      <div class="resource-meta-top">
        <span class="resource-badge">Ilmiy maqola</span>
        <span class="muted">${esc(yearLabel)}</span>
      </div>
      <h3>${esc(item.title)}</h3>
      <p class="resource-author"><strong>Muallifi:</strong> ${esc(item.author)}</p>
      <p>${esc(item.summary)}</p>
      <div class="resource-specs">
        <span><strong>Formati:</strong> ${esc(item.format)}</span>
        <span><strong>Fayl:</strong> ${esc(item.fileName)}</span>
      </div>
      <div class="resource-actions">
        <a class="btn small" href="${esc(item.filePath)}" download="${esc(item.fileName)}">Yuklab olish (${esc(item.format)})</a>
      </div>
    </article>
  `;
}

const RESOURCES_STATE = {
  section: "all",       // "all" | "darsliklar" | "olimpiada"
  subject: "all",       // "all" | "Tahliliy kimyo" | "Noorganik kimyo" | "Boshqa"
  sortBy: "title-asc"   // "title-asc" | "year-desc" | "year-asc" | "author-asc" | "size-desc"
};

function renderResourceCard(item) {
  const safeUrl = esc(item.filePath);
  const safeName = esc(item.fileName);
  const actionBtn = item.isExternal
    ? `<a class="btn small" href="${safeUrl}" target="_blank" rel="noopener noreferrer">Manbaga oʻtish / Yuklab olish</a>`
    : `<a class="btn small" href="${safeUrl}" download="${safeName}">Yuklab olish (${esc(item.format)})</a>`;

  return `<article class="card resource-card">
    <div class="resource-meta-top">
      <span class="resource-badge">${esc(item.categoryLabel)}</span>
      <span class="resource-badge soft">${esc(item.subject)}</span>
      <span class="muted">${esc(String(item.year))}-yil</span>
    </div>
    <h3>${esc(item.title)}</h3>
    <p class="resource-author"><strong>Muallifi:</strong> ${esc(item.author)}</p>
    <p>${esc(item.summary)}</p>
    <div class="resource-specs">
      <span><strong>Formati:</strong> ${esc(item.format)}</span>
      <span><strong>Hajmi:</strong> ${esc(item.sizeLabel)}</span>
      <span><strong>Fayl:</strong> ${safeName}</span>
      ${item.license ? `<span><strong>Litsenziya:</strong> ${esc(item.license)}</span>` : ""}
    </div>
    ${item.note ? `<p class="note">${esc(item.note)}</p>` : ""}
    <div class="resource-actions">
      ${actionBtn}
    </div>
  </article>`;
}

function getFilteredResources() {
  const list = RESOURCE_ITEMS.filter(item => {
    if (RESOURCES_STATE.section !== "all" && item.category !== RESOURCES_STATE.section) {
      return false;
    }
    if (RESOURCES_STATE.subject !== "all" && item.subject !== RESOURCES_STATE.subject) {
      return false;
    }
    return true;
  });

  const sorted = list.slice();
  if (RESOURCES_STATE.sortBy === "title-asc") {
    sorted.sort((a, b) => a.title.localeCompare(b.title, "uz"));
  } else if (RESOURCES_STATE.sortBy === "year-desc") {
    sorted.sort((a, b) => b.year - a.year || a.title.localeCompare(b.title, "uz"));
  } else if (RESOURCES_STATE.sortBy === "year-asc") {
    sorted.sort((a, b) => a.year - b.year || a.title.localeCompare(b.title, "uz"));
  } else if (RESOURCES_STATE.sortBy === "author-asc") {
    sorted.sort((a, b) => a.author.localeCompare(b.author, "uz"));
  } else if (RESOURCES_STATE.sortBy === "size-desc") {
    sorted.sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0));
  }
  return sorted;
}


/* ---------- Natijani koʻrsatish ---------- */
function showResult(res) {
  const out = $("out");
  if (!out) return;
  if (res.errors) {
    out.innerHTML = res.errors.map(e => `<div class="msg er" role="alert">✖ ${esc(e)}</div>`).join("");
    CUR = null;
    return;
  }
  CUR = res;
  res.text = res.lines.map(pl).join("\n") + "\n" + res.finals.map(pl).join("\n");
  out.innerHTML =
    (res.warns || []).map(w => `<div class="msg wn">⚠ ${fm(w)}</div>`).join("") +
    `<div class="res">${res.lines.map(l => `<p>${fm(l)}</p>`).join("")}` +
    `${res.finals.map(f => `<p class="fin">${fm(f)}</p>`).join("")}` +
    `<p class="note">${esc(res.note)}</p></div>` +
    `<button type="button" class="btn sm s" id="cp" data-action="copy">Nusxalash</button>` +
    `<button type="button" class="btn sm s" id="sv" data-action="save">Saqlash</button>` +
    `<button type="button" class="btn sm s" id="recalc" data-action="recalc">Qayta hisoblash</button>`;
  out.scrollIntoView({behavior: "smooth", block: "nearest"});
}


/* ---------- Ekvivalent nuqta tanlovi (kislota / asos sahifalari) ---------- */
function epUI(kind) {
  const sel = $(kind === "acid" ? "ac-sel" : "bs-sel"), box = $(kind === "acid" ? "ac-ep" : "bs-ep");
  const o = (kind === "acid" ? ACIDS : BASES)[+sel.value];
  const ops = kind === "acid" ? o.opts : o.eps;
  box.innerHTML = ops
    ? `<label for="ep-sel">${kind === "acid" ? "Titrlanadigan ekvivalent nuqta" : "Yakuniy (ekvivalent) nuqta"}</label>
       <select id="ep-sel">${ops.map((x, i) =>
         `<option value="${i}">${kind === "acid"
           ? x.p + "-nuqta (" + esc(pl(x.s)) + " gacha)"
           : (x.q === 2 ? "II nuqta: CO2 ajralishigacha" : "I nuqta: HCO3⁻ gacha")}</option>`).join("")}</select>`
    : "";
}


/* ---------- Tajriba tayyorgarligi: yordamchilar ---------- */
const labItem = () => { const v = $("lb-sel").value; return v === "" ? null : LAB_ALL[+v]; };

function nfAll(it) {
  if (!it) return null;
  if (it.liquid) {
    if (it.liquid.neq) return it.liquid.neq;
    const s = $("lb-n");
    return s ? +s.value : null;
  }
  return nFactor(it);
}

function labFill() {
  const q = $("lb-q").value.trim().toLowerCase(), s = $("lb-sel");
  let h = "";
  for (const g of GROUP_ORDER) {
    const a = LAB_ALL.filter(m => m.g === g && (!q ||
      m.f.toLowerCase().includes(q) || pl(m.f).toLowerCase().includes(q) || m.n.toLowerCase().includes(q)));
    if (a.length)
      h += `<optgroup label="${esc(GN[g])}">${a.map(m =>
        `<option value="${LAB_ALL.indexOf(m)}">${esc(pl(m.f))} — ${esc(m.n)}</option>`).join("")}</optgroup>`;
  }
  s.innerHTML = h || `<option disabled value="">Topilmadi</option>`;
  if (h) s.selectedIndex = 0;
  labExtra();
  labNinfo();
}

function labExtra() {
  const it = labItem(), box = $("lb-extra");
  $("lb-nsel").innerHTML = "";
  $("lb-pu-wrap").hidden = !!(it && it.liquid);
  if (it && it.liquid) {
    box.innerHTML =
      `<label for="lb-var">Reaktivdagi konsentratsiya (yorliqqa qarab tanlang)</label>
       <select id="lb-var">${it.liquid.variants.map((v, i) =>
         `<option value="${i}">${cl(v.w)} % (ρ = ${cl(v.rho)} g/mL)${v.label ? " — " + esc(v.label) : ""}</option>`).join("")}
         <option value="custom">Oʻzim kiritaman</option></select>
       <div id="lb-cust" hidden>
         ${fld("lb-w", "Massa ulushi w (%)")}
         ${fld("lb-rho", "Zichlik ρ (g/mL)")}
       </div>`;
  } else {
    box.innerHTML = "";
  }
}

function labNinfo() {
  const it = labItem(), isN = $("lb-ct").value === "N", box = $("lb-nsel");
  $("lb-cl").textContent = isN ? "Kerakli normallik (N)" : "Kerakli konsentratsiya (mol/L)";
  if (isN && it && it.liquid && it.liquid.nopts) {
    if (!$("lb-n"))
      box.innerHTML = `<label for="lb-n">n (ekvivalentlik koeffitsiyenti)</label>
        <select id="lb-n">${it.liquid.nopts.map(n => `<option value="${n}">${n}</option>`).join("")}</select>`;
  } else {
    box.innerHTML = "";
  }
  const nf = nfAll(it);
  $("lb-nf").textContent = !isN
    ? "Molyarlik toʻgʻridan-toʻgʻri ishlatiladi."
    : (nf
        ? `Tanlangan modda uchun n = ${nf} (neytrallanish / ion almashinuv boʻyicha). Molyarlik = normallik / ${nf}.`
        : "Bu modda uchun n koeffitsiyenti belgilanmagan; molyarlik rejimini tanlang.");
}


/* ---------- Bufer: yordamchilar ---------- */
function bfInfo() {
  const p = BUFFERS[+$("bf-pair").value];
  $("bf-info").textContent = `pKa = ${cl(p.pKa)} (25 °C). Samarali pH oraligʻi: ${cl(p.range[0])}–${cl(p.range[1])}.`;
  let h = "";
  for (const role of ["HA", "A"]) {
    const d = p[role];
    if (d.liquid) {
      const liq = byF(LIQUIDS, d.liquid);
      h += `<label for="bf-lv">${esc(d.name)}: reaktivdagi konsentratsiya</label>
        <select id="bf-lv">${liq.variants.map((v, i) =>
          `<option value="${i}">${cl(v.w)} % (ρ = ${cl(v.rho)} g/mL)${v.label ? " — " + esc(v.label) : ""}</option>`).join("")}</select>`;
    } else if (d.forms.length > 1) {
      h += `<label for="bf-f${role}">${esc(d.name)}: reaktiv shakli</label>
        <select id="bf-f${role}">${d.forms.map((f, i) =>
          `<option value="${i}">${esc(pl(f.f))} (${esc(f.label)})</option>`).join("")}</select>`;
    }
  }
  $("bf-forms").innerHTML = h;
}


/* =====================================================================
   SAHIFALAR REYESTRI: har biri {render, init, run, change, input}
   ===================================================================== */
const VIEWS = {};

/* ---- Manbalar (Darsliklar va Olimpiada) ---- */
VIEWS.resources = {
  render: () => {
    const items = getFilteredResources();
    const sec = RESOURCES_STATE.section;
    const isAll = sec === "all";
    const isBooks = sec === "darsliklar";
    const isOly = sec === "olimpiada";

    return `
      <div class="resource-controls card">
        <div class="resource-tabs" role="tablist" aria-label="Manbalar boʻlimlari">
          <button type="button" class="btn small ${isAll ? "" : "secondary"}" data-res-section="all" aria-pressed="${isAll}">Barchasi</button>
          <button type="button" class="btn small ${isBooks ? "" : "secondary"}" data-res-section="darsliklar" aria-pressed="${isBooks}">Darsliklar</button>
          <button type="button" class="btn small ${isOly ? "" : "secondary"}" data-res-section="olimpiada" aria-pressed="${isOly}">Olimpiada</button>
        </div>
        <div class="resource-filters">
          <div>
            <label for="res-subject">Fan / yoʻnalish boʻyicha</label>
            <select id="res-subject">
              <option value="all" ${RESOURCES_STATE.subject === "all" ? "selected" : ""}>Barcha yoʻnalishlar</option>
              <option value="Tahliliy kimyo" ${RESOURCES_STATE.subject === "Tahliliy kimyo" ? "selected" : ""}>Tahliliy kimyo</option>
              <option value="Noorganik kimyo" ${RESOURCES_STATE.subject === "Noorganik kimyo" ? "selected" : ""}>Noorganik kimyo</option>
              <option value="Boshqa" ${RESOURCES_STATE.subject === "Boshqa" ? "selected" : ""}>Boshqa</option>
            </select>
          </div>
          <div>
            <label for="res-sort">Saralash</label>
            <select id="res-sort">
              <option value="title-asc" ${RESOURCES_STATE.sortBy === "title-asc" ? "selected" : ""}>Nomi boʻyicha (A–Z)</option>
              <option value="year-desc" ${RESOURCES_STATE.sortBy === "year-desc" ? "selected" : ""}>Yili boʻyicha (yangi → eski)</option>
              <option value="year-asc" ${RESOURCES_STATE.sortBy === "year-asc" ? "selected" : ""}>Yili boʻyicha (eski → yangi)</option>
              <option value="author-asc" ${RESOURCES_STATE.sortBy === "author-asc" ? "selected" : ""}>Muallif boʻyicha (A–Z)</option>
              <option value="size-desc" ${RESOURCES_STATE.sortBy === "size-desc" ? "selected" : ""}>Hajmi boʻyicha (katta → kichik)</option>
            </select>
          </div>
        </div>
      </div>
      <div class="resource-list">
        ${items.length
          ? items.map(renderResourceCard).join("")
          : `<div class="empty-state"><h3>Materiallar topilmadi</h3><p>Tanlangan filtr boʻyicha hozircha material mavjud emas.</p></div>`}
      </div>
    `;
  },
  change: e => {
    const id = e.target && e.target.id;
    if (id === "res-subject") {
      RESOURCES_STATE.subject = e.target.value;
      if (typeof renderResources === "function") renderResources();
    } else if (id === "res-sort") {
      RESOURCES_STATE.sortBy = e.target.value;
      if (typeof renderResources === "function") renderResources();
    }
  }
};

/* ---- Ilmiy tadqiqotlar ---- */
VIEWS.research = {
  render: () => {
    if (!RESEARCH_ITEMS.length) {
      return `<div class="empty-state"><h3>Hozirda bu xizmat mavjud emas</h3><p>Ushbu boʻlim tayyorlanmoqda.</p></div>`;
    }
    const items = getOrderedResearchItems();
    const isOldest = RESEARCH_STATE.order === "oldest";
    const isLatest = RESEARCH_STATE.order === "latest";
    return `
      <div class="resource-controls card">
        <div class="resource-tabs" role="group" aria-label="Maqolalar joylashish tartibi">
          <button type="button" class="btn small ${isOldest ? "" : "secondary"}" data-research-order="oldest" aria-pressed="${isOldest}">Avval oldingi</button>
          <button type="button" class="btn small ${isLatest ? "" : "secondary"}" data-research-order="latest" aria-pressed="${isLatest}">Avval oxirgi</button>
        </div>
      </div>
      <div class="resource-list" id="research-list">
        ${items.map(renderResearchCard).join("")}
      </div>
    `;
  },
  click: e => {
    const btn = e.target && e.target.closest && e.target.closest("[data-research-order]");
    if (!btn) return;
    const nextOrder = btn.getAttribute("data-research-order");
    if (nextOrder === "oldest" || nextOrder === "latest") {
      RESEARCH_STATE.order = nextOrder;
      rerenderResearchView();
    }
  }
};

/* ---- 1. Kislotani aniqlash ---- */
VIEWS.acid = {
  render: () => head("Kislota-asos titrlash hisob-kitobi") + tabsHTML("acid") +
    `<form id="calc-form" class="card" novalidate>
      ${fld("ac-vb", "NaOH hajmi (mL)")}
      ${fld("ac-cb", "NaOH molyarligi (mol/L)")}
      ${fld("ac-vs", "Kislota namunasi hajmi (mL)")}
      <label for="ac-sel">Namunadagi kislota</label>
      <select id="ac-sel">${opt(ACIDS, a => pl(a.f) + " — " + a.n)}</select>
      <div id="ac-ep"></div>
      <button type="submit" class="btn">Hisoblash</button>
    </form><div id="out"></div>`,
  init: () => epUI("acid"),
  change: e => { if (e.target.id === "ac-sel") epUI("acid"); },
  run: () => {
    const R = readNums({
      vb: [$("ac-vb").value, "NaOH hajmi"],
      cb: [$("ac-cb").value, "NaOH molyarligi"],
      vs: [$("ac-vs").value, "Namuna hajmi"]
    });
    if (R.errors.length) return showResult({errors: R.errors});
    showResult(acidTitration(R.n.vb, R.n.cb, R.n.vs, ACIDS[+$("ac-sel").value], $("ep-sel") ? +$("ep-sel").value : 0));
  }
};

/* ---- 1b. Asosni aniqlash ---- */
VIEWS.base = {
  render: () => head("Kislota-asos titrlash hisob-kitobi") + tabsHTML("base") +
    `<form id="calc-form" class="card" novalidate>
      <label for="bs-ta">Standart kislota</label>
      <select id="bs-ta">${Object.keys(TA).map(k => `<option value="${k}">${esc(pl(k))}</option>`).join("")}</select>
      ${fld("bs-va", "Standart kislota hajmi (mL)")}
      ${fld("bs-ca", "Standart kislota molyarligi (mol/L)")}
      ${fld("bs-vs", "Asos namunasi hajmi (mL)")}
      <label for="bs-sel">Namunadagi asos</label>
      <select id="bs-sel">${opt(BASES, a => pl(a.f) + " — " + a.n)}</select>
      <div id="bs-ep"></div>
      <button type="submit" class="btn">Hisoblash</button>
    </form><div id="out"></div>`,
  init: () => epUI("base"),
  change: e => { if (e.target.id === "bs-sel") epUI("base"); },
  run: () => {
    const R = readNums({
      va: [$("bs-va").value, "Standart kislota hajmi"],
      ca: [$("bs-ca").value, "Standart kislota molyarligi"],
      vs: [$("bs-vs").value, "Asos namunasi hajmi"]
    });
    if (R.errors.length) return showResult({errors: R.errors});
    showResult(baseTitration(R.n.va, R.n.ca, R.n.vs, BASES[+$("bs-sel").value], TA[$("bs-ta").value], $("ep-sel") ? +$("ep-sel").value : 0));
  }
};

/* ---- 2. Tajriba tayyorgarligi ---- */
VIEWS.lab = {
  render: () => head("Tajriba tayyorgarligi") +
    `<form id="calc-form" class="card" novalidate>
      <label for="lb-q">Modda (nom yoki formula boʻyicha qidiring)</label>
      <input id="lb-q" type="search" placeholder="masalan: HCl, NaCl, sulfat" autocomplete="off">
      <select id="lb-sel" size="6" aria-label="Modda tanlash" style="margin-top:8px"></select>
      <div id="lb-extra"></div>
      <label for="lb-ct">Konsentratsiya turi</label>
      <select id="lb-ct"><option value="M">Molyarlik (mol/L)</option><option value="N">Normallik (N)</option></select>
      <label for="lb-c" id="lb-cl">Kerakli konsentratsiya (mol/L)</label>
      <input id="lb-c" inputmode="decimal" autocomplete="off">
      <p class="note" id="lb-nf"></p>
      <div id="lb-nsel"></div>
      <label for="lb-v">Eritma hajmi</label>
      <div class="hi">
        <input id="lb-v" inputmode="decimal" autocomplete="off">
        <select id="lb-u" aria-label="Hajm birligi"><option>mL</option><option>L</option></select>
      </div>
      <div id="lb-pu-wrap">
        ${fld("lb-pu", "Moddaning tozaligi (%)", 'value="100"')}
      </div>
      <button type="submit" class="btn">Hisoblash</button>
    </form><div id="out"></div>`,
  init: () => labFill(),
  input: e => { if (e.target.id === "lb-q") labFill(); },
  change: e => {
    const id = e.target.id;
    if (id === "lb-sel") { labExtra(); labNinfo(); }
    else if (id === "lb-ct" || id === "lb-n") labNinfo();
    else if (id === "lb-var") $("lb-cust").hidden = $("lb-var").value !== "custom";
  },
  run: () => {
    const it = labItem();
    if (!it) return showResult({errors: ["Modda tanlanmagan."]});
    const isN = $("lb-ct").value === "N", unit = $("lb-u").value;
    const cLabel = isN ? "Normallik" : "Konsentratsiya";

    if (it.liquid) {
      const L = it.liquid, vsel = $("lb-var").value;
      const defs = {cT: [$("lb-c").value, cLabel], V: [$("lb-v").value, "Hajm"]};
      if (vsel === "custom") {
        defs.w = [$("lb-w").value, "Massa ulushi"];
        defs.rho = [$("lb-rho").value, "Zichlik"];
      }
      const R = readNums(defs);
      if (R.errors.length) return showResult({errors: R.errors});
      let wv, rho;
      if (vsel === "custom") { wv = R.n.w; rho = R.n.rho; }
      else { const v = L.variants[+vsel]; wv = tab(v.w); rho = tab(v.rho); }
      const neq = isN ? nfAll(it) : null;
      showResult(liquidPrep({liq: L, wv, rho, cT: R.n.cT, V: R.n.V, unit, isN, neq}));
    } else {
      const R = readNums({
        c: [$("lb-c").value, cLabel],
        v: [$("lb-v").value, "Hajm"],
        p: [$("lb-pu").value, "Tozalik"]
      });
      if (R.errors.length) return showResult({errors: R.errors});
      showResult(solidPrep({m: it, c: R.n.c, V: R.n.v, P: R.n.p, unit, isN, nf: nFactor(it)}));
    }
  }
};

/* ---- 3. Xlor miqdori ---- */
VIEWS.chloride = {
  render: () => head("Xlor miqdori (tuproqli eritmada)") +
    `<form id="calc-form" class="card" novalidate>
      <p class="note">Standart tayyorlash nisbati: ${CHLORIDE.soilMass} g tuproq + ${CHLORIDE.water} mL suv.</p>
      <label for="cl-f">Namuna tayyorlash usuli</label>
      <select id="cl-f">
        <option value="unfiltered">Filtrlamasdan (hisobiy hajm: ${cl(CHLORIDE.totalUnfiltered)} mL)</option>
        <option value="filtered">Filtrlab (hisobiy hajm: ${cl(CHLORIDE.totalFiltered)} mL)</option>
      </select>
      ${fld("cl-a", "Titrlash uchun olingan namuna hajmi (mL)", 'placeholder="Masalan: 10"')}
      ${fld("cl-c", "AgNO3 eritmasining molyarligi (mol/L)", 'placeholder="Masalan: 0,0100"')}
      ${fld("cl-v", "Sarflangan AgNO3 eritmasi hajmi (mL)", 'placeholder="Masalan: 2,50"')}
      <button type="submit" class="btn">Xlor miqdorini hisoblash</button>
    </form><div id="out"></div>`,
  run: () => {
    const R = readNums({
      a: [$("cl-a").value, "Olingan namuna hajmi"],
      c: [$("cl-c").value, "AgNO3 molyarligi"],
      v: [$("cl-v").value, "Sarflangan AgNO3 hajmi"]
    });
    if (R.errors.length) return showResult({errors: R.errors});
    showResult(chlorideCalc(R.n.a, R.n.c, R.n.v, $("cl-f").value === "filtered"));
  }
};

/* ---- 4. Bufer eritma ---- */
VIEWS.buffer = {
  render: () => head("Bufer eritma tayyorlash (pH)") +
    `<form id="calc-form" class="card" novalidate>
      <label for="bf-pair">Bufer juftligi</label>
      <select id="bf-pair">${opt(BUFFERS, b => b.name + " (pKa " + cl(b.pKa) + ")")}</select>
      <p class="note" id="bf-info"></p>
      ${fld("bf-ph", "Kerakli pH", 'placeholder="Masalan: 7,40"')}
      <label for="bf-v">Tayyorlanadigan hajm</label>
      <div class="hi">
        <input id="bf-v" inputmode="decimal" autocomplete="off">
        <select id="bf-u" aria-label="Hajm birligi"><option>mL</option><option>L</option></select>
      </div>
      ${fld("bf-c", "Umumiy bufer konsentratsiyasi (mol/L)", 'value="0,1" list="bf-cl"')}
      <datalist id="bf-cl"><option value="0,05"></option><option value="0,1"></option><option value="0,2"></option></datalist>
      <div id="bf-forms"></div>
      ${fld("bf-pu", "Qattiq reaktivlar tozaligi (%)", 'value="100"')}
      <button type="submit" class="btn">Hisoblash</button>
    </form><div id="out"></div>`,
  init: () => bfInfo(),
  change: e => { if (e.target.id === "bf-pair") bfInfo(); },
  run: () => {
    const R = readNums({
      pH: [$("bf-ph").value, "pH", {allowZero: true}],
      V: [$("bf-v").value, "Hajm"],
      C: [$("bf-c").value, "Umumiy konsentratsiya"],
      P: [$("bf-pu").value, "Tozalik"]
    });
    if (R.errors.length) return showResult({errors: R.errors});
    showResult(bufferPrep({
      pair: BUFFERS[+$("bf-pair").value],
      pH: R.n.pH, V: R.n.V, unit: $("bf-u").value, C: R.n.C, P: R.n.P,
      iHA: $("bf-fHA") ? +$("bf-fHA").value : 0,
      iA: $("bf-fA") ? +$("bf-fA").value : 0,
      lv: $("bf-lv") ? +$("bf-lv").value : 0
    }));
  }
};

/* ---- Saqlangan hisoblar ---- */
VIEWS.hist = {
  render: () => {
    const h = loadHist();
    return head("Saqlangan hisoblar") +
      (h.map(x => `<div class="card"><p class="note">${esc(x.t)}</p><pre>${esc(x.x)}</pre></div>`).join("") ||
        `<p class="sub">Hozircha boʻsh.</p>`) +
      `<button type="button" class="btn s" data-action="hist-clear">Tozalash</button>`;
  }
};

/* ---- Testlar ---- */
VIEWS.tests = {
  render: () => {
    const T = runTests();
    return head("Hisoblash testlari") +
      `<table>${T.map(r =>
        `<tr><td>${fm(r[0])}</td><td>${fu(+r[1], 5)}</td><td>${r[2]}</td><td>${r[3] ? "✅" : "❌"}</td></tr>`).join("")}</table>
       <p class="note">Qoʻlda tekshirilgan: boʻsh maydon, manfiy qiymat, vergulli kasr (0,1), gidratlar, navigatsiya.</p>`;
  }
};
