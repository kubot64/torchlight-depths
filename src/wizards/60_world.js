// ================================================================ game state and rules
const Game = { seed: 1, depth: 1, dungeon: 'endless', maxDepth: 0, hub: false, gold: 0, slain: 0, t: 0, L: null, mode: 'attract', phase: 'play', phaseT: 0, stop: 0, stopCd: 0, fps: 60, shake: 0, hurt: 0, msg: '', msgT: 0, title: 2.4, runs: 0, chain: 0, best: 0, fade: 0 };
let rnd = RNG(1), L = null, mons = [], items = [];
// two wizards. `hero` is whichever one the rules are looking at right now; `lead` is the one in front (or the player's)
const Share = { potions: 1, key: false, lv: { heart: 0, sword: 0, torch: 0 } };
const wizard = (id, kind) => { const w = { id, kind, r: 0.28, rig: null, tip: new V3() }; for (const k of ['potions', 'key', 'lv']) Object.defineProperty(w, k, { get: () => Share[k], set: v => { Share[k] = v; } }); return w; };
const party = [wizard(0, 'fire'), wizard(1, 'ice')]; let hero = party[0], lead = party[0], bolts = [], ebolts = [];
const as = (h, f) => { const o = hero; hero = h; try { return f(); } finally { hero = o; } };
const up = h => h.state !== 'down' && h.state !== 'dead', mate = h => party[1 - h.id];
const nearWiz = o => { const [a, b] = party; if (up(a) !== up(b)) return up(a) ? a : b; return dist(a, o) <= dist(b, o) ? a : b; };
const BASE = { speed: 3.75, maxHp: 8 };
const upCost = lv => 32 + lv * 32;
const say = m => { Game.msg = m; Game.msgT = 2.2; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const snd = (n, v = 1, at = null) => Snd.play(n, v, at ? dist(at, hero) : 0);
const shake = v => { Game.shake = Math.min(0.42, Math.max(Game.shake, v)); };
const pause = t => { if (t < 0.1) { if (Game.stopCd > 0) return; Game.stopCd = 0.22; } Game.stop = Math.max(Game.stop, t); };

// ---------------------------------------------------------------- collision: circles against cells, thin boxes for closed doors
const cellOf = (x, z) => Math.round(z) * GW + Math.round(x);
const doorShut = d => d.open < 0.62;
function blockedCell(i) { return !L.floor[i] || L.block[i] > 0; }
function collide(e) {
  let hit = false; for (let it = 0; it < 3; it++) {
    const cx = Math.round(e.x), cz = Math.round(e.z); let any = false;
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
      const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= GW || z >= GH) continue; const i = z * GW + x; let hx, hz; const D = L.doorAt.get(i);
      if (D && doorShut(D)) { hx = D.hor ? 0.16 : 0.5; hz = D.hor ? 0.5 : 0.16; } else if (blockedCell(i)) { if (e.ghost && L.block[i] === 2) continue; hx = hz = L.floor[i] ? L.hs[i] : 0.5; } else continue;
      const qx = clamp(e.x, x - hx, x + hx), qz = clamp(e.z, z - hz, z + hz), ax = e.x - qx, az = e.z - qz, d = Math.hypot(ax, az);
      if (d >= e.r) continue; any = hit = true;
      if (d > 1e-5) { e.x += ax / d * (e.r - d + 1e-4); e.z += az / d * (e.r - d + 1e-4); }
      else { const px = hx - Math.abs(e.x - x), pz = hz - Math.abs(e.z - z); if (px < pz) e.x += (e.x < x ? -1 : 1) * (px + e.r); else e.z += (e.z < z ? -1 : 1) * (pz + e.r); }
    }
    if (!any) break;
  }
  return hit;
}
function move(e, dx, dz) { // small steps, so nothing is ever skipped over
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18)); let hit = false; for (let i = 0; i < n; i++) { e.x += dx / n; e.z += dz / n; hit = collide(e) || hit; } return hit;
}
const pointBlocked = (x, z, ents) => { const cx = Math.round(x), cz = Math.round(z), i = cz * GW + cx, D = L.doorAt.get(i); if (D && doorShut(D)) { if (D.lock && !(ents && hero.key)) return true; if (!ents) return true; } if (!blockedCell(i)) return false; const h = L.floor[i] ? L.hs[i] : 0.5; return Math.abs(x - cx) < h && Math.abs(z - cz) < h; };
// is the straight way from a to b free for a body of radius r?
function clearLine(x0, z0, x1, z1, r, traps, isHero) {
  const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(d / 0.2)), px = -dz / (d || 1) * r, pz = dx / (d || 1) * r;
  for (let i = 0; i <= n; i++) { const x = x0 + dx * i / n, z = z0 + dz * i / n; if (pointBlocked(x, z, isHero) || r && (pointBlocked(x + px, z + pz, isHero) || pointBlocked(x - px, z - pz, isHero))) return false; if (traps && i > 1 && (L.trap[cellOf(x, z)] || L.trap[cellOf(x + px, z + pz)] || L.trap[cellOf(x - px, z - pz)])) return false; }
  return true;
}
// A* over the cells, eight directions, never across a corner
const aG = new Float32Array(GW * GH), aP = new Int32Array(GW * GH), aS = new Uint32Array(GW * GH); let aRun = 0;
function findPath(sx, sz, tx, tz, isHero) {
  const pass = i => { if (blockedCell(i)) return false; const D = L.doorAt.get(i); if (D && doorShut(D)) return isHero ? !D.lock || hero.key : false; return true; };
  let s = cellOf(sx, sz), t = cellOf(tx, tz); if (!pass(t)) { let b = -1, bd = 9; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const i = t + a + c * GW; if (pass(i)) { const d = Math.hypot(i % GW - sx, (i / GW | 0) - sz) * 0.02 + Math.abs(a) + Math.abs(c); if (d < bd) { bd = d; b = i; } } } if (b < 0) return null; t = b; }
  if (!pass(s)) { let b = -1, bd = 9; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const i = s + a + c * GW; if (pass(i)) { const d = Math.hypot(i % GW - sx, (i / GW | 0) - sz); if (d < bd) { bd = d; b = i; } } } if (b < 0) return null; s = b; }
  aRun++; const tX = t % GW, tZ = t / GW | 0, heap = [[0, s]]; aG[s] = 0; aP[s] = -1; aS[s] = aRun * 2; const h = i => { const a = Math.abs(i % GW - tX), b = Math.abs((i / GW | 0) - tZ); return Math.max(a, b) + 0.414 * Math.min(a, b); };
  const push = q => { let i = heap.length; heap.push(q); while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const r = heap[0], q = heap.pop(); if (heap.length) { heap[0] = q; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break;[heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  while (heap.length) {
    const [, c] = pop(); if (c === t) { const out = []; for (let i = t; i >= 0; i = aP[i]) out.push([i % GW, i / GW | 0]); return out.reverse(); } if (aS[c] === aRun * 2 + 1) continue; aS[c] = aRun * 2 + 1;
    const X = c % GW, Z = c / GW | 0;
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dz) continue; const n = (Z + dz) * GW + X + dx; if (!pass(n) || dx && dz && !(pass(c + dx) && pass(c + dz * GW))) continue;
      const g = aG[c] + (dx && dz ? 1.414 : 1) + (L.trap[n] ? 14 : 0) + (blockedCell(n + 1) || blockedCell(n - 1) || blockedCell(n + GW) || blockedCell(n - GW) ? 0.25 : 0); if (aS[n] >= aRun * 2 && g >= aG[n]) continue; aG[n] = g; aP[n] = c; aS[n] = aRun * 2; push([g + h(n), n]); }
  }
  return null;
}

