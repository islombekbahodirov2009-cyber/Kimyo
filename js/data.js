"use strict";
/* =====================================================================
   data.js: oʻzgarmas qiymatlar va matnlar
   Bu faylda hisoblash mantigʻi yoʻq, faqat maʼlumot.
   Bu yerdagi sonlarni (eruvchanlik, zichlik, pKa) ishonchli manbadan
   tekshirib chiqing: yorliq / CRC Handbook / IUPAC.
   ===================================================================== */


/* ---------- 1. MATNLAR (bir joyda: oson tahrirlash uchun) ---------- */
const TEXTS = {
  note: "Natijalar oʻquv va hisoblash maqsadida; professional laboratoriya oʻlchov asboblari oʻrnini bosmaydi.",

  sigfig: "Natija kiritilgan qiymatlarning eng kam muhim raqamiga qarab yaxlitlandi (kamida 2 ta). Aniqroq natija uchun qiymatlarni oxirgi nollari bilan kiriting (masalan, 10,00).",

  solid: "Hisoblangan massa nazariy qiymatdir. Eritmaning yakuniy hajmi oʻlchov kolbasida belgilangan hajmgacha yetkaziladi. Eritma tayyorlashdan oldin moddaning xavfsizlik maʼlumotlari va eruvchanligini tekshiring.",

  /* Siz soʻragan xabar (suyuq reaktivlar uchun) */
  liquidVolume: "Hisoblangan hajm taxminiy. Hosil boʻladigan eritmaning yakuniy hajmi aniq emas (suyuqliklar aralashganda hajm oʻzgarishi mumkin), shuning uchun natijada biroz xatolik boʻlishi mumkin. Haqiqiy konsentratsiya yorliqdagi foiz va zichlikka, haroratga hamda oʻlchash asbobining aniqligiga ham bogʻliq. Yuqori aniqlik kerak boʻlsa, tayyorlangan eritmani standartlang (titrlang).",

  liquidSteps: "Tayyorlash tartibi: oʻlchov kolbasiga taxminan ⅓ hajm suv soling → hisoblangan hajmdagi reaktivni ehtiyotkorlik bilan qoʻshing → aralashtirib, kerak boʻlsa sovuting → belgigacha suv yetkazing.",

  smallVolume: "Juda kichik hajm (1 mL dan kam): pipetka xatosi katta boʻladi. Avval 10 baravar suyultirilgan oraliq eritma tayyorlang yoki kattaroq hajm tanlang.",

  bufferIdeal: "Hisob ideal eritma (Henderson–Hasselbalch) uchun. Real pH ion kuchi, harorat va reaktiv tozaligiga qarab 0,1–0,4 birlikka farq qilishi mumkin. Eritmani tayyorlagach, pH-metrda tekshiring va kerak boʻlsa, oz miqdor kislota yoki ishqor bilan toʻgʻrilang.",

  bufferSteps: "Tayyorlash tartibi: komponentlarni oʻlchang → oʻlchov kolbasida taxminan 80 % hajm suvda eriting → pH-metr bilan pH ni tekshiring, kerak boʻlsa toʻgʻrilang → belgigacha suv yetkazib, aralashtiring."
};


/* ---------- 2. ATOM MASSALARI (g/mol, IUPAC qisqartirilgan qiymatlar) ---------- */
const AT = {
  H:1.008, He:4.0026, Li:6.94, Be:9.0122, B:10.81, C:12.011, N:14.007, O:15.999, F:18.998, Ne:20.180,
  Na:22.990, Mg:24.305, Al:26.982, Si:28.085, P:30.974, S:32.06, Cl:35.45, Ar:39.948,
  K:39.098, Ca:40.078, Sc:44.956, Ti:47.867, V:50.942, Cr:51.996, Mn:54.938, Fe:55.845,
  Co:58.933, Ni:58.693, Cu:63.546, Zn:65.38, Ga:69.723, Ge:72.630, As:74.922, Se:78.971,
  Br:79.904, Kr:83.798, Rb:85.468, Sr:87.62, Y:88.906, Zr:91.224, Mo:95.95, Ag:107.868,
  Cd:112.414, Sn:118.710, Sb:121.760, Te:127.60, I:126.904, Xe:131.293, Cs:132.905,
  Ba:137.327, W:183.84, Pt:195.084, Au:196.967, Hg:200.592, Pb:207.2, Bi:208.980, U:238.029
};


