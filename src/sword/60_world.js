// ================================================================ game state and rules
const Game = { seed: 1, depth: 1, gold: 0, slain: 0, t: 0, L: null, mode: 'attract', phase: 'play', phaseT: 0, stop: 0, shake: 0, hurt: 0, msg: '', msgT: 0, title: 2.4, runs: 0, chain: 0, best: 0, fade: 0 };
let rnd = RNG(1), L = null, mons = [], items = [];
const hero = { r: 0.31, rig: null };
const BASE = { speed: 3.75, maxHp: 10 };
const upCost = lv => 28 + lv * 26;
const say = m => { Game.msg = m; Game.msgT = 2.2; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const snd = (n, v = 1, at = null) => Snd.play(n, v, at ? dist(at, hero) : 0);
const shake = v => { Game.shake = Math.min(0.42, Math.max(Game.shake, v)); };
const pause = t => { Game.stop = Math.max(Game.stop, t); };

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
const { cyl12 } = SH;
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
const PED = { heart: new Geo().add(ball, M(0.075, 0.08, 0, 0, 0, 0, 0.11, 0.11, 0.09), [0.8, 0.1, 0.1], 0.5).add(ball, M(-0.075, 0.08, 0, 0, 0, 0, 0.11, 0.11, 0.09), [0.8, 0.1, 0.1], 0.5).add(cone4, M(0, -0.08, 0, Math.PI, 0.785, 0, 0.18, 0.24, 0.13), [0.8, 0.1, 0.1], 0.5).build(), sword: new Geo().add(box, M(0, 0.1, 0, 0, 0, 0, 0.07, 0.5, 0.02), [0.75, 0.8, 0.9], 0.25).add(box, M(0, -0.15, 0, 0, 0, 0, 0.26, 0.05, 0.05), [0.7, 0.5, 0.2], 0.2).add(cyl6, M(0, -0.24, 0, 0, 0, 0, 0.028, 0.16, 0.028), LEATH).build(), torch: new Geo().add(cyl6, M(0, -0.08, 0, 0, 0, 0, 0.04, 0.36, 0.04), [0.4, 0.25, 0.14]).add(flare, M(0, 0.12, 0, 0, 0, 0, 0.09, 0.12, 0.09), IRON).build() };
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

function startRun(seed) {
  Game.seed = seed >>> 0; rnd = RNG(Game.seed ^ 0x5bd1e995); Game.depth = 1; Game.gold = 0; Game.slain = 0; Game.runs++;
  if (hero.rig) hero.rig.free();
  hero.rig = makeRig(heroDef, dynMat({ rim: 0.55, glow: [2.2, 0.9, 0.2] }), false); hero.rig.mesh.traverse(o => { if (o.isBone) o.rotation.order = 'YXZ'; }); scene.add(hero.rig.mesh);
  Object.assign(hero, { maxHp: BASE.maxHp, hp: BASE.maxHp, potions: 1, key: false, lv: { heart: 0, sword: 0, torch: 0 }, state: 'move', t: 0, vx: 0, vz: 0, a: 0.8, inv: 0, combo: -1, buf: 0, rollCd: 0, ph: 0, flash: 0, cape: [0, 0, 0], flare: 0, hist: 0, dim: 1, y: 0, amt: 0 });
  Bot.reset(); enterDepth(1);
}
function enterDepth(d) {
  Game.depth = d; Game.best = Math.max(Game.best, d); L = Game.L = makeLevel(d, Game.seed * 31 + d * 1013); buildWorld(L); setupLevel();
  const S = L.start; let at = [Math.round(S.cx), Math.round(S.cz)], bd = 99; for (let z = S.z0 + 1; z < S.z1; z++) for (let x = S.x0 + 1; x < S.x1; x++) { const i = L.id(x, z); if (blockedCell(i) || L.trap[i]) continue; const q = Math.hypot(x - S.cx, z - S.cz); if (q < bd) { bd = q; at = [x, z]; } }
  Object.assign(hero, { x: at[0], z: at[1], vx: 0, vz: 0, key: false, state: 'move', t: 0, combo: -1, ghost: false, y: 0 }); for (const m of mons) if (dist(m, hero) < 2.6) { m.x += (m.x - hero.x) || 1; settle(m); }
  view.focus.set(hero.x, 0.5, hero.z); Game.phase = 'play'; Game.fade = 0; L.t = 0; U.uHero.value.set(hero.x, 0, hero.z);
  for (let i = 0; i < 90; i++) dust(true); Bot.newLevel();
}

// ---------------------------------------------------------------- the hero: same rules for the player and for the self-play
const ATK = [{ d: 0.34, hit: 0.11, end: 0.2, reach: 1.75, half: 1.2, dmg: 1, kb: 4.2, lunge: 3.2 }, { d: 0.36, hit: 0.12, end: 0.21, reach: 1.75, half: 1.3, dmg: 1, kb: 4.6, lunge: 3.0 }, { d: 0.54, hit: 0.2, end: 0.33, reach: 2.05, half: 2.9, dmg: 1.8, kb: 7.5, lunge: 3.4 }];
const heroDmg = () => 1 + hero.lv.sword * 0.45, heroReach = () => hero.lv.sword * 0.05;
function aimAt(mx, mz) { // light aim help: the nearest foe roughly in the wanted direction
  let a = Math.hypot(mx, mz) > 0.2 ? Math.atan2(mx, mz) : hero.a, best = null, bs = 9; for (const m of mons) { if (m.dead || m.rise > 0) continue; const d = dist(m, hero) - m.r; if (d > 2.6) continue; const k = Math.abs(angDiff(a, Math.atan2(m.x - hero.x, m.z - hero.z))); if (k > 1.0 && d > 0.9 || k > 1.7) continue; const s = d + k; if (s < bs) { bs = s; best = m; } } return best ? Math.atan2(best.x - hero.x, best.z - hero.z) : a;
}
function startAttack(n, I) { hero.state = 'attack'; hero.combo = n; hero.t = 0; hero.buf = 0; hero.done = false; hero.hitSet = new Set(); hero.aim = aimAt(I.mx, I.mz); hero.slashed = false; snd(n === 2 ? 'heavy' : 'swing'); }
function stepHero(dt, I) {
  const h = hero, im = Math.hypot(I.mx, I.mz), L1 = im > 1 ? 1 / im : 1; let mx = I.mx * L1, mz = I.mz * L1; h.t += dt; h.inv = Math.max(0, h.inv - dt); h.rollCd = Math.max(0, h.rollCd - dt); h.buf = Math.max(0, h.buf - dt); h.flash = Math.max(0, h.flash - dt * 7); h.flare = Math.max(0, h.flare - dt * 2.2);
  if (I.attack) h.buf = 0.28;
  const steer = (sp, k) => { h.vx = damp(h.vx, mx * sp, k, dt); h.vz = damp(h.vz, mz * sp, k, dt); };
  const canAct = h.state === 'move' || h.state === 'drink' || h.state === 'attack' && h.t > ATK[h.combo].end || h.state === 'hurt' && h.t > 0.16;
  if (I.dodge && h.rollCd <= 0 && canAct) { h.state = 'roll'; h.t = 0; h.rollCd = 0.72; h.inv = Math.max(h.inv, 0.34); const a = im > 0.2 ? Math.atan2(mx, mz) : h.a; h.a = a; h.vx = Math.sin(a) * 8.2; h.vz = Math.cos(a) * 8.2; snd('roll'); burst(PK.puff, 7, h.x, 0.08, h.z, 1.4, 0.5, 0.5, 0.09, DUST); }
  if (I.potion && h.potions > 0 && h.hp < h.maxHp && h.state === 'move') { h.state = 'drink'; h.t = 0; h.drank = false; snd('potion'); }
  switch (h.state) {
    case 'move': steer(BASE.speed, 13); if (im > 0.15) h.a += angDiff(h.a, Math.atan2(mx, mz)) * Math.min(1, dt * 14); if (h.buf > 0) startAttack(0, I); break;
    case 'drink': steer(BASE.speed * 0.35, 10); if (im > 0.15) h.a += angDiff(h.a, Math.atan2(mx, mz)) * Math.min(1, dt * 8); if (h.t > 0.5 && !h.drank) { h.drank = true; h.potions--; h.hp = Math.min(h.maxHp, h.hp + 5); burst(PK.ember, 14, h.x, 0.9, h.z, 0.6, 1.2, 0.8, 0.07, [1.6, 0.25, 0.3]); } if (h.t > 0.72) h.state = 'move'; break;
    case 'attack': {
      const A = ATK[h.combo], T = h.t; h.a += angDiff(h.a, h.aim) * Math.min(1, dt * 22); let room = 1; for (const m of mons) if (!m.dead && dist(m, h) < m.r + h.r + 0.45 && Math.abs(angDiff(h.a, Math.atan2(m.x - h.x, m.z - h.z))) < 1) room = 0;
      const go = T < A.hit + 0.05 ? A.lunge * room : 0.4; h.vx = damp(h.vx, Math.sin(h.a) * go, 16, dt); h.vz = damp(h.vz, Math.cos(h.a) * go, 16, dt);
      if (T >= A.hit && !h.slashed) { h.slashed = true; const c = h.lv.sword; slash(h.x, h.z, h.a, A.reach + heroReach() + 0.1, Math.min(3.05, A.half + 0.25), h.combo === 2 ? 0.05 : h.combo ? -0.22 : 0.22, h.combo === 1 ? -1 : 1, h.combo === 2 ? 0.26 : 0.19, c > 3 ? [0.75, 0.95, 1.4] : c > 1 ? [1.1, 1.0, 0.95] : [1.1, 0.92, 0.7]); if (h.combo === 1) torchSweep(); if (h.combo === 2) { shake(0.08); burst(PK.puff, 8, h.x, 0.06, h.z, 2.4, 0.4, 0.45, 0.09, DUST); } }
      if (T >= A.hit && T < A.end + 0.04) heroStrike(A);
      if (h.buf > 0 && T > A.end) startAttack((h.combo + 1) % 3, I); else if (T > A.d) { h.state = 'move'; h.combo = -1; } break;
    }
    case 'roll': { const k = h.t / 0.4; if (k < 0.75) { h.vx = Math.sin(h.a) * 8.2 * (1 - k * 0.35); h.vz = Math.cos(h.a) * 8.2 * (1 - k * 0.35); } else steer(BASE.speed, 14); if (h.t > 0.4) { h.state = 'move'; } break; }
    case 'hurt': steer(BASE.speed * 0.3, 7); if (h.t > 0.3) h.state = 'move'; break;
    case 'dead': h.vx = damp(h.vx, 0, 5, dt); h.vz = damp(h.vz, 0, 5, dt); break;
  }
  const ox = h.x, oz = h.z; move(h, h.vx * dt, h.vz * dt); const real = Math.hypot(h.x - ox, h.z - oz) / dt;
  h.spd = damp(h.spd || 0, real, 14, dt); const op = h.ph; if (h.state !== 'roll') h.ph += real * dt * 3.05;
  if (Math.floor(op / Math.PI) !== Math.floor(h.ph / Math.PI) && h.spd > 1) { snd('step', 0.8); part(PK.puff, h.x, 0.05, h.z, fx.r(-0.3, 0.3), 0.35, fx.r(-0.3, 0.3), 0.35, 0.07, ...DUST); }
}
function torchSweep() { // the torch comes round with the second cut: beasts recoil from the fire
  hero.flare = 1; snd('scare', 0.8); const R = 2.7 + hero.lv.torch * 0.18, tx = hero.x + Math.sin(hero.a) * 0.9, tz = hero.z + Math.cos(hero.a) * 0.9;
  for (let i = 0; i < 22; i++) { const a = hero.a + fx.r(-1.3, 1.3), v = fx.r(1.5, 4.5); part(PK.ember, tx, 1.25, tz, Math.sin(a) * v, fx.r(0.2, 1.4), Math.cos(a) * v, fx.r(0.4, 0.9), fx.r(0.05, 0.1), 3, 1.3, 0.25); }
  for (const m of mons) if (!m.dead && (m.kind === 'rat' || m.kind === 'slime') && dist(m, hero) < R && Math.abs(angDiff(hero.a, Math.atan2(m.x - hero.x, m.z - hero.z))) < 1.5) { m.state = 'flee'; m.t = 0; m.fleeT = 0.8 + fx() * 0.4; m.scared = 1; const d = dist(m, hero) || 1; m.kx += (m.x - hero.x) / d * 3.5; m.kz += (m.z - hero.z) / d * 3.5; if (m.kind === 'rat') snd('squeal', 0.6, m); }
}
function heroStrike(A) {
  const h = hero, reach = A.reach + heroReach();
  for (const m of mons) {
    if (m.dead || m.rise > 0 || m.air > 1 || h.hitSet.has(m)) continue; const dx = m.x - h.x, dz = m.z - h.z, d = Math.hypot(dx, dz); if (d > reach + m.r || Math.abs(angDiff(h.a, Math.atan2(dx, dz))) > A.half && d > m.r + 0.35) continue; if (!clearLine(h.x, h.z, m.x, m.z, 0, false)) continue;
    h.hitSet.add(m); hitMon(m, heroDmg() * A.dmg, dx / (d || 1), dz / (d || 1), A.kb, h.combo === 2);
  }
  for (const b of L.breaks) if (b.alive && !h.hitSet.has(b)) { const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz); if (d < reach + 0.1 && Math.abs(angDiff(h.a, Math.atan2(dx, dz))) < Math.min(A.half, 1.5)) { h.hitSet.add(b); smash(b); } }
}
function smash(b) {
  b.alive = false; b.m.setMatrixAt(b.i, ZERO); b.m.instanceMatrix.needsUpdate = true; L.block[L.id(b.x, b.z)] = 0; snd('crate', 0.9, b); pause(0.035); shake(0.06); Bot.progress();
  for (let i = 0; i < 9; i++) Piles.wood.add(b.x, 0.4, b.z, fx.r(-2.6, 2.6), fx.r(1.5, 4), fx.r(-2.6, 2.6), fx.r(0.7, 1.2)); burst(PK.puff, 9, b.x, 0.3, b.z, 1.6, 0.8, 0.6, 0.1, DUST); if (rnd.ch(0.6)) coins(rnd.i(1, 3), b.x, b.z); if (rnd.ch(0.05)) dropItem('potion', b.x, b.z);
}
function hurtHero(dmg, sx, sz, kb = 5) {
  const h = hero; if (h.inv > 0 || h.state === 'dead' || h.state === 'stairs' || Game.phase !== 'play' || Game.god) return false;
  h.hp -= dmg; h.inv = 0.75; h.flash = 1; Game.hurt = 1; const d = Math.hypot(h.x - sx, h.z - sz) || 1, nx = (h.x - sx) / d, nz = (h.z - sz) / d; h.vx = nx * kb; h.vz = nz * kb; h.state = 'hurt'; h.t = 0; h.combo = -1; pause(0.07); shake(0.16); snd('hurt'); burst(PK.drop, 9, h.x, 1.0, h.z, 1.6, 2, 0.5, 0.07, BLOOD, nx * 2, nz * 2);
  if (h.hp <= 0) { h.hp = 0; h.state = 'dead'; h.t = 0; Game.phase = 'dead'; Game.phaseT = 0; pause(0.22); snd('death'); shake(0.3); }
  return true;
}

