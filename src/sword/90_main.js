// ================================================================ input: any key, touch or stick takes over; five quiet seconds give control back
const In = { keys: new Set(), eat: new Set(), last: -99, t0: new Map(), tap: false, roll: false, drink: false, rx: 0, rz: 0, touch: { on: false, id: null, sx: 0, sy: 0, x: 0, y: 0, key: '' }, ext: null };
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
function takeOver() { const was = Game.mode === 'attract'; Game.mode = 'player'; In.last = Game.real; if (was) { hero.buf = 0; Bot.goal = null; Bot.path = null; } return was; }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (MOVE[c] || c === 'Space') e.preventDefault(); if (c === 'KeyM' && !e.repeat) { Snd.toggle(); return; } if (e.repeat) return;
  const first = takeOver(); In.keys.add(c); In.t0.set(c, Game.real); if (first) { In.eat.add(c); return; } // the key that takes over does nothing else
  if (c === 'Space') In.tap = true; if (c === 'ShiftLeft' || c === 'ShiftRight') In.roll = true; if (c === 'KeyQ' || c === 'KeyE') In.drink = true;
}, { passive: false });
addEventListener('keyup', e => { In.keys.delete(e.code); In.eat.delete(e.code); if (Game.mode === 'player') In.last = Game.real; });
addEventListener('blur', () => { In.keys.clear(); In.eat.clear(); });
const cvs = document.getElementById('view'), TP = new Map();
cvs.addEventListener('pointerdown', e => {
  e.preventDefault(); const first = takeOver(), W = innerWidth, left = e.clientX < W * 0.5; try { cvs.setPointerCapture(e.pointerId); } catch (_) { }
  if (e.pointerType === 'touch' || e.pointerType === 'pen') { const T = In.touch; if (left && T.id === null) { T.id = e.pointerId; T.on = true; T.sx = T.x = e.clientX; T.sy = T.y = e.clientY; } else TP.set(e.pointerId, { x: e.clientX, y: e.clientY, t: Game.real, first }); }
  else if (!first) { if (e.button === 2) In.roll = true; else In.tap = true; }
});
cvs.addEventListener('pointermove', e => { const T = In.touch; if (T.id === e.pointerId) { T.x = e.clientX; T.y = e.clientY; const dx = T.x - T.sx, dy = T.y - T.sy, d = Math.hypot(dx, dy); if (d > 46) { T.sx = T.x - dx / d * 46; T.sy = T.y - dy / d * 46; } In.last = Game.real; } });
const up = e => { const T = In.touch; if (T.id === e.pointerId) { T.id = null; T.on = false; In.last = Game.real; } const p = TP.get(e.pointerId); if (p) { TP.delete(e.pointerId); In.last = Game.real; if (!p.first && e.type === 'pointerup') { const dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.hypot(dx, dy) > 28) { In.roll = true; In.rx = dx; In.rz = -dy; } else In.tap = true; } } };
cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up); cvs.addEventListener('contextmenu', e => e.preventDefault());
{ let at = -1e9; const b = document.getElementById('snd'), press = e => { const t = performance.now(); b.blur(); if (t - at < 700) return; at = t; Snd.toggle(); }; b.addEventListener('touchend', press); b.addEventListener('click', press); } // sound only; the self-play goes on
// phones count the end of a touch as a real tap, not its start, so listen to all of them, before anything else
for (const t of ['touchend', 'pointerup', 'mousedown', 'click', 'keydown']) addEventListener(t, e => { if (e.code === 'KeyM' || e.target && e.target.closest && e.target.closest('#snd')) return; Snd.gesture(); }, { capture: true, passive: true });
// every way a page can go out of sight. a phone also counts losing the focus, unless it comes straight back
for (const t of ['pagehide', 'freeze']) { addEventListener(t, Snd.leave); document.addEventListener(t, Snd.leave); }
document.addEventListener('visibilitychange', () => document.hidden ? Snd.leave() : Snd.back()); addEventListener('pageshow', Snd.back);
{ let gone = 0; const stay = () => clearTimeout(gone); addEventListener('blur', e => { if (e.target === window && Snd.phone()) { stay(); gone = setTimeout(Snd.leave, 300); } }); for (const t of ['focus', 'touchstart', 'touchend', 'pointerdown']) addEventListener(t, stay, { capture: true, passive: true }); }
let heard = false;