// ---------------------------------------------------------------- movable level parts
const geoLeaf = (() => { const g = new Geo(), W = [0.33, 0.205, 0.115]; for (let k = 0; k < 4; k++) g.add(box, M(0.125 + k * 0.245, 1.02, 0, 0, 0, 0, 0.232, 1.96 - (k % 2) * 0.03, 0.09), W.map(v => v * (0.85 + (k * 37 % 5) * 0.07))); for (const y of [0.35, 1.05, 1.7]) g.add(box, M(0.48, y, 0, 0, 0, 0, 0.94, 0.1, 0.125), IRON); g.add(tor, M(0.84, 1.05, 0.09, 0, 0, 0, 0.075, 0.075, 0.08), IRON).add(tor, M(0.84, 1.05, -0.09, 0, 0, 0, 0.075, 0.075, 0.08), IRON); return g.build(); })();
const geoLeafIron = (() => { const g = new Geo(), W = [0.25, 0.155, 0.1]; g.add(box, M(0.49, 1.05, 0, 0, 0, 0, 0.97, 2.06, 0.1), W); for (const y of [0.15, 0.6, 1.05, 1.5, 1.95]) g.add(box, M(0.49, y, 0, 0, 0, 0, 0.98, 0.13, 0.14), IRON.map(v => v * 1.3)); for (let k = 0; k < 10; k++) g.add(ico, M(0.15 + (k % 2) * 0.66, 0.15 + (k >> 1) * 0.45, 0, 0, 0, 0, 0.045, 0.045, 0.1), [0.4, 0.4, 0.43]); return g.build(); })();
const geoLock = new Geo().add(box, M(0, 1.05, 0, 0, 0, 0, 0.34, 0.4, 0.26), [0.5, 0.36, 0.13]).add(tor, M(0, 1.3, 0, 0, 0, 0, 0.13, 0.15, 0.2), IRON).add(box, M(0, 1.06, 0.135, 0, 0, 0, 0.07, 0.15, 0.02), [0.3, 0.1, 0.05], 2).add(box, M(0, 1.06, -0.135, 0, 0, 0, 0.07, 0.15, 0.02), [0.3, 0.1, 0.05], 2).build();
const geoFrame = (() => { const g = new Geo(), S = [0.4, 0.39, 0.4]; for (const q of [-1, 1]) for (let k = 0; k < 4; k++) g.add(box, M(q * 1.02, 0.3 + k * 0.58, 0, 0, 0, 0, 0.2 + (k % 2) * 0.05, 0.56, 0.36 + (k % 2) * 0.05), S.map(v => v * (0.85 + (k * 7 % 3) * 0.12))); g.add(box, M(0, 2.42, 0, 0, 0, 0, 2.3, 0.2, 0.24), [0.27, 0.17, 0.1]).add(box, M(0, 2.56, 0, 0, 0, 0, 2.36, 0.08, 0.32), [0.2, 0.13, 0.08]); return g.build(); })();
const geoCrate = (() => { const g = new Geo(), W = [0.38, 0.245, 0.135]; g.add(box, M(0, 0.37, 0, 0, 0, 0, 0.66, 0.66, 0.66), W); for (const y of [0.07, 0.67]) for (const q of [-1, 1]) { g.add(box, M(0, y, q * 0.33, 0, 0, 0, 0.74, 0.12, 0.07), W.map(v => v * 0.72)).add(box, M(q * 0.33, y, 0, 0, 0, 0, 0.07, 0.12, 0.74), W.map(v => v * 0.72)); } for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(box, M(a * 0.33, 0.37, b * 0.33, 0, 0, 0, 0.1, 0.7, 0.1), W.map(v => v * 0.62)); g.add(box, M(0, 0.37, 0.335, 0, 0, 0.78, 0.8, 0.08, 0.03), W.map(v => v * 0.8)).add(box, M(0.335, 0.37, 0, 0.78, 0, 0, 0.03, 0.08, 0.8), W.map(v => v * 0.8)); for (let k = -1; k < 2; k++) g.add(box, M(k * 0.21, 0.705, 0, 0, 0, 0, 0.19, 0.02, 0.62), W.map(v => v * (1.05 + k * 0.1))); return g.build(); })();
const geoBarrel = (() => { const g = new Geo(), W = [0.35, 0.215, 0.115]; g.add(SH.barrel, M(0, 0, 0, 0, 0, 0, 0.34, 0.8, 0.34), W, 0, 0.3); for (const y of [0.14, 0.62]) g.add(cyl12, M(0, y, 0, 0, 0, 0, 0.345, 0.06, 0.345), IRON.map(v => v * 1.2)); g.add(cyl12, M(0, 0.4, 0, 0, 0, 0, 0.352, 0.035, 0.352), IRON); g.add(cyl12, M(0, 0.79, 0, 0, 0, 0, 0.26, 0.03, 0.26), W.map(v => v * 0.6)); return g.build(); })();
const geoChest = new Geo().add(box, M(0, 0.2, 0, 0, 0, 0, 0.74, 0.4, 0.5), [0.34, 0.2, 0.1]).add(box, M(0, 0.2, 0.255, 0, 0, 0, 0.13, 0.4, 0.02), [0.55, 0.4, 0.14]).add(box, M(0.31, 0.2, 0, 0, 0, 0, 0.07, 0.42, 0.53), IRON.map(v => v * 1.4)).add(box, M(-0.31, 0.2, 0, 0, 0, 0, 0.07, 0.42, 0.53), IRON.map(v => v * 1.4)).add(box, M(0, 0.385, 0, 0, 0, 0, 0.62, 0.02, 0.4), [0.7, 0.48, 0.14], 0.3).build();
const geoLid = new Geo().add(box, M(0, 0.07, 0.25, 0, 0, 0, 0.76, 0.14, 0.52), [0.38, 0.23, 0.12]).add(box, M(0, 0.16, 0.25, 0, 0, 0, 0.7, 0.07, 0.36), [0.36, 0.215, 0.11]).add(box, M(0.31, 0.1, 0.25, 0, 0, 0, 0.075, 0.2, 0.54), IRON.map(v => v * 1.4)).add(box, M(-0.31, 0.1, 0.25, 0, 0, 0, 0.075, 0.2, 0.54), IRON.map(v => v * 1.4)).add(box, M(0, 0.03, 0.52, 0, 0, 0, 0.14, 0.17, 0.05), [0.75, 0.55, 0.18], 0.12).build();
const geoKey = new Geo().add(tor, M(0, 0.28, 0, 0, 0, 0, 0.13, 0.13, 0.16), [0.95, 0.7, 0.2], 0.5).add(box, M(0, 0.02, 0, 0, 0, 0, 0.055, 0.36, 0.055), [0.95, 0.7, 0.2], 0.5).add(box, M(0.075, -0.12, 0, 0, 0, 0, 0.13, 0.05, 0.05), [0.95, 0.7, 0.2], 0.5).add(box, M(0.065, -0.02, 0, 0, 0, 0, 0.1, 0.05, 0.05), [0.95, 0.7, 0.2], 0.5).build();
const geoPotion = new Geo().add(ball, M(0, 0.15, 0, 0, 0, 0, 0.13, 0.13, 0.13), [0.7, 0.08, 0.1], 0.55).add(cyl6, M(0, 0.3, 0, 0, 0, 0, 0.05, 0.12, 0.05), [0.5, 0.5, 0.5], 0.05).add(cyl6, M(0, 0.38, 0, 0, 0, 0, 0.055, 0.06, 0.055), [0.35, 0.22, 0.12]).build();
const geoSpikes = (() => { const g = new Geo(); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) g.add(cone4, M(u * 0.28, 0.3, v * 0.28, 0, 0.78, 0, 0.055, 0.6, 0.055), [0.55, 0.55, 0.58]); return g.build(); })();
const geoPlate = (() => { const g = new Geo(); g.add(box, M(0, 0.012, 0, 0, 0, 0, 0.94, 0.024, 0.94), [0.15, 0.13, 0.125]); for (const q of [-1, 1]) g.add(box, M(q * 0.45, 0.02, 0, 0, 0, 0, 0.05, 0.035, 0.95), IRON.map(v => v * 1.6)).add(box, M(0, 0.02, q * 0.45, 0, 0, 0, 0.95, 0.035, 0.05), IRON.map(v => v * 1.6)); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) g.add(box, M(u * 0.28, 0.026, v * 0.28, 0, 0, 0, 0.13, 0.012, 0.13), [0.02, 0.02, 0.02]); return g.build(); })();
const geoBlade = (() => { const g = new Geo(); g.add(box, M(0, -1.55, 0, 0, 0, 0, 0.07, 3.1, 0.07), [0.27, 0.18, 0.11]).add(box, M(0, -3.05, 0, 0, 0, 0, 0.16, 0.2, 0.14), IRON.map(v => v * 1.4)); for (let k = 0; k < 9; k++) { const a = (k - 4) * 0.3; g.add(box, M(Math.sin(a) * 0.36, -3.1 - Math.cos(a) * 0.3, 0, 0, 0, a, 0.19, 0.34, 0.05), [0.52, 0.53, 0.57]).add(box, M(Math.sin(a) * 0.52, -3.1 - Math.cos(a) * 0.46, 0, 0, 0, a, 0.17, 0.05, 0.03), [0.85, 0.86, 0.9]); } return g.build(); })();
const PED = { heart: new Geo().add(ball, M(0.075, 0.08, 0, 0, 0, 0, 0.11, 0.11, 0.09), [0.8, 0.1, 0.1], 0.5).add(ball, M(-0.075, 0.08, 0, 0, 0, 0, 0.11, 0.11, 0.09), [0.8, 0.1, 0.1], 0.5).add(cone4, M(0, -0.08, 0, Math.PI, 0.785, 0, 0.18, 0.24, 0.13), [0.8, 0.1, 0.1], 0.5).build(), sword: new Geo().add(cyl6, M(0, -0.06, 0, 0, 0, 0, 0.026, 0.56, 0.026), [0.45, 0.3, 0.17]).add(tor, M(0, 0.26, 0, 0, 0, 0, 0.1, 0.1, 0.12), [0.7, 0.5, 0.2], 0.2).add(ico, M(0, 0.26, 0, 0, 0, 0, 0.07, 0.1, 0.07), [0.6, 0.4, 0.9], 0.9).build(), torch: new Geo().add(cyl6, M(0, -0.08, 0, 0, 0, 0, 0.04, 0.36, 0.04), [0.4, 0.25, 0.14]).add(flare, M(0, 0.12, 0, 0, 0, 0, 0.09, 0.12, 0.09), IRON).build() };
[geoLeaf, geoLeafIron, geoLock, geoFrame, geoCrate, geoBarrel, geoChest, geoLid, geoKey, geoPotion, geoSpikes, geoPlate, geoBlade, PED.heart, PED.sword, PED.torch].forEach(g => { g.userData.shared = true; });
const matProp = dynMat({ rim: 0.12, cut: true, glow: [1.5, 0.75, 0.2] }), matItem = dynMat({ rim: 0.5, glow: [1.4, 0.7, 0.25] }), matRed = dynMat({ rim: 0.6, glow: [1.5, 0.12, 0.12] });
const sharedMesh = (g, m, cast = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = true; q.userData.shared = true; return q; };
const coinMesh = new THREE.InstancedMesh(gCoin, coinMat, 160); coinMesh.frustumCulled = false; coinMesh.receiveShadow = true; scene.add(coinMesh);

