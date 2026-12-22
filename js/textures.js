/* OʻKJ — oʻyin: kod bilan chiziladigan teksturalar (tashqi rasm kerak emas) */
import * as THREE from "three";
import { createCanvas, mulberry32 } from "./util.js";

function finish(canvas, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function speckle(ctx, w, h, rng, count, palette, minR, maxR) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
    const r = minR + rng() * (maxR - minR);
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function grassTexture(repeat = 90) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext("2d");
  const rng = mulberry32(11);
  ctx.fillStyle = "#6aa957";
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, rng, 900, ["#5c9a4a", "#77b861", "#639f52", "#82c26c"], 1, 3.2);
  ctx.strokeStyle = "rgba(40,90,40,0.25)";
  for (let i = 0; i < 260; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 5, y - 3 - rng() * 5);
    ctx.stroke();
  }
  return finish(c, repeat, repeat);
}

export function pathTexture(repeatX = 1, repeatY = 1) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext("2d");
  const rng = mulberry32(23);
  ctx.fillStyle = "#d9c79d";
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, rng, 700, ["#c9b58a", "#e6d6ae", "#bfaa7d", "#d2bf94"], 1, 4.5);
  ctx.strokeStyle = "rgba(120,100,60,0.18)";
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.arc(rng() * 256, rng() * 256, 6 + rng() * 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  return finish(c, repeatX, repeatY);
}

export function plasterTexture(base = "#e9d3a8", repeatX = 1, repeatY = 1) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext("2d");
  const rng = mulberry32(37);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, rng, 1100, ["rgba(255,255,255,0.10)", "rgba(0,0,0,0.06)", "rgba(120,90,50,0.07)"], 1, 5);
  return finish(c, repeatX, repeatY);
}

export function stoneTexture(base = "#a9a9a2", repeatX = 1, repeatY = 1) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext("2d");
  const rng = mulberry32(41);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "rgba(40,40,40,0.35)";
  ctx.lineWidth = 2;
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    const y = (r * 256) / rows;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const offset = r % 2 ? 32 : 0;
    for (let x = offset; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 256 / rows);
      ctx.stroke();
    }
  }
  speckle(ctx, 256, 256, rng, 500, ["rgba(255,255,255,0.12)", "rgba(0,0,0,0.10)"], 1, 4);
  return finish(c, repeatX, repeatY);
}

export function roofTexture(base = "#b5532f", repeatX = 4, repeatY = 2) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 8;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols + 1; k++) {
      const x = k * cw + (r % 2 ? cw / 2 : 0) - cw / 2;
      ctx.fillStyle = (r + k) % 3 === 0 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)";
      ctx.fillRect(x, r * rh, cw, rh);
      ctx.strokeStyle = "rgba(0,0,0,0.28)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, r * rh, cw, rh);
    }
  }
  return finish(c, repeatX, repeatY);
}

export function woodTexture(base = "#8a5d3b", repeatX = 1, repeatY = 1) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext("2d");
  const rng = mulberry32(53);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  const planks = 8;
  for (let i = 0; i < planks; i++) {
    const x = (i * 256) / planks;
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
    ctx.fillRect(x, 0, 256 / planks, 256);
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(0,0,0,0.10)";
  for (let i = 0; i < 70; i++) {
    const x = rng() * 256;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rng() - 0.5) * 6, 256);
    ctx.stroke();
  }
  return finish(c, repeatX, repeatY);
}

export function hazardTexture() {
  const c = createCanvas(256, 64);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f2c200";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#1c1c1c";
  for (let x = -64; x < 300; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 24 + 64, 0);
    ctx.lineTo(x + 64, 0);
    ctx.closePath();
    ctx.fill();
  }
  return finish(c, 1, 1);
}

/** Bino nomi yoziladigan taxta (koʻrinishi uyga mos). */
export function signTexture(text, { bg = "#2a3d3a", fg = "#f4ead0", border = "#c9a24a", sub = "" } = {}) {
  const w = 1024;
  const h = 256;
  const c = createCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  roundRectPath(ctx, 6, 6, w - 12, h - 12, 28);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = border;
  roundRectPath(ctx, 16, 16, w - 32, h - 32, 22);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = 118;
  ctx.font = `800 ${size}px system-ui, "Segoe UI", sans-serif`;
  while (ctx.measureText(text).width > w - 110 && size > 40) {
    size -= 4;
    ctx.font = `800 ${size}px system-ui, "Segoe UI", sans-serif`;
  }
  ctx.fillText(text, w / 2, sub ? h * 0.42 : h / 2);
  if (sub) {
    ctx.font = `600 38px system-ui, "Segoe UI", sans-serif`;
    ctx.globalAlpha = 0.85;
    ctx.fillText(sub, w / 2, h * 0.76);
    ctx.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Bor (doska) yoki yorugʻ ekran: qisqa matn yoki formula. */
export function boardTexture(lines, { bg = "#24443b", fg = "#f2f2ea", w = 512, h = 384 } = {}) {
  const c = createCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, ((i + 1) * h) / 7);
    ctx.lineTo(w, ((i + 1) * h) / 7 + 6);
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const step = h / (lines.length + 1);
  lines.forEach((line, i) => {
    ctx.font = `600 ${Math.round(step * 0.55)}px system-ui, "Segoe UI", sans-serif`;
    ctx.fillText(line, w / 2, step * (i + 1));
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
