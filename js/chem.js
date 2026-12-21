"use strict";
/* =====================================================================
   chem.js: hisoblash yadrosi
   Bu faylda document / ekran bilan bogʻliq hech narsa YOʻQ.
   Funksiyalar faqat qiymat qabul qilib, natija obyekti qaytaradi:
     {errors:[...]}  yoki  {warns, lines, finals, note, data}
   ===================================================================== */


/* ---------- Yordamchi funksiyalar ---------- */
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const co  = n => n > 1 ? n : "";
const byF = (arr, f) => arr.find(x => x.f === f);

/* Suzuvchi nuqta "axlati"ni tozalab, vergul bilan chiqaradi: 0.0011000000000000001 → 0,0011 */
const cl = x => String(+Number(x).toPrecision(12)).replace(".", ",");

function sfOf(s) {
  return Math.max(1, String(s).replace(/^[+-]/, "").replace(".", "").replace(/^0+/, "").length);
}

/* n ta muhim raqamga yaxlitlash (katta va kichik sonlarda ham xatosiz) */
function fmt(x, n) {
  if (!isFinite(x)) return "—";
  if (x === 0) return "0";
  let s = x.toPrecision(n);
  if (/e/i.test(s)) {
    const e = Math.floor(Math.log10(Math.abs(x)));
    s = Number(s).toFixed(Math.max(0, Math.min(20, n - 1 - e)));
  }
  return s;
}
const fu = (x, n) => fmt(x, n).replace(".", ",");   // oʻzbekcha: vergul

/* Jadvaldagi qiymatni "kiritilgan son" shakliga keltiradi */
const tab = x => ({v: x, s: String(x), d: String(x).replace(".", ","), sf: 99});

/* Matndan son oʻqish. Vergul ham, nuqta ham qabul qilinadi. */
function parseNum(raw, label, opts) {
  opts = opts || {};
  const d = String(raw == null ? "" : raw).trim();
  if (!d) return {err: label + ": maydon boʻsh."};
  const s = d.replace(",", ".");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return {err: label + ": notoʻgʻri son."};
  const v = parseFloat(s);
  if (v < 0) return {err: label + ": manfiy qiymat qabul qilinmaydi."};
  if (v === 0 && !opts.allowZero) return {err: label + ": nol qiymat qabul qilinmaydi."};
  return {v, s, d, sf: sfOf(s)};
}

/* defs = {kalit: [matn, nom, {allowZero}]} → {n:{kalit: son}, errors:[...]} */
function readNums(defs) {
  const n = {}, errors = [];
  for (const k in defs) {
    const r = parseNum(defs[k][0], defs[k][1], defs[k][2]);
    if (r.err) errors.push(r.err); else n[k] = r;
  }
  return {n, errors};
}

/* Eng kam muhim raqam (kamida 2, koʻpi bilan 8) */
function sfMin(list) {
  const a = list.filter(Boolean).map(x => x.sf);
  return Math.min(8, Math.max(2, Math.min(...a)));
}


/* ---------- Formula tahlilchisi (molyar massa) ---------- */
function formulaMass(str) {
  let i = 0;
  const num = () => {
    let d = "";
    while (i < str.length && /\d/.test(str[i])) d += str[i++];
    return d ? +d : 1;
  };
  function group(close) {
    let total = 0;
    while (i < str.length) {
      const ch = str[i];
      if (ch === "(" || ch === "[") {
        const want = ch === "(" ? ")" : "]";
        i++;
        const g = group(want);
        if (str[i] !== want) throw new Error("Qavs yopilmagan");
        i++;
        total += g * num();
      } else if (ch === ")" || ch === "]") {
        if (close === ch) return total;
        throw new Error("Ortiqcha yopuvchi qavs");
      } else if (/[A-Z]/.test(ch)) {
        let e = ch;
        i++;
        if (i < str.length && /[a-z]/.test(str[i])) e += str[i++];
        if (!Object.prototype.hasOwnProperty.call(AT, e)) throw new Error("Nomaʼlum element: " + e);
        total += AT[e] * num();
      } else {
        throw new Error("Notoʻgʻri belgi: " + ch);
      }
    }
    if (close) throw new Error("Qavs yopilmagan");
    return total;
  }
  return group(null);
}

