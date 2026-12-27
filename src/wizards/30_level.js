// ---------------------------------------------------------------- level layout: rooms on a coarse grid, straight corridors, props that never block the way
const GW = 58, GH = 56, SX = 17, SZ = 16;
const THEMES = [
  { name: 'halls', stone: [0.42, 0.42, 0.45], floor: [0.40, 0.385, 0.38], moss: 0.3, wet: 0.3, amb: [0.105, 0.135, 0.205], fire: [1.0, 0.47, 0.16], cloth: [0.42, 0.10, 0.08], wood: [0.36, 0.225, 0.125] },
  { name: 'cells', stone: [0.32, 0.39, 0.41], floor: [0.30, 0.365, 0.375], moss: 0.85, wet: 1.0, amb: [0.065, 0.135, 0.175], fire: [1.0, 0.53, 0.19], cloth: [0.10, 0.24, 0.26], wood: [0.27, 0.215, 0.145] },
  { name: 'crypt', stone: [0.48, 0.44, 0.38], floor: [0.42, 0.385, 0.33], moss: 0.05, wet: 0.12, amb: [0.095, 0.105, 0.19], fire: [1.0, 0.51, 0.21], cloth: [0.23, 0.13, 0.32], wood: [0.29, 0.19, 0.13] },
  { name: 'forge', stone: [0.35, 0.315, 0.315], floor: [0.37, 0.33, 0.325], moss: 0, wet: 0.08, amb: [0.085, 0.095, 0.15], fire: [1.0, 0.39, 0.11], cloth: [0.40, 0.15, 0.04], wood: [0.24, 0.155, 0.10] },
];
const H_WALL = 3, H_LOW = 0.52;

