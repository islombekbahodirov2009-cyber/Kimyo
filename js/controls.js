/* OʻKJ — oʻyin: boshqaruv (klaviatura, sichqoncha, sensor), oʻyinchi fizikasi, uchinchi shaxs kamerasi */
import * as THREE from "three";
import { angleDelta, clamp, damp, dampAngle } from "./util.js";
import { groundHeightAt, resolveCircle, segmentHitT } from "./physics.js";
import { GAIT } from "./character.js";

export const PLAYER = Object.freeze({
  radius: 0.38,
  walk: GAIT.walkSpeed,
  run: GAIT.runSpeed,
  jump: 6.6,
  gravity: 18,
  coyote: 0.1,
});

const isTypingTarget = (el) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);

/* ----------------------------------- kiritish ----------------------------------- */

export class Input {
  constructor() {
    this.keys = new Set();
    this.stick = { x: 0, y: 0 };
    this.runHeld = false;
    this.enabled = true;
    this.lookDx = 0;
    this.lookDy = 0;
    this.zoomDelta = 0;
    this._jump = false;
    this._interact = false;
    this._cleanup = [];
  }

  /** @param {Window} win @param {HTMLElement} surface kamera uchun sudraladigan yuza (canvas) */
  attach(win, surface) {
    const on = (target, type, fn, opts) => {
      target.addEventListener(type, fn, opts);
      this._cleanup.push(() => target.removeEventListener(type, fn, opts));
    };

    on(win, "keydown", (e) => {
      if (!this.enabled || isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === "Space") this._jump = true;
      if (e.code === "KeyE") this._interact = true;
    });
    on(win, "keyup", (e) => this.keys.delete(e.code));
    on(win, "blur", () => this.clear());

    // kamera: sichqoncha yoki barmoq bilan sudrash
    let dragId = null;
    let lx = 0;
    let ly = 0;
    on(surface, "pointerdown", (e) => {
      if (!this.enabled || dragId !== null) return;
      if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
      dragId = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
      try { surface.setPointerCapture(e.pointerId); } catch { /* ba'zi brauzerlarda ixtiyoriy */ }
    });
    on(surface, "pointermove", (e) => {
      if (e.pointerId !== dragId) return;
      this.lookDx += e.clientX - lx;
      this.lookDy += e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
    });
    const end = (e) => {
      if (e.pointerId === dragId) dragId = null;
    };
    on(surface, "pointerup", end);
    on(surface, "pointercancel", end);
    on(surface, "contextmenu", (e) => e.preventDefault());
    on(surface, "wheel", (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.zoomDelta += e.deltaY;
    }, { passive: false });
  }

  detach() {
    for (const fn of this._cleanup) fn();
    this._cleanup.length = 0;
    this.clear();
  }

  clear() {
    this.keys.clear();
    this.stick.x = 0;
    this.stick.y = 0;
    this.runHeld = false;
    this._jump = false;
    this._interact = false;
    this.lookDx = this.lookDy = this.zoomDelta = 0;
  }

  getMove() {
    if (!this.enabled) return { x: 0, y: 0 };
    const k = this.keys;
    let x = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    let y = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    x += this.stick.x;
    y += this.stick.y;
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    return { x, y };
  }

  isRunning() {
    return this.enabled && (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.runHeld);
  }

  consumeJump() {
    const j = this._jump && this.enabled;
    this._jump = false;
    return j;
  }

  consumeInteract() {
    const j = this._interact && this.enabled;
    this._interact = false;
    return j;
  }

  consumeLook() {
    const out = { dx: this.lookDx, dy: this.lookDy, zoom: this.zoomDelta };
    this.lookDx = this.lookDy = this.zoomDelta = 0;
    return out;
  }
}

/** Mobil virtual joystick va tugmalar. Elementlar game.js tomonidan yaratiladi. */
export function bindTouchControls(els, input) {
  const cleanup = [];
  const on = (t, type, fn) => {
    t.addEventListener(type, fn);
    cleanup.push(() => t.removeEventListener(type, fn));
  };

  // joystick
  const base = els.stick;
  const knob = els.knob;
  const MAX = 46;
  let id = null;
  const setVec = (e) => {
    const r = base.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > MAX) {
      dx = (dx / d) * MAX;
      dy = (dy / d) * MAX;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = 0.12;
    const nx = dx / MAX;
    const ny = -dy / MAX;
    input.stick.x = Math.abs(nx) < dead ? 0 : nx;
    input.stick.y = Math.abs(ny) < dead ? 0 : ny;
  };
  const reset = () => {
    id = null;
    knob.style.transform = "translate(0px, 0px)";
    input.stick.x = 0;
    input.stick.y = 0;
  };
  on(base, "pointerdown", (e) => {
    if (id !== null) return;
    id = e.pointerId;
    try { base.setPointerCapture(e.pointerId); } catch { /* ixtiyoriy */ }
    setVec(e);
    e.preventDefault();
  });
  on(base, "pointermove", (e) => {
    if (e.pointerId === id) setVec(e);
  });
  on(base, "pointerup", (e) => {
    if (e.pointerId === id) reset();
  });
  on(base, "pointercancel", (e) => {
    if (e.pointerId === id) reset();
  });

  const press = (el, down, up) => {
    on(el, "pointerdown", (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch { /* ixtiyoriy */ }
      down();
    });
    if (up) {
      on(el, "pointerup", up);
      on(el, "pointercancel", up);
    }
  };
  press(els.jump, () => { input._jump = true; });
  press(els.run, () => { input.runHeld = true; }, () => { input.runHeld = false; });
  press(els.act, () => { input._interact = true; });

  return () => {
    cleanup.forEach((fn) => fn());
    reset();
  };
}