/* Gidratli formulalar ham: CuSO4·5H2O, CuSO4*5H2O */
function parseF(s) {
  s = (s || "").replace(/\s/g, "");
  if (!s) throw new Error("Formula kiritilmadi");
  let t = 0;
  for (const p of s.split(/[·*.]/)) {
    const m = p.match(/^(\d+)?(.+)$/);
    if (!m) throw new Error("Notoʻgʻri formula");
    t += (m[1] ? +m[1] : 1) * formulaMass(m[2]);
  }
  return t;
}


/* ---------- Normallik koeffitsiyenti (qattiq moddalar) ---------- */
function nFactor(m) {
  if (!m) return null;
  if (m.g === "k") return NF_ACID[m.f.split("·")[0]] || null;
  if (m.g === "a") {
    if (m.f === "NH3") return 1;
    const z = m.f.match(/\(OH\)(\d*)|OH(\d*)/);
    return z ? +(z[1] || z[2] || 1) : null;
  }
  if (m.g === "s") return NF_SALT[m.f] || null;
  return null;
}


/* ---------- Titrlash yadrosi ---------- */
function calcAcid(vb, cb, vs, p) {
  const nb = cb * vb / 1000, na = nb / p;
  return {nb, na, C: na / (vs / 1000)};
}

function saltF(B, A) {
  const g = gcd(B.c, A.pa), x = A.pa / g, y = B.c / g;
  return {
    x,
    s: (B.poly && x > 1 ? "(" + B.cat + ")" + x : B.cat + (x > 1 ? x : "")) +
       (A.poly && y > 1 ? "(" + A.an + ")" + y : A.an + (y > 1 ? y : ""))
  };
}

function runBase(vA, cA, vs, B, A, q, ep1) {
  const g = gcd(q, A.pa), b = A.pa / g, a = q / g, S = saltF(B, A);
  let rhs;
  if (B.t === "co3" && ep1) {
    rhs = co(b) + B.cat + "HCO3 + " + S.s;
  } else {
    rhs = co(b * B.nc / S.x) + S.s;
    if (B.t === "oh") rhs += " + " + co(b * q) + "H2O";
    if (B.t === "co3") rhs += " + " + co(b) + "CO2 + " + co(b) + "H2O";
  }
  const eq = co(b) + B.f + " + " + co(a) + A.f + " → " + rhs;
  const nA = cA * vA / 1000, nB = nA * b / a;
  return {b, a, eq, nA, nB, C: nB / (vs / 1000)};
}

/* Kislotani NaOH bilan titrlash natijasi */
function acidTitration(vb, cb, vs, A, ei) {
  if (A.block) return {errors: [A.block]};
  const W = [];
  if (vb.v > 1000 || vs.v > 1000) W.push("Hajm 1000 mL dan katta — qiymatni tekshiring.");
  if (cb.v > 20) W.push("Molyarlik 20 mol/L dan katta — fizik jihatdan mumkin emas.");
  const sf = sfMin([vb, cb, vs]);
  const o = A.opts ? Object.assign({}, A, A.opts[ei || 0]) : A;
  if (o.warn) W.push(o.warn);
  if (o.ind) W.push("Indikator: " + o.ind + ".");
  const r = calcAcid(vb.v, cb.v, vs.v, o.p);
  const eq = o.p === 1
    ? A.f + " + NaOH → " + o.s + " + H2O"
    : A.f + " + " + o.p + "NaOH → " + o.s + " + " + o.p + "H2O";
  return {
    warns: W, note: TEXTS.sigfig + " " + TEXTS.note, data: r,
    lines: [
      `Kislota: ${A.n} (${A.f})`,
      `Asosligi / titrlangan protonlar: ${o.p}`,
      `Reaksiya: ${eq}`,
      `Nisbat n(${A.f}) : n(NaOH) = 1 : ${o.p}`,
      `n(NaOH) = C × V = ${cb.d} × ${cl(vb.v / 1000)} = ${fu(r.nb, sf)} mol`,
      `n(${A.f}) = n(NaOH) × 1/${o.p} = ${fu(r.na, sf)} mol`,
      `C(${A.f}) = n / V = ${fu(r.na, sf)} / ${cl(vs.v / 1000)} L`
    ],
    finals: [`C(${A.f}) = ${fu(r.C, sf)} mol/L`]
  };
}