function setupLevel() {
  const G = World.group; L.doorAt = new Map(); L.visited = new Set(); L.quiet = 0; L.ambush = 0;
  const inst = (geo, list, cast = true) => { const m = new THREE.InstancedMesh(geo, matProp, Math.max(1, list.length)); m.userData.shared = true; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.count = list.length; G.add(m); return m; };
  for (const d of L.doors) { d.cells.forEach(c => L.doorAt.set(c, d)); const g = new THREE.Group(); g.position.set(d.x, 0, d.z); g.rotation.y = d.hor ? R90 : 0; const geo = d.lock ? geoLeafIron : geoLeaf; g.add(sharedMesh(geoFrame, matProp, false)); d.a = sharedMesh(geo, matProp); d.a.position.x = -0.98; d.b = sharedMesh(geo, matProp); d.b.position.x = 0.98; d.b.rotation.y = Math.PI; g.add(d.a, d.b); if (d.lock) { d.k = sharedMesh(geoLock, matItem, false); g.add(d.k); } G.add(g); }
  for (const c of L.chests) { const g = new THREE.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = c.a; c.lid = sharedMesh(geoLid, matProp); c.lid.position.set(0, 0.4, -0.25); g.add(sharedMesh(geoChest, matProp), c.lid); G.add(g); }
  for (const k of ['crate', 'barrel']) { const l = L.breaks.filter(b => b.kind === k), m = inst(k === 'crate' ? geoCrate : geoBarrel, l); l.forEach((b, i) => { b.m = m; b.i = i; b.set = () => m.setMatrixAt(i, M(b.x, 0, b.z, 0, b.a, 0, b.s)); b.set(); }); }
  const cells = L.spikes.flatMap(s => s.cells.map(c => ({ s, c }))); L.spikeMesh = inst(geoSpikes, cells); const pl = inst(geoPlate, cells, false); cells.forEach((q, i) => { q.s.idx = q.s.idx || []; q.s.idx.push(i); pl.setMatrixAt(i, M(q.c[0], 0, q.c[1])); L.spikeMesh.setMatrixAt(i, M(q.c[0], -0.62, q.c[1])); });
  for (const b of L.blades) { b.m = sharedMesh(geoBlade, matProp); b.m.position.set(b.x, 4.25, b.z); G.add(b.m); }
  L.shrine.peds.forEach(p => { p.m = sharedMesh(PED[p.what], p.what === 'heart' ? matRed : matItem, false); p.m.position.set(p.x, 1.12, p.z); G.add(p.m); p.cd = 0; });
  L.pedAt = new Map(L.shrine.peds.map(p => [L.id(p.bx, p.bz), p]));
  items.forEach(i => i.m && scene.remove(i.m)); items = []; mons.forEach(m => m.rig.free()); mons = []; Object.values(Piles).forEach(p => p.clear()); stains.length = 0; pt.t.fill(0);
  if (L.keyAt) dropItem('key', L.keyAt.x, L.keyAt.z, 1.15, true);
  for (const s of L.spawns) spawn(s.kind, s.x, s.z, s.room);
}
function dropItem(kind, x, y0z, y = 0.5, still = false) {
  const it = { kind, x, z: y0z, y, vx: still ? 0 : fx.r(-1.6, 1.6), vz: still ? 0 : fx.r(-1.6, 1.6), vy: still ? 0 : 3.6, t: 0, still, r: 0.16, a: fx() * TAU }; if (kind !== 'coin') { it.m = sharedMesh(kind === 'key' ? geoKey : geoPotion, kind === 'key' ? matItem : matRed, false); scene.add(it.m); } items.push(it); return it;
}
function coins(n, x, z, y = 0.5) { for (let i = 0; i < n; i++) { if (items.length > 150) { Game.gold++; continue; } const q = dropItem('coin', x, z, y), a = fx() * TAU, v = fx.r(0.8, 2.6); q.vx = Math.cos(a) * v; q.vz = Math.sin(a) * v; q.vy = fx.r(2.6, 4.8); } }