/* ---------------------------------- oʻyinchi ---------------------------------- */

export class Player {
  constructor() {
    this.pos = { x: 0, z: 0 };
    this.y = 0;
    this.vy = 0;
    this.vx = 0;
    this.vz = 0;
    this.yaw = 0;
    this.grounded = true;
    this.speed = 0;
    this.yawRate = 0;
    this.coyote = 0;
    this.locked = false;
    this.faceYaw = null; // qulflanganda shu tomonga burilish
    this.radius = PLAYER.radius;
  }

  teleport(x, z, yaw, world) {
    this.pos.x = x;
    this.pos.z = z;
    this.y = world ? groundHeightAt(x, z, world.platforms) : 0;
    this.vx = this.vz = this.vy = 0;
    this.yaw = yaw;
    this.grounded = true;
    this.speed = 0;
    this.yawRate = 0;
  }

  update(dt, input, camYaw, world) {
    dt = Math.min(dt, 0.05);
    const move = this.locked ? { x: 0, y: 0 } : input.getMove();
    const mag = Math.min(1, Math.hypot(move.x, move.y));

    // kameraga nisbatan yoʻnalish: oldinga = kamera qaragan tomon
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    let dx = fx * move.y + rx * move.x;
    let dz = fz * move.y + rz * move.x;
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) {
      dx /= len;
      dz /= len;
    }

    const top = !this.locked && input.isRunning() ? PLAYER.run : PLAYER.walk;
    const tvx = dx * top * mag;
    const tvz = dz * top * mag;
    const lambda = this.grounded ? 14 : 3.5;
    this.vx = damp(this.vx, tvx, lambda, dt);
    this.vz = damp(this.vz, tvz, lambda, dt);
    if (Math.hypot(this.vx, this.vz) < 0.03 && mag === 0) this.vx = this.vz = 0;

    const prevYaw = this.yaw;
    if (mag > 0.05 && len > 1e-6) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 12, dt);
    else if (this.locked && this.faceYaw != null) this.yaw = dampAngle(this.yaw, this.faceYaw, 10, dt);
    this.yawRate = damp(this.yawRate, angleDelta(prevYaw, this.yaw) / Math.max(dt, 1e-4), 14, dt);

    // gorizontal harakat va toʻqnashuv
    this.pos.x += this.vx * dt;
    this.pos.z += this.vz * dt;
    resolveCircle(this.pos, this.radius, world.colliders, this.y);
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > world.bound) {
      this.pos.x *= world.bound / r;
      this.pos.z *= world.bound / r;
    }
    this.speed = Math.hypot(this.vx, this.vz);

    // vertikal harakat
    const groundY = groundHeightAt(this.pos.x, this.pos.z, world.platforms);
    const wantsJump = input.consumeJump() && !this.locked;
    this.coyote = this.grounded ? PLAYER.coyote : Math.max(0, this.coyote - dt);
    if (wantsJump && (this.grounded || this.coyote > 0)) {
      this.vy = PLAYER.jump;
      this.grounded = false;
      this.coyote = 0;
    }
    if (this.grounded) {
      if (this.y - groundY > 0.35) {
        this.grounded = false; // pogʻonadan tushib ketdi
      } else {
        this.y = Math.abs(groundY - this.y) < 0.002 ? groundY : damp(this.y, groundY, 28, dt);
        this.vy = 0;
      }
    }
    if (!this.grounded) {
      this.vy -= PLAYER.gravity * dt;
      this.y += this.vy * dt;
      if (this.y <= groundY && this.vy <= 0) {
        this.y = groundY;
        this.vy = 0;
        this.grounded = true;
      }
    }
  }
}

/* ----------------------------------- kamera ----------------------------------- */

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0.4;
    this.targetDistance = 6.2;
    this.cur = 6.2;
    this.focusY = 1.6;
    this.focus = new THREE.Vector3();
    this.minDistance = 1.3;
  }

  reset(playerYaw) {
    this.yaw = playerYaw + Math.PI; // oʻyinchining orqasidan
    this.pitch = 0.4;
    this.targetDistance = 6.2;
    this.cur = 6.2;
  }

  update(dt, input, player, colliders) {
    dt = Math.min(dt, 0.05);
    const look = input.consumeLook();
    this.yaw -= look.dx * 0.0055;
    this.pitch = clamp(this.pitch + look.dy * 0.0045, 0.06, 1.35);
    this.targetDistance = clamp(this.targetDistance + look.zoom * 0.004, 2.6, 11);

    this.focusY = damp(this.focusY, player.y + 1.6, 12, dt);
    this.focus.set(player.pos.x, this.focusY, player.pos.z);

    const cp = Math.cos(this.pitch);
    const ox = Math.sin(this.yaw) * cp;
    const oy = Math.sin(this.pitch);
    const oz = Math.cos(this.yaw) * cp;

    // devor va binolardan oʻtib ketmaslik
    const want = this.targetDistance + 0.4;
    let hit = 1;
    for (const c of colliders) {
      const t = segmentHitT(this.focus.x, this.focus.y, this.focus.z, ox * want, oy * want, oz * want, c);
      if (t !== null && t < hit) hit = t;
    }
    const allowed = Math.max(this.minDistance, hit * want - 0.4);
    this.cur = Math.min(allowed, damp(this.cur, this.targetDistance, 5, dt));

    this.camera.position.set(this.focus.x + ox * this.cur, Math.max(0.35, this.focus.y + oy * this.cur), this.focus.z + oz * this.cur);
    this.camera.lookAt(this.focus.x, this.focus.y - 0.1, this.focus.z);
    return this.cur;
  }
}