function makeLevel(depth, seed, dungeon = 'endless') {
  for (let t = 0; t < 40; t++) { const L = tryLevel(depth, (seed + t * 7919) >>> 0, dungeon); if (L) return L; }
  throw new Error('level generation failed');
}
function tryLevel(depth, seed, dungeon = 'endless') {
  const r = RNG(seed), ti = dungeon === 'b5f' ? ([0, 1, 2, 3, 2][depth - 1] ?? ((depth - 1) % 4)) : (depth - 1) % 4, th = THEMES[ti], boss = dungeon === 'b5f' ? (depth === 3 || depth === 5) : depth % 3 === 0, loop = Math.floor((depth - 1) / 4);
  const L = { depth, seed, dungeon, th, ti, boss, loop, rooms: [], corr: [], doors: [], lights: [], flames: [], chests: [], breaks: [], spikes: [], blades: [], spawns: [], props: [], puddles: [],
    floor: new Uint8Array(GW * GH), block: new Uint8Array(GW * GH), room: new Int8Array(GW * GH).fill(-1), trap: new Uint8Array(GW * GH), hmap: new Float32Array(GW * GH), noPlace: new Uint8Array(GW * GH), hs: new Float32Array(GW * GH).fill(0.5) };
  const id = (x, z) => z * GW + x; L.id = id;
  // ---- rooms as a tree on a 3 x 3 grid
  const total = depth === 1 ? 4 : depth === 2 ? 5 : boss ? 5 : 6, used = new Map(), rooms = L.rooms;
  const nb = (mx, mz) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => [mx + d[0], mz + d[1]]).filter(q => q[0] >= 0 && q[0] < 3 && q[1] >= 0 && q[1] < 3 && !used.has(q[0] + ',' + q[1]));
  const put = (mx, mz, kind, parent) => {
    let w = r.i(9, 12), h = r.i(8, 10); if (kind === 'exit') { w = 9; h = 9; } if (kind === 'key') { w = boss ? 13 : r.i(10, 12); h = boss ? 12 : r.i(9, 11); }
    const cx = 9 + mx * SX + r.i(-1, 1) , cz = 9 + mz * SZ + r.i(-1, 1), x0 = cx - (w >> 1), z0 = cz - (h >> 1);
    const R = { i: rooms.length, mx, mz, kind, parent, x0, z0, x1: x0 + w - 1, z1: z0 + h - 1, cx: x0 + (w - 1) / 2, cz: z0 + (h - 1) / 2, dist: parent ? parent.dist + 1 : 0, ents: [], kids: 0 };
    if (parent) parent.kids++; rooms.push(R); used.set(mx + ',' + mz, R); return R;
  };
  let cur = put(r.i(0, 2), r.i(0, 2), 'start', null);
  while (rooms.length < total - 2) { // mostly a line, sometimes a branch
    let from = r.ch(0.7) ? cur : r.pick(rooms), n = nb(from.mx, from.mz); if (!n.length) { const l = rooms.filter(q => nb(q.mx, q.mz).length); if (!l.length) return null; from = r.pick(l); n = nb(from.mx, from.mz); }
    const c = r.pick(n); cur = put(c[0], c[1], 'hall', from);
  }
  const far = rooms.slice().sort((a, b) => b.dist - a.dist).find(q => nb(q.mx, q.mz).length); if (!far) return null;
  let c = r.pick(nb(far.mx, far.mz)); const key = put(c[0], c[1], 'key', far);
  const hops = (a, b) => { const up = q => { const l = []; for (; q; q = q.parent) l.push(q); return l; }, A = up(a), B = up(b); for (let i = 0; i < A.length; i++) { const j = B.indexOf(A[i]); if (j >= 0) return i + j; } return 9; };
  const near = rooms.filter(q => nb(q.mx, q.mz).length && (boss ? q === key : 1)).sort((a, b) => hops(a, key) - hops(b, key)); if (!near.length) return null;
  const host = near[Math.min(near.length - 1, r.i(0, 1))]; c = r.pick(nb(host.mx, host.mz)); const exit = put(c[0], c[1], 'exit', host);
  L.start = rooms[0]; L.key = key; L.exit = exit;
  for (const R of rooms) for (let z = R.z0; z <= R.z1; z++) for (let x = R.x0; x <= R.x1; x++) { L.floor[id(x, z)] = 1; L.room[id(x, z)] = R.i; }
  // ---- corridors, two cells wide
  for (const B of rooms) if (B.parent) {
    const A = B.parent, hor = A.mz === B.mz, lo = (hor ? A.mx < B.mx : A.mz < B.mz) ? A : B, hi = lo === A ? B : A;
    const a0 = Math.max(hor ? lo.z0 : lo.x0, hor ? hi.z0 : hi.x0) + 1, a1 = Math.min(hor ? lo.z1 : lo.x1, hor ? hi.z1 : hi.x1) - 2; if (a1 < a0) return null;
    const k = r.i(a0, a1), s = (hor ? lo.x1 : lo.z1) + 1, e = (hor ? hi.x0 : hi.z0) - 1; if (e - s < 2) return null;
    const C = { i: 100 + L.corr.length, hor, k, s, e, A, B }; L.corr.push(C);
    for (let q = s; q <= e; q++) for (let w = 0; w < 2; w++) { const n = hor ? id(q, k + w) : id(k + w, q); L.floor[n] = 1; L.room[n] = C.i; }
    // the door sits at the child room's end of the corridor
    const at = hi === B ? e : s, lock = B === exit;
    if (lock || r.ch(0.6)) L.doors.push({ hor, at, k, lock, open: 0, x: hor ? at : k + 0.5, z: hor ? k + 0.5 : at, cells: hor ? [id(at, k), id(at, k + 1)] : [id(k, at), id(k + 1, at)], dir: 1 });
    for (const [R, side] of [[lo, 1], [hi, -1]]) {
      const ex = hor ? (side > 0 ? R.x1 : R.x0) : k, ez = hor ? k : (side > 0 ? R.z1 : R.z0); R.ents.push({ x: ex, z: ez, hor });
      for (let d = 0; d < 3; d++) for (let w = -1; w < 3; w++) { const x = hor ? ex - side * d : k + w, z = hor ? k + w : ez - side * d; if (L.floor[id(x, z)]) L.noPlace[id(x, z)] = 1; }
    }
  }
  // ---- wall kinds: a wall with floor right behind it (seen from the camera) is cut low
  const F = (x, z) => x >= 0 && z >= 0 && x < GW && z < GH && L.floor[id(x, z)];
  L.F = F;
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) {
    if (F(x, z)) continue; let near = false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) near = near || F(x + a, z + b);
    if (!near) continue;
    const low = F(x - 1, z) || F(x, z - 1) || F(x - 1, z - 1) || F(x - 2, z - 2) || F(x - 2, z - 1) || F(x - 1, z - 2);
    L.hmap[id(x, z)] = low ? H_LOW : H_WALL;
  }
  for (const R of rooms) furnish(L, R, r);
  for (const C of L.corr) furnishCorridor(L, C, r);
  if (L.fail || !L.shrine || !L.stairs || (!boss && !L.keyAt) || !connected(L)) return null;
  populate(L, r);
  return L;
}

// can every open cell of the level still be reached?
function connected(L) {
  const seen = new Uint8Array(GW * GH), R = L.start; let s = -1; for (let i = 0; i < seen.length && s < 0; i++) if (L.floor[i] && !L.block[i] && L.room[i] === R.i) s = i;
  const q = [s]; seen[s] = 1; let n = 1; while (q.length) { const c = q.pop(); for (const d of [1, -1, GW, -GW]) { const k = c + d; if (!seen[k] && L.floor[k] && !L.block[k]) { seen[k] = 1; n++; q.push(k); } } }
  let all = 0; for (let i = 0; i < seen.length; i++) if (L.floor[i] && !L.block[i]) all++; return n === all;
}