const maxDepthOf = id => id === 'b3f' ? 3 : id === 'b5f' ? 5 : 0;
function startRun(seed, dungeon = null) {
  Game.seed = seed >>> 0; rnd = RNG(Game.seed ^ 0x5bd1e995); Game.depth = 1; Game.gold = 0; Game.slain = 0; Game.runs++; Share.potions = 2; Share.key = false; Share.lv = { heart: 0, sword: 0, torch: 0 };
  for (const h of party) {
    if (h.rig) h.rig.free(); h.rig = makeRig(h.kind === 'fire' ? fireDef : iceDef, dynMat({ rim: 0.5, glow: h.kind === 'fire' ? [2.2, 0.9, 0.2] : [0.5, 1.25, 2.6] }), false); h.rig.mesh.traverse(o => { if (o.isBone) o.rotation.order = 'YXZ'; }); scene.add(h.rig.mesh);
    Object.assign(h, { maxHp: BASE.maxHp, hp: BASE.maxHp, state: 'move', t: 0, vx: 0, vz: 0, a: Math.PI, inv: 0, combo: -1, buf: 0, rollCd: 0, ph: 0, flash: 0, cape: [0, 0, 0], flare: 0, dim: 1, y: 0, amt: 0, rev: 0, falls: 0 });
  }
  lead = hero = party[0]; bots.forEach(b => b.reset());
  if (dungeon) { Game.dungeon = dungeon; Game.maxDepth = maxDepthOf(dungeon); enterDepth(1); } else enterHub();
}
function enterHub() {
  Game.hub = true; Game.depth = 0; Game.dungeon = 'hub'; Game.maxDepth = 0;
  L = Game.L = makeHub(Game.seed); buildWorld(L); setupLevel(); bolts = []; ebolts = [];
  lead = hero = party[0]; Share.key = false;
  party.forEach((h, i) => { const x = 26.6 + i * 1.8, z = 28.4; Object.assign(h, { x, z, y: 0, px: x, pz: z, py: 0, vx: 0, vz: 0, a: Math.PI, pa: Math.PI, state: 'move', t: 0, combo: -1, ghost: false, rev: 0 }); });
  view.focus.set(27.5, 0.5, 26.4); Game.phase = 'play'; Game.phaseT = 0; Game.fade = 0; L.t = 0; U.uHero.value.set(hero.x, 0, hero.z);
  for (let i = 0; i < 90; i++) dust(true); bots.forEach(b => b.newLevel());
}
function enterDepth(d) {
  Game.hub = false; Game.depth = d; Game.best = Math.max(Game.best, d); L = Game.L = makeLevel(d, Game.seed * 31 + d * 1013, Game.dungeon); buildWorld(L); setupLevel(); bolts = []; ebolts = [];
  const S = L.start; let at = [Math.round(S.cx), Math.round(S.cz)], bd = 99; for (let z = S.z0 + 1; z < S.z1; z++) for (let x = S.x0 + 1; x < S.x1; x++) { const i = L.id(x, z); if (blockedCell(i) || blockedCell(i + 1) || L.trap[i] || L.trap[i + 1]) continue; const q = Math.hypot(x - S.cx, z - S.cz); if (q < bd) { bd = q; at = [x, z]; } }
  if (Game.mode === 'attract' && d > 1) lead = party[d % 2 ? 0 : 1]; hero = lead; Share.key = false; // they take turns going first
  for (const h of party) { if (h.state === 'down') h.hp = 3; Object.assign(h, { x: at[0] + (h === lead ? 0 : 1), z: at[1], vx: 0, vz: 0, state: 'move', t: 0, combo: -1, ghost: false, y: 0, rev: 0 }); collide(h); h.px = h.x; h.pz = h.z; h.py = h.y; h.pa = h.a; for (const m of mons) if (dist(m, h) < 2.6) { m.x += (m.x - h.x) || 1; settle(m); m.px = m.x; m.pz = m.z; } }
  view.focus.set(hero.x, 0.5, hero.z); Game.phase = 'play'; Game.phaseT = 0; Game.fade = 0; L.t = 0; U.uHero.value.set(hero.x, 0, hero.z);
  if (Game.maxDepth > 0) say('B' + d + 'F / ' + Game.maxDepth); else if (d === 1) say('ENDLESS B1F');
  for (let i = 0; i < 90; i++) dust(true); bots.forEach(b => b.newLevel());
}
function clearDungeon() {
  Game.phase = 'clear'; Game.phaseT = 0; Game.fade = 0; snd('upgrade', 1); snd('key', 0.9);
  for (const q of party) { if (q.state === 'stairs') { q.state = 'move'; q.ghost = false; q.y = 0; } q.vx = q.vz = 0; burst(PK.ember, 24, q.x, 1.0, q.z, 2.2, 2.8, 1.1, 0.08, [2.8, 1.9, 0.4]); }
}
function chooseDungeon(id) {
  if (Game.phase === 'clear' && id === 'endless') {
    Game.dungeon = 'endless'; Game.maxDepth = 0;
    for (const q of party) { if (q.state === 'down') q.state = 'move'; q.hp = Math.min(q.maxHp, Math.max(4, q.hp + 2)); }
    enterDepth(Game.depth + 1); say('ENDLESS B' + Game.depth + 'F'); return;
  }
  if (L && L.hub && Game.phase === 'play') {
    Game.dungeon = id; Game.maxDepth = maxDepthOf(id);
    L.stairs = L.portals.find(p => p.id === id) || L.portals[0];
    Game.phase = 'down'; Game.phaseT = 0; snd('stairs'); Bot.progress(); return;
  }
  startRun((Game.seed * 16807 + 11) >>> 0, id);
}
function returnToHub() { startRun((Game.seed * 16807 + 11) >>> 0); }

