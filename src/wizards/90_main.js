// ================================================================ input: any key, touch or stick takes over; five quiet seconds give control back
const In = { keys: new Set(), eat: new Set(), last: -99, t0: new Map(), tap: false, roll: false, drink: false, rx: 0, rz: 0, touch: { on: false, id: null, sx: 0, sy: 0, x: 0, y: 0, key: '' }, ext: null };
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
function takeOver() { const was = Game.mode === 'attract'; Game.mode = 'player'; In.last = Game.real; if (was) { lead.buf = 0; bots.forEach(b => { b.goal = null; b.path = null; }); } return was; }
function swap() { if (Game.mode === 'player' && up(mate(lead))) { switchLead(); snd('coin', 0.5); rings.push({ x: lead.x, z: lead.z, r: 0.8, t: 0, ice: lead.kind === 'ice' }); } }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (MOVE[c] || c === 'Space' || c === 'Tab') e.preventDefault(); if (c === 'KeyM' && !e.repeat) { Snd.toggle(); return; } if (e.repeat) return;
  const first = takeOver(); In.keys.add(c); In.t0.set(c, Game.real);
  if (Game.phase === 'clear') { if (c === 'Digit1' || c === 'Enter' || c === 'Space') chooseDungeon('endless'); else if (c === 'Digit2' || c === 'Escape') returnToHub(); return; }
  if (first) { In.eat.add(c); return; } // the key that takes over does nothing else
  if (L && L.hub && Game.phase === 'play') { if (c === 'Digit1') { chooseDungeon('b3f'); return; } if (c === 'Digit2') { chooseDungeon('b5f'); return; } if (c === 'Digit3') { chooseDungeon('endless'); return; } }
  if (c === 'Space') In.tap = true; if (c === 'Tab' || c === 'KeyC') swap(); if (c === 'ShiftLeft' || c === 'ShiftRight') In.roll = true; if (c === 'KeyQ' || c === 'KeyE') In.drink = true;
}, { passive: false });
addEventListener('keyup', e => { In.keys.delete(e.code); In.eat.delete(e.code); if (Game.mode === 'player') In.last = Game.real; });
addEventListener('blur', () => { In.keys.clear(); In.eat.clear(); });
const cvs = document.getElementById('view'), TP = new Map();
cvs.addEventListener('pointerdown', e => {
  e.preventDefault(); const first = takeOver(), W = innerWidth, left = e.clientX < W * 0.5; try { cvs.setPointerCapture(e.pointerId); } catch (_) { }
  if (!first && onMate(e.clientX, e.clientY)) { swap(); return; } // tap the other wizard to change places
  if (e.pointerType === 'touch' || e.pointerType === 'pen') { const T = In.touch; if (left && T.id === null) { T.id = e.pointerId; T.on = true; T.sx = T.x = e.clientX; T.sy = T.y = e.clientY; } else TP.set(e.pointerId, { x: e.clientX, y: e.clientY, t: Game.real, first }); }
  else if (!first) { if (e.button === 2) In.roll = true; else In.tap = true; }
});
cvs.addEventListener('pointermove', e => { const T = In.touch; if (T.id === e.pointerId) { T.x = e.clientX; T.y = e.clientY; const dx = T.x - T.sx, dy = T.y - T.sy, d = Math.hypot(dx, dy); if (d > 46) { T.sx = T.x - dx / d * 46; T.sy = T.y - dy / d * 46; } In.last = Game.real; } });
const release = e => { const T = In.touch; if (T.id === e.pointerId) { T.id = null; T.on = false; In.last = Game.real; } const p = TP.get(e.pointerId); if (p) { TP.delete(e.pointerId); In.last = Game.real; if (!p.first && e.type === 'pointerup') { const dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.hypot(dx, dy) > 28) { In.roll = true; In.rx = dx; In.rz = -dy; } else In.tap = true; } } };
cvs.addEventListener('pointerup', release); cvs.addEventListener('pointercancel', release); cvs.addEventListener('contextmenu', e => e.preventDefault());
document.getElementById('snd').addEventListener('click', e => { Snd.toggle(); e.currentTarget.blur(); }); // sound only; the self-play goes on
const uiEls = { hubBar: document.getElementById('hubBar'), btnHub: document.getElementById('btnHub'), clearCard: document.getElementById('clearCard'), clearTitle: document.getElementById('clearTitle'), clearStats: document.getElementById('clearStats'), clearContSub: document.getElementById('clearContSub') };
const bindUi = (id, fn) => { const el = document.getElementById(id); if (!el) return; el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('click', e => { e.stopPropagation(); e.currentTarget.blur(); Snd.gesture(); takeOver(); fn(); syncUi(); }); };
bindUi('btnB3f', () => chooseDungeon('b3f'));
bindUi('btnB5f', () => chooseDungeon('b5f'));
bindUi('btnInf', () => chooseDungeon('endless'));
bindUi('btnHub', () => returnToHub());
bindUi('btnCont', () => chooseDungeon('endless'));
bindUi('btnBack', () => returnToHub());
let uiLast = '';
function syncUi() {
  const showHub = !!(L && L.hub && Game.phase === 'play'), showBack = !!(L && !L.hub && Game.phase === 'play'), showClear = Game.phase === 'clear';
  const lv = Share.lv.heart + Share.lv.sword + Share.lv.torch;
  const k = [showHub, showBack, showClear, showClear ? Game.depth : 0, showClear ? Game.slain : 0, showClear ? Game.gold : 0, showClear ? lv : 0].join();
  if (k === uiLast) return; uiLast = k;
  if (uiEls.hubBar) uiEls.hubBar.hidden = !showHub;
  if (uiEls.btnHub) uiEls.btnHub.hidden = !showBack;
  if (uiEls.clearCard) uiEls.clearCard.hidden = !showClear;
  if (showClear) {
    if (uiEls.clearTitle) uiEls.clearTitle.textContent = `地下${Game.maxDepth || Game.depth}階 クリア！`;
    if (uiEls.clearStats) uiEls.clearStats.textContent = `撃破 ${Game.slain}体 ・ ゴールド ${Game.gold} ・ 強化 +${lv}`;
    if (uiEls.clearContSub) uiEls.clearContSub.textContent = `強化・HPを引き継いで B${Game.depth + 1}F から続行`;
  }
}
// phones count the end of a touch as a real tap, not its start, so listen to all of them, before anything else
for (const t of ['touchend', 'pointerup', 'mousedown', 'click', 'keydown']) addEventListener(t, e => { if (e.code === 'KeyM' || e.target && e.target.closest && e.target.closest('#snd')) return; Snd.gesture(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => document.hidden ? Snd.hide() : Snd.show()); addEventListener('pagehide', () => Snd.hide()); addEventListener('pageshow', () => Snd.show());
let heard = false;

const onMate = (x, y) => { const o = mate(lead); if (!up(o)) return false; _v.set(o.x, 0.75, o.z).project(camera); return Math.hypot((_v.x + 1) / 2 * innerWidth - x, (1 - _v.y) / 2 * innerHeight - y) < 30; };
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
  if (hero.hp <= 2 && hero.potions > 0 && hero.state === 'move' && mate(hero).state !== 'drink') pot = true; // the last heart drinks by itself
  return { mx: w[0], mz: w[1], attack: atk, dodge, potion: pot };
}
function pollPad() { let p = null; try { p = navigator.getGamepads && [...navigator.getGamepads()].find(q => q && q.connected); } catch (e) { } if (!p) { In.pad = null; return; } const d = v => Math.abs(v) < 0.22 ? 0 : v, b = i => !!(p.buttons[i] && p.buttons[i].pressed), x = d(p.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y = -d(p.axes[1] || 0) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0), now = [b(0) || b(2), b(1) || b(5), b(3), b(4)], fresh = now.map((v, i) => v && !padWas[i]); padWas = now; if (!(x || y || now.some(Boolean))) { In.pad = null; return; } const first = takeOver(); if (!first && fresh[3]) swap(); In.pad = { x, y, atk: !first && fresh[0], dodge: !first && fresh[1], pot: !first && fresh[2] }; }

// ================================================================ the loop
function tick(dt) { // one fixed step of the game
  Game.t += dt; Game.phaseT += dt; Game.msgT -= dt; Game.title -= dt;
  if (Game.mode === 'player' && Game.phase !== 'clear' && Game.real - In.last > 5) { Game.mode = 'attract'; Bot.newLevel(); }
  hero = lead;
  if (Game.phase === 'down') { // both walk down, one behind the other
    const S = L.stairs, dur = L.hub ? 1.55 : 1.4; Game.fade = smooth(dur - 0.78, dur - 0.08, Game.phaseT);
    for (const h of [lead, mate(lead)]) as(h, () => { if (!up(h)) return stepHero(dt, NONE);
      if (h.state === 'stairs' || Math.abs(h.x - S.x) < 0.7 && h.z < S.z + 0.15 && h.z > S.z - 0.7) { h.state = 'stairs'; h.ghost = true; h.vx = (S.x + (h === lead ? -0.2 : 0.25) - h.x) * 5; h.vz = -2.1; h.x += h.vx * dt; h.z += h.vz * dt; h.a += angDiff(h.a, Math.PI) * Math.min(1, dt * 12); h.y = Math.min(0, -(S.z - 0.5 - h.z) * 0.7); h.spd = 2.1; h.ph += 2.1 * dt * 3.05; h.flash = 0; }
      else { const I = { mx: 0, mz: 0, attack: false, dodge: false, potion: false }; bots[h.id].walk(I, S.x, S.z, 0.05); if (Math.abs(h.x - S.x) < 0.6 && h.z < S.z + 0.7) I.mz = -1; stepHero(dt, I); } });
    if (Game.phaseT > dur) {
      if (L.hub) return enterDepth(1);
      if (Game.maxDepth > 0 && Game.depth >= Game.maxDepth) return clearDungeon();
      return enterDepth(Game.depth + 1);
    }
  } else if (Game.phase === 'clear') {
    for (const h of party) as(h, () => stepHero(dt, NONE));
    Game.fade = Game.mode === 'attract' && Game.phaseT > 5.3 ? smooth(5.3, 5.9, Game.phaseT) : Math.max(0, Game.fade - dt * 3);
    if (fx() < dt * 16) part(PK.ember, lead.x + fx.r(-2.2, 2.2), 0.3, lead.z + fx.r(-2.2, 2.2), fx.r(-0.3, 0.3), fx.r(1.2, 2.4), fx.r(-0.3, 0.3), fx.r(0.8, 1.5), 0.075, 2.9, 1.9, 0.35);
    if (Game.mode === 'attract' && Game.phaseT > 6) startRun(Game.seed * 16807 + 11);
    return;
  } else {
    for (const h of party) as(h, () => { const I = h === lead && Game.mode === 'player' ? playerIntent() : bots[h.id].think(dt); if (h === lead) Game.intent = I; h.I = I; });
    for (const h of party) as(h, () => stepHero(dt, h.I)); Game.fade = Math.max(0, Game.fade - dt * 3);
  }
  stepBolts(dt); stepMons(dt); stepWorld(dt); hero = lead; for (const k in Piles) Piles[k].step(dt, L);
  if (Game.phase === 'dead') { if (Game.phaseT > 5.3) Game.fade = smooth(5.3, 5.9, Game.phaseT); if (Game.phaseT > 6) startRun(Game.seed * 16807 + 11); }
}
const NONE = { mx: 0, mz: 0, attack: false, dodge: false, potion: false };
let dustT = 0, emberT = 0;
function dust(any) { const a = fx() * TAU, q = Math.sqrt(fx()) * 6; part(PK.dust, hero.x + Math.sin(a) * q, fx.r(0.4, 2.7), hero.z + Math.cos(a) * q, fx.r(-0.12, 0.12), fx.r(-0.06, 0.1), fx.r(-0.12, 0.12), fx.r(3, 7), 0.035, 0.95, 0.6, 0.3); if (any) pt.t[(pt.n + NP - 1) % NP] *= fx(); }
const shards = new THREE.InstancedMesh(gShard, dynMat({ rim: 1, glow: [0.35, 0.95, 2.1] }), 70); shards.frustumCulled = false; scene.add(shards);
const camV = { x: 0, z: 0 };
function snapPrev() {
  for (const h of party) { h.px = h.x; h.py = h.y; h.pz = h.z; h.pa = h.a; }
  for (const m of mons) { m.px = m.x; m.py = m.air; m.pz = m.z; m.pa = m.a; }
  for (const b of bolts) { b.px = b.x; b.py = b.y; b.pz = b.z; }
  for (const b of ebolts) { b.px = b.x; b.py = b.y; b.pz = b.z; }
}
function frameFx(dt, al = 1) { // everything that only needs to look right (interpolated to display refresh rate)
  hero = lead; const h = lead, o = mate(lead), F = party[0], C0 = party[1], T = U.uTime.value += dt; Game.hurt = Math.max(0, Game.hurt - dt * 2.4); Game.shake = Math.max(0, Game.shake - dt * 1.1);
  poseWizard(F, dt, al); poseWizard(C0, dt, al); for (const m of mons) if (dist(m, h) < 24) { m.rig.mesh.visible = true; poseMon(m, dt, al); } else m.rig.mesh.visible = false;
  const hx = lerp(h.px ?? h.x, h.x, al), hz = lerp(h.pz ?? h.z, h.z, al), hy = lerp(h.py ?? h.y, h.y, al);
  const ox = lerp(o.px ?? o.x, o.x, al), oz = lerp(o.pz ?? o.z, o.z, al), oy = lerp(o.py ?? o.y, o.y, al);
  // camera follows smoothly and looks a little ahead
  camV.x = damp(camV.x, h.vx * 0.22, 2.5, dt); camV.z = damp(camV.z, h.vz * 0.22, 2.5, dt); const bz = mons.find(m => m.boss && m.awake), k2 = Math.max(0, 0.34 - Math.max(0, dist(o, h) - 5) * 0.06), px = (ox - hx) * k2 + (bz ? (lerp(bz.px ?? bz.x, bz.x, al) - hx) * 0.2 : 0), pz = (oz - hz) * k2 + (bz ? (lerp(bz.pz ?? bz.z, bz.z, al) - hz) * 0.2 : 0); // both stay in the picture
  const fxT = L.hub ? lerp(hx + camV.x + px, 28.0, 0.68) : hx + camV.x + px, fzT = L.hub ? lerp(hz + camV.z + pz, 25.4, 0.68) : hz + camV.z + pz;
  view.focus.x = damp(view.focus.x, fxT, 5, dt); view.focus.z = damp(view.focus.z, fzT, 5, dt); view.focus.y = 0.5; U.uHero.value.set(hx, hy, hz); U.uHero2.value.set(ox, oy, oz);
  // the torch: flame, light, sway and flicker
  const lv = Share.lv.torch, tip = F.tip, ti = C0.tip; for (const q of party) q.dim = damp(q.dim, up(q) ? 1 : 0.3, 2, dt); const fl = 1 + 0.07 * Math.sin(T * 13.1) + 0.05 * Math.sin(T * 23.7 + 1) + 0.04 * Math.sin(T * 7.3 + 2), sz = (0.72 + lv * 0.04 + F.flare * 0.4) * F.dim * (0.94 + 0.06 * fl);
  torchLight.position.set(tip.x + Math.sin(T * 9) * 0.03 - camF.x * 0.25, Math.max(0.5, tip.y + 0.4), tip.z + Math.cos(T * 8) * 0.03 - camF.z * 0.25); torchLight.intensity = (6.6 + lv * 0.85 + F.flare * 3.5) * fl * F.dim; torchLight.distance = 10.5 + lv * 0.85;
  iceLight.position.set(ti.x - camF.x * 0.25, Math.max(0.5, ti.y + 0.3), ti.z - camF.z * 0.25); iceLight.intensity = (3.6 + lv * 0.45 + C0.flare * 3 + 0.25 * Math.sin(T * 2.3)) * C0.dim; iceLight.distance = 7.5 + lv * 0.5;
  // spells light up what they fly past
  for (const [k, l] of [['fire', spellFire], ['ice', spellIce]]) { const g = glow[k]; g.k = Math.max(0, g.k - dt * 3.4); const b = bolts.filter(q => q.kind === k).pop(); if (b && g.k < 0.6) { l.position.set(lerp(b.px ?? b.x, b.x, al), lerp(b.py ?? b.y, b.y, al) + 0.5, lerp(b.pz ?? b.z, b.z, al)); l.intensity = b.big ? 3.6 : 2.2; } else { l.position.set(g.x, 1.1, g.z); l.intensity = g.k * 3.6; } }
  { const g = glow.hex; g.k = Math.max(0, g.k - dt * 3.4); const b = ebolts[ebolts.length - 1]; if (b && g.k < 0.65) { spellHex.position.set(lerp(b.px ?? b.x, b.x, al), lerp(b.py ?? b.y, b.y, al) + 0.45, lerp(b.pz ?? b.z, b.z, al)); spellHex.intensity = b.big ? 3.2 : 2.0; } else { spellHex.position.set(g.x, 1.1, g.z); spellHex.intensity = g.k * 3.2; } }
  let n = 0; flA.setXYZW(n, tip.x, tip.y - 0.05, tip.z, sz); flB.setXYZW(n++, clamp(-(F.vx * camR.x + F.vz * camR.z) * 0.09, -0.5, 0.5), 0, 0, 0.13);
  for (const b of bolts) if (b.kind === 'fire' && n < NFL - 44) { flA.setXYZW(n, lerp(b.px ?? b.x, b.x, al), lerp(b.py ?? b.y, b.y, al), lerp(b.pz ?? b.z, b.z, al), b.big ? 1.35 : 0.72); flB.setXYZW(n++, 0, 0, 2, b.seed); }
  for (const b of ebolts) if (n < NFL - 36) { flA.setXYZW(n, lerp(b.px ?? b.x, b.x, al), lerp(b.py ?? b.y, b.y, al), lerp(b.pz ?? b.z, b.z, al), b.big ? 1.15 : 0.78); flB.setXYZW(n++, 0, 0, 3, b.seed); }
  let sn = 0; for (const b of bolts) if (b.kind === 'ice' && sn < 70) shards.setMatrixAt(sn++, _m.compose(_p.set(lerp(b.px ?? b.x, b.x, al), lerp(b.py ?? b.y, b.y, al), lerp(b.pz ?? b.z, b.z, al)), _q.setFromEuler(_e.set(0, b.a, b.t * 9, 'YXZ')), _s.setScalar(b.big ? 2 : 1.15)));
  for (const m of mons) if (m.frz > 0) for (let i = 0; i < 5 && sn < 70; i++) { const a = i * 1.257 + m.x * 7, q = m.r * 0.95, k = Math.min(1, m.frz * 4); shards.setMatrixAt(sn++, _m.compose(_p.set(lerp(m.px ?? m.x, m.x, al) + Math.sin(a) * q, 0.12, lerp(m.pz ?? m.z, m.z, al) + Math.cos(a) * q), _q.setFromEuler(_e.set(-R90 + 0.35, a, 0, 'YXZ')), _s.setScalar((0.9 + (i % 3) * 0.35) * k * (0.7 + m.r)))); } shards.count = sn; shards.instanceMatrix.needsUpdate = true;
  const vis = []; for (const f of L.flames) { const d = Math.hypot(f.x - view.focus.x, f.z - view.focus.z); if (d > 21) continue; vis.push([d, f]); if (n < NFL) { flA.setXYZW(n, f.x, f.y, f.z, f.s); flB.setXYZW(n++, 0, 0, f.col, (f.x * 0.37 + f.z * 0.71) % 1); } }
  for (const p of L.shrine.peds) if (p.what === 'torch' && n < NFL) { flA.setXYZW(n, p.x, p.m.position.y + 0.17, p.z, 0.55); flB.setXYZW(n++, 0, 0, 1, 0.4); } flameGeo.instanceCount = n; flA.needsUpdate = flB.needsUpdate = true;
  vis.sort((a, b) => a[0] - b[0]); for (let i = 0; i < NF; i++) { const f = i > 1 ? vis[i - 2] && vis[i - 2][1] : null, V = U.uFl.value[i], C = U.uFlC.value[i]; if (!i) { V.set(tip.x, tip.y + 0.25, tip.z, F.dim * fl); C.set(1.5, 0.66, 0.17); } else if (i === 1) { V.set(ti.x, ti.y, ti.z, C0.dim * 0.8); C.set(0.2, 0.6, 1.5); } else if (f) { V.set(f.x, f.y + 0.3 * f.s, f.z, 0.9 + 0.1 * Math.sin(T * 12 + i)); C.set(f.col === 3 ? 0.95 : f.col === 1 ? 0.28 : 1.5, f.col === 3 ? 0.38 : f.col === 1 ? 0.88 : 0.68, f.col === 3 ? 1.5 : f.col === 1 ? 1.65 : 0.18); } else V.set(0, -60, 0, 0); }
  emberT += dt * (vis.length * 2.6 + 9); while (emberT > 1) { emberT--; if (fx() < 9 / (vis.length * 2.6 + 9)) part(PK.ember, tip.x + fx.r(-0.06, 0.06), tip.y + 0.3, tip.z + fx.r(-0.06, 0.06), fx.r(-0.3, 0.3) - F.vx * 0.05, fx.r(0.8, 1.7), fx.r(-0.3, 0.3), fx.r(0.5, 1.2), 0.055, 2.8, 1.15, 0.22); else if (vis.length) { const f = vis[Math.floor(fx() * vis.length)][1]; const ec = f.col === 3 ? [1.7, 0.65, 2.8] : f.col === 1 ? [0.45, 1.45, 2.8] : [2.6, 1.0, 0.18]; part(PK.ember, f.x + fx.r(-0.1, 0.1) * f.s, f.y + 0.35 * f.s, f.z + fx.r(-0.1, 0.1) * f.s, fx.r(-0.25, 0.25), fx.r(0.6, 1.5), fx.r(-0.25, 0.25), fx.r(0.7, 1.7), 0.055, ...ec); } }
  if (up(C0) && fx() < dt * 9) part(PK.dust, ti.x + fx.r(-0.15, 0.15), ti.y + fx.r(-0.1, 0.1), ti.z + fx.r(-0.15, 0.15), fx.r(-0.1, 0.1), -0.35, fx.r(-0.1, 0.1), 1.1, 0.05, 0.6, 1.3, 2.4); dustT += dt * 22; while (dustT > 1) { dustT--; dust(); } stepParticles(dt); partU.uTexel.value = view.lh / view.h;
  for (const A of arcs) if (A.m.visible) { A.t += dt; const p = A.t / A.d; if (p >= 1) A.m.visible = false; else A.m.material.uniforms.p.value = p; }
  markN = 0; for (const s of stains) { s.t += dt; mark(1, s.x, s.z, s.s * Math.min(1, 0.5 + s.t * 4), s.k, clamp((24 - s.t) / 3, 0, 1) * 0.62, s.k); } for (let i = stains.length - 1; i >= 0; i--) if (stains[i].t > 24) stains.splice(i, 1);
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt; const k = r.t / 0.4; if (k >= 1) { rings.splice(i, 1); continue; } mark(4, r.x, r.z, r.r * (0.35 + 0.65 * Math.sqrt(k)), 0, (1 - k) * 0.9, r.col ?? (r.ice ? 1 : 0)); }
  if (L.hub && L.portals) L.portals.forEach((P, i) => mark(4, P.x, P.z + 0.15, 0.78 + Math.sin(T * 3 + i * 2) * 0.06, 0, 0.58, P.id === 'b3f' ? 0 : P.id === 'b5f' ? 1 : 2));
  for (const q of party) { const qx = lerp(q.px ?? q.x, q.x, al), qz = lerp(q.pz ?? q.z, q.z, al); mark(0, qx, qz, 0.52, 0, 0.62); if (q.state === 'down') mark(4, qx, qz, 0.75, 0, 0.35 + 0.6 * q.rev, q.id); } if (Game.mode === 'player' && up(h)) mark(4, hx, hz, 0.52, 0, 0.5, h.id); for (const m of mons) { if (dist(m, h) > 22) continue; const mx = lerp(m.px ?? m.x, m.x, al), mz = lerp(m.pz ?? m.z, m.z, al), my = lerp(m.py ?? m.air, m.air, al); mark(0, mx, mz, m.r * 1.55 * (1 - Math.min(0.4, my * 0.25)), 0, 0.6 * (1 - Math.min(0.5, my * 0.2))); const Z = m.zone; if (Z) { if (Z.type === 'c') mark(2, Z.x, Z.z, Z.r, 0, clamp(Z.k, 0, 1)); else mark(3, Z.x, Z.z, Z.len, Z.a, clamp(Z.k, 0, 1), 0, Z.w); } }
  for (const b of L.breaks) if (b.alive && markN < NM - 4 && dist(b, h) < 16) mark(0, b.x, b.z, 0.6, 0, 0.5); markGeo.instanceCount = markN; mkA.needsUpdate = mkB.needsUpdate = true;
  postMat.uniforms.uHurt.value = Game.hurt; postMat.uniforms.uFade.value = 1 - Game.fade;
  const s = Game.shake * Game.calm; placeCamera(Math.sin(T * 71) * s * 0.55, Math.cos(T * 83) * s * 0.55);
}
Game.calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1; Game.real = 0;
let acc = 0, prev = 0, slowT = 0, fastT = 0, tier = 0, ms = 16, fpsT = 0, fpsN = 0;
const STEP = 1 / 60;
function advance(dt) { // hit-pause freezes the fight, not the sparks
  Game.real += dt; Game.stopCd = Math.max(0, Game.stopCd - dt); pollPad(); acc += dt; let n = 0; while (acc >= STEP && n < 5) { acc -= STEP; n++; if (Game.stop > 0) { Game.stop -= STEP; continue; } snapPrev(); tick(STEP); } if (n === 5) acc = 0;
}
function applyTier() {
  view.scale = [1, 0.85, 0.72, 0.6][tier];
  renderer.shadowMap.autoUpdate = !isMobile && tier < 1;
  postMat.uniforms.uDof.value = tier >= 2 ? 0 : isMobile ? 0.55 : 1;
  resize();
}
function frame(now) {
  requestAnimationFrame(frame); const raw = prev ? (now - prev) / 1000 : STEP; prev = now; const dt = Math.abs(raw - STEP) < 0.004 ? STEP : Math.min(raw, 0.08); /* steady 60 Hz screens step exactly once; 90/120Hz stays native */ advance(dt); Snd.watch(raw); if (Snd.on !== heard) { heard = Snd.on; Hud.soundHint(); } frameFx(Math.min(dt, 0.05) * (Game.stop > 0 ? 0.25 : 1), clamp(acc / STEP, 0, 1));
  if (raw > 0 && raw < 0.25) { fpsT += raw; fpsN++; if (fpsT >= 0.3) { Game.fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; } }
  // slower devices drop resolution, shadow update rate, and DoF quickly (and recover when fast)
  ms = lerp(ms, Math.min(raw * 1000, 100), 0.08); if (raw < 0.25 && Game.real > 2) {
    if (ms > 19.5) { slowT += raw; fastT = 0; } else if (ms < 14 && tier > 0) { fastT += raw; slowT = Math.max(0, slowT - raw); } else { slowT = Math.max(0, slowT - raw); fastT = 0; }
    if (slowT > 1.2 && tier < 3) { tier++; slowT = 0; applyTier(); }
    else if (fastT > 4.5 && tier > 0) { tier--; fastT = 0; applyTier(); }
  }
  if (!renderer.shadowMap.autoUpdate) renderer.shadowMap.needsUpdate = (fcount & (tier >= 2 ? 3 : 1)) === 0; fcount++;
  render(); const T = In.touch; T.key = T.on ? [T.x | 0, T.y | 0].join() : ''; Hud.draw(T.on ? T : null); syncUi();
}
let fcount = 0;