/* ---------- 3. TITRLASH MAʼLUMOTLARI ---------- */
const ACIDS = [
  {f:"HCl", n:"Xlorid kislota", p:1, s:"NaCl"},
  {f:"HNO3", n:"Nitrat kislota", p:1, s:"NaNO3"},
  {f:"H2SO4", n:"Sulfat kislota", p:2, s:"Na2SO4"},
  {f:"H3PO4", n:"Fosfat kislota", opts:[
    {p:1, s:"NaH2PO4", ind:"metiloranj yoki bromkrezol yashili (pH≈4,7)"},
    {p:2, s:"Na2HPO4", ind:"timolftalein (pH≈9,8)"},
    {p:3, s:"Na3PO4", warn:"Uchinchi ekvivalent nuqta (pKa3≈12,3) oddiy indikator bilan aniq kuzatilmaydi; natija taxminiy."}]},
  {f:"CH3COOH", n:"Sirka kislota", p:1, s:"CH3COONa", ind:"fenolftalein (kuchsiz kislota)"},
  {f:"HCOOH", n:"Chumoli kislota", p:1, s:"HCOONa", ind:"fenolftalein (kuchsiz kislota)"},
  {f:"H2C2O4", n:"Oksalat kislota", p:2, s:"Na2C2O4", ind:"fenolftalein"},
  {f:"HBr", n:"Bromid kislota", p:1, s:"NaBr"},
  {f:"HI", n:"Yodid kislota", p:1, s:"NaI"},
  {f:"HClO4", n:"Perxlorat kislota", p:1, s:"NaClO4"},
  {f:"H2SO3", n:"Sulfit kislota", p:2, s:"Na2SO3", warn:"Sulfit kislota beqaror (SO2 ajraladi, oksidlanadi); natija ishonchsiz boʻlishi mumkin."},
  {f:"H2CO3", n:"Karbonat kislota", block:"Karbonat kislota faqat CO2 eritmasi sifatida mavjud; uni NaOH bilan aniq titrlash sharti belgilanmagan."},
  {f:"HF", n:"Ftorid kislota", p:1, s:"NaF", warn:"HF juda xavfli; oʻquv laboratoriyasida ishlatilmaydi. Shisha idish zararlanadi. Faqat hisob uchun."},
  {f:"C6H8O7", n:"Limon kislota", p:3, s:"Na3C6H5O7", ind:"fenolftalein (toʻliq neytrallanish)"},
  {f:"C4H6O6", n:"Vino kislota", p:2, s:"Na2C4H4O6", ind:"fenolftalein"},
  {f:"C3H6O3", n:"Sut kislota", p:1, s:"NaC3H5O3", ind:"fenolftalein"},
  {f:"C6H5COOH", n:"Benzoy kislota (C7H6O2)", p:1, s:"C6H5COONa", ind:"fenolftalein", warn:"Suvda kam eriydi; titrlash uchun spirtli yoki isitilgan eritma kerak boʻlishi mumkin."}
];

const BASES = [
  {f:"NaOH", n:"Natriy gidroksid", t:"oh", cat:"Na", c:1, nc:1, q:1},
  {f:"KOH", n:"Kaliy gidroksid", t:"oh", cat:"K", c:1, nc:1, q:1},
  {f:"LiOH", n:"Litiy gidroksid", t:"oh", cat:"Li", c:1, nc:1, q:1},
  {f:"Ca(OH)2", n:"Kalsiy gidroksid", t:"oh", cat:"Ca", c:2, nc:1, q:2, warn:"Ca(OH)2 kam eriydi (≈0,02 mol/L); namuna toʻliq erigan boʻlishi shart."},
  {f:"Ba(OH)2", n:"Bariy gidroksid", t:"oh", cat:"Ba", c:2, nc:1, q:2, warn:"Bariy birikmalari zaharli. Faqat hisob uchun."},
  {f:"Mg(OH)2", n:"Magniy gidroksid", block:"Mg(OH)2 suvda deyarli erimaydi; toʻgʻridan-toʻgʻri titrlash mumkin emas (teskari titrlash kerak)."},
  {f:"NH3", n:"Ammiak (suvli eritma)", t:"nh3", cat:"NH4", poly:1, c:1, nc:1, q:1, ind:"metil qizili yoki metiloranj (pH≈5); fenolftalein MOS EMAS"},
  {f:"Na2CO3", n:"Natriy karbonat", t:"co3", cat:"Na", c:1, nc:2, eps:[
    {q:2, ind:"metiloranj (II ekvivalent nuqta, CO2 ajralishi; yaqinida eritmani qaynatish tavsiya etiladi)"},
    {q:1, ind:"fenolftalein (I nuqta, HCO3⁻ gacha)", warn:"I ekvivalent nuqta (pH≈8,3) egri oʻtadi, aniqlik past."}]},
  {f:"K2CO3", n:"Kaliy karbonat", t:"co3", cat:"K", c:1, nc:2, eps:[
    {q:2, ind:"metiloranj (II nuqta, CO2 ajralishi)"},
    {q:1, ind:"fenolftalein (I nuqta)", warn:"I ekvivalent nuqta aniqligi past."}]}
];