/* Asosni standart kislota bilan titrlash natijasi */
function baseTitration(va, ca, vs, B, A, ei) {
  if (B.block) return {errors: [B.block]};
  if (A.f === "H2SO4" && B.f === "Ca(OH)2")
    return {errors: ["H2SO4 + Ca(OH)2: CaSO4 choʻkmasi hosil boʻladi; ekvivalent nuqta aniq emas. HCl yoki HNO3 tanlang."]};
  if (A.f === "H2SO4" && B.f === "Ba(OH)2")
    return {errors: ["H2SO4 + Ba(OH)2: BaSO4 choʻkadi; bu juftlik mos emas. HCl yoki HNO3 tanlang."]};
  const W = [];
  if (va.v > 1000 || vs.v > 1000) W.push("Hajm 1000 mL dan katta — qiymatni tekshiring.");
  if (ca.v > 20) W.push("Molyarlik 20 mol/L dan katta — fizik jihatdan mumkin emas.");
  const sf = sfMin([va, ca, vs]);
  const e = B.eps ? B.eps[ei || 0] : B, q = e.q || B.q;
  if (B.warn) W.push(B.warn);
  if (e.warn) W.push(e.warn);
  if (B.ind || e.ind) W.push("Indikator: " + (e.ind || B.ind) + ".");
  const r = runBase(va.v, ca.v, vs.v, B, A, q, B.t === "co3" && q === 1);
  return {
    warns: W, note: TEXTS.sigfig + " " + TEXTS.note, data: r,
    lines: [
      `Asos: ${B.n} (${B.f})`,
      `Reaksiya: ${r.eq}`,
      `Nisbat n(${B.f}) : n(${A.f}) = ${r.b} : ${r.a}`,
      `n(${A.f}) = C × V = ${ca.d} × ${cl(va.v / 1000)} = ${fu(r.nA, sf)} mol`,
      `n(${B.f}) = n(${A.f}) × ${r.b}/${r.a} = ${fu(r.nB, sf)} mol`,
      `C(${B.f}) = n / V = ${fu(r.nB, sf)} / ${cl(vs.v / 1000)} L`
    ],
    finals: [`C(${B.f}) = ${fu(r.C, sf)} mol/L`]
  };
}


/* ---------- Tajriba tayyorgarligi: qattiq moddalar ---------- */
const labMass = (c, vL, M, P) => c * vL * M * 100 / P;

function solidPrep(o) {
  const {m, c, V, P, unit, isN, nf} = o, E = [], W = [];
  if (P.v > 100) E.push("Tozalik 100% dan oshmasligi kerak.");
  if (E.length) return {errors: E};
  if (m.f === "H2O") return {errors: ["Suv erituvchi hisoblanadi; molyar konsentratsiya bilan massasini hisoblash mazmunsiz."]};
  if (isN && !nf) return {errors: ["Tanlangan modda uchun normallikni molyarlikka oʻtkazish koeffitsiyenti (n) belgilanmagan. Molyarlik rejimini tanlang."]};
  let M;
  try { M = parseF(m.f); } catch (e) { return {errors: [e.message]}; }

  const molarity = isN ? c.v / nf : c.v;
  const L = unit === "L" ? V.v : V.v / 1000;
  if (molarity > 20) W.push("Molyarlik 20 mol/L dan katta — qiymatni tekshiring.");
  if (L > 20) W.push("Hajm juda katta — qiymatni tekshiring.");
  const amount = molarity * L, mt = amount * M, mr = mt * 100 / P.v, sf = 4;

  if (m.s) {
    const an = parseF(m.f.split("·")[0]);
    const pm = mt * an / M / (L * 1000 / 100);
    if (pm > m.s)
      W.push(`Eruvchanlik chegarasidan oshadi: ≈${fu(pm, 3)} g/100 mL (suvsiz hisobda) > ≈${cl(m.s)} g/100 mL (20 °C). Eritma hosil boʻlmasligi mumkin.`);
  } else if (m.f !== "C3H8O3") {
    W.push("Bu modda uchun eruvchanlik tekshiruvi yoʻq.");
  }

  return {
    warns: W, note: TEXTS.solid + " " + TEXTS.note, data: {M, amount, mt, mr},
    lines: [
      `Modda: ${m.n}`,
      `Formula: ${m.f}`,
      `Molyar massa: ${fu(M, 5)} g/mol`,
      ...(isN
        ? [`Kiritilgan normallik: ${c.d} N`,
           `Ekvivalentlik koeffitsiyenti: n = ${nf}`,
           `C(M) = C(N) / n = ${c.d} / ${nf} = ${fu(molarity, 5)} mol/L`]
        : [`Kiritilgan molyarlik: ${c.d} mol/L`]),
      `Eritma hajmi: ${V.d} ${unit} (${fu(L * 1000, 4)} mL)`,
      `Tozalik: ${P.d}%`,
      `n(modda) = C(M) × V = ${fu(molarity, 5)} × ${fu(L, 4)} = ${fu(amount, 4)} mol`,
      `m = n × M = ${fu(amount, 4)} × ${fu(M, 5)} = ${fu(mt, sf)} g`,
      `m(haqiqiy) = m × 100 / P = ${fu(mt, sf)} × 100 / ${P.d}`
    ],
    finals: [`Yakuniy natija: ${fu(mr, sf)} g ${m.f}`]
  };
}