// screen directions to floor directions: up on the screen is away from the camera
const toWorld = (sx, sy) => { const c = Math.SQRT1_2; return [(sx - sy) * c, (-sx - sy) * c]; };
let padWas = [];
function playerIntent() {
  let sx = 0, sy = 0, atk = In.tap, dodge = In.roll, pot = In.drink; In.tap = In.roll = In.drink = false;
  for (const c of In.keys) if (MOVE[c] && (!In.eat.has(c) || Game.real - In.t0.get(c) > 0.18)) { sx += MOVE[c][0]; sy += MOVE[c][1]; } if (In.keys.has('Space') && !In.eat.has('Space') && Game.real - In.t0.get('Space') > 0.3) atk = true;
  const T = In.touch; if (T.on) { const dx = T.x - T.sx, dy = T.y - T.sy; if (Math.hypot(dx, dy) > 7) { sx += dx / 36; sy -= dy / 36; } }
  if (dodge && (In.rx || In.rz)) { const l = Math.hypot(In.rx, In.rz); sx = In.rx / l; sy = In.rz / l; } In.rx = In.rz = 0;
  if (In.pad) { sx += In.pad.x; sy += In.pad.y; atk = atk || In.pad.atk; dodge = dodge || In.pad.dodge; pot = pot || In.pad.pot; In.pad.atk = In.pad.dodge = In.pad.pot = false; }
  if (In.ext) { sx += In.ext.sx || 0; sy += In.ext.sy || 0; atk = atk || In.ext.attack; dodge = dodge || In.ext.dodge; pot = pot || In.ext.potion; In.last = Game.real; if (Game.real > In.ext.until) In.ext = null; else if (In.ext.once) { In.ext.attack = In.ext.dodge = In.ext.potion = false; } }
  const l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; } if (l > 0.1 || T.on || In.keys.size) In.last = Game.real; const w = toWorld(sx, sy);
  if (hero.hp <= 2 && hero.potions > 0 && hero.state === 'move') pot = true; // the last heart drinks by itself
  return { mx: w[0], mz: w[1], attack: atk, dodge, potion: pot };
}
function pollPad() { let p = null; try { p = navigator.getGamepads && [...navigator.getGamepads()].find(q => q && q.connected); } catch (e) { } if (!p) { In.pad = null; return; } const d = v => Math.abs(v) < 0.22 ? 0 : v, b = i => !!(p.buttons[i] && p.buttons[i].pressed), x = d(p.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y = -d(p.axes[1] || 0) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0), now = [b(0) || b(2), b(1) || b(5), b(3)], fresh = now.map((v, i) => v && !padWas[i]); padWas = now; if (!(x || y || now.some(Boolean))) { In.pad = null; return; } const first = takeOver(); In.pad = { x, y, atk: !first && fresh[0], dodge: !first && fresh[1], pot: !first && fresh[2] }; }