function furnish(L, R, r) {
  const { id, th } = L, theme = th.name, cells = [];
  const free = (x, z, pad) => { if (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1) return false; const i = id(x, z); return !L.block[i] && !L.trap[i] && (pad || !L.noPlace[i]); };
  // tries a solid prop; undone if it would cut the room in two
  const solid = (list, h, hs = 0.42) => { if (!list.every(c => free(c[0], c[1]))) return false; list.forEach(c => { L.block[id(c[0], c[1])] = 1; }); if (!connected(L)) { list.forEach(c => { L.block[id(c[0], c[1])] = 0; }); return false; } list.forEach(c => { L.hmap[id(c[0], c[1])] = h; L.hs[id(c[0], c[1])] = hs; }); return true; };
  const prop = (kind, x, z, o = {}) => { L.props.push({ kind, x, z, a: r.r(0, TAU), s: r.r(0.85, 1.15), seed: r.i(0, 9999), R, ...o }); };
  const light = (x, y, z, col, I, rad, o = {}) => { L.lights.push({ x, y, z, col, I, rad, ...o }); };
  const wallX = [], wallZ = []; // free wall spots: on the north wall (z = z0) and on the west wall (x = x0)
  for (let x = R.x0; x <= R.x1; x++) if (L.hmap[id(x, R.z0 - 1)] === H_WALL && !R.ents.some(e => !e.hor && e.z === R.z0 && x >= e.x - 1 && x <= e.x + 2)) wallX.push(x);
  for (let z = R.z0; z <= R.z1; z++) if (L.hmap[id(R.x0 - 1, z)] === H_WALL && !R.ents.some(e => e.hor && e.x === R.x0 && z >= e.z - 1 && z <= e.z + 2)) wallZ.push(z);
  const taken = new Set(), torch = (north, k) => {
    const x = north ? k : R.x0 - 0.5, z = north ? R.z0 - 0.5 : k; taken.add((north ? 'n' : 'w') + k);
    prop('sconce', x, z, { north }); const lx = north ? x : x + 0.34, lz = north ? z + 0.34 : z;
    L.flames.push({ x: lx, y: 1.92, z: lz, s: 1, col: 0 }); light(lx + (north ? 0 : 0.18), 1.95, lz + (north ? 0.18 : 0), th.fire, 2.5, 8.2, { fire: 1 });
  };
  // ---- the exit room: shrine on the west side, stairs on the north side
  if (R.kind === 'exit') {
    const sx = R.x1 - 2; if (R.ents.some(e => !e.hor && e.z === R.z0)) { /* stairs keep to the corner away from a north door */ }
    let hx = sx; const nd = R.ents.find(e => !e.hor && e.z === R.z0); if (nd && nd.x >= sx - 2) hx = R.x0 + 1;
    L.stairs = { x0: hx, z0: R.z0, x: hx + 0.5, z: R.z0 + 3 };
    for (let z = 0; z < 3; z++) for (let x = 0; x < 2; x++) { const i = id(hx + x, R.z0 + z); L.block[i] = 2; L.floor[i] = 1; L.hs[i] = 0.5; L.noPlace[i] = 1; }
    for (let x = -1; x < 3; x++) for (let z = 3; z < 5; z++) if (L.F(hx + x, R.z0 + z)) L.noPlace[id(hx + x, R.z0 + z)] = 1;
    // three pedestals: heart, sword, torch, where nothing else stands
    const spots = []; for (let z = R.z0 + 1; z <= R.z1 - 2; z++) for (let x = R.x0 + 1; x <= R.x1 - 5; x++) spots.push([x, z]); r.shuffle(spots);
    for (const [x, z] of spots) {
      const list = [[x, z], [x + 2, z], [x + 4, z]]; if (x + 4 > R.x1 || ![0, 1, 2, 3, 4].every(k => free(x + k, z) && free(x + k, z + 1))) continue;
      if (!solid(list, 0.8, 0.4)) continue; for (let k = -1; k < 6; k++) for (let q = -1; q < 3; q++) if (L.F(x + k, z + q)) L.noPlace[id(x + k, z + q)] = 1;
      L.shrine = { x: x + 2, z: z + 1, peds: ['heart', 'sword', 'torch'].map((what, k) => ({ what, x: x + k * 2, z, bx: x + k * 2, bz: z + 1 })) };
      light(x + 2, 1.5, z + 0.5, [0.22, 0.5, 1.0], 1.9, 6.5); prop('rune', x + 2, z + 1, { a: 0, s: 1 }); break;
    }
    if (!L.shrine) { L.fail = 1; }
  }
  // ---- wall torches: at least two per room, spread out; braziers fill in where a room has no free wall
  const nT = R.kind === 'key' && L.boss ? 4 : R.x1 - R.x0 >= 10 ? r.i(3, 4) : r.i(2, 3); let put = 0;
  const wx = wallX.filter(x => !(L.stairs && R.kind === 'exit' && false)), wz = wallZ.slice();
  if (wx.length > 5) { torch(true, wx[1 + r.i(0, 1)]); torch(true, wx[wx.length - 2 - r.i(0, 1)]); put += 2; } else if (wx.length) { torch(true, wx[wx.length >> 1]); put++; }
  if (wz.length > 5 && put < nT) { torch(false, wz[2]); put++; if (put < nT) { torch(false, wz[wz.length - 2]); put++; } } else if (wz.length && put < nT) { torch(false, wz[wz.length >> 1]); put++; }
  const brazier = (x, z) => { if (!solid([[x, z]], 0.7, 0.36)) return false; prop('brazier', x, z, { s: 1 }); L.flames.push({ x, y: 1.0, z, s: 1.35, col: 0 }); light(x, 1.35, z, th.fire, 2.5, 7.6, { fire: 1 }); return true; };
  const corners = r.shuffle([[R.x1 - 1, R.z1 - 1], [R.x0 + 1, R.z1 - 1], [R.x1 - 1, R.z0 + 1], [R.x1, R.z1], [R.x0 + 1, R.z0 + 1]]);
  let braz = Math.min(4 - put, Math.max(theme === 'forge' ? 1 : 0, 2 - put, r.ch(0.4) ? 1 : 0)); for (const c of corners) if (braz > 0 && brazier(c[0], c[1])) braz--;
  // ---- banners, webs, chains on the tall walls
  for (const x of wx) if (!taken.has('n' + x) && r.ch(0.2)) { taken.add('n' + x); prop(theme === 'forge' && r.ch(0.5) ? 'chain' : 'banner', x, R.z0 - 0.5, { north: true }); }
  for (const z of wz) if (!taken.has('w' + z) && r.ch(0.2)) { taken.add('w' + z); prop(theme === 'forge' && r.ch(0.5) ? 'chain' : 'banner', R.x0 - 0.5, z, { north: false }); }
  if (L.hmap[id(R.x0 - 1, R.z0 - 1)] === H_WALL && theme !== 'forge') prop('web', R.x0 - 0.5, R.z0 - 0.5, { s: r.r(0.8, 1.4) });
  // ---- barred cell in the north-west corner
  if (R.kind !== 'exit' && !(L.boss && R.kind === 'key') && r.ch(theme === 'cells' ? 0.9 : 0.3)) {
    const cw = r.i(2, 3), ch = 2, list = []; for (let x = 0; x <= cw; x++) list.push([R.x0 + x, R.z0 + ch]); for (let z = 0; z < ch; z++) list.push([R.x0 + cw, R.z0 + z]);
    const inner = []; for (let x = 0; x < cw; x++) for (let z = 0; z < ch; z++) inner.push([R.x0 + x, R.z0 + z]);
    if (list.concat(inner).every(c => free(c[0], c[1]))) {
      list.concat(inner).forEach(c => { L.block[id(c[0], c[1])] = 1; });
      if (connected(L)) { list.forEach(c => { L.hs[id(c[0], c[1])] = 0.5; L.hmap[id(c[0], c[1])] = 0; }); prop('cell', R.x0, R.z0, { cw, ch, a: 0, s: 1 }); inner.forEach(c => { if (r.ch(0.5)) prop('bones', c[0], c[1], { floor: 1 }); }); prop('captive', R.x0 + 0.1, R.z0 + 0.2, { a: 0.7, s: 1 }); }
      else list.concat(inner).forEach(c => { L.block[id(c[0], c[1])] = 0; });
    }
  }
  // ---- pillars
  const w = R.x1 - R.x0 + 1, h = R.z1 - R.z0 + 1;
  if (R.kind !== 'exit' && w >= 10 && (L.boss && R.kind === 'key' || r.ch(theme === 'crypt' || theme === 'halls' ? 0.75 : 0.45))) {
    const ax = R.x0 + 3, bx = R.x1 - 3, az = R.z0 + 2 + (h > 9 ? 1 : 0), bz = R.z1 - 2 - (h > 9 ? 1 : 0);
    for (const c of r.ch(0.7) || L.boss ? [[ax, az], [bx, az], [ax, bz], [bx, bz]] : [[ax, az], [bx, bz]]) if (solid([c], H_WALL, 0.44)) prop('pillar', c[0], c[1], { a: 0, s: 1 });
  }
  // ---- the key stands on a pedestal unless a boss carries it
  if (R.kind === 'key' && !L.boss) {
    const kx = Math.round(R.cx) + r.i(-1, 1), kz = Math.round(R.cz) + r.i(-1, 1);
    for (const c of [[kx, kz], [kx + 1, kz], [kx, kz + 1], [kx - 1, kz - 1]]) if (solid([c], 0.8, 0.4)) { L.keyAt = { x: c[0], z: c[1] }; prop('pedestal', c[0], c[1], { a: 0, s: 1 }); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) L.noPlace[id(c[0] + a, c[1] + b)] = 1; break; }
    if (!L.keyAt) L.fail = 1;
  }
  // ---- heavy theme pieces
  const spot = () => [r.i(R.x0, R.x1), r.i(R.z0, R.z1)];
  if (R.kind !== 'exit') {
    if (theme === 'crypt') for (let k = 0, n = r.i(1, 3); k < n; k++) for (let t = 0; t < 12; t++) { const [x, z] = spot(); if (free(x, z + 2) && solid([[x, z], [x, z + 1]], 0.8, 0.44)) { prop('tomb', x, z + 0.5, { a: 0, s: 1 }); break; } }
    if (theme === 'forge') {
      for (let k = 0, n = r.i(1, 2); k < n; k++) for (let t = 0; t < 12; t++) { const [x, z] = spot(); if (solid([[x, z]], 0.8, 0.42)) { prop('anvil', x, z, { a: r.pick([0, 0.4, 1.57]) }); break; } }
      for (let k = 0; k < 3; k++) { const [x, z] = spot(); prop('lava', x, z, { a: r.r(0, TAU), floor: 1 }); light(x, 0.25, z, [1.0, 0.28, 0.05], 1.1, 3.4); }
    }
  }
  // ---- traps
  if (R.kind !== 'exit' && !(R === L.start && L.depth === 1)) {
    if (r.ch(0.6)) for (let t = 0; t < 10; t++) {
      const [x, z] = spot(), list = r.ch(0.5) ? [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]] : r.ch(0.5) ? [[x, z], [x + 1, z], [x + 2, z]] : [[x, z], [x, z + 1], [x, z + 2]];
      if (!list.every(c => free(c[0], c[1]))) continue; list.forEach(c => { L.trap[id(c[0], c[1])] = 1; L.noPlace[id(c[0], c[1])] = 1; }); L.spikes.push({ cells: list, off: r.r(0, 3), up: 0, was: 0 }); break;
    }
    if (r.ch(0.4) && w >= 10) for (let t = 0; t < 10; t++) {
      const x = r.i(R.x0 + 2, R.x1 - 2), z = r.i(R.z0 + 2, R.z1 - 2), list = [[x, z], [x - 1, z], [x + 1, z]]; if (!list.every(c => free(c[0], c[1]))) continue;
      list.forEach(c => { L.trap[id(c[0], c[1])] = 2; L.noPlace[id(c[0], c[1])] = 1; }); L.blades.push({ x, z, off: r.r(0, TAU), ang: 0, side: 0 }); break;
    }
  }
  // ---- chests
  if (R.kind !== 'exit' && (R.kind === 'key' || r.ch(L.depth === 1 ? 1 : 0.62))) for (let t = 0; t < 40; t++) {
    const [x, z] = spot(); if (x !== R.x0 && z !== R.z0 && x !== R.x1 && t < 25) continue;
    if (!free(x, z) || !(free(x, z + 1, 1) || free(x + 1, z, 1))) continue; const south = free(x, z + 1, 1); if (!solid([[x, z]], 0.55, 0.4)) continue;
    L.chests.push({ x, z, a: south ? 0 : Math.PI / 2, open: 0, opened: false, ax: south ? x : x + 1, az: south ? z + 1 : z, room: R.i, potion: r.ch(0.34) || (L.depth === 1 && !L.chests.length) }); L.noPlace[south ? id(x, z + 1) : id(x + 1, z)] = 1; break;
  }
  // ---- crates and barrels in groups along the edges: breakable, with real walls behind them
  if (R.kind !== 'exit') for (let g = 0, n = r.i(2, 4); g < n; g++) {
    let [x, z] = spot(); if (r.ch(0.5)) x = r.ch(0.7) ? R.x0 : R.x1; else z = r.ch(0.7) ? R.z0 : R.z1;
    for (let k = 0, m = r.i(1, 3); k < m; k++) { if (solid([[x, z]], 0, 0.4)) L.breaks.push({ kind: r.ch(0.5) ? 'crate' : 'barrel', x, z, a: r.r(-0.3, 0.3), s: r.r(0.88, 1.08), alive: true, hop: 0 }); if (r.ch(0.5)) x += 1; else z += 1; }
  }
  // ---- loose things on the floor, no collision
  for (let k = 0, n = r.i(5, 9); k < n; k++) { const [x, z] = spot(); if (L.block[id(x, z)] || L.trap[id(x, z)]) continue; prop(r.pick(theme === 'crypt' ? ['bones', 'skull', 'bones', 'pebbles'] : ['pebbles', 'pebbles', 'bones', 'skull', 'planks']), x + r.r(-0.3, 0.3), z + r.r(-0.3, 0.3), { floor: 1 }); }
  if (r.ch(0.5)) for (let t = 0; t < 8; t++) { const [x, z] = r.pick([[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1]]); if (solid([[x, z]], 0.5, 0.42)) { prop('rubble', x, z); break; } }
  // ---- puddles sit in front of the torches so they mirror the flames
  const nP = Math.round(th.wet * r.i(3, 6)) + (r.ch(th.wet + 0.35) ? 1 : 0), fl = L.lights.filter(l => l.fire && l.x > R.x0 - 1 && l.x < R.x1 + 1 && l.z > R.z0 - 1 && l.z < R.z1 + 1);
  for (let k = 0; k < nP; k++) { const l = fl.length && r.ch(0.75) ? r.pick(fl) : null, o = r.r(1.5, 2.1); L.puddles.push(l ? { x: l.x + o, z: l.z + o * r.r(0.8, 1.2), r: r.r(0.6, 1.3) } : { x: r.r(R.x0 + 1, R.x1 - 1), z: r.r(R.z0 + 1, R.z1 - 1), r: r.r(0.5, 1.5) }); }
  // ---- moonlight through a ceiling grate
  if (theme !== 'forge' && r.ch(R.kind === 'exit' ? 0 : 0.5)) { const x = r.r(R.x0 + 2.5, R.x1 - 2.5), z = r.r(R.z0 + 2.5, R.z1 - 2.5); prop('moon', x, z, { floor: 1, a: 0, s: 1 }); light(x, 2.6, z, [0.36, 0.55, 0.95], 0.85, 4.2); }
}

