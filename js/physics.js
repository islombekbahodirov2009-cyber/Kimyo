/* OʻKJ — oʻyin: toʻqnashuv (collision) va balandlik hisoblari. Sof matematika, DOM/Three.js kerak emas. */

/** Burilgan toʻgʻri toʻrtburchak (yer tekisligida), balandligi 0…top. rot — Y oʻqi atrofida burilish. */
export function makeObb(x, z, hx, hz, rot = 0, top = 12) {
  return { type: "obb", x, z, hx, hz, rot, cos: Math.cos(rot), sin: Math.sin(rot), top };
}

export function makeCircle(x, z, r, top = 12) {
  return { type: "circle", x, z, r, top };
}

/** Mahalliy (lx,lz) nuqtani dunyo koordinatasiga oʻtkazadi: Y atrofida yaw burilish va siljish. */
export function localToWorld(px, pz, yaw, lx, lz) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: px + lx * c + lz * s, z: pz - lx * s + lz * c };
}

export function pointInObb(o, x, z) {
  const dx = x - o.x;
  const dz = z - o.z;
  const lx = dx * o.cos - dz * o.sin;
  const lz = dx * o.sin + dz * o.cos;
  return Math.abs(lx) <= o.hx && Math.abs(lz) <= o.hz;
}

/**
 * Doira (oʻyinchi) ni toʻsiqlardan itarib chiqaradi. pos = {x, z} oʻzgartiriladi.
 * y — oyoq balandligi: toʻsiqdan baland boʻlsa (masalan, past obyekt ustida) toʻsmaydi.
 */
export function resolveCircle(pos, radius, colliders, y = 0, passes = 3) {
  let moved = false;
  for (let pass = 0; pass < passes; pass++) {
    let any = false;
    for (const c of colliders) {
      if (y >= c.top - 0.05) continue;
      if (c.type === "circle") {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const rr = radius + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2);
          if (d > 1e-6) {
            pos.x = c.x + (dx / d) * rr;
            pos.z = c.z + (dz / d) * rr;
          } else {
            pos.x = c.x + rr;
          }
          any = true;
        }
      } else {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        if (Math.abs(dx) > c.hx + c.hz + radius + 1 || Math.abs(dz) > c.hx + c.hz + radius + 1) continue;
        const lx = dx * c.cos - dz * c.sin;
        const lz = dx * c.sin + dz * c.cos;
        const cx = Math.max(-c.hx, Math.min(c.hx, lx));
        const cz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ox = lx - cx;
        let oz = lz - cz;
        const d2 = ox * ox + oz * oz;
        if (d2 >= radius * radius) continue;
        let nlx;
        let nlz;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          ox /= d;
          oz /= d;
          nlx = cx + ox * radius;
          nlz = cz + oz * radius;
        } else {
          // markaz qutining ichida: eng yaqin chetga chiqaramiz
          const px = c.hx - Math.abs(lx);
          const pz = c.hz - Math.abs(lz);
          if (px < pz) {
            nlx = Math.sign(lx || 1) * (c.hx + radius);
            nlz = lz;
          } else {
            nlx = lx;
            nlz = Math.sign(lz || 1) * (c.hz + radius);
          }
        }
        const dlx = nlx - lx;
        const dlz = nlz - lz;
        pos.x += dlx * c.cos + dlz * c.sin;
        pos.z += -dlx * c.sin + dlz * c.cos;
        any = true;
      }
    }
    if (!any) break;
    moved = true;
  }
  return moved;
}

/** Pogʻona va platformalar boʻyicha yer balandligi (eng baland qoplagani). */
export function groundHeightAt(x, z, platforms) {
  let h = 0;
  for (const p of platforms) if (p.top > h && pointInObb(p, x, z)) h = p.top;
  return h;
}

/**
 * Kamera nuri: (ox,oy,oz) dan (ox+dx, oy+dy, oz+dz) gacha kesma qutini kesib oʻtsa, 0…1 oraligʻida
 * birinchi kesishish parametri t qaytaradi. Boshlangʻich nuqta quti ichida boʻlsa — null.
 */
export function segmentHitT(ox, oy, oz, dx, dy, dz, c) {
  if (c.type !== "obb") return null;
  const rx = ox - c.x;
  const rz = oz - c.z;
  const lox = rx * c.cos - rz * c.sin;
  const loz = rx * c.sin + rz * c.cos;
  const ldx = dx * c.cos - dz * c.sin;
  const ldz = dx * c.sin + dz * c.cos;
  let t0 = -Infinity;
  let t1 = Infinity;
  const slab = (o, d, lo, hi) => {
    if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
    let a = (lo - o) / d;
    let b = (hi - o) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    return t0 <= t1;
  };
  if (!slab(lox, ldx, -c.hx, c.hx)) return null;
  if (!slab(loz, ldz, -c.hz, c.hz)) return null;
  if (!slab(oy, dy, 0, c.top)) return null;
  if (t0 < 0) return null; // boshi ichkarida
  return t0 <= 1 ? t0 : null;
}