// ================================================================ the loop
function tick(dt) { // one fixed step of the game
  Game.t += dt; Game.phaseT += dt; Game.msgT -= dt; Game.title -= dt;
  if (Game.mode === 'player' && Game.real - In.last > 5) { Game.mode = 'attract'; Bot.newLevel(); }
  const I = Game.mode === 'player' ? playerIntent() : Bot.think(dt); Game.intent = I;
  if (hero.state === 'stairs') { const k = Game.phaseT; hero.vx = (L.stairs.x - hero.x) * 5; hero.vz = -2.1; hero.x += hero.vx * dt; hero.z += hero.vz * dt; hero.a += angDiff(hero.a, Math.PI) * Math.min(1, dt * 12); hero.y = Math.min(0, -(L.stairs.z - 0.5 - hero.z) * 0.7); hero.spd = 2.1; hero.ph += 2.1 * dt * 3.05; hero.flash = 0; Game.fade = smooth(0.35, 1.05, k); if (k > 1.15) return enterDepth(Game.depth + 1); }
  else { stepHero(dt, I); Game.fade = Math.max(0, Game.fade - dt * 3); }
  stepMons(dt); stepWorld(dt); for (const k in Piles) Piles[k].step(dt, L);
  if (Game.phase === 'dead') { if (Game.phaseT > 5.3) Game.fade = smooth(5.3, 5.9, Game.phaseT); if (Game.phaseT > 6) startRun(Game.seed * 16807 + 11); }
}
let dustT = 0, emberT = 0;
function dust(any) { const a = fx() * TAU, q = Math.sqrt(fx()) * 6; part(PK.dust, hero.x + Math.sin(a) * q, fx.r(0.4, 2.7), hero.z + Math.cos(a) * q, fx.r(-0.12, 0.12), fx.r(-0.06, 0.1), fx.r(-0.12, 0.12), fx.r(3, 7), 0.035, 0.95, 0.6, 0.3); if (any) pt.t[(pt.n + NP - 1) % NP] *= fx(); }
const camV = { x: 0, z: 0 };
function frameFx(dt) { // everything that only needs to look right
  const h = hero, T = U.uTime.value += dt; Game.hurt = Math.max(0, Game.hurt - dt * 2.4); Game.shake = Math.max(0, Game.shake - dt * 1.1);
  poseHero(dt); for (const m of mons) if (dist(m, h) < 24) { m.rig.mesh.visible = true; poseMon(m, dt); } else m.rig.mesh.visible = false;
  // camera follows smoothly and looks a little ahead
  camV.x = damp(camV.x, h.vx * 0.22, 2.5, dt); camV.z = damp(camV.z, h.vz * 0.22, 2.5, dt); const bz = mons.find(m => m.boss && m.awake), px = bz ? (bz.x - h.x) * 0.22 : 0, pz = bz ? (bz.z - h.z) * 0.22 : 0;
  view.focus.x = damp(view.focus.x, h.x + camV.x + px, 5, dt); view.focus.z = damp(view.focus.z, h.z + camV.z + pz, 5, dt); view.focus.y = 0.5; U.uHero.value.set(h.x, h.y, h.z);
  // the torch: flame, light, sway and flicker
  const lv = h.lv.torch, dead = h.state === 'dead'; h.dim = damp(h.dim, dead ? 0.34 : 1, 2, dt); const fl = 1 + 0.07 * Math.sin(T * 13.1) + 0.05 * Math.sin(T * 23.7 + 1) + 0.04 * Math.sin(T * 7.3 + 2), sz = (0.74 + lv * 0.04 + h.flare * 0.6) * h.dim * (0.94 + 0.06 * fl);
  torchLight.position.set(tipV.x + Math.sin(T * 9) * 0.03 - camF.x * 0.25, Math.max(0.5, tipV.y + 0.42), tipV.z + Math.cos(T * 8) * 0.03 - camF.z * 0.25); torchLight.intensity = (6.6 + lv * 0.85 + h.flare * 7) * fl * h.dim; torchLight.distance = 10.5 + lv * 0.85;
  let n = 0; flA.setXYZW(n, tipV.x, tipV.y, tipV.z, sz); flB.setXYZW(n++, 0, 0, 0, 0.13); flB.setXY(0, clamp(-(h.vx * camR.x + h.vz * camR.z) * 0.09, -0.5, 0.5), 0);
  const vis = []; for (const f of L.flames) { const d = Math.hypot(f.x - view.focus.x, f.z - view.focus.z); if (d > 21) continue; vis.push([d, f]); if (n < NFL) { flA.setXYZW(n, f.x, f.y, f.z, f.s); flB.setXYZW(n++, 0, 0, f.col, (f.x * 0.37 + f.z * 0.71) % 1); } }
  for (const p of L.shrine.peds) if (p.what === 'torch' && n < NFL) { flA.setXYZW(n, p.x, p.m.position.y + 0.17, p.z, 0.55); flB.setXYZW(n++, 0, 0, 1, 0.4); } flameGeo.instanceCount = n; flA.needsUpdate = flB.needsUpdate = true;
  vis.sort((a, b) => a[0] - b[0]); for (let i = 0; i < NF; i++) { const f = i ? vis[i - 1] && vis[i - 1][1] : null, V = U.uFl.value[i], C = U.uFlC.value[i]; if (!i) { V.set(tipV.x, tipV.y + 0.25, tipV.z, h.dim * fl); C.set(1.5, 0.66, 0.17); } else if (f) { V.set(f.x, f.y + 0.3 * f.s, f.z, 0.9 + 0.1 * Math.sin(T * 12 + i)); C.set(1.5, 0.68, 0.18); } else V.set(0, -60, 0, 0); }
  emberT += dt * (vis.length * 2.6 + 9); while (emberT > 1) { emberT--; if (fx() < 9 / (vis.length * 2.6 + 9)) part(PK.ember, tipV.x + fx.r(-0.06, 0.06), tipV.y + 0.3, tipV.z + fx.r(-0.06, 0.06), fx.r(-0.3, 0.3) - h.vx * 0.05, fx.r(0.8, 1.7), fx.r(-0.3, 0.3), fx.r(0.5, 1.2), 0.055, 2.8, 1.15, 0.22); else if (vis.length) { const f = vis[Math.floor(fx() * vis.length)][1]; part(PK.ember, f.x + fx.r(-0.1, 0.1) * f.s, f.y + 0.35 * f.s, f.z + fx.r(-0.1, 0.1) * f.s, fx.r(-0.25, 0.25), fx.r(0.6, 1.5), fx.r(-0.25, 0.25), fx.r(0.7, 1.7), 0.055, 2.6, 1.0, 0.18); } }
  dustT += dt * 22; while (dustT > 1) { dustT--; dust(); } stepParticles(dt); partU.uTexel.value = view.lh / view.h;
  for (const A of arcs) if (A.m.visible) { A.t += dt; const p = A.t / A.d; if (p >= 1) A.m.visible = false; else A.m.material.uniforms.p.value = p; }
  markN = 0; for (const s of stains) { s.t += dt; mark(1, s.x, s.z, s.s * Math.min(1, 0.5 + s.t * 4), s.k, clamp((24 - s.t) / 3, 0, 1) * 0.62, s.k); } for (let i = stains.length - 1; i >= 0; i--) if (stains[i].t > 24) stains.splice(i, 1);
  mark(0, h.x, h.z, 0.55, 0, 0.62); for (const m of mons) { if (dist(m, h) > 22) continue; mark(0, m.x, m.z, m.r * 1.55 * (1 - Math.min(0.4, m.air * 0.25)), 0, 0.6 * (1 - Math.min(0.5, m.air * 0.2))); const Z = m.zone; if (Z) { if (Z.type === 'c') mark(2, Z.x, Z.z, Z.r, 0, clamp(Z.k, 0, 1)); else mark(3, Z.x, Z.z, Z.len, Z.a, clamp(Z.k, 0, 1), 0, Z.w); } }
  for (const b of L.breaks) if (b.alive && markN < NM - 4 && dist(b, h) < 16) mark(0, b.x, b.z, 0.6, 0, 0.5); markGeo.instanceCount = markN; mkA.needsUpdate = mkB.needsUpdate = true;
  postMat.uniforms.uHurt.value = Game.hurt; postMat.uniforms.uFade.value = 1 - Game.fade;
  const s = Game.shake * Game.calm; placeCamera(Math.sin(T * 71) * s * 0.55, Math.cos(T * 83) * s * 0.55);
}
Game.calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1; Game.real = 0;
let acc = 0, prev = 0, slowT = 0, fastT = 0, tier = 0, ms = 16;
const STEP = 1 / 60;
function advance(dt) { // hit-pause freezes the fight, not the sparks
  Game.real += dt; pollPad(); acc += dt; let n = 0; while (acc >= STEP && n < 5) { acc -= STEP; n++; if (Game.stop > 0) { Game.stop -= STEP; continue; } tick(STEP); } if (n === 5) acc = 0;
}
function frame(now) {
  requestAnimationFrame(frame); const raw = prev ? (now - prev) / 1000 : STEP; prev = now; const dt = Math.abs(raw - STEP) < 0.004 ? STEP : Math.min(raw, 0.08); /* steady 60 Hz screens step exactly once */ advance(dt); Snd.watch(raw, Game.mode === 'player'); if (Snd.on !== heard) { heard = Snd.on; Hud.soundHint(); } frameFx(Math.min(dt, 0.05) * (Game.stop > 0 ? 0.25 : 1));
  // slower devices get a smaller picture and a torch shadow every other frame
  ms = lerp(ms, Math.min(raw * 1000, 100), 0.05); if (raw < 0.25 && Game.real > 3) { if (ms > 22) slowT += raw; else slowT = Math.max(0, slowT - raw); if (slowT > 2 && tier < 3) { tier++; slowT = 0; view.scale = [1, 0.85, 0.72, 0.6][tier]; renderer.shadowMap.autoUpdate = tier < 2; resize(); } }
  if (tier >= 2) renderer.shadowMap.needsUpdate = (fcount & 1) === 0; fcount++;
  render(); const T = In.touch; T.key = T.on ? [T.x | 0, T.y | 0].join() : ''; Hud.draw(T.on ? T : null);
}
let fcount = 0;