function furnishCorridor(L, C, r) {
  const mid = Math.round((C.s + C.e) / 2), { th } = L;
  // one lit torch on the corridor's tall wall
  const x = C.hor ? mid : C.k - 0.5, z = C.hor ? C.k - 0.5 : mid, wi = C.hor ? L.id(mid, C.k - 1) : L.id(C.k - 1, mid);
  if (L.hmap[wi] === H_WALL) {
    L.props.push({ kind: 'sconce', x, z, north: C.hor, a: 0, s: 1, seed: 1, R: C }); const lx = C.hor ? x : x + 0.34, lz = C.hor ? z + 0.34 : z;
    L.flames.push({ x: lx, y: 1.92, z: lz, s: 1, col: 0 }); L.lights.push({ x: lx + (C.hor ? 0 : 0.18), y: 1.95, z: lz + (C.hor ? 0.18 : 0), col: th.fire, I: 2.0, rad: 7, fire: 1 });
  }
  if (r.ch(0.6)) L.props.push({ kind: r.pick(['pebbles', 'bones']), x: (C.hor ? mid : C.k) + r.r(-0.3, 0.5), z: (C.hor ? C.k : mid) + r.r(-0.3, 0.5), a: r.r(0, TAU), s: 1, seed: r.i(0, 999), R: C, floor: 1 });
}