/* ---------- Tajriba tayyorgarligi: suyuq reaktivlar (natija hajmda) ---------- */
function liquidPrep(o) {
  const {liq, wv, rho, cT, V, unit, isN, neq} = o, E = [], W = [];
  if (wv.v > 100) E.push("Massa ulushi 100 % dan oshmasligi kerak.");
  if (rho.v < 0.5 || rho.v > 2.5) E.push("Zichlik 0,5–2,5 g/mL oraligʻida boʻlishi kerak.");
  if (isN && !neq) E.push("Normallikni molyarlikka oʻtkazish uchun n koeffitsiyenti belgilanmagan. Molyarlik rejimini tanlang.");
  if (E.length) return {errors: E};

  const M = parseF(liq.f);
  const Cs = 10 * wv.v * rho.v / M;                 // zaxira eritma molyarligi
  const Cm = isN ? cT.v / neq : cT.v;
  const L = unit === "L" ? V.v : V.v / 1000;
  if (Cm > Cs * (1 + 1e-9))
    return {errors: [`Kerakli konsentratsiya zaxira eritmadan yuqori: ${liq.f} ${wv.d} % dan eng koʻpi bilan ≈${fu(Cs, 3)} mol/L tayyorlash mumkin.`]};

  const n = Cm * L, msof = n * M, mst = msof * 100 / wv.v;
  const Vst = mst / rho.v;                           // mL
  const Vcheck = n / Cs * 1000;                      // ikkinchi usul (tekshiruv)

  W.push(TEXTS.liquidVolume);
  if (Vst < 1) W.push(TEXTS.smallVolume);
  if (L > 20) W.push("Hajm juda katta — qiymatni tekshiring.");
  if (liq.safety) W.push("Xavfsizlik: " + liq.safety);

  return {
    warns: W, note: TEXTS.note, data: {M, Cs, n, Vst, Vcheck, mst},
    lines: [
      `Reaktiv: ${liq.n} (${liq.f}), w = ${wv.d} %, ρ = ${rho.d} g/mL`,
      `Molyar massa: ${fu(M, 5)} g/mol`,
      `C(zaxira) = 10 × w × ρ / M = 10 × ${wv.d} × ${rho.d} / ${fu(M, 5)} = ${fu(Cs, 4)} mol/L`,
      ...(isN
        ? [`Kiritilgan normallik: ${cT.d} N`,
           `n = ${neq}; C(M) = C(N) / n = ${cT.d} / ${neq} = ${fu(Cm, 5)} mol/L`]
        : [`Kerakli konsentratsiya: ${cT.d} mol/L`]),
      `Tayyorlanadigan hajm: ${V.d} ${unit}`,
      `n = C × V = ${fu(Cm, 5)} × ${cl(L)} = ${fu(n, 4)} mol`,
      `m(sof) = n × M = ${fu(n, 4)} × ${fu(M, 5)} = ${fu(msof, 4)} g`,
      `m(zaxira) = m(sof) × 100 / w = ${fu(mst, 4)} g`,
      `V(zaxira) = m(zaxira) / ρ = ${fu(mst, 4)} / ${rho.d} = ${fu(Vst, 4)} mL`,
      TEXTS.liquidSteps
    ],
    finals: [`V(${liq.f}, ${wv.d} %) = ${fu(Vst, 4)} mL`]
  };
}