// ---- for tests: read the state, drive the game
window.__game = {
  state() { const h = hero; return { mode: Game.mode, phase: Game.phase, depth: Game.depth, gold: Game.gold, slain: Game.slain, goal: Bot.name(), hero: { x: +h.x.toFixed(3), z: +h.z.toFixed(3), hp: h.hp, maxHp: h.maxHp, state: h.state, combo: h.combo, potions: h.potions, key: h.key, facing: +h.a.toFixed(2), upgrades: { ...h.lv } }, monsters: mons.filter(m => !m.dead).map(m => ({ kind: m.kind, x: +m.x.toFixed(2), z: +m.z.toFixed(2), hp: +m.hp.toFixed(1), state: m.state, awake: m.awake })), theme: L.th.name, rooms: L.rooms.length, visited: L.visited.size, runs: Game.runs, bought: Game.bought || 0, watchdog: Bot.dogs, time: +Game.t.toFixed(2), seed: Game.seed, tier, frameMs: +ms.toFixed(1), sound: Snd.on }; },
  act(name, a = {}) {
    switch (name) {
      case 'step': { const n = Math.round((a.seconds || 1) * 60); for (let i = 0; i < n; i++) { Game.real += STEP; if (Game.stop > 0) Game.stop -= STEP; else tick(STEP); if (a.fx !== false && i % 2 === 0) frameFx(STEP * 2); } break; }
      case 'newRun': startRun(a.seed ?? 1); break; case 'depth': enterDepth(a.depth || Game.depth + 1); break; case 'gold': Game.gold += a.amount ?? 100; break; case 'hp': hero.hp = a.hp ?? hero.maxHp; break; case 'god': Game.god = a.on !== false; break;
      case 'key': hero.key = true; break; case 'hurt': hurtHero(a.amount ?? 1, hero.x + 1, hero.z); break; case 'spawn': { const m = spawn(a.kind || 'skel', hero.x + (a.dx ?? 2), hero.z + (a.dz ?? 0), 0); m.awake = true; break; } case 'clear': mons.forEach(m => m.rig.free()); mons = []; break;
      case 'teleport': hero.x = a.x; hero.z = a.z; collide(hero); break; case 'takeover': takeOver(); break; case 'release': Game.mode = 'attract'; In.ext = null; Bot.newLevel(); break; case 'input': takeOver(); In.ext = { sx: a.x || 0, sy: a.y || 0, attack: !!a.attack, dodge: !!a.dodge, potion: !!a.potion, once: true, until: Game.real + (a.seconds || 0.2) }; break;
      default: return { error: 'unknown action ' + name };
    } return this.state();
  },
};
Object.defineProperty(window.__game, '_', { value: { get L() { return L; }, hero, Game, Bot, get mons() { return mons; }, get items() { return items; }, renderer, view, clearLine, cellOf, blockedCell, Snd, torchLight, U } });

const qs = new URLSearchParams(location.search); resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('visibilitychange', () => { prev = 0; });
startRun(+(qs.get('seed') || (Date.now() ^ Math.random() * 1e9) >>> 0)); if (qs.get('depth')) enterDepth(+qs.get('depth')); requestAnimationFrame(frame);
