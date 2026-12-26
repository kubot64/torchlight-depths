// ================================================================ the self-play: it only fills in the same controls a player has
const Bot = {
  reset() { this.r = RNG(Game.seed ^ 0x9e3779b9); this.bad = new Map(); this.newLevel(); this.coin = 0; this.dogs = 0; },
  newLevel() { this.goal = null; this.path = null; this.pt = 0; this.progT = 0; this.nudge = 0; this.target = null; this.back = 0; this.remain = 1e9; this.gt = 0; this.bad && this.bad.clear(); this.circ = 0; },
  progress() { this.progT = 0; },
  isBad(k) { const t = this.bad.get(k); return t && t > Game.t; },
  name() { return hero.state === 'dead' ? 'dead' : this.fighting ? 'fight ' + this.fighting : this.goal ? this.goal.key : 'think'; },

  think(dt) {
    const I = { mx: 0, mz: 0, attack: false, dodge: false, potion: false }, h = hero; this.pt -= dt; this.gt -= dt; this.back -= dt; this.nudge -= dt; this.fighting = '';
    if (h.state === 'dead' || h.state === 'stairs') return I;
    const ri = L.room[cellOf(h.x, h.z)]; if (ri >= 0 && ri < 100 && !L.visited.has(ri)) { const R = L.rooms[ri]; if (h.x > R.x0 + 0.6 && h.x < R.x1 - 0.6 && h.z > R.z0 + 0.6 && h.z < R.z1 - 0.6) { L.visited.add(ri); this.progress(); } }
    // watchdog: six seconds without progress, then a different goal
    this.progT += dt; if (this.progT > 6) { this.progT = 0; this.dogs++; if (this.goal) this.bad.set(this.goal.key, Game.t + 10); if (this.target) this.bad.set(this.target, Game.t + 5); this.goal = null; this.path = null; this.target = null; this.nudge = 0.45; this.na = this.r.r(0, TAU); }
    if (this.nudge > 0) { I.mx = Math.sin(this.na); I.mz = Math.cos(this.na); return I; }
    if (this.avoid(I)) return I;
    const foes = mons.filter(m => !m.dead && m.awake && !(m.rise > 0.3) && !this.isBad(m) && dist(m, h) < 9.5), close = foes.filter(m => dist(m, h) < 1.9 + m.r).length, low = h.hp <= Math.max(4, h.maxHp * 0.45);
    if (low && h.potions > 0 && h.state === 'move' && (!close || h.hp <= 2 || this.r.ch(0.09))) { I.potion = true; return I; }
    if (low && h.potions > 0 && close && h.rollCd <= 0 && h.state === 'move') { const a = this.escape(foes); I.mx = Math.sin(a); I.mz = Math.cos(a); I.dodge = true; return I; }
    if (foes.length && this.fight(I, dt, foes)) return I;
    this.target = null; this.quest(I, dt); return I;
  },

  // the best direction to get away: free ground, far from every foe, no traps
  escape(foes, bias = null) { let best = 0, bs = -1e9; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, sx = Math.sin(a), cz = Math.cos(a); let len = 0; while (len < 2.7 && clearLine(hero.x, hero.z, hero.x + sx * (len + 0.45), hero.z + cz * (len + 0.45), 0.31, true, true)) len += 0.45; let s = Math.min(len, 2.7) * 1.3; const x = hero.x + sx * len, z = hero.z + cz * len; for (const m of foes) s += Math.min(3, Math.hypot(x - m.x, z - m.z) - m.r) * 0.55; for (const m of mons) if (m.zone && inZone(m.zone, x, z, 0.2)) s -= 6; if (bias !== null) s -= Math.abs(angDiff(a, bias)) * 0.8; s += this.r() * 0.35; if (s > bs) { bs = s; best = a; } } return best; },
  // read the wind-ups: step out, roll through, or strike first
  avoid(I) {
    const h = hero, can = h.state === 'move' || h.state === 'attack' && h.t > ATK[h.combo].end; const low = h.hp <= h.maxHp * 0.35;
    for (const m of mons) if (!m.dead && m.zone && inZone(m.zone, h.x, h.z, 0.35)) {
      const Z = m.zone; if (m.plan === undefined || Z.k < 0.08) m.plan = this.r() < 0.8 ? 'dodge' : 'miss'; if (Z.k < 0.22 || m.plan === 'miss') continue;
      let a; if (Z.type === 'c') { a = Math.atan2(h.x - Z.x, h.z - Z.z); } else { const s = Math.sign((h.x - Z.x) * Math.cos(Z.a) - (h.z - Z.z) * Math.sin(Z.a)) || 1; a = Z.a + s * R90; } a = this.escape([m], a); I.mx = Math.sin(a); I.mz = Math.cos(a); if (Z.left < 0.3 && h.rollCd <= 0 && can) I.dodge = true; this.fighting = m.kind; return true;
    }
    for (const m of mons) {
      if (m.dead || !m.awake) continue; const d = dist(m, h);
      if (m.kind === 'skel' && m.state === 'wind' && d < 2.1) { if (m.t < 0.05 || !m.plan) { const q = this.r(); m.plan = q < (low ? 0.12 : 0.42) ? 'hit' : q < 0.85 ? 'dodge' : 'miss'; } const left = m.windT - m.t; if (m.plan === 'dodge' && left < 0.17 && can && h.rollCd <= 0) { const a = this.escape([m], Math.atan2(h.x - m.x, h.z - m.z) + (this.r.ch(0.5) ? 1.2 : -1.2)); I.mx = Math.sin(a); I.mz = Math.cos(a); I.dodge = true; m.plan = 'miss'; return true; } }
      else if (m.kind === 'rat' && m.state === 'dart' && !m.hitDone && d < 2.4) { if (m.t < 0.04 || !m.plan) m.plan = this.r() < 0.62 ? 'hit' : 'miss'; if (m.plan === 'hit' && can) { this.aim(I, m); I.attack = true; this.fighting = 'rat'; return true; } }
      else if (m.kind === 'slime' && m.state === 'hop' && d < 1.5 && m.t < 0.2 && h.state === 'attack' && h.t > ATK[h.combo].end && low && h.rollCd <= 0) { const a = this.escape([m]); I.mx = Math.sin(a); I.mz = Math.cos(a); I.dodge = true; return true; }
    }
    return false;
  },
  aim(I, m) { const d = dist(m, hero) || 1; I.mx = (m.x - hero.x) / d; I.mz = (m.z - hero.z) / d; },
  fight(I, dt, foes) {
    const h = hero; let best = null, bs = 1e9;
    for (const m of foes) { const d = dist(m, h), see = clearLine(h.x, h.z, m.x, m.z, 0.05, false, true); if (!see && d > 6.5) continue; let s = d + (see ? 0 : 3) - (m === this.target ? 1.1 : 0) + (m.guard ? 0.8 : 0) + (m.state === 'flee' ? 1.4 : 0) - (m.state === 'wind' || m.state === 'recover' || m.state === 'stun' ? 0.7 : 0) + (m.boss ? 0.6 : 0) - (1 - m.hp / m.maxHp) * 0.5; if (s < bs) { bs = s; best = m; } }
    if (!best) return false; const m = this.target = best, d = dist(m, h), see = clearLine(h.x, h.z, m.x, m.z, 0.05, false, true); this.fighting = m.kind;
    const reach = ATK[0].reach + heroReach() + m.r - 0.28, over = m.air > 1;
    if (h.state === 'attack') { if (d < reach + 0.5 && !over) { this.aim(I, m); if (h.t > ATK[h.combo].hit) { if (h.combo === 2 && !this.rolled) { this.rolled = true; if (this.r.ch(0.45)) { this.back = this.r.r(0.2, 0.5); this.ba = this.escape(foes); } } if (this.back <= 0) I.attack = true; } } return true; }
    this.rolled = false;
    if (this.back > 0) { I.mx = Math.sin(this.ba); I.mz = Math.cos(this.ba); return true; }
    if (see && d < reach && !over) { // in range: flank a raised shield sometimes, otherwise strike
      if (m.guard && this.circ <= 0 && this.r.ch(0.03)) { this.circ = this.r.r(0.35, 0.8); this.cs = this.r.ch(0.5) ? 1 : -1; } this.circ -= dt; if (this.circ > 0 && m.guard) { const a = Math.atan2(h.x - m.x, h.z - m.z) + this.cs * 0.9, x = m.x + Math.sin(a) * (m.r + 1), z = m.z + Math.cos(a) * (m.r + 1); if (clearLine(h.x, h.z, x, z, 0.31, true, true)) { this.dir(I, x, z); return true; } this.circ = 0; }
      this.aim(I, m); I.attack = true; return true;
    }
    if (m.kind === 'rat' && m.state === 'chase' && d < 3.2 && m.cd < 0.35 && this.r.ch(0.4)) { I.mx = I.mz = 0; hero.a += angDiff(hero.a, Math.atan2(m.x - h.x, m.z - h.z)) * Math.min(1, dt * 9); return true; } // let it come
    if (d > 3.8 && d < 5.5 && h.rollCd <= 0 && see && this.r.ch(0.006) && clearLine(h.x, h.z, m.x, m.z, 0.33, true, true)) { this.aim(I, m); I.dodge = true; return true; }
    return this.walk(I, m.x, m.z, m.r + 0.6) !== null;
  },
  dir(I, x, z) { const d = Math.hypot(x - hero.x, z - hero.z) || 1, k = Math.min(1, d * 4); I.mx = (x - hero.x) / d * k; I.mz = (z - hero.z) / d * k; },
  // walk to a point: straight when free, else along the path, always to the farthest corner in view. true = there, null = no way
  walk(I, x, z, stop = 0.2) {
    const h = hero, d = Math.hypot(x - h.x, z - h.z); if (d < stop) return true;
    if (d < 14 && clearLine(h.x, h.z, x, z, 0.33, true, true)) { this.path = null; this.dir(I, x, z); this.track(d); return false; }
    const key = Math.round(x) + ',' + Math.round(z); if (!this.path || this.pk !== key && this.pt <= 0 || this.pt < -1.2) { this.path = findPath(h.x, h.z, x, z, true); this.pk = key; this.pt = 0.3; this.pi = 0; if (!this.path) return null; }
    const P = this.path; let k = -1; for (let i = Math.min(P.length - 1, this.pi + 9); i >= this.pi; i--) if (clearLine(h.x, h.z, P[i][0], P[i][1], 0.33, true, true)) { k = i; break; }
    if (k < 0) { k = this.pi; if (Math.hypot(P[k][0] - h.x, P[k][1] - h.z) < 0.25 && k < P.length - 1) k = ++this.pi; if (this.pt < -0.5) this.pt = -9; } else { if (k < P.length - 1 && Math.hypot(P[k][0] - h.x, P[k][1] - h.z) < 0.14) k++; this.pi = k; }
    this.dir(I, P[k][0], P[k][1]); this.track(P.length - k + Math.hypot(P[k][0] - h.x, P[k][1] - h.z)); if (k === P.length - 1 && Math.hypot(P[k][0] - h.x, P[k][1] - h.z) < 0.12) { this.path = null; return d < stop + 0.9 ? true : null; } return false;
  },
  track(left) { if (left < this.remain - 0.8) { this.remain = left; this.progress(); } },
  set(key, x, z, stop, data) { if (!this.goal || this.goal.key !== key) { this.remain = 1e9; this.path = null; } this.goal = { key, x, z, stop, data }; },

  quest(I, dt) {
    const h = hero; if (!this.goal || this.gt <= 0 || !this.valid(this.goal)) { this.gt = 0.4 + this.r() * 0.2; this.choose(); }
    const g = this.goal; if (!g) return; if (g.key === 'stairs' && Math.abs(h.x - g.x) < 0.45 && h.z < g.z + 0.4) { I.mx = clamp((g.x - h.x) * 2, -0.4, 0.4); I.mz = -1; return; } // straight down the steps
    const at = this.walk(I, g.x, g.z, g.stop);
    if (at === null) { this.bad.set(g.key, Game.t + 8); this.goal = null; return; }
    if (at && g.data && g.data.b) { const b = g.data.b; if (h.state === 'move' || h.state === 'attack') { this.dir(I, b.x, b.z); I.attack = h.state === 'move'; } }
    else if (at && g.data && g.data.done) { this.goal = null; }
  },
  valid(g) { const D = g.data || {}; return !this.isBad(g.key) && !(D.item && D.item.gone) && !(D.c && D.c.opened) && !(D.b && !D.b.alive) && !(D.m && (D.m.dead || D.m.awake)) && !(D.R && L.visited.has(D.R.i)) && !(D.p && Game.gold < upCost(hero.lv[D.p.what])); },
  choose() {
    const h = hero, r = this.r, ok = k => !this.isBad(k), near = (l, max) => { let b = null, bd = max; for (const q of l) { const d = dist(q, h) + (clearLine(h.x, h.z, q.x, q.z, 0, false, true) ? 0 : 4); if (d < bd) { bd = d; b = q; } } return b; };
    const old = this.goal && this.valid(this.goal) ? this.goal : null, reach = (x, z) => findPath(h.x, h.z, x, z, true), here = L.room[cellOf(h.x, h.z)];
    let q = near(items.filter(i => (i.kind === 'key' || i.kind === 'potion' && h.potions < 4) && ok(tag(i))), 11); if (q) return this.set(tag(q), q.x, q.z, q.still ? 1.05 : 0.2, { item: q });
    q = near(items.filter(i => i.kind === 'coin' && i.t > 1 && ok(tag(i))), 6); if (q) return this.set(tag(q), q.x, q.z, 0.3, { item: q });
    if (old && old.data && (old.data.m || old.data.c || old.data.b)) return;
    q = near(mons.filter(m => !m.dead && !m.awake && (m.room === here || dist(m, h) < 6) && ok(tag(m))), 14); if (q) return this.set(tag(q), q.x, q.z, 0.9, { m: q });
    q = near(L.chests.filter(c => !c.opened && (c.room === here || L.visited.has(c.room)) && ok(tag(c))), h.key ? 14 : 24); if (q) return this.set(tag(q), q.ax, q.az, 0.25, { c: q });
    if (L.breaks.length) { q = near(L.breaks.filter(b => b.alive && ok(tag(b)) && (b.want ??= r.ch(0.45))), 4.5); if (q) { const P = reach(q.x, q.z); if (P && P.length < 9) return this.set(tag(q), q.x, q.z, 1.25, { b: q }); q.want = false; } }
    const key = items.find(i => i.kind === 'key'); if (key && (L.visited.has(L.key.i) || L.visited.size >= L.rooms.length - 1) && ok(tag(key))) return this.set(tag(key), key.x, key.z, 1.05, { item: key });
    const D = L.doors.find(d => d.lock), inExit = L.visited.has(L.exit.i);
    if (inExit) { // spend the gold first, then go down
      const list = L.shrine.peds.filter(p => Game.gold >= upCost(h.lv[p.what]) && ok('buy ' + p.what)); if (list.length) { let p = old && old.data && old.data.p; if (!p || !list.includes(p)) { const w = list.map(p => (p.what === 'heart' ? 1.2 : p.what === 'sword' ? 1.3 : 0.9) / (1 + h.lv[p.what] * 0.6) * (0.5 + r())); p = list[w.indexOf(Math.max(...w))]; } return this.set('buy ' + p.what, p.bx, p.bz, 0.3, { p }); }
      if (ok('stairs')) return this.set('stairs', L.stairs.x, L.stairs.z + 0.3, 0.05);
    }
    if (h.key && D && ok('unlock')) { const C = L.corr.find(c => c.B === L.exit), into = D.at === C.s ? -1 : 1, x = D.hor ? D.x + into * 1.0 : D.x, z = D.hor ? D.z : D.z + into * 1.0; return this.set('unlock', x, z, 0.3); }
    if (old && old.data && old.data.R) return;
    // the next room: the nearest one not seen yet
    let best = null, bl = 1e9; for (const R of L.rooms) { if (L.visited.has(R.i) || !ok('room ' + R.i) || R === L.exit && (D || L.visited.size < 1)) continue; const c = openCell(R); const P = c && reach(c[0], c[1]); if (!P) continue; const w = P.length * r.r(0.85, 1.2) - (R === L.exit ? 6 : 0); if (w < bl) { bl = w; best = [R, c]; } }
    if (best) return this.set('room ' + best[0].i, best[1][0], best[1][1], 0.6, { R: best[0] });
    // nothing left: any far corner will do until something changes
    for (let t = 0; t < 30; t++) { const R = r.pick(L.rooms), c = [r.i(R.x0, R.x1), r.i(R.z0, R.z1)]; if (!blockedCell(L.id(c[0], c[1])) && reach(c[0], c[1])) return this.set('wander ' + c, c[0], c[1], 0.6, { done: 1 }); }
  },
};
let tagN = 0; const tag = o => o.tag || (o.tag = (o.what || o.kind || 'chest') + ' #' + (++tagN));
function openCell(R) { let b = null, bd = 99; for (let z = R.z0 + 1; z < R.z1; z++) for (let x = R.x0 + 1; x < R.x1; x++) { const i = L.id(x, z); if (blockedCell(i) || L.trap[i]) continue; const d = Math.hypot(x - R.cx, z - R.cz); if (d < bd) { bd = d; b = [x, z]; } } return b; }
function inZone(Z, x, z, pad) { if (Z.type === 'c') return Math.hypot(x - Z.x, z - Z.z) < Z.r + pad; const dx = x - Z.x, dz = z - Z.z, f = dx * Math.sin(Z.a) + dz * Math.cos(Z.a), s = dx * Math.cos(Z.a) - dz * Math.sin(Z.a); return f > -0.6 && f < Z.len + pad && Math.abs(s) < Z.w + pad; }