/* ---------- Bufer eritma (Henderson–Hasselbalch) ---------- */
function bufferPrep(o) {
  const {pair, pH, V, unit, C, P, iHA, iA, lv} = o, E = [], W = [];
  if (pH.v > 14) E.push("pH 0–14 oraligʻida boʻlishi kerak.");
  if (P.v > 100) E.push("Tozalik 100% dan oshmasligi kerak.");
  if (E.length) return {errors: E};

  const d = pH.v - pair.pKa, ad = Math.abs(d);
  if (ad > 1.5) {
    let best = BUFFERS[0];
    BUFFERS.forEach(b => { if (Math.abs(pH.v - b.pKa) < Math.abs(pH.v - best.pKa)) best = b; });
    const ok = Math.abs(pH.v - best.pKa) <= 1.5;
    return {errors: [
      `${pair.name} bufer (pKa = ${cl(pair.pKa)}) pH ${pH.d} uchun mos emas: samarali oraligʻi ${cl(pair.range[0])}–${cl(pair.range[1])}. ` +
      (ok ? `Tavsiya: ${best.name} bufer (pKa = ${cl(best.pKa)}).`
          : `Roʻyxatdagi juftliklar orasida bu pH uchun mos keladigani yoʻq (eng yaqini: ${best.name}).`)
    ]};
  }
  if (pair.note) W.push(pair.note);
  if (ad > 1) W.push("pH bufer juftligining pKa qiymatidan 1 birlikdan koʻp farq qiladi: bufer sigʻimi past.");

  const r = Math.pow(10, d);
  const L = unit === "L" ? V.v : V.v / 1000;
  const cA = C.v * r / (1 + r), cHA = C.v / (1 + r);
  const beta = 2.303 * C.v * r / Math.pow(1 + r, 2);

  const mk = (role, conc) => {
    const def = pair[role], nmol = conc * L;
    if (def.liquid) {
      const liq = byF(LIQUIDS, def.liquid), v = liq.variants[lv] || liq.variants[0];
      const M = parseF(liq.f), Vst = nmol * M * 100 / (v.w * v.rho);
      return {role, type:"liquid", name:def.name, f:liq.f, M, conc, nmol, w:v.w, rho:v.rho, Vst};
    }
    const form = def.forms[role === "HA" ? iHA : iA] || def.forms[0];
    const M = parseF(form.f), m = nmol * M / (P.v / 100);
    return {role, type:"solid", name:def.name, f:form.f, label:form.label, M, conc, nmol, m};
  };
  const cHAo = mk("HA", cHA), cAo = mk("A", cA);
  const comps = [cHAo, cAo];

  comps.forEach(c => {
    if (c.type === "solid" && c.m < 0.05) W.push(`${c.f}: massa juda kichik (< 0,05 g). Kattaroq hajm yoki umumiy konsentratsiyani tanlang.`);
    if (c.type === "liquid" && c.Vst < 1) W.push(`${c.f}: ${TEXTS.smallVolume}`);
  });

  /* Teskari tekshiruv: tarozi (0,001 g) va pipetka (0,01 mL) aniqligiga yaxlitlangach pH */
  const rn = c => c.type === "solid"
    ? (Math.round(c.m * 1000) / 1000) * (P.v / 100) / c.M
    : (Math.round(c.Vst * 100) / 100) * c.w * c.rho / (c.M * 100);
  const nHAr = rn(cHAo), nAr = rn(cAo);
  if (nHAr > 0 && nAr > 0) {
    const back = pair.pKa + Math.log10(nAr / nHAr);
    if (Math.abs(back - pH.v) > 0.02)
      W.push(`Oʻlchov yaxlitlangach pH ≈ ${fu(back, 3)} ga oʻzgaradi (kerakli ${pH.d}). Kattaroq hajm yoki aniqroq oʻlchash asbobini tanlang.`);
  } else {
    W.push("Juda kichik miqdor: tarozida yoki pipetkada oʻlchab boʻlmaydi.");
  }
  W.push(TEXTS.bufferIdeal);

  const lines = [
    `Juftlik: ${pair.name} (pKa = ${cl(pair.pKa)}, 25 °C)`,
    `Kerakli pH: ${pH.d}; hajm: ${V.d} ${unit}; umumiy konsentratsiya: ${C.d} mol/L`,
    `r = [A⁻]/[HA] = 10^(pH − pKa) = 10^(${pH.d} − ${cl(pair.pKa)}) = ${fu(r, 4)}`,
    `[A⁻] = C × r / (1 + r) = ${fu(cA, 4)} mol/L`,
    `[HA] = C / (1 + r) = ${fu(cHA, 4)} mol/L`,
    `Bufer sigʻimi: β = 2,303 × C × r / (1 + r)² = ${fu(beta, 3)} mol/(L·pH)`
  ];
  const finals = [];
  comps.forEach(c => {
    const tag = c.role === "A" ? "A⁻" : "HA";
    lines.push(`${tag}: ${c.name} (${c.f}), M = ${fu(c.M, 5)} g/mol`);
    lines.push(`n(${tag}) = [${tag}] × V = ${fu(c.conc, 4)} × ${cl(L)} = ${fu(c.nmol, 4)} mol`);
    if (c.type === "solid") {
      lines.push(`m = n × M / (tozalik/100) = ${fu(c.nmol, 4)} × ${fu(c.M, 5)} / ${cl(P.v / 100)} = ${fu(c.m, 4)} g`);
      finals.push(`${c.f}: ${fu(c.m, 4)} g`);
    } else {
      lines.push(`V = n × M × 100 / (w × ρ) = ${fu(c.Vst, 4)} mL (w = ${cl(c.w)} %, ρ = ${cl(c.rho)} g/mL)`);
      finals.push(`${c.f} (${cl(c.w)} % eritma): ${fu(c.Vst, 4)} mL`);
    }
  });
  lines.push(TEXTS.bufferSteps);

  return {warns: W, note: TEXTS.note, lines, finals, data: {r, cA, cHA, beta, comps}};
}


