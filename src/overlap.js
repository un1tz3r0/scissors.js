import { intersects } from './convex.js';

const bounds = P => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; b[k] = Math.min(b[k], P[i]); b[k + 3] = Math.max(b[k + 3], P[i]); } return b; };
const union = B => B.reduce((a, b) => a.map((v, k) => k < 3 ? Math.min(v, b[k]) : Math.max(v, b[k])), [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
const meet = (a, b) => a[0] < b[3] && b[0] < a[3] && a[1] < b[4] && b[1] < a[4] && a[2] < b[5] && b[2] < a[5];

/** A shape made of convex pieces. Immutable: map() and without() return new solids. */
export class Solid {
  #inset = new Map(); #all = null;
  constructor(parts) { this.parts = parts; this.boxes = parts.map(bounds); this.box = union(this.boxes); }
  /** Every piece drawn in by d on each side (never past a fifth of its size), so that contact up to d is not an overlap. */
  inset(d) {
    if (!d) return this;
    let s = this.#inset.get(d);
    if (!s) this.#inset.set(d, s = new Solid(this.parts.map((P, i) => {
      const b = this.boxes[i], c = [0, 1, 2].map(k => (b[k] + b[k + 3]) / 2), z = [0, 1, 2].map(k => { const h = (b[k + 3] - b[k]) / 2; return h ? Math.max(.2, 1 - d / h) : 1; });
      return P.map((v, j) => c[j % 3] + (v - c[j % 3]) * z[j % 3]);
    })));
    return s;
  }
  /** All points as one set, which stands for the convex hull of the whole. */
  get hull() { return this.#all ??= this.parts.flatMap(P => [...P]); }
  map(fn) { return new Solid(this.parts.map(P => { const Q = new Array(P.length); for (let i = 0; i < P.length; i += 3) [Q[i], Q[i + 1], Q[i + 2]] = fn(P[i], P[i + 1], P[i + 2]); return Q; })); }
  move([x, y, z]) { return this.map((a, b, c) => [a + x, b + y, c + z]); }
  without(drop) { return new Solid(this.parts.filter((_, i) => !drop.has(i))); }
}

/** mode 'exact' tests the pieces; 'fast' tests the two hulls, and so can report an overlap that isn't there. */
export function overlaps(a, b, { mode = 'exact', touch = 0 } = {}) {
  a = a.inset(touch); b = b.inset(touch);
  if (!meet(a.box, b.box)) return false;
  if (mode === 'fast') return intersects(a.hull, b.hull);
  return a.parts.some((P, i) => meet(a.boxes[i], b.box) && b.parts.some((Q, j) => meet(a.boxes[i], b.boxes[j]) && intersects(P, Q)));
}

/** Indices of a's pieces that overlap b. */
export function touching(a, b, touch = 0) {
  const x = a.inset(touch), y = b.inset(touch), out = new Set();
  x.parts.forEach((P, i) => { if (meet(x.boxes[i], y.box) && y.parts.some((Q, j) => meet(x.boxes[i], y.boxes[j]) && intersects(P, Q))) out.add(i); });
  return out;
}

/** Broad phase for tall scenes: items filed by height. */
export class Shelf {
  #rows = new Map();
  constructor(step = 3.2) { this.step = step; }
  *#span(box) { for (let q = Math.floor(box[1] / this.step); q <= Math.floor(box[4] / this.step); q++) yield q; }
  add(item) { for (const q of this.#span(item.solid.box)) (this.#rows.get(q) ?? this.#rows.set(q, []).get(q)).push(item); }
  near(box) { const out = new Set(); for (const q of this.#span(box)) for (const it of this.#rows.get(q) ?? []) if (meet(box, it.solid.box)) out.add(it); return out; }
}
