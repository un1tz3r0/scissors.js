import { Shelf, overlaps, touching } from './overlap.js';

const pick = (table, f) => { const e = Object.entries(table); let t = f * e.reduce((s, [, w]) => s + w, 0); for (const [k, w] of e) if ((t -= w) < 0) return k; return e.at(-1)?.[0]; };

/** Who yields to whom, how, and how much contact is fine. Types are listed most important first; pairs override. */
export class Rules {
  constructor({ types, pairs = {}, touch = .03, tries = 16 }) {
    Object.assign(this, { types, touch, tries }); this.rank = new Map(Object.keys(types).map((k, i) => [k, i])); this.memo = new Map();
    this.pairs = new Map(Object.entries(pairs).map(([k, v]) => [k.split('+').sort().join('+'), v]));
    for (const k of this.pairs.keys()) for (const t of k.split('+')) if (!this.rank.has(t)) throw Error(`Unknown type "${t}" in pair "${k}"`);
  }
  /** { touch, moves }: contact allowed between the two, and the weighted moves open to the one that yields. */
  between(loser, winner) {
    const key = loser + '>' + winner; let r = this.memo.get(key);
    if (!r) this.memo.set(key, r = { touch: this.touch, moves: this.types[loser], ...this.pairs.get([loser, winner].sort().join('+')) });
    return r;
  }
}

/**
 * Settles every item against the more important ones already in place. Items: { key, type, solid, parent?, random(n) → () => 0…1 }.
 * moves: { name: (item, f, reach, hits, touch) → Solid | null }, with reach growing from 0 to 1 over the tries.
 * Same inputs give the same result, whatever order the items arrive in.
 */
export function resolve(items, rules, moves) {
  const order = new Map(), shelf = new Shelf(), out = { placed: [], dropped: [], fixed: [] };
  const rank = it => { let r = order.get(it); if (r === undefined) order.set(it, r = it.parent ? Math.max(rules.rank.get(it.type), rank(it.parent) + .001) : rules.rank.get(it.type)); return r; };
  const kin = (a, b) => { for (let x = a; x; x = x.parent) if (x === b) return true; for (let x = b; x; x = x.parent) if (x === a) return true; return false; };
  const hits = (it, solid) => [...shelf.near(solid.box)].filter(o => { if (kin(o, it)) return false; const { touch } = rules.between(it.type, o.type); return touch !== Infinity && overlaps(solid, o.solid, { touch }); });
  for (const it of [...items].sort((a, b) => rank(a) - rank(b) || a.key - b.key)) {
    if (it.parent?.state === 'dropped') { it.state = 'dropped'; it.why = 'parent'; out.dropped.push(it); continue; }
    for (let p = it.parent; p; p = p.parent) if (p.shift) { it.solid = it.solid.move(p.shift); it.carried = true; }
    let hit = hits(it, it.solid); it.state = 'kept';
    if (hit.length) {
      const f = it.random(), first = hit, home = it.solid; it.state = 'dropped'; it.why = hit[0].type;
      if (!Object.keys(rules.types[it.type]).length) { it.state = 'fixed'; out.fixed.push([it, hit]); }
      else for (let n = 1; n <= rules.tries; n++) {
        const table = rules.between(it.type, hit[0].type).moves, how = pick(table, f()), got = moves[how](it, f, n / rules.tries, hit, rules);
        if (!got) continue;
        const next = hits(it, got.solid);
        if (!next.length) { Object.assign(it, { solid: got.solid, shift: got.shift, state: 'moved', how, tries: n }); break; }
        if (got.keep) { it.solid = got.solid; hit = next; }
      }
      if (it.state === 'dropped') { it.solid = home; hit = first; out.dropped.push(it); continue; }
    }
    shelf.add(it); out.placed.push(it);
  }
  return out;
}
export { touching };