function populate(L, r) {
  const d = L.depth, starter = L.dungeon === 'b3f', mid = L.dungeon === 'b5f';
  const mix = starter ? ['slime', 'rats', 'bats'] : mid ? (
    d === 1 ? ['goblin', 'snake', 'skel', 'bats', 'rats', 'orc'] :
    d === 2 ? ['orc', 'goblin', 'snake', 'ghost', 'slime', 'gargoyle', 'bats'] :
    d === 3 ? ['ghost', 'gargoyle', 'skel', 'mage', 'goblin', 'orc'] :
    d === 4 ? ['demon', 'orc', 'gargoyle', 'golem', 'ghost', 'mage'] :
              ['demon', 'ghost', 'gargoyle', 'orc', 'mage', 'golem']
  ) : {
    halls: ['goblin', 'skel', 'snake', 'orc', 'ghost', 'bats', 'mage', 'rats', 'slime', 'gargoyle'],
    cells: ['snake', 'slime', 'ghost', 'goblin', 'gargoyle', 'bats', 'orc', 'golem', 'mage', 'rats'],
    crypt: ['ghost', 'gargoyle', 'mage', 'skel', 'demon', 'bats', 'snake', 'goblin', 'golem'],
    forge: ['demon', 'orc', 'golem', 'gargoyle', 'goblin', 'mage', 'snake', 'slime'],
  }[L.th.name];
  const open = (R, far) => { for (let t = 0; t < 60; t++) { const x = r.i(R.x0 + 1, R.x1 - 1), z = r.i(R.z0 + 1, R.z1 - 1), i = L.id(x, z); if (L.block[i] || L.trap[i]) continue; if (far && Math.hypot(x - R.cx, z - R.cz) < 2.5 && t < 30) continue; return [x, z]; } return null; };
  const put = (kind, R, o = {}) => { const c = o.at || open(R, R === L.start); if (c) L.spawns.push({ kind, x: c[0] + r.r(-0.2, 0.2), z: c[1] + r.r(-0.2, 0.2), room: R.i, ...o }); return c; };
  L.rooms.forEach((R, k) => {
    if (R.kind === 'key' && L.boss) {
      const bk = starter ? 'ooze' : mid ? (d === 3 ? 'warden' : 'lich') : ['warden', 'ooze', 'lich'][(Math.floor(d / 3) - 1) % 3];
      put(bk, R, { at: [Math.round(R.cx), Math.round(R.cz) - 1] });
      const guards = starter ? ['slime', 'bat'] : mid && d >= 5 ? ['demon', 'gargoyle', 'ghost'] : bk === 'warden' ? ['goblin', 'orc'] : bk === 'ooze' ? ['slime', 'snake'] : ['ghost', 'gargoyle'];
      for (const g of guards) put(g, R);
      return;
    }
    let budget = R === L.start ? 3.6 + d * 0.5 : R.kind === 'exit' ? 2.9 + d * 0.35 : 6.8 + d * 0.95; budget = Math.min(budget, 14.5);
    let t = r.i(0, mix.length - 1) + k, first = true; if (d === 1 && !starter) { t = [0, 3, 2, 4][k % 4]; }
    while (budget > 0) {
      const w = d === 1 && k < 4 && first ? (starter ? ['slime', 'rats', 'bats', 'slime'][k] : mid ? ['goblin', 'snake', 'orc', 'skel'][k] : ['goblin', 'orc', 'snake', 'ghost'][k]) : mix[t++ % mix.length]; first = false;
      if (w === 'rats') { const c = put('rat', R); if (c) for (let q = 1, n = Math.min(4, 2 + (d > 2) + r.i(0, 1)); q < n; q++) put('rat', R, { at: [c[0] + r.r(-0.4, 0.4), c[1] + r.r(-0.4, 0.4)] }); budget -= 1.7; }
      else if (w === 'bats') { const c = put('bat', R); if (c) for (let q = 1, n = Math.min(3, 2 + (d > 2) + r.i(0, 1)); q < n; q++) put('bat', R, { at: [c[0] + r.r(-0.4, 0.4), c[1] + r.r(-0.4, 0.4)] }); budget -= 1.8; }
      else if (w === 'goblin') { const c = put('goblin', R); if (c && r.ch(0.55)) put('goblin', R, { at: [c[0] + r.r(-0.5, 0.5), c[1] + r.r(-0.5, 0.5)] }); budget -= 1.85; }
      else if (w === 'snake') { const c = put('snake', R); if (c && r.ch(0.45)) put('snake', R, { at: [c[0] + r.r(-0.5, 0.5), c[1] + r.r(-0.5, 0.5)] }); budget -= 1.75; }
      else if (w === 'skel' || w === 'slime') { put(w, R); budget -= 1.35; }
      else if (w === 'mage' || w === 'ghost') { put(w, R); budget -= 1.65; }
      else if (w === 'orc' || w === 'gargoyle') { put(w, R); budget -= 2.05; }
      else { put(w, R); budget -= 2.3; }
    }
  });
  for (const C of L.corr) if (r.ch(0.88)) { const m = Math.round((C.s + C.e) / 2), kind = r.pick(starter ? ['slime', 'rat', 'bat'] : mid ? (d <= 2 ? ['goblin', 'snake', 'rat', 'bat', 'orc'] : ['ghost', 'gargoyle', 'goblin', 'snake', 'mage', 'demon']) : ['goblin', 'snake', 'ghost', 'rat', 'bat', 'slime', 'mage', 'gargoyle']); for (let q = 0; q < (kind === 'rat' || kind === 'bat' || kind === 'goblin' ? 2 : 1); q++) L.spawns.push({ kind, x: C.hor ? m + q : C.k + q, z: C.hor ? C.k + q : m + q, room: C.i }); }
}