/* ---------- Tuproqdagi xlor (argentometriya) ---------- */
function chlorideCalc(a, c, v, filtered) {
  const total = filtered ? CHLORIDE.totalFiltered : CHLORIDE.totalUnfiltered;
  const soil = CHLORIDE.soilMass;
  if (a.v > total)
    return {errors: [`Namuna hajmi boshlangʻich eritma hajmidan (${cl(total)} mL) katta boʻlishi mumkin emas.`]};
  const nAl = c.v * (v.v / 1000), scale = total / a.v, nTot = nAl * scale;
  const mCl = nTot * CHLORIDE.MCl, w = mCl / soil * 100, W = [];
  if (!filtered)
    W.push("Filtrlanmagan suspenziyadan olingan namuna bir jinsli boʻlmasligi mumkin. Tuproq zarrachalari va suyuqlik taqsimoti natijaga taʼsir qilishi sababli xlor miqdori natijasida qoʻshimcha xatolik boʻlishi mumkin.");
  return {
    warns: W,
    note: `Hisob ${soil} g tuproq namunasiga nisbatan bajarildi. Hisobda Ag+ va Cl− 1:1 mol nisbatda reaksiyaga kirishadi. ` + TEXTS.note,
    data: {nAl, scale, nTot, mCl, w},
    lines: [
      `Tuproq massasi: ${soil} g`,
      `Suv hajmi: ${CHLORIDE.water} mL`,
      `Namuna tayyorlash: ${filtered ? "filtrlangan" : "filtrlanmagan"}`,
      `Hisobiy boshlangʻich hajm: ${cl(total)} mL`,
      `Titrlash uchun olingan namuna: ${a.d} mL`,
      `AgNO3 molyarligi: ${c.d} mol/L`,
      `Sarflangan AgNO3 hajmi: ${v.d} mL`,
      `n(AgNO3) = C × V = ${c.d} × ${cl(v.v / 1000)} = ${fu(nAl, 6)} mol`,
      `Ag+ : Cl− = 1 : 1`,
      `Umumiy eritmaga oʻtkazish koeffitsiyenti: ${cl(total)} / ${a.d} = ${fu(scale, 5)}`,
      `${soil} g tuproqdagi jami n(Cl−): ${fu(nTot, 6)} mol`,
      `m(Cl−) = n × M = ${fu(nTot, 6)} × ${cl(CHLORIDE.MCl)} = ${fu(mCl, 5)} g`
    ],
    finals: [`Xlorning massa ulushi = ${fu(w, 4)} %`]
  };
}