const TA = {
  HCl:   {f:"HCl",   pa:1, an:"Cl"},
  H2SO4: {f:"H2SO4", pa:2, an:"SO4", poly:1},
  HNO3:  {f:"HNO3",  pa:1, an:"NO3", poly:1}
};


/* ---------- 4. SUYUQ REAKTIVLAR (tijoriy eritmalar, 20 °C) ----------
   w = massa ulushi (%), rho = zichlik (g/mL).
   Yorliqdagi qiymat bilan tekshiring. neq = ekvivalentlik koeffitsiyenti (n). */
const LIQUIDS = [
  {f:"HCl", n:"Xlorid kislota", neq:1,
   variants:[{w:37, rho:1.19}],
   safety:"HCl tutaydi: tortma shkafda ishlang, koʻz va qoʻlni himoyalang."},
  {f:"HNO3", n:"Nitrat kislota", neq:1,
   variants:[{w:65, rho:1.39}, {w:70, rho:1.41}],
   safety:"HNO3 kuchli oksidlovchi va tutaydi: tortma shkafda ishlang, organik moddalardan uzoqda saqlang."},
  {f:"H2SO4", n:"Sulfat kislota", neq:2,
   variants:[{w:98, rho:1.84}, {w:96, rho:1.84}],
   safety:"Kislotani suvga sekin qoʻshing (aksincha emas) va sovitib turing: kuchli issiqlik ajraladi."},
  {f:"H3PO4", n:"Fosfat kislota", neq:null, nopts:[1, 2, 3],
   variants:[{w:85, rho:1.69}],
   safety:"Teri va koʻzni himoyalang; quyuq (yopishqoq) eritma."},
  {f:"CH3COOH", n:"Sirka kislota", neq:1,
   variants:[{w:99.8, rho:1.049, label:"muz sirka"}, {w:70, rho:1.069}],
   safety:"Muz sirka 16,6 °C da qotadi; bugʻi oʻtkir va yonuvchan. Tortma shkafda ishlang."},
  {f:"HCOOH", n:"Chumoli kislota", neq:1,
   variants:[{w:85, rho:1.20}, {w:98, rho:1.22}],
   safety:"Chumoli kislota terini kuydiradi; tortma shkafda ishlang."},
  {f:"NH3", n:"Ammiak (suvli eritma)", neq:1,
   variants:[{w:25, rho:0.907}],
   safety:"Ammiak uchuvchan va oʻtkir hidli: tortma shkafda ishlang. Konsentratsiyasi vaqt oʻtishi bilan kamayadi (yorliqdagi qiymat eskirgan boʻlishi mumkin)."}
];


/* ---------- 5. QATTIQ (va boshqa) MODDALAR ----------
   s = eruvchanlik, g/100 mL suv (≈20 °C, suvsiz modda hisobida); null = tekshirilmaydi.
   g: k = qattiq kislota, a = asos, s = tuz, o = organik, b = boshqa */