// ---- for tests: read the state, drive the game
window.__game = {
  state() { const h = lead; return { party: party.map(q => ({ kind: q.kind, x: +q.x.toFixed(3), z: +q.z.toFixed(3), hp: q.hp, maxHp: q.maxHp, state: q.state, goal: bots[q.id].name(), lead: q === lead, falls: q.falls })), melts: Game.melts || 0, mode: Game.mode, phase: Game.phase, hub: !!Game.hub, dungeon: Game.dungeon, maxDepth: Game.maxDepth, depth: Game.depth, gold: Game.gold, slain: Game.slain, goal: Bot.name(), hero: { x: +h.x.toFixed(3), z: +h.z.toFixed(3), hp: h.hp, maxHp: h.maxHp, state: h.state, combo: h.combo, potions: h.potions, key: h.key, facing: +h.a.toFixed(2), upgrades: { ...h.lv } }, monsters: mons.filter(m => !m.dead).map(m => ({ kind: m.kind, x: +m.x.toFixed(2), z: +m.z.toFixed(2), hp: +m.hp.toFixed(1), state: m.state, awake: m.awake })), theme: L.th.name, rooms: L.rooms.length, visited: L.visited.size, runs: Game.runs, bought: Game.bought || 0, watchdog: bots[0].dogs + bots[1].dogs, time: +Game.t.toFixed(2), seed: Game.seed, tier, fps: Game.fps, frameMs: +ms.toFixed(1), sound: Snd.on }; },
  act(name, a = {}) {
    switch (name) {
      case 'step': { const n = Math.round((a.seconds || 1) * 60); for (let i = 0; i < n; i++) { Game.real += STEP; Game.stopCd = Math.max(0, Game.stopCd - STEP); if (Game.stop > 0) Game.stop -= STEP; else { snapPrev(); tick(STEP); } if (a.fx !== false && i % 2 === 0) frameFx(STEP * 2, 1); } break; }
      case 'newRun': startRun(a.seed ?? 1, a.dungeon ?? null); break; case 'hub': returnToHub(); break; case 'dungeon': chooseDungeon(a.id || 'endless'); break; case 'depth': enterDepth(a.depth || Game.depth + 1); break; case 'gold': Game.gold += a.amount ?? 100; break; case 'hp': party.forEach(q => { q.hp = a.hp ?? q.maxHp; }); break; case 'god': Game.god = a.on !== false; break;
      case 'key': hero.key = true; break; case 'hurt': { const q = a.who === undefined ? lead : party[a.who]; q.inv = 0; as(q, () => hurtHero(a.amount ?? 1, q.x + 1, q.z)); break; } case 'swap': swap(); break; case 'spawn': { const m = spawn(a.kind || 'skel', hero.x + (a.dx ?? 2), hero.z + (a.dz ?? 0), 0); m.awake = true; break; } case 'clear': mons.forEach(m => m.rig.free()); mons = []; ebolts = []; break;
      case 'teleport': lead.x = lead.px = a.x; lead.z = lead.pz = a.z; collide(lead); lead.px = lead.x; lead.pz = lead.z; { const o = mate(lead); o.x = a.x + 0.8; o.z = a.z; settle(o); o.px = o.x; o.pz = o.z; } break; case 'takeover': takeOver(); break; case 'release': Game.mode = 'attract'; In.ext = null; Bot.newLevel(); break; case 'input': takeOver(); In.ext = { sx: a.x || 0, sy: a.y || 0, attack: !!a.attack, dodge: !!a.dodge, potion: !!a.potion, once: true, until: Game.real + (a.seconds || 0.2) }; break;
      default: return { error: 'unknown action ' + name };
    } return this.state();
  },
};
Object.defineProperty(window.__game, '_', { value: { get L() { return L; }, get hero() { return lead; }, party, bots, get bolts() { return bolts; }, get ebolts() { return ebolts; }, Game, Bot, camera, get mons() { return mons; }, get items() { return items; }, renderer, view, clearLine, cellOf, blockedCell, Snd, torchLight, U } });

const qs = new URLSearchParams(location.search); resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('visibilitychange', () => { prev = 0; });
const qd = qs.get('dungeon');
startRun(+(qs.get('seed') || (Date.now() ^ Math.random() * 1e9) >>> 0), qd === 'b3f' || qd === 'b5f' || qd === 'endless' ? qd : null); if (qs.get('depth')) enterDepth(+qs.get('depth')); syncUi(); requestAnimationFrame(frame);