/* ---------- Testlar: [nom, olingan, kutilgan, oʻtdimi] ---------- */
function runTests() {
  const T = [];
  const t = (n, got, exp, tol) => T.push([n, got, exp, Math.abs(got - exp) <= tol]);
  const N = s => parseNum(s, "x");

  t("1. HCl titrlash (mol/L)", calcAcid(10, .1, 10, 1).C, .1, 1e-9);
  t("2. H2SO4 titrlash", calcAcid(10, .1, 5, 2).C, .1, 1e-9);
  t("3. Limon kislota", calcAcid(15, .1, 5, 3).C, .1, 1e-9);
  t("4. NaCl 0,1 M, 250 mL (g)", labMass(.1, .25, parseF("NaCl"), 100), 1.461, .0005);
  t("5. CuSO4·5H2O 0,1 M, 100 mL (g)", labMass(.1, .1, parseF("CuSO4·5H2O"), 100), 2.497, .001);
  t("6. Na2CO3 (II nuqta) / HCl", runBase(20, .1, 10, byF(BASES, "Na2CO3"), TA.HCl, 2).C, .1, 1e-9);
  t("7. Ca(OH)2 / HCl", runBase(20, .1, 10, byF(BASES, "Ca(OH)2"), TA.HCl, 2).C, .1, 1e-9);

  t("M(H2SO4)", parseF("H2SO4"), 98.07, .02);
  t("M(Al2(SO4)3)", parseF("Al2(SO4)3"), 342.13, .02);
  t("M(KAl(SO4)2·12H2O)", parseF("KAl(SO4)2·12H2O"), 474.37, .02);
  t("M([Cu(NH3)4]SO4)", parseF("[Cu(NH3)4]SO4"), 227.76, .05);

  let bad = 0;
  try { parseF("Xx2"); } catch (e) { bad++; }
  try { parseF("Ca(OH"); } catch (e) { bad++; }
  try { parseF("CaOH)2"); } catch (e) { bad++; }
  t("Notoʻgʻri formulalar rad etiladi", bad, 3, 0);

  t("fmt katta son (123456,7 → 123500)", Number(fmt(123456.7, 4)), 123500, 0);
  t("Suzuvchi nuqta tozalash (1,1/1000)", cl(1.1 / 1000) === "0,0011" ? 1 : 0, 1, 0);

  const hcl = liquidPrep({liq:byF(LIQUIDS, "HCl"), wv:tab(37), rho:tab(1.19), cT:N("0,1"), V:N("1"), unit:"L", isN:false, neq:1});
  t("HCl 37 %, 0,1 M, 1 L (mL)", hcl.data.Vst, 8.28, .01);
  t("HCl: ikki usul bir xil", hcl.data.Vst, hcl.data.Vcheck, 1e-9);
  const h2 = liquidPrep({liq:byF(LIQUIDS, "H2SO4"), wv:tab(98), rho:tab(1.84), cT:N("0,5"), V:N("1"), unit:"L", isN:false, neq:2});
  t("H2SO4 98 %, 0,5 M, 1 L (mL)", h2.data.Vst, 27.19, .02);

  const ph = bufferPrep({pair:BUFFERS.find(b => b.id === "phosphate"), pH:N("7,40"), V:N("1"), unit:"L", C:N("0,1"), P:N("100"), iHA:0, iA:0, lv:0});
  t("Fosfat pH 7,40: NaH2PO4 (g)", ph.data.comps[0].m, 4.71, .01);
  t("Fosfat pH 7,40: Na2HPO4 (g)", ph.data.comps[1].m, 8.63, .01);
  const ac = bufferPrep({pair:BUFFERS.find(b => b.id === "acetate"), pH:N("5,00"), V:N("500"), unit:"mL", C:N("0,1"), P:N("100"), iHA:0, iA:0, lv:0});
  t("Atsetat pH 5,00: CH3COOH (mL)", ac.data.comps[0].Vst, 1.05, .005);
  t("Atsetat pH 5,00: CH3COONa (g)", ac.data.comps[1].m, 2.60, .005);

  return T;
}