const LAB = [
  {g:"k", f:"H2C2O4",        n:"Oksalat kislota (suvsiz)",        s:9.5},
  {g:"k", f:"H2C2O4·2H2O",   n:"Oksalat kislota dihidrat",        s:9.5},
  {g:"k", f:"C6H8O7",        n:"Limon kislota (suvsiz)",          s:59},
  {g:"k", f:"C6H8O7·H2O",    n:"Limon kislota monogidrat",        s:59},
  {g:"k", f:"C4H6O6",        n:"Vino kislota",                    s:null},

  {g:"a", f:"NaOH",     n:"Natriy gidroksid",  s:109},
  {g:"a", f:"KOH",      n:"Kaliy gidroksid",   s:112},
  {g:"a", f:"LiOH",     n:"Litiy gidroksid",   s:12.8},
  {g:"a", f:"Ca(OH)2",  n:"Kalsiy gidroksid",  s:0.17},
  {g:"a", f:"Mg(OH)2",  n:"Magniy gidroksid",  s:0.0009},

  {g:"s", f:"AgNO3",            n:"Kumush nitrat",                   s:216},
  {g:"s", f:"NaCl",             n:"Natriy xlorid",                   s:36},
  {g:"s", f:"KCl",              n:"Kaliy xlorid",                    s:34},
  {g:"s", f:"Na2CO3",           n:"Natriy karbonat (suvsiz)",        s:21.5},
  {g:"s", f:"Na2CO3·10H2O",     n:"Natriy karbonat dekagidrat",      s:21.5},
  {g:"s", f:"NaHCO3",           n:"Natriy gidrokarbonat",            s:9.6},
  {g:"s", f:"Na2SO4",           n:"Natriy sulfat (suvsiz)",          s:19.5},
  {g:"s", f:"K2SO4",            n:"Kaliy sulfat",                    s:11.1},
  {g:"s", f:"CuSO4",            n:"Mis(II) sulfat (suvsiz)",         s:20.7},
  {g:"s", f:"CuSO4·5H2O",       n:"Mis(II) sulfat pentagidrat",      s:20.7},
  {g:"s", f:"FeSO4·7H2O",       n:"Temir(II) sulfat geptagidrat",    s:26},
  {g:"s", f:"FeCl3·6H2O",       n:"Temir(III) xlorid geksagidrat",   s:91},
  {g:"s", f:"MgSO4·7H2O",       n:"Magniy sulfat geptagidrat",       s:35},
  {g:"s", f:"CaCl2·2H2O",       n:"Kalsiy xlorid digidrat",          s:74},
  {g:"s", f:"Na2S2O3·5H2O",     n:"Natriy tiosulfat pentagidrat",    s:70},
  {g:"s", f:"KNO3",             n:"Kaliy nitrat",                    s:31.6},
  {g:"s", f:"NaNO3",            n:"Natriy nitrat",                   s:88},
  {g:"s", f:"NH4Cl",            n:"Ammoniy xlorid",                  s:37},
  {g:"s", f:"NH4NO3",           n:"Ammoniy nitrat",                  s:192},
  {g:"s", f:"KAl(SO4)2·12H2O",  n:"Alyuminiy-kaliy achchiqtosh",     s:5.9},
  {g:"s", f:"KI",               n:"Kaliy yodid",                     s:144},

  {g:"o", f:"C6H12O6",   n:"Glyukoza",              s:91},
  {g:"o", f:"C12H22O11", n:"Saxaroza",              s:200},
  {g:"o", f:"C3H8O3",    n:"Glitserin",             s:null},
  {g:"o", f:"CH4N2O",    n:"Karbamid (mochevina)",  s:108},

  {g:"b", f:"H2O", n:"Distillangan suv", s:null}
];

/* Tanlov roʻyxati: avval suyuq reaktivlar, keyin qolganlari */
const LAB_ALL = LIQUIDS
  .map(l => ({g:"l", f:l.f, n:l.n + " (tijoriy eritma)", s:null, liquid:l}))
  .concat(LAB);

const GN = {
  l:"Suyuq reaktivlar (tijoriy eritmalar)",
  k:"Qattiq kislotalar",
  a:"Asoslar",
  s:"Tuzlar",
  o:"Organik moddalar",
  b:"Boshqa moddalar"
};
const GROUP_ORDER = ["l", "k", "a", "s", "o", "b"];


/* ---------- 6. NORMALLIK: ekvivalentlik koeffitsiyenti n ----------
   n neytrallanish / ion almashinuv / choʻktirish boʻyicha (zaryad mantigʻi).
   null = reaksiyaga bogʻliq (oksidlanish-qaytarilishda har xil), shuning uchun belgilanmagan. */