// entrance sanctuary: three side-by-side staircases leading to B3F (left), B5F (center), and Endless (right)
function makeHub(seed) {
  const r = RNG((seed ^ 0x4b1d2c3f) >>> 0), th = THEMES[0];
  const L = { depth: 0, seed, th, ti: 0, boss: false, loop: 0, hub: true, rooms: [], corr: [], doors: [], lights: [], flames: [], chests: [], breaks: [], spikes: [], blades: [], spawns: [], props: [], puddles: [],
    floor: new Uint8Array(GW * GH), block: new Uint8Array(GW * GH), room: new Int8Array(GW * GH).fill(-1), trap: new Uint8Array(GW * GH), hmap: new Float32Array(GW * GH), noPlace: new Uint8Array(GW * GH), hs: new Float32Array(GW * GH).fill(0.5) };
  const id = (x, z) => z * GW + x; L.id = id;
  const R = { i: 0, mx: 1, mz: 1, kind: 'hub', parent: null, x0: 22, z0: 22, x1: 33, z1: 32, cx: 27.5, cz: 27, dist: 0, ents: [], kids: 0 };
  L.rooms.push(R); L.start = L.exit = R;
  for (let z = R.z0; z <= R.z1; z++) for (let x = R.x0; x <= R.x1; x++) { L.floor[id(x, z)] = 1; L.room[id(x, z)] = 0; }
  const F = (x, z) => x >= 0 && z >= 0 && x < GW && z < GH && L.floor[id(x, z)]; L.F = F;
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) {
    if (F(x, z)) continue; let near = false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) near = near || F(x + a, z + b);
    if (!near) continue;
    const low = F(x - 1, z) || F(x, z - 1) || F(x - 1, z - 1) || F(x - 2, z - 2) || F(x - 2, z - 1) || F(x - 1, z - 2);
    L.hmap[id(x, z)] = low ? H_LOW : H_WALL;
  }
  const prop = (kind, x, z, o = {}) => L.props.push({ kind, x, z, a: o.a ?? 0, s: o.s ?? 1, seed: r.i(0, 99999), R, ...o });
  const light = (x, y, z, col, I, rad, o = {}) => L.lights.push({ x, y, z, col, I, rad, ...o });
  // left: 3-floor trial (gold); center: 5-floor dungeon (azure); right: endless abyss (violet)
  L.portals = [
    { id: 'b3f', x0: 23, z0: R.z0, x: 23.5, z: R.z0 + 3, label: 'B3F' },
    { id: 'b5f', x0: 27, z0: R.z0, x: 27.5, z: R.z0 + 3, label: 'B5F' },
    { id: 'endless', x0: 31, z0: R.z0, x: 31.5, z: R.z0 + 3, label: 'ENDLESS' },
  ];
  L.stairs = L.portals[0];
  for (const S of L.portals) for (let z = 0; z < 3; z++) for (let x = 0; x < 2; x++) { const i = id(S.x0 + x, S.z0 + z); L.block[i] = 2; L.floor[i] = 1; L.hs[i] = 0.5; L.noPlace[i] = 1; }
  const braz = (x, z, col, lcol) => { const i = id(x, z); L.block[i] = 1; L.hmap[i] = 0.7; L.hs[i] = 0.36; prop('brazier', x, z); L.flames.push({ x, y: 1.0, z, s: 1.38, col }); light(x, 1.35, z, lcol, 2.7, 7.8, { fire: 1 }); };
  braz(22, 23, 0, [1.0, 0.56, 0.16]); braz(25, 23, 0, [1.0, 0.56, 0.16]);
  braz(26, 23, 1, [0.24, 0.72, 1.0]); braz(29, 23, 1, [0.24, 0.72, 1.0]);
  braz(30, 23, 3, [0.64, 0.3, 1.0]); braz(33, 23, 3, [0.64, 0.3, 1.0]);
  for (const x of [23.5, 27.5, 31.5]) prop('banner', x, R.z0 - 0.5, { north: true });
  for (const z of [25, 29]) { prop('sconce', R.x0 - 0.5, z, { north: false }); L.flames.push({ x: R.x0 - 0.16, y: 1.92, z, s: 1, col: 0 }); light(R.x0 + 0.02, 1.95, z, th.fire, 2.3, 7.5, { fire: 1 }); }
  L.shrine = { x: 27.5, z: 28, peds: [] };
  prop('rune', 27.5, 28); light(27.5, 1.5, 28, [0.32, 0.55, 0.95], 1.5, 6.2);
  prop('moon', 27.5, 28, { floor: 1 });
  L.puddles.push({ x: 23.5, z: 26.2, r: 0.85 }, { x: 27.5, z: 26.2, r: 0.85 }, { x: 31.5, z: 26.2, r: 0.85 });
  return L;
}
