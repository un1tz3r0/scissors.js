# scissors.js

Computational geometry for JavaScript. So far it answers "do these two things overlap, and which one should move?".
Curves and watertight solids are planned next.

A `Solid` is a list of convex pieces, each a flat `[x, y, z, …]` array of points that stands for its own hull. No hull is ever
built: pieces are compared with GJK, after a check of their bounding boxes.

```js
import { Solid, Rules, overlaps, resolve } from './src/index.js';

const box = (x, y, z, w, h, d) => new Solid([[0, 1].flatMap(i => [0, 1].flatMap(j => [0, 1].flatMap(k => [x + i * w, y + j * h, z + k * d])))]);

overlaps(box(0, 0, 0, 2, 2, 2), box(1, 1, 1, 2, 2, 2));                    // true
overlaps(box(0, 0, 0, 2, 2, 2), box(1.95, 0, 0, 2, 2, 2), { touch: .05 }); // false: that much contact is allowed

const rules = new Rules({ types: { door: {}, window: { slide: 1 } } });    // most important first
const slide = (item, f, reach) => { const shift = [(f() * 2 - 1) * 4 * reach, 0, 0]; return { solid: item.solid.move(shift), shift }; };
const { placed, dropped } = resolve([
  { key: 1, type: 'door', solid: box(0, 0, 0, 1, 2, .2) },
  { key: 2, type: 'window', solid: box(.5, 1, 0, 1, 1, .2), random: () => Math.random }
], rules, { slide });
```

- `overlaps(a, b, { mode, touch })`: `'exact'` compares the pieces, `'fast'` only the two overall hulls, which can report an overlap
  that isn't there but never misses one.
- `resolve(items, rules, moves)`: settles items in order of importance. With a seeded `random` the result is always the same.
- `distance`, `intersects`: the GJK core, on two point sets.
- `Shelf`: finds neighbors by height, for tall scenes.

[Isotower](https://github.com/un1tz3r0/isotower) is the first user, with its own inlined version tuned for its shapes.
