// Convex point sets, tested with GJK. A point set is a flat [x, y, z, …] array and stands for its own convex hull,
// so no hull ever has to be built.

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function support(P, x, y, z) {
  let best = 0, most = -Infinity;
  for (let i = 0; i < P.length; i += 3) { const v = P[i] * x + P[i + 1] * y + P[i + 2] * z; if (v > most) { most = v; best = i; } }
  return best;
}

/** Barycentric weights of the point nearest the origin on the affine hull of 1 to 3 points; null if they are degenerate. */
function weights(p) {
  if (p.length === 1) return [1];
  const a = p[0], e = sub(p[1], a), ee = dot(e, e);
  if (p.length === 2) { if (ee < 1e-18) return null; const t = -dot(a, e) / ee; return [1 - t, t]; }
  const f = sub(p[2], a), ef = dot(e, f), ff = dot(f, f), D = ee * ff - ef * ef;
  if (D < 1e-14 * ee * ff + 1e-30) return null;
  const x = -dot(a, e), y = -dot(a, f), s = (x * ff - y * ef) / D, t = (y * ee - x * ef) / D;
  return [1 - s - t, s, t];
}

function holdsOrigin([a, b, c, d]) {
  const e = sub(b, a), f = sub(c, a), g = sub(d, a), o = [-a[0], -a[1], -a[2]], fg = cross(f, g), V = dot(e, fg);
  if (Math.abs(V) < 1e-14) return false;
  const u = dot(o, fg) / V, v = dot(e, cross(o, g)) / V, w = dot(e, cross(f, o)) / V;
  return u >= 0 && v >= 0 && w >= 0 && u + v + w <= 1;
}

const FACES = [, [[0]], [[0], [1], [0, 1]], [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]],
  [[0], [1], [2], [3], [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3], [0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]];

/** Smallest face of the simplex that holds its nearest point to the origin, and that point. */
function reduce(S) {
  let best = null, least = Infinity;
  for (const face of FACES[S.length]) {
    const p = face.map(i => S[i]), l = weights(p);
    if (!l || l.some(x => x < 0)) continue;
    const v = [0, 1, 2].map(k => p.reduce((s, q, i) => s + q[k] * l[i], 0)), d = dot(v, v);
    if (d < least) { least = d; best = { S: p, v }; }
  }
  return best;
}

function gjk(A, B, exact) {
  let S = [], v = [1, 0, 0], first = true;
  for (let n = 0; n < 64; n++) {
    const i = support(A, -v[0], -v[1], -v[2]), j = support(B, ...v), w = [A[i] - B[j], A[i + 1] - B[j + 1], A[i + 2] - B[j + 2]];
    if (!first) {
      const vv = dot(v, v), vw = dot(v, w);
      if (!exact && vw > 1e-12) return Math.sqrt(vv);
      if (vv - vw <= 1e-9 * vv + 1e-14) return Math.sqrt(vv);
    }
    S = [...S, w]; first = false;
    if (S.length === 4 && holdsOrigin(S)) return 0;
    const next = reduce(S);
    if (!next || dot(next.v, next.v) < 1e-14) return 0;
    ({ S, v } = next);
  }
  return Math.sqrt(dot(v, v));
}

/** Gap between two convex sets, 0 if they touch or overlap. */
export const distance = (A, B) => gjk(A, B, true);
export const intersects = (A, B) => gjk(A, B, false) === 0;