// ---------------------------------------------------------------- the hero: same rules for the player and for the self-play
// casting: two quick bolts, then a big one. fire bursts, ice pierces and slows; the big ones burn an area or freeze it
const ATK = [{ d: 0.42, hit: 0.13, end: 0.25 }, { d: 0.42, hit: 0.13, end: 0.25 }, { d: 0.66, hit: 0.28, end: 0.42 }], RANGE = 7.2;
const magic = () => 1 + Share.lv.sword * 0.4;
function aimAt(mx, mz) { // light aim help: prefer foes in the wanted direction, else fall back to the nearest foe in sight (lets players kite backwards)
  let a = Math.hypot(mx, mz) > 0.2 ? Math.atan2(mx, mz) : hero.a, best = null, bs = 99, any = null, as0 = 99;
  for (const m of mons) {
    if (m.dead || m.rise > 0) continue;
    const d = dist(m, hero) - m.r; if (d > RANGE + 0.6) continue;
    if (!clearLine(hero.x, hero.z, m.x, m.z, 0.05, false)) continue;
    if (d < as0) { as0 = d; any = m; }
    const k = Math.abs(angDiff(a, Math.atan2(m.x - hero.x, m.z - hero.z))); if (k > (d < 1.4 ? 2 : 0.95)) continue;
    const s = d * 0.5 + k * 3; if (s < bs) { bs = s; best = m; }
  }
  const t0 = best || any; if (!t0) return a;
  const t = dist(t0, hero) / 11 * 0.8; return Math.atan2(t0.x + t0.vx * t - hero.x, t0.z + t0.vz * t - hero.z);
}
function startAttack(n, I) { hero.state = 'attack'; hero.combo = n; hero.t = 0; hero.buf = 0; hero.aim = aimAt(I.mx, I.mz); hero.cast = false; if (n === 2) snd('charge', 0.7, hero); }
function castSpell() {
  const h = hero, big = h.combo === 2, fire = h.kind === 'fire', a = h.aim, sx = Math.sin(a), sz = Math.cos(a), v = big ? 9 : fire ? 10.5 : 12.5; h.flare = big ? 1 : 0.5; snd(fire ? (big ? 'fireball' : 'firebolt') : (big ? 'icelance' : 'iceshard'), 0.9, h);
  // beasts right in front of the fire staff get the flame in the face: they recoil
  if (fire && mons.some(m => !m.dead && (m.kind === 'rat' || m.kind === 'slime' || m.kind === 'bat') && dist(m, h) < 1.9 && Math.abs(angDiff(a, Math.atan2(m.x - h.x, m.z - h.z))) < 1.3)) torchSweep();
  bolts.push({ kind: h.kind, x: h.x, z: h.z, y: 1.05, px: h.x, pz: h.z, py: 1.05, a, vx: sx * v, vz: sz * v, t: 0, life: (RANGE + 1.2) / v, big, dmg: magic() * (fire ? (big ? 1.7 : 1.0) : (big ? 1.2 : 0.85)), hit: new Set(), seed: fx(), by: h });
  burst(fire ? PK.ember : PK.spark, big ? 12 : 6, h.x + sx * 0.5, 1.15, h.z + sz * 0.5, 1.2, 1.2, 0.4, 0.06, fire ? [3, 1.2, 0.25] : FROST, sx * 2, sz * 2); h.vx -= sx * (big ? 2.4 : 1); h.vz -= sz * (big ? 2.4 : 1);
}
function castEnemyBolt(m, a, sp, dmg, big = false) {
  const sx = Math.sin(a), sz = Math.cos(a), y = m.boss ? 1.45 : 1.05, bx = m.x + sx * (m.r + 0.25), bz = m.z + sz * (m.r + 0.25);
  ebolts.push({ x: bx, z: bz, y, px: bx, pz: bz, py: y, a, vx: sx * sp, vz: sz * sp, r: big ? 0.28 : 0.2, t: 0, life: (big ? 10.5 : 8.5) / sp, dmg, big, seed: fx() });
  glow.hex.x = m.x; glow.hex.z = m.z; glow.hex.k = Math.max(glow.hex.k, big ? 1.2 : 0.8);
  burst(PK.spark, big ? 10 : 6, bx, y, bz, 1.4, 1.2, 0.35, 0.06, HEX, sx * 1.5, sz * 1.5);
}
const FROST = [0.6, 1.5, 3], STEAM = [0.5, 0.55, 0.6];
function stepBolts(dt) {
  for (const b of bolts) {
    b.t += dt; const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vz) * dt / 0.12)); b.y = damp(b.y, 0.72, 5, dt);
    for (let i = 0; i < n && !b.gone; i++) {
      b.x += b.vx * dt / n; b.z += b.vz * dt / n; if (pointBlocked(b.x, b.z, false)) { const c = L.breaks.find(q => q.alive && Math.round(b.x) === q.x && Math.round(b.z) === q.z); if (c) smash(c); b.x -= b.vx * 0.02; b.z -= b.vz * 0.02; boom(b); break; }
      for (const m of mons) { if (m.dead || m.rise > 0 || m.air > 1.2 || b.hit.has(m) || Math.hypot(m.x - b.x, m.z - b.z) > m.r + (b.big ? 0.34 : 0.22)) continue; b.hit.add(m); const l = Math.hypot(b.vx, b.vz), took = hitMon(m, b.dmg, b.vx / l, b.vz / l, b.big ? 5.5 : 2.6, b.big, false, b.kind); if (!took) { b.gone = true; break; } if (b.kind === 'ice' && !b.big && b.hit.size < 2 + (Share.lv.sword > 2)) continue; boom(b); break; }
    }
    if (!b.gone && b.t > b.life) boom(b); if (fx() < 0.75) { const f = b.kind === 'fire'; part(f ? PK.ember : PK.puff, b.x + fx.r(-0.08, 0.08), b.y + fx.r(-0.05, 0.1), b.z + fx.r(-0.08, 0.08), fx.r(-0.4, 0.4), fx.r(0, 0.6), fx.r(-0.4, 0.4), 0.35, b.big ? 0.09 : 0.06, ...(f ? [3, 1.2, 0.25] : FROST)); }
  }
  bolts = bolts.filter(b => !b.gone);
  for (const b of ebolts) {
    b.t += dt; const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vz) * dt / 0.12)); b.y = damp(b.y, 0.82, 4, dt);
    for (let i = 0; i < n && !b.gone; i++) {
      b.x += b.vx * dt / n; b.z += b.vz * dt / n;
      if (pointBlocked(b.x, b.z, false)) { b.gone = true; glow.hex.x = b.x; glow.hex.z = b.z; glow.hex.k = 0.75; burst(PK.spark, 8, b.x, b.y, b.z, 1.6, 1.5, 0.35, 0.06, HEX); break; }
      for (const h of party) { if (!up(h) || h.state === 'stairs' || Math.hypot(h.x - b.x, h.z - b.z) > h.r + b.r) continue; as(h, () => hurtHero(b.dmg, b.x, b.z, 4)); b.gone = true; glow.hex.x = b.x; glow.hex.z = b.z; glow.hex.k = 1.1; burst(PK.spark, 12, b.x, b.y, b.z, 2.2, 2, 0.4, 0.07, HEX); break; }
    }
    if (!b.gone && b.t > b.life) { b.gone = true; burst(PK.spark, 6, b.x, b.y, b.z, 1.2, 1.2, 0.3, 0.06, HEX); }
    if (!b.gone && fx() < 0.65) part(PK.spark, b.x + fx.r(-0.07, 0.07), b.y + fx.r(-0.05, 0.07), b.z + fx.r(-0.07, 0.07), fx.r(-0.3, 0.3), fx.r(0, 0.5), fx.r(-0.3, 0.3), 0.3, b.big ? 0.08 : 0.055, ...HEX);
  }
  ebolts = ebolts.filter(b => !b.gone);
}
const rings = [], glow = { fire: { x: 0, z: 0, k: 0 }, ice: { x: 0, z: 0, k: 0 }, hex: { x: 0, z: 0, k: 0 } };
function boom(b) { // small bolts puff out, big ones take an area and sweep away enemy hex orbs
  if (b.gone) return; b.gone = true; const f = b.kind === 'fire', R = b.big ? (f ? 1.75 : 1.85) : f ? 0.8 : 0; if (b.big) { snd(f ? 'blast' : 'freeze', 0.9, b); shake(f ? 0.13 : 0.08); rings.push({ x: b.x, z: b.z, r: R, t: 0, ice: !f }); }
  const g = glow[b.kind]; g.x = b.x; g.z = b.z; g.k = b.big ? 1.5 : 0.7; burst(f ? PK.ember : PK.spark, b.big ? 34 : 9, b.x, b.y, b.z, b.big ? 3.4 : 1.7, b.big ? 2.8 : 1.6, b.big ? 0.8 : 0.4, b.big ? 0.1 : 0.06, f ? [3.2, 1.3, 0.25] : FROST); if (!f) burst(PK.chip, b.big ? 14 : 4, b.x, b.y, b.z, 2, 2.4, 0.7, 0.07, [0.5, 0.9, 1.3]);
  if (R) for (const m of mons) { if (m.dead || m.rise > 0 || b.hit.has(m)) continue; const dx = m.x - b.x, dz = m.z - b.z, d = Math.hypot(dx, dz); if (d > R + m.r || !clearLine(b.x, b.z, m.x, m.z, 0, false)) continue; b.hit.add(m); hitMon(m, b.dmg * (b.big ? 0.75 : 0.5), dx / (d || 1), dz / (d || 1), b.big ? 5 : 1.5, b.big, false, b.kind); }
  if (b.big) { for (const c of L.breaks) if (c.alive && Math.hypot(c.x - b.x, c.z - b.z) < R) smash(c); for (const e of ebolts) if (!e.gone && Math.hypot(e.x - b.x, e.z - b.z) < R + 0.35) { e.gone = true; burst(PK.spark, 8, e.x, e.y, e.z, 1.8, 1.8, 0.35, 0.06, HEX); } }
}
function stepHero(dt, I) {
  const h = hero, im = Math.hypot(I.mx, I.mz), L1 = im > 1 ? 1 / im : 1; let mx = I.mx * L1, mz = I.mz * L1; h.t += dt; h.inv = Math.max(0, h.inv - dt); h.rollCd = Math.max(0, h.rollCd - dt); h.buf = Math.max(0, h.buf - dt); h.flash = Math.max(0, h.flash - dt * 7); h.flare = Math.max(0, h.flare - dt * 2.4);
  if (h.state === 'down') { // on the ground until the other one comes to help
    h.vx = damp(h.vx, 0, 6, dt); h.vz = damp(h.vz, 0, 6, dt); move(h, h.vx * dt, h.vz * dt); h.spd = 0; const o = mate(h), by = up(o) && o.state !== 'hurt' && dist(o, h) < 1.25; h.rev = clamp(h.rev + (by ? dt / 1.5 : -dt * 0.3), 0, 1); if (by && fx() < 0.3) part(PK.ember, h.x + fx.r(-0.4, 0.4), 0.1, h.z + fx.r(-0.4, 0.4), 0, 1.2, 0, 0.8, 0.06, 1.2, 1.8, 0.9);
    if (h.rev >= 1) { h.state = 'move'; h.t = 0; h.rev = 0; h.hp = Math.ceil(h.maxHp * 0.45); h.inv = 1.6; h.flash = 0.6; snd('upgrade', 0.8); Bot.progress(); burst(PK.ember, 26, h.x, 0.5, h.z, 1, 2.6, 1, 0.07, [1.4, 2.2, 1]); } return;
  }
  if (I.attack) h.buf = 0.28;
  const steer = (sp, k) => { h.vx = damp(h.vx, mx * sp, k, dt); h.vz = damp(h.vz, mz * sp, k, dt); };
  const canAct = h.state === 'move' || h.state === 'drink' || h.state === 'attack' && h.t > ATK[h.combo].end || h.state === 'hurt' && h.t > 0.16;
  if (I.dodge) h.dbuf = Game.mode === 'player' && h === lead ? 0.22 : 0.001; else h.dbuf = Math.max(0, (h.dbuf || 0) - dt); // a press during a cast is kept for a moment
  if (h.dbuf > 0 && h.rollCd <= 0 && canAct) { h.state = 'roll'; h.dbuf = 0; h.t = 0; h.rollCd = 0.78; h.inv = Math.max(h.inv, 0.34); const a = im > 0.2 ? Math.atan2(mx, mz) : h.a; h.a = a; h.vx = Math.sin(a) * 8.2; h.vz = Math.cos(a) * 8.2; snd('roll', 1, h); burst(PK.puff, 9, h.x, 0.3, h.z, 1.4, 0.8, 0.5, 0.09, h.kind === 'fire' ? [0.9, 0.35, 0.1] : [0.25, 0.5, 0.9]); }
  if (I.potion && h.potions > 0 && party.some(q => up(q) && q.hp < q.maxHp) && h.state === 'move' && !(mate(h).state === 'drink' && !mate(h).drank && h.potions < 2)) { h.state = 'drink'; h.t = 0; h.drank = false; snd('potion', 1, h); }
  switch (h.state) {
    case 'move': steer(BASE.speed, 13); if (im > 0.15) h.a += angDiff(h.a, Math.atan2(mx, mz)) * Math.min(1, dt * 14); if (h.buf > 0) startAttack(0, I); break;
    case 'drink': steer(BASE.speed * 0.35, 10); if (im > 0.15) h.a += angDiff(h.a, Math.atan2(mx, mz)) * Math.min(1, dt * 8); // one potion helps both
      if (h.t > 0.5 && !h.drank && h.potions > 0) { h.drank = true; h.potions--; for (const q of party) if (up(q)) { q.hp = Math.min(q.maxHp, q.hp + (q === h ? 4 : 2)); burst(PK.ember, 14, q.x, 0.9, q.z, 0.6, 1.2, 0.8, 0.07, [1.6, 0.25, 0.3]); } } if (h.t > 0.72) h.state = 'move'; break;
    case 'attack': {
      const A = ATK[h.combo], T = h.t; if (T < A.hit) h.aim += clamp(angDiff(h.aim, aimAt(Math.sin(h.aim), Math.cos(h.aim))), -dt * 8, dt * 8); h.a += angDiff(h.a, h.aim) * Math.min(1, dt * 22); steer(BASE.speed * (h.combo === 2 ? 0.2 : 0.42), 9);
      if (T >= A.hit && !h.cast) { h.cast = true; castSpell(); }
      if (h.buf > 0 && T > A.end) startAttack((h.combo + 1) % 3, I); else if (T > A.d) { h.state = 'move'; h.combo = -1; } break;
    }
    case 'roll': { const k = h.t / 0.4; if (k < 0.75) { h.vx = Math.sin(h.a) * 8.2 * (1 - k * 0.35); h.vz = Math.cos(h.a) * 8.2 * (1 - k * 0.35); } else steer(BASE.speed, 14); if (h.t > 0.4) { h.state = 'move'; } break; }
    case 'hurt': steer(BASE.speed * 0.3, 7); if (h.t > 0.3) h.state = 'move'; break;
    case 'dead': h.vx = damp(h.vx, 0, 5, dt); h.vz = damp(h.vz, 0, 5, dt); break;
  }
  const ox = h.x, oz = h.z; move(h, h.vx * dt, h.vz * dt); const real = Math.hypot(h.x - ox, h.z - oz) / dt;
  h.spd = damp(h.spd || 0, real, 14, dt); const op = h.ph; if (h.state !== 'roll') h.ph += real * dt * 3.05;
  if (Math.floor(op / Math.PI) !== Math.floor(h.ph / Math.PI) && h.spd > 1) { snd('step', h === lead ? 0.8 : 0.45, h); part(PK.puff, h.x, 0.05, h.z, fx.r(-0.3, 0.3), 0.35, fx.r(-0.3, 0.3), 0.35, 0.07, ...DUST); }
}
// the two never stand inside each other: the one behind gives way
function partPair() { const [a, b] = party; if (a.state === 'stairs' || b.state === 'stairs' || !up(a) || !up(b)) return; for (let i = 0; i < 2; i++) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, R = a.r + b.r; if (d >= R) return; const p = Math.min(0.12, R - d), wa = lead === a ? 0.2 : 0.8; a.x -= dx / d * p * wa; a.z -= dz / d * p * wa; b.x += dx / d * p * (1 - wa); b.z += dz / d * p * (1 - wa); collide(a); collide(b); } }
function torchSweep() { // fire close to their eyes: beasts recoil
  hero.flare = 1; snd('scare', 0.8, hero); const R = 2.6 + hero.lv.torch * 0.18, tx = hero.x + Math.sin(hero.aim) * 0.7, tz = hero.z + Math.cos(hero.aim) * 0.7;
  for (let i = 0; i < 22; i++) { const a = hero.aim + fx.r(-1.1, 1.1), v = fx.r(1.5, 4.5); part(PK.ember, tx, 1.15, tz, Math.sin(a) * v, fx.r(0.2, 1.4), Math.cos(a) * v, fx.r(0.4, 0.8), fx.r(0.05, 0.1), 3, 1.3, 0.25); }
  for (const m of mons) if (!m.dead && !(m.frz > 0) && (m.kind === 'rat' || m.kind === 'slime' || m.kind === 'bat') && dist(m, hero) < R && Math.abs(angDiff(hero.aim, Math.atan2(m.x - hero.x, m.z - hero.z))) < 1.4) { m.state = 'flee'; m.t = 0; m.fleeT = 0.8 + fx() * 0.4; m.scared = 1; const d = dist(m, hero) || 1; m.kx += (m.x - hero.x) / d * 3.5; m.kz += (m.z - hero.z) / d * 3.5; if (m.kind === 'rat') snd('squeal', 0.6, m); else if (m.kind === 'bat') snd('bat', 0.6, m); }
}
function smash(b) {
  b.alive = false; b.m.setMatrixAt(b.i, ZERO); b.m.instanceMatrix.needsUpdate = true; L.block[L.id(b.x, b.z)] = 0; snd('crate', 0.9, b); pause(0.02); shake(0.06); Bot.progress();
  for (let i = 0; i < 9; i++) Piles.wood.add(b.x, 0.4, b.z, fx.r(-2.6, 2.6), fx.r(1.5, 4), fx.r(-2.6, 2.6), fx.r(0.7, 1.2)); burst(PK.puff, 9, b.x, 0.3, b.z, 1.6, 0.8, 0.6, 0.1, DUST); if (rnd.ch(0.6)) coins(rnd.i(1, 3), b.x, b.z); if (rnd.ch(0.05)) dropItem('potion', b.x, b.z);
}
function hurtHero(dmg, sx, sz, kb = 5) {
  const h = hero; if (h.inv > 0 || !up(h) || h.state === 'stairs' || Game.phase !== 'play' || Game.god) return false;
  h.hp -= dmg; h.inv = 0.75; h.flash = 1; Game.hurt = 1; const d = Math.hypot(h.x - sx, h.z - sz) || 1, nx = (h.x - sx) / d, nz = (h.z - sz) / d; h.vx = nx * kb; h.vz = nz * kb; h.state = 'hurt'; h.t = 0; h.combo = -1; pause(0.045); shake(0.16); snd('hurt'); burst(PK.drop, 9, h.x, 1.0, h.z, 1.6, 2, 0.5, 0.07, BLOOD, nx * 2, nz * 2);
  if (h.hp <= 0) { h.hp = 0; h.t = 0; h.rev = 0; h.falls++; h.state = 'down'; shake(0.3); snd('death', 0.8); if (!up(mate(h))) { for (const q of party) { q.state = 'dead'; q.t = q === h ? 0 : 2; } Game.phase = 'dead'; Game.phaseT = 0; pause(0.22); } else if (h === lead) switchLead(); }
  return true;
}