const NF_ACID = {"H2C2O4":2, "C6H8O7":3, "C4H6O6":2};
const NF_SALT = {
  "AgNO3":1, "NaCl":1, "KCl":1, "Na2CO3":2, "Na2CO3·10H2O":2, "NaHCO3":1,
  "Na2SO4":2, "K2SO4":2, "MgSO4·7H2O":2, "CaCl2·2H2O":2, "KNO3":1, "NaNO3":1,
  "NH4Cl":1, "NH4NO3":1, "KAl(SO4)2·12H2O":4, "KI":1,
  "CuSO4":null, "CuSO4·5H2O":null, "FeSO4·7H2O":null, "FeCl3·6H2O":null, "Na2S2O3·5H2O":null
};


/* ---------- 7. BUFER JUFTLIKLARI (25 °C) ----------
   HA = kislota shakli, A = asos shakli (A⁻).
   forms: qattiq reaktivning shakllari (suvsiz / gidrat), liquid: LIQUIDS dagi formula. */
const BUFFERS = [
  {id:"acetate", name:"Atsetat", pKa:4.76, range:[3.8, 5.8],
   HA:{name:"Sirka kislota", liquid:"CH3COOH"},
   A:{name:"Natriy atsetat", forms:[
     {f:"CH3COONa", label:"suvsiz"},
     {f:"CH3COONa·3H2O", label:"trigidrat"}]},
   note:""},

  {id:"phosphate", name:"Fosfat", pKa:7.21, range:[6.2, 8.2],
   HA:{name:"Natriy digidrofosfat", forms:[
     {f:"NaH2PO4", label:"suvsiz"},
     {f:"NaH2PO4·H2O", label:"monogidrat"},
     {f:"NaH2PO4·2H2O", label:"digidrat"}]},
   A:{name:"Dinatriy gidrofosfat", forms:[
     {f:"Na2HPO4", label:"suvsiz"},
     {f:"Na2HPO4·2H2O", label:"digidrat"},
     {f:"Na2HPO4·7H2O", label:"geptagidrat"},
     {f:"Na2HPO4·12H2O", label:"dodekagidrat"}]},
   note:"Fosfat bufer 0,1 M da real pH odatda kutilganidan biroz past chiqishi mumkin."},

  {id:"tris", name:"Tris", pKa:8.07, range:[7.1, 9.1],
   HA:{name:"Tris·HCl", forms:[{f:"C4H11NO3·HCl", label:"gidroxlorid"}]},
   A:{name:"Tris (asos)", forms:[{f:"C4H11NO3", label:"asos"}]},
   note:"Tris buferining pH i haroratga sezgir (≈ −0,03 pH/°C); pKa 25 °C uchun berilgan."},

  {id:"ammonia", name:"Ammiak", pKa:9.25, range:[8.3, 10.3],
   HA:{name:"Ammoniy xlorid", forms:[{f:"NH4Cl", label:"suvsiz"}]},
   A:{name:"Ammiak (suvli eritma)", liquid:"NH3"},
   note:"Ammiakli bufer haroratga sezgir; NH3 uchuvchan, idishni yopib saqlang."},

  {id:"carbonate", name:"Karbonat", pKa:10.33, range:[9.3, 11.3],
   HA:{name:"Natriy gidrokarbonat", forms:[{f:"NaHCO3", label:"suvsiz"}]},
   A:{name:"Natriy karbonat", forms:[
     {f:"Na2CO3", label:"suvsiz"},
     {f:"Na2CO3·10H2O", label:"dekagidrat"}]},
   note:"Karbonat bufer havodagi CO2 bilan taʼsirlashadi: idishni yoping, yangi tayyorlang."}
];


/* ---------- 8. XLOR (tuproq) HISOBI UCHUN QIYMATLAR ----------
   DIQQAT: totalFiltered va totalUnfiltered qiymatlarining asosi (qaysi protokol)
   tasdiqlanishi kerak. Oʻzgartirsangiz, hisob avtomatik oʻzgaradi. */
const CHLORIDE = {
  soilMass: 40,          // g tuproq
  water: 200,            // mL suv
  totalUnfiltered: 215.1,// mL (hisobiy hajm, filtrlamasdan)
  totalFiltered: 250,    // mL (hisobiy hajm, filtrlab)
  MCl: 35.45             // g/mol
};