// ---------------------------------------------------------------- hits, blocks, kills
function hitMon(m, dmg, nx, nz, kb, heavy, trap = false) {
  if (m.dead) return; const front = Math.abs(angDiff(m.a, Math.atan2(-nx, -nz))) < 1.05;
  if (m.kind === 'skel' && !trap && front && m.guard && !heavy) { // shield up: the blow rings off
    m.kx += nx * 2.2; m.kz += nz * 2.2; hero.vx -= nx * 2.5; hero.vz -= nz * 2.5; m.blockT = 0.22; snd('clank', 0.9, m); pause(0.03); burst(PK.spark, 9, m.x - nx * 0.35, 0.95, m.z - nz * 0.35, 2.2, 2.2, 0.32, 0.06, SPARK, -nx * 2, -nz * 2); return;
  }
  m.hp -= dmg; m.flash = 1; m.awake = true; m.hitT = 0; Bot.progress(); alert(m);
  const w = m.boss ? 0.12 : 1; m.kx += nx * kb * w; m.kz += nz * kb * w; const y = m.kind === 'rat' ? 0.35 : m.kind === 'slime' ? 0.4 : m.boss ? 1.4 : 0.95;
  snd('hit', heavy ? 1 : 0.8, m); pause(heavy ? 0.075 : 0.045); shake(heavy ? 0.13 : 0.06);
  burst(PK.spark, heavy ? 14 : 8, m.x - nx * m.r * 0.7, y, m.z - nz * m.r * 0.7, 2.6, 2.4, 0.28, 0.07, SPARK, nx * 3, nz * 3);
  if (m.kind === 'slime' || m.kind === 'ooze') { burst(PK.drop, 12, m.x, y, m.z, 1.9, 2.8, 0.7, 0.09, GOO, nx * 2, nz * 2); snd('slime', 0.8, m); } else if (m.kind === 'rat') { burst(PK.drop, 7, m.x, y, m.z, 1.4, 2, 0.5, 0.07, BLOOD, nx * 2, nz * 2); snd('squeal', 0.7, m); } else { burst(PK.chip, 9, m.x, y, m.z, 1.8, 2.6, 0.8, 0.08, CHIP, nx * 2, nz * 2); snd('bone', 0.5, m); if (fx() < 0.4) Piles.bone.add(m.x, y, m.z, nx * 2 + fx.r(-1, 1), 3, nz * 2 + fx.r(-1, 1), 0.7); }
  if (m.hp <= 0) return kill(m, nx, nz, heavy);
  if (m.kind === 'slime' && m.size > 0.75) return split(m, nx, nz);
  if (m.boss) { m.stag = (m.stag || 0) + dmg; if (heavy && m.stag > m.maxHp * 0.16 && m.state !== 'leap' && m.state !== 'charge') { m.stag = 0; m.state = 'stun'; m.t = 0; m.stunT = 0.7; } return; }
  if (m.kind === 'skel') { if (m.guard && heavy) snd('clank', 0.7, m); m.guard = false; m.state = 'stun'; m.t = 0; m.stunT = heavy ? 0.7 : 0.34; }
}
function kill(m, nx = 0, nz = 0, heavy = false) {
  if (m.dead) return; m.dead = true; Game.slain++; Bot.progress(); const v = heavy ? 5 : 3.4, k = Game.depth, th = (p, y, s, n) => { for (let i = 0; i < n; i++) p.add(m.x + fx.r(-0.15, 0.15), y * (0.4 + fx()), m.z + fx.r(-0.15, 0.15), nx * v * fx.r(0.3, 1) + fx.r(-1.7, 1.7), fx.r(1.6, 4.6), nz * v * fx.r(0.3, 1) + fx.r(-1.7, 1.7), s * fx.r(0.75, 1.15)); };
  let gold = 1;
  if (m.kind === 'skel') { th(Piles.bone, 1, 1, 9); th(Piles.skull, 1.4, 1, 1); snd('bone', 1, m); burst(PK.chip, 16, m.x, 0.8, m.z, 2.4, 3, 0.9, 0.08, CHIP, nx * 2, nz * 2); gold = rnd.i(3, 5); }
  else if (m.kind === 'rat') { th(Piles.meat, 0.3, 1, 3); stain(m.x, m.z, 0.42, false); gold = rnd.i(1, 2); }
  else if (m.kind === 'slime') { th(Piles.goo, 0.4, 0.6 + m.size * 0.5, m.size > 0.75 ? 8 : 5); stain(m.x, m.z, 0.7 * m.size, true); snd('slime', 1, m); gold = m.size > 0.75 ? 3 : rnd.i(1, 2); }
  else { th(m.kind === 'warden' ? Piles.bone : Piles.goo, 1.6, 1.5, 30); if (m.kind === 'warden') th(Piles.skull, 2, 1.6, 2); else stain(m.x, m.z, 2, true); snd('roar', 1); snd('bone', 1); shake(0.42); pause(0.24); burst(PK.spark, 40, m.x, 1.3, m.z, 5, 5, 0.7, 0.09, SPARK); gold = 26 + k * 4; dropItem('key', m.x, m.z, 1.2); dropItem('potion', m.x, m.z, 1); for (const o of mons) if (!o.dead && !o.boss) { o.state = 'flee'; o.t = 0; o.fleeT = 2; } }
  coins(Math.round(gold * (1 + (k - 1) * 0.1)), m.x, m.z, 0.6); if (!m.boss && rnd.ch(0.022)) dropItem('potion', m.x, m.z);
  if (heavy) shake(0.16);
}
function split(m, nx, nz) { m.dead = true; m.quietDeath = true; burst(PK.drop, 14, m.x, 0.4, m.z, 2.2, 3, 0.7, 0.09, GOO); stain(m.x, m.z, 0.6, true); for (let i = 0; i < 4; i++) Piles.goo.add(m.x, 0.4, m.z, fx.r(-2, 2), 3, fx.r(-2, 2), 0.7); for (const s of [-1, 1]) { const q = spawn('slime', m.x - nz * s * 0.3, m.z + nx * s * 0.3, m.room, 0.62); q.awake = true; q.kx = nx * 3 - nz * s * 4.5; q.kz = nz * 3 + nx * s * 4.5; q.flash = 0.8; q.t = -0.25; } }
function alert(m) { for (const o of mons) if (!o.awake && !o.dead && (o.room === m.room && dist(o, m) < 7)) o.awake = true; }
