/* OʻKJ — oʻyin: umumiy yordamchi funksiyalar */

export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Kadr tezligiga bogʻliq boʻlmagan silliq yaqinlashish. */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** from → to burchak farqi, [-π, π] oraligʻida. */
export function angleDelta(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function dampAngle(a, b, lambda, dt) {
  return a + angleDelta(a, b) * (1 - Math.exp(-lambda * dt));
}

/** Urugʻli tasodifiy son generatori: dunyo har safar bir xil koʻrinadi. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Sahnadagi barcha geometriya, material va teksturalarni xotiradan tozalaydi. */
export function disposeTree(root) {
  if (!root) return;
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const key of Object.keys(m)) {
        const v = m[key];
        if (v && v.isTexture) v.dispose();
      }
      m.dispose();
    }
    if (o.isInstancedMesh && o.dispose) o.dispose();
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
  });
}

export const nextFrame = () =>
  new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });

/** Toshkent vaqti (UTC+5) boʻyicha soat va daqiqa. Avvalgi oʻyindagi qoida saqlangan. */
export function tashkentClock(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value || 12);
  const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
  const total = hour * 60 + minute;
  return { hour, minute, isDay: total >= 420 && total < 1020 };
}

export function formatClock({ hour, minute, isDay }) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(hour)}:${pad(minute)} — ${isDay ? "Kunduzgi muhit" : "Tungi muhit"}`;
}