// ---------------------------------------------------------------- hits, blocks, kills
// true when the blow lands. frozen foes take double from fire (2.5x thermal shock on stone golems) and shatter the cold onto their neighbours
function hitMon(m, dmg, nx, nz, kb, heavy, trap = false, el = '') {
  if (m.dead) return false; const front = Math.abs(angDiff(m.a, Math.atan2(-nx, -nz))) < 1.05;
  if (m.kind === 'skel' && !trap && front && m.guard && !heavy && !(m.frz > 0)) { // shield up: the blow rings off
    m.kx += nx * 1.6; m.kz += nz * 1.6; m.blockT = 0.22; snd('clank', 0.9, m); pause(0.02); burst(PK.spark, 9, m.x - nx * 0.35, 0.95, m.z - nz * 0.35, 2.2, 2.2, 0.32, 0.06, SPARK, -nx * 2, -nz * 2); return false;
  }
  if (el === 'fire' && m.frz > 0) { dmg *= m.kind === 'golem' ? 2.5 : m.kind === 'gargoyle' ? 2.2 : 2; heavy = true; m.frz = 0; Game.melts = (Game.melts || 0) + 1; snd('shatter', 1, m); pause(0.036); burst(PK.puff, 16, m.x, 0.7, m.z, 1.7, 1.8, 0.9, 0.13, STEAM); burst(PK.chip, 18, m.x, 0.7, m.z, 3, 3.2, 0.8, 0.09, [0.55, 1.0, 1.4]); rings.push({ x: m.x, z: m.z, r: 1.5, t: 0, ice: true }); if (m.kind === 'golem' || m.kind === 'gargoyle') for (let i = 0; i < 3; i++) Piles.stone.add(m.x, 0.8, m.z, nx * 2 + fx.r(-1.5, 1.5), 3.4, nz * 2 + fx.r(-1.5, 1.5), 0.85); for (const o of mons) if (o !== m && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 1.5 + o.r) o.slow = Math.max(o.slow || 0, 1.5); }
  if (el === 'ice') { if (m.kind === 'demon') dmg *= 1.35; m.slow = Math.max(m.slow || 0, 1.8); m.chill = (m.chillT > Game.t ? m.chill : 0) + (heavy ? 2 : 1); m.chillT = Game.t + 2.5; const need = m.kind === 'bat' ? 1 : 2; if (m.chill >= need && !m.boss) { if (!(m.frz > 0)) snd('freeze', 0.5, m); m.frz = m.kind === 'bat' ? 1.9 : 2.2; m.chill = 0; m.zone = null; } else if (heavy) m.slow = 3; }
  m.hp -= dmg; m.flash = 1; m.awake = true; m.hitT = 0; Bot.progress(); alert(m);
  const w = m.boss ? 0.12 : m.kind === 'golem' ? 0.32 : m.kind === 'orc' || m.kind === 'demon' ? 0.45 : 1; m.kx += nx * kb * w; m.kz += nz * kb * w; const y = m.kind === 'rat' || m.kind === 'snake' ? 0.35 : m.kind === 'slime' ? 0.4 : m.kind === 'bat' || m.kind === 'gargoyle' || m.kind === 'ghost' ? 0.4 + m.air : m.boss ? 1.4 : 0.95;
  snd('hit', heavy ? 0.9 : 0.6, m); if (heavy) pause(0.032); shake(heavy ? 0.12 : 0.045);
  burst(PK.spark, heavy ? 14 : 8, m.x - nx * m.r * 0.7, y, m.z - nz * m.r * 0.7, 2.6, 2.4, 0.28, 0.07, SPARK, nx * 3, nz * 3);
  if (m.kind === 'slime' || m.kind === 'ooze') { burst(PK.drop, 12, m.x, y, m.z, 1.9, 2.8, 0.7, 0.09, GOO, nx * 2, nz * 2); snd('slime', 0.8, m); }
  else if (m.kind === 'rat' || m.kind === 'snake' || m.kind === 'goblin') { burst(PK.drop, 8, m.x, y, m.z, 1.5, 2, 0.5, 0.07, m.kind === 'snake' ? GOO : BLOOD, nx * 2, nz * 2); snd('squeal', 0.65, m); }
  else if (m.kind === 'bat') { burst(PK.drop, 7, m.x, y, m.z, 1.4, 1.8, 0.5, 0.07, BLOOD, nx * 2, nz * 2); snd('bat', 0.7, m); }
  else if (m.kind === 'golem' || m.kind === 'gargoyle') { burst(PK.chip, 12, m.x, y, m.z, 2.2, 2.6, 0.8, 0.08, CHIP, nx * 2, nz * 2); snd('clank', 0.55, m); if (fx() < 0.45) Piles.stone.add(m.x, y, m.z, nx * 2 + fx.r(-1, 1), 3, nz * 2 + fx.r(-1, 1), 0.7); }
  else if (m.kind === 'ghost') { burst(PK.puff, 10, m.x, y, m.z, 1.8, 1.8, 0.5, 0.08, FROST, nx * 2, nz * 2); snd('freeze', 0.45, m); }
  else if (m.kind === 'demon') { burst(PK.ember, 12, m.x, y, m.z, 2.2, 2.4, 0.5, 0.08, [3.0, 0.9, 0.18], nx * 2, nz * 2); snd('hit', 0.85, m); }
  else if (m.kind === 'orc') { burst(PK.drop, 10, m.x, y, m.z, 1.8, 2.2, 0.6, 0.08, BLOOD, nx * 2, nz * 2); snd('hit', 0.8, m); }
  else if (m.kind === 'mage' || m.kind === 'lich') { burst(PK.spark, 10, m.x, y, m.z, 2.0, 2.4, 0.45, 0.07, HEX, nx * 2, nz * 2); snd('bone', 0.45, m); }
  else { burst(PK.chip, 9, m.x, y, m.z, 1.8, 2.6, 0.8, 0.08, CHIP, nx * 2, nz * 2); snd('bone', 0.5, m); if (fx() < 0.4) Piles.bone.add(m.x, y, m.z, nx * 2 + fx.r(-1, 1), 3, nz * 2 + fx.r(-1, 1), 0.7); }
  if (m.hp <= 0) { kill(m, nx, nz, heavy); return true; }
  if (m.kind === 'slime' && m.size > 0.75) { split(m, nx, nz); return true; }
  if (m.boss) { m.stag = (m.stag || 0) + dmg; if (heavy && m.stag > m.maxHp * 0.16 && m.state !== 'leap' && m.state !== 'charge') { m.stag = 0; m.state = 'stun'; m.t = 0; m.stunT = 0.7; m.zone = null; } return true; }
  if (m.kind === 'skel' || m.kind === 'goblin') { if (m.guard && heavy) snd('clank', 0.7, m); m.guard = false; m.state = 'stun'; m.t = 0; m.stunT = heavy ? 0.7 : 0.26; }
  else if (m.kind === 'mage' || m.kind === 'ghost') { const broke = m.state === 'cast'; if (broke) { rings.push({ x: m.x, z: m.z, r: 0.95, t: 0, col: m.kind === 'ghost' ? 1 : 2 }); burst(PK.spark, 12, m.x, 1.0, m.z, 2.2, 2.2, 0.4, 0.07, m.kind === 'ghost' ? FROST : HEX); } m.state = 'stun'; m.t = 0; m.stunT = heavy ? 0.65 : broke ? 0.52 : 0.22; }
  else if ((m.kind === 'golem' || m.kind === 'orc' || m.kind === 'gargoyle' || m.kind === 'demon') && heavy) { m.state = 'stun'; m.t = 0; m.stunT = 0.55; m.zone = null; }
  return true;
}
function kill(m, nx = 0, nz = 0, heavy = false) {
  if (m.dead) return; m.dead = true; m.zone = null; Game.slain++; Bot.progress(); const v = heavy ? 5 : 3.4, k = Game.depth, th = (p, y, s, n) => { for (let i = 0; i < n; i++) p.add(m.x + fx.r(-0.15, 0.15), y * (0.4 + fx()), m.z + fx.r(-0.15, 0.15), nx * v * fx.r(0.3, 1) + fx.r(-1.7, 1.7), fx.r(1.6, 4.6), nz * v * fx.r(0.3, 1) + fx.r(-1.7, 1.7), s * fx.r(0.75, 1.15)); };
  let gold = 1;
  if (m.kind === 'skel') { th(Piles.bone, 1, 1, 9); th(Piles.skull, 1.4, 1, 1); snd('bone', 1, m); burst(PK.chip, 16, m.x, 0.8, m.z, 2.4, 3, 0.9, 0.08, CHIP, nx * 2, nz * 2); gold = rnd.i(3, 5); }
  else if (m.kind === 'rat') { th(Piles.meat, 0.3, 1, 3); stain(m.x, m.z, 0.42, false); gold = rnd.i(1, 2); }
  else if (m.kind === 'bat') { th(Piles.meat, 0.4 + m.air, 0.9, 3); stain(m.x, m.z, 0.38, false); snd('bat', 0.85, m); gold = rnd.i(2, 3); }
  else if (m.kind === 'slime') { th(Piles.goo, 0.4, 0.6 + m.size * 0.5, m.size > 0.75 ? 8 : 5); stain(m.x, m.z, 0.7 * m.size, true); snd('slime', 1, m); gold = m.size > 0.75 ? 3 : rnd.i(1, 2); }
  else if (m.kind === 'goblin') { th(Piles.meat, 0.6, 0.95, 5); stain(m.x, m.z, 0.52, false); snd('squeal', 0.85, m); gold = rnd.i(2, 4); }
  else if (m.kind === 'orc') { th(Piles.meat, 0.9, 1.2, 7); th(Piles.bone, 0.9, 1.1, 5); stain(m.x, m.z, 0.75, false); snd('slam', 0.5, m); gold = rnd.i(5, 7); }
  else if (m.kind === 'gargoyle') { th(Piles.stone, 0.8 + m.air * 0.5, 1.0, 9); snd('slam', 0.55, m); burst(PK.chip, 20, m.x, 0.8 + m.air * 0.5, m.z, 2.6, 3.2, 0.85, 0.08, CHIP, nx * 2, nz * 2); gold = rnd.i(5, 7); }
  else if (m.kind === 'snake') { th(Piles.goo, 0.3, 0.8, 5); stain(m.x, m.z, 0.48, true); snd('slime', 0.7, m); gold = rnd.i(2, 3); }
  else if (m.kind === 'ghost') { snd('freeze', 0.7, m); rings.push({ x: m.x, z: m.z, r: 1.35, t: 0, ice: true }); burst(PK.puff, 18, m.x, 0.9, m.z, 2.4, 2.6, 0.75, 0.09, FROST, nx * 2, nz * 2); gold = rnd.i(4, 6); }
  else if (m.kind === 'demon') { th(Piles.bone, 1.0, 1.1, 7); stain(m.x, m.z, 0.8, false); snd('blast', 0.75, m); rings.push({ x: m.x, z: m.z, r: 1.55, t: 0, col: 0 }); burst(PK.ember, 28, m.x, 1.0, m.z, 3.4, 3.4, 0.8, 0.09, [3.0, 1.0, 0.18], nx * 2, nz * 2); gold = rnd.i(6, 9); }
  else if (m.kind === 'mage') { th(Piles.bone, 0.9, 0.9, 6); th(Piles.skull, 1.3, 1, 1); snd('hex', 0.75, m); rings.push({ x: m.x, z: m.z, r: 1.3, t: 0, col: 2 }); glow.hex.x = m.x; glow.hex.z = m.z; glow.hex.k = 1.1; burst(PK.spark, 18, m.x, 0.9, m.z, 2.6, 3, 0.65, 0.08, HEX, nx * 2, nz * 2); gold = rnd.i(4, 6); }
  else if (m.kind === 'golem') { th(Piles.stone, 0.8, 1.1, 10); snd('slam', 0.55, m); rings.push({ x: m.x, z: m.z, r: 1.5, t: 0, col: 0 }); burst(PK.chip, 24, m.x, 0.8, m.z, 2.8, 3.4, 0.9, 0.09, CHIP, nx * 2, nz * 2); gold = rnd.i(5, 8); }
  else { th(m.kind === 'ooze' ? Piles.goo : Piles.bone, 1.6, 1.5, 30); if (m.kind !== 'ooze') th(Piles.skull, 2, 1.6, 2); else stain(m.x, m.z, 2, true); if (m.kind === 'lich') { rings.push({ x: m.x, z: m.z, r: 3.4, t: 0, col: 2 }); glow.hex.x = m.x; glow.hex.z = m.z; glow.hex.k = 2.0; burst(PK.spark, 44, m.x, 1.3, m.z, 5.5, 5, 0.9, 0.1, HEX); } snd('roar', 1); snd('bone', 1); shake(0.42); pause(0.24); burst(PK.spark, 40, m.x, 1.3, m.z, 5, 5, 0.7, 0.09, SPARK); gold = 26 + k * 4; dropItem('key', m.x, m.z, 1.2); dropItem('potion', m.x, m.z, 1); for (const o of mons) if (!o.dead && !o.boss) { o.state = 'flee'; o.t = 0; o.fleeT = 2; } }
  coins(Math.round(gold * (1 + (k - 1) * 0.1)), m.x, m.z, 0.6); if (!m.boss && rnd.ch(0.022)) dropItem('potion', m.x, m.z);
  if (heavy) shake(0.16);
}
function split(m, nx, nz) { m.dead = true; m.quietDeath = true; burst(PK.drop, 14, m.x, 0.4, m.z, 2.2, 3, 0.7, 0.09, GOO); stain(m.x, m.z, 0.6, true); for (let i = 0; i < 4; i++) Piles.goo.add(m.x, 0.4, m.z, fx.r(-2, 2), 3, fx.r(-2, 2), 0.7); for (const s of [-1, 1]) { const q = spawn('slime', m.x - nz * s * 0.3, m.z + nx * s * 0.3, m.room, 0.62); q.awake = true; q.kx = nx * 3 - nz * s * 4.5; q.kz = nz * 3 + nx * s * 4.5; q.flash = 0.8; q.t = -0.25; } }
function switchLead() { const o = mate(lead); if (up(o) || o.state === 'move') { lead = o; bots[o.id].goal = null; bots[o.id].path = null; bots[1 - o.id].goal = null; } }
function alert(m) { for (const o of mons) if (!o.awake && !o.dead && (o.room === m.room && dist(o, m) < 7)) o.awake = true; }
