// ================================================================ the self-play: it only fills in the same controls a player has
// each wizard has one of these. the one in front leads the way, the other keeps close and fights on its own
const makeBot = n => ({
  n, reset() { this.r = RNG(Game.seed ^ 0x9e3779b9 ^ n * 7717); this.bad = new Map(); this.newLevel(); this.coin = 0; this.dogs = 0; },
  newLevel() { this.goal = null; this.path = null; this.pt = 0; this.progT = 0; this.nudge = 0; this.target = null; this.back = 0; this.kite = 0; this.hubPick = null; this.hubWait = 4.5; this.remain = 1e9; this.gt = 0; this.bad && this.bad.clear(); this.circ = 0; this.hold = 0; this.wait = 0; this.side = n ? 1 : -1; },
  progress() { this.progT = 0; },
  isBad(k) { const t = this.bad.get(k); return t && t > Game.t; },
  name() { const h = party[n]; return h.state === 'dead' || h.state === 'down' ? h.state : this.fighting ? 'fight ' + this.fighting : this.helping ? 'help' : L && L.hub ? (h === lead ? 'hub' : 'follow') : h !== lead ? 'follow' : this.goal ? this.goal.key : 'think'; },

  think(dt) {
    const I = { mx: 0, mz: 0, attack: false, dodge: false, potion: false }, h = hero, o = mate(h), front = h === lead; this.pt -= dt; this.gt -= dt; this.back -= dt; this.kite -= dt; this.nudge -= dt; this.fighting = ''; this.helping = false;
    if (!up(h) || h.state === 'stairs') return I;
    if (front) { const ri = L.room[cellOf(h.x, h.z)]; if (ri >= 0 && ri < 100 && !L.visited.has(ri)) { const R = L.rooms[ri]; if (h.x > R.x0 + 0.6 && h.x < R.x1 - 0.6 && h.z > R.z0 + 0.6 && h.z < R.z1 - 0.6) { L.visited.add(ri); this.progress(); } } }
    // watchdog: six seconds without progress, then a different goal
    this.progT += dt; if (!front && Game.mode === 'player' && dist(h, o) < 3) this.progT = 0; if (this.progT > 6) { this.progT = 0; this.dogs++; if (this.goal) this.bad.set(this.goal.key, Game.t + 10); if (this.target) this.bad.set(this.target, Game.t + 5); this.goal = null; this.path = null; this.target = null; this.nudge = 0.45; this.na = this.r.r(0, TAU); }
    if (this.nudge > 0) { I.mx = Math.sin(this.na); I.mz = Math.cos(this.na); return I; }
    if (this.avoid(I)) return I;
    const gap = dist(h, o), foes = mons.filter(m => !m.dead && m.awake && !(m.rise > 0.3) && !this.isBad(m) && dist(m, h) < 9.5), sees = (a, b) => clearLine(a.x, a.z, b.x, b.z, 0.08, false, false), close = foes.filter(m => dist(m, h) < 1.7 + m.r && !(m.frz > 0.3) && sees(h, m)).length, hurt = q => up(q) && q.hp <= Math.max(3, q.maxHp * 0.42), low = hurt(h) || hurt(o) && gap < 9;
    if (low && h.potions > 0 && h.state === 'move' && o.state !== 'drink' && (!close || h.hp <= 2 || this.r.ch(0.08))) { I.potion = true; return I; }
    // a fallen friend comes first, once nothing bites
    if (o.state === 'down' && Game.phase === 'play') { const risk = foes.filter(m => !(m.frz > 0) && (dist(m, o) < 2.8 && sees(o, m) || dist(m, h) < 2.4 && sees(h, m))).length; if (!risk || o.rev > 0.5) { this.helping = true; if (gap < 1.0 || this.walk(I, o.x, o.z, 1.0) === true) { I.mx = I.mz = 0; this.progress(); } return I; } }
    if (!front && gap > 9.5) { this.follow(I, o, gap); return I; }
    if (foes.length && this.fight(I, dt, foes, o)) return I;
    this.target = null;
    if (L.hub) {
      if (!front) { this.follow(I, o, gap); return I; }
      if ((this.hubWait -= dt) > 0) { this.progress(); return I; }
      if (!this.hubPick) this.hubPick = L.portals[Game.runs % L.portals.length];
      const S = this.hubPick;
      if (Math.abs(h.x - S.x) < 0.45 && h.z < S.z + 0.45) { I.mx = clamp((S.x - h.x) * 2, -0.4, 0.4); I.mz = -1; return I; }
      this.walk(I, S.x, S.z + 0.25, 0.05); return I;
    }
    if (gap < 4) this.hold = 0; if (front && Game.mode === 'attract' && gap > 7 && up(o) && this.hold < 4) { this.hold += dt; this.progress(); return I; } // wait for the other one, but not for ever
    if (front) this.quest(I, dt); else this.follow(I, o, gap); return I;
  },
  // stay a step behind and to the side; make room when the other one comes this way
  follow(I, o, gap) {
    const h = hero, toMe = Math.atan2(h.x - o.x, h.z - o.z), ov = Math.hypot(o.vx, o.vz), iv = o.I ? Math.hypot(o.I.mx, o.I.mz) : 0, going = iv > 0.2 ? Math.atan2(o.I.mx, o.I.mz) : Math.atan2(o.vx, o.vz), g = bots[o.id].goal;
    // never stand on the spot the other one is heading for
    if (g && Game.mode === 'attract' && Math.hypot(g.x - h.x, g.z - h.z) < 1.0 && gap < 4) { const a = this.escape([], Math.atan2(h.x - g.x, h.z - g.z)); I.mx = Math.sin(a); I.mz = Math.cos(a); return; }
    if (gap < 1.15 && (ov > 0.8 || iv > 0.2) && Math.abs(angDiff(going, toMe)) < 1.1) { let best = null; for (const s of [this.side, -this.side]) { const a = going + s * 1.45; if (clearLine(h.x, h.z, h.x + Math.sin(a) * 0.8, h.z + Math.cos(a) * 0.8, 0.29, true, true)) { best = a; this.side = s; break; } } if (best === null) best = going; I.mx = Math.sin(best); I.mz = Math.cos(best); this.progress(); return; }
    if (gap < 1.9 || gap < 2.6 && ov < 0.6) { this.progress(); this.path = null; this.remain = 1e9; return; }
    if (Math.abs(gap - (this.gap || 0)) > 0.7) { this.gap = gap; this.progress(); }
    const bx = o.x - Math.sin(o.a) * 1.5 + Math.cos(o.a) * 0.6 * this.side, bz = o.z - Math.cos(o.a) * 1.5 - Math.sin(o.a) * 0.6 * this.side; if (gap < 5 && !blockedCell(cellOf(bx, bz)) && clearLine(h.x, h.z, bx, bz, 0.31, true, true)) this.dir(I, bx, bz); else if (this.walk(I, o.x, o.z, 1.5) === null) this.path = null;
  },

  // the best direction to get away: open room space, far from every foe, no traps, stay roughly with partner
  escape(foes, bias = null) {
    const h = hero, o = mate(h), og = up(o) ? dist(h, o) : 0; let best = 0, bs = -1e9;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU, sx = Math.sin(a), cz = Math.cos(a); let len = 0;
      while (len < 3.6 && clearLine(h.x, h.z, h.x + sx * (len + 0.45), h.z + cz * (len + 0.45), 0.31, true, false)) len += 0.45;
      let s = Math.min(len, 3.6) * 1.15; const x = h.x + sx * Math.min(len, 2.7), z = h.z + cz * Math.min(len, 2.7);
      for (const m of foes) s += Math.min(4.5, Math.hypot(x - m.x, z - m.z) - m.r) * 0.95;
      for (const m of mons) if (m.zone && inZone(m.zone, x, z, 0.2)) s -= 6;
      if (og > 5.5) s -= Math.hypot(x - o.x, z - o.z) * 0.22;
      if (bias !== null) s -= Math.abs(angDiff(a, bias)) * 0.8;
      s += this.r() * 0.25; if (s > bs) { bs = s; best = a; }
    } return best;
  },
  // read the wind-ups: step out, roll through, or strike first
  avoid(I) {
    const h = hero, pk = 'p' + this.n, can = h.state === 'move' || h.state === 'attack' && h.t > ATK[h.combo].end;
    for (const m of mons) if (!m.dead && m.zone && inZone(m.zone, h.x, h.z, 0.35) && clearLine(h.x, h.z, m.x, m.z, 0.05, false, false)) {
      const Z = m.zone; if (m[pk] === undefined || Z.k < 0.08) m[pk] = this.r() < 0.84 ? 'dodge' : 'miss'; if (Z.k < 0.2 || m[pk] === 'miss') continue;
      let a; if (Z.type === 'c') { a = Math.atan2(h.x - Z.x, h.z - Z.z); } else { const s = Math.sign((h.x - Z.x) * Math.cos(Z.a) - (h.z - Z.z) * Math.sin(Z.a)) || 1; a = Z.a + s * R90; } a = this.escape([m], a); I.mx = Math.sin(a); I.mz = Math.cos(a); if (Z.left < 0.32 && h.rollCd <= 0 && can) I.dodge = true; this.fighting = m.kind; return true;
    }
    for (const b of ebolts) {
      const dx = h.x - b.x, dz = h.z - b.z, sp = Math.hypot(b.vx, b.vz) || 1, nx = b.vx / sp, nz = b.vz / sp, f = dx * nx + dz * nz, side = dx * nz - dz * nx;
      if (f > -0.2 && f < 2.8 && Math.abs(side) < h.r + b.r + 0.45) {
        const s = Math.sign(side) || this.side, a = this.escape([], Math.atan2(nz * s, -nx * s));
        I.mx = Math.sin(a); I.mz = Math.cos(a); if (f < 1.5 && can && h.rollCd <= 0) I.dodge = true; this.fighting = 'hex'; return true;
      }
    }
    for (const m of mons) {
      if (m.dead || !m.awake || m.frz > 0 || !clearLine(h.x, h.z, m.x, m.z, 0.08, false, false)) continue; const d = dist(m, h);
      if ((m.kind === 'skel' || m.kind === 'goblin' || m.kind === 'orc') && m.state === 'wind' && d < (m.kind === 'orc' ? 2.4 : 2.1) && m.tgt === h) { if (m.t < 0.05 || !m[pk]) m[pk] = this.r() < 0.8 ? 'dodge' : 'miss'; const left = m.windT - m.t; if (m[pk] === 'dodge' && left < 0.2 && can && h.rollCd <= 0) { const a = this.escape([m], Math.atan2(h.x - m.x, h.z - m.z)); I.mx = Math.sin(a); I.mz = Math.cos(a); I.dodge = true; m[pk] = 'miss'; return true; } }
      else if (((m.kind === 'rat' || m.kind === 'snake') && m.state === 'dart' || m.kind === 'bat' && m.state === 'swoop') && !m.hitDone && d < 2.1 && m.tgt === h) { if (m.t < 0.05 || !m[pk]) m[pk] = this.r() < 0.5 ? 'dodge' : 'miss'; if (m[pk] === 'dodge' && can && h.rollCd <= 0) { const a = this.escape([m], m.a + this.side * 1.4); I.mx = Math.sin(a); I.mz = Math.cos(a); I.dodge = true; m[pk] = 'miss'; return true; } }
      else if (m.boss && m.state === 'charge' && d < 3 && can && h.rollCd <= 0) { const a = this.escape([m], m.a + this.side * R90); I.mx = Math.sin(a); I.mz = Math.cos(a); I.dodge = true; return true; }
    }
    return false;
  },
  // tiny directional nudge (just above 0.2 for aimAt) so firing never walks forward into melee
  aim(I, m) { const d = dist(m, hero) || 1; I.mx = (m.x - hero.x) / d * 0.24; I.mz = (m.z - hero.z) / d * 0.24; },
  // keep a spell's distance, cast from range, backpedal and kite away whenever enemies close in. fire goes for what ice has frozen
  fight(I, dt, foes, o) {
    const h = hero, fire = h.kind === 'fire'; let best = null, bs = 1e9;
    for (const m of foes) { const d = dist(m, h), see = clearLine(h.x, h.z, m.x, m.z, 0.12, false, false); if (!see && d > 6.5) continue; let s = d + (see ? 0 : 6) - (m === this.target ? 0.9 : 0) + (m.guard && m.tgt === h ? 0.9 : 0) + (m.boss ? 0.5 : 0) - (m.tgt === o && dist(m, o) < 2.2 ? 0.8 : 0) - (see && (m.kind === 'mage' || m.kind === 'ghost' || m.kind === 'demon') ? 0.7 : 0) - (!fire && (m.kind === 'golem' || m.kind === 'gargoyle' || m.kind === 'demon') && !(m.frz > 0) ? 0.9 : 0); if (m.frz > 0.25) s += fire ? -4 : 3.5; if (s < bs) { bs = s; best = m; } }
    if (!best) return false; const m = this.target = best, d = dist(m, h) - m.r, see = clearLine(h.x, h.z, m.x, m.z, 0.12, false, false); this.fighting = m.kind;
    const safeOf = q => (q.boss ? 4.4 : q.kind === 'golem' || q.kind === 'orc' || q.kind === 'demon' ? 4.0 : q.kind === 'mage' || q.kind === 'ghost' ? 2.8 : 3.4) + q.r;
    const visFoes = foes.filter(q => clearLine(h.x, h.z, q.x, q.z, 0.08, false, false));
    const near = visFoes.filter(q => !(q.frz > 0.3) && dist(q, h) < safeOf(q));
    const danger = visFoes.filter(q => !(q.frz > 0.3) && dist(q, h) < 2.1 + q.r);
    const keep = m.boss ? 5.2 : m.kind === 'golem' || m.kind === 'orc' || m.kind === 'demon' ? 4.8 : 4.5;
    if (h.state === 'attack') {
      const A = ATK[h.combo];
      if (danger.length && h.t > A.end && h.rollCd <= 0) { const a = this.escape(visFoes); I.mx = Math.sin(a); I.mz = Math.cos(a); I.dodge = true; this.back = 0.45; this.ba = a; return true; }
      if (see && d < RANGE && h.t > A.hit && h.t >= A.end - 0.04) {
        if (danger.length && h.combo !== 1) { this.back = this.r.r(0.45, 0.72); this.ba = this.escape(visFoes); I.mx = Math.sin(this.ba); I.mz = Math.cos(this.ba); return true; }
        this.aim(I, m); I.attack = true; return true;
      }
      // while casting, backpedal away from close enemies instead of walking forward into them
      if (near.length) { const a = this.escape(near); I.mx = Math.sin(a); I.mz = Math.cos(a); }
      return true;
    }
    if (danger.length && h.rollCd <= 0) { const a = this.escape(visFoes); I.mx = Math.sin(a); I.mz = Math.cos(a); I.dodge = true; this.back = 0.42; this.ba = a; this.kite = 0.9; return true; }
    if (this.back > 0) {
      if (!danger.length && !near.length && (!see || d < RANGE - 0.5)) { this.back = 0; if (see) { this.aim(I, m); I.attack = true; return true; } }
      else {
        const a = this.ba; if (!clearLine(h.x, h.z, h.x + Math.sin(a) * 0.55, h.z + Math.cos(a) * 0.55, 0.29, true, false)) this.ba = this.escape(visFoes);
        I.mx = Math.sin(this.ba); I.mz = Math.cos(this.ba); return true;
      }
    }
    if (danger.length) { this.back = this.r.r(0.42, 0.68); this.ba = this.escape(visFoes); this.kite = 0.85; I.mx = Math.sin(this.ba); I.mz = Math.cos(this.ba); return true; }
    if (near.length && this.kite <= 0) { this.back = this.r.r(0.4, 0.65); this.ba = this.escape(visFoes); this.kite = 1.15; I.mx = Math.sin(this.ba); I.mz = Math.cos(this.ba); return true; }
    if (see && d < RANGE - 0.35 && !(m.air > 1.2)) {
      if (this.r.ch(0.015)) { this.back = this.r.r(0.25, 0.45); const a = Math.atan2(m.x - h.x, m.z - h.z) + this.side * R90; this.side *= -1; this.ba = a; }
      this.aim(I, m); I.attack = true; return true;
    }
    const w = this.walk(I, m.x, m.z, see ? m.r + keep : 0.8); if (w === null) { this.bad.set(m, Game.t + 3); return false; } return true;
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
    const g = this.goal; if (!g) return; if (g.key === 'stairs' && up(mate(h)) && dist(mate(h), h) > 3.6 && Math.hypot(h.x - g.x, h.z - g.z) < 1.6 && (this.wait += dt) < 6) { this.progress(); return; } // go down together
    if (g.key === 'stairs' && Math.abs(h.x - g.x) < 0.45 && h.z < g.z + 0.4) { I.mx = clamp((g.x - h.x) * 2, -0.4, 0.4); I.mz = -1; return; } // straight down the steps
    const at = this.walk(I, g.x, g.z, g.stop);
    if (at === null) { this.bad.set(g.key, Game.t + 8); this.goal = null; return; }
    if (at && g.data && g.data.b) { const b = g.data.b; if (h.state === 'move' || h.state === 'attack') { this.dir(I, b.x, b.z); hero.a += angDiff(hero.a, Math.atan2(b.x - h.x, b.z - h.z)) * 0.3; I.mx *= 0.25; I.mz *= 0.25; I.attack = h.state === 'move'; } }
    else if (at && g.data && g.data.done) { this.goal = null; }
  },
  valid(g) { const D = g.data || {}; return !this.isBad(g.key) && !(D.item && D.item.gone) && !(D.c && D.c.opened) && !(D.b && !D.b.alive) && !(D.m && (D.m.dead || D.m.awake)) && !(D.R && L.visited.has(D.R.i)) && !(D.p && Game.gold < upCost(hero.lv[D.p.what])); },
  choose() {
    const h = hero, r = this.r, ok = k => !this.isBad(k), near = (l, max) => { let b = null, bd = max; for (const q of l) { const d = dist(q, h) + (clearLine(h.x, h.z, q.x, q.z, 0, false, true) ? 0 : 4); if (d < bd) { bd = d; b = q; } } return b; };
    const old = this.goal && this.valid(this.goal) ? this.goal : null, reach = (x, z) => findPath(h.x, h.z, x, z, true), here = L.room[cellOf(h.x, h.z)];
    let q = near(items.filter(i => (i.kind === 'key' || i.kind === 'potion' && h.potions < 3) && ok(tag(i))), 11); if (q) return this.set(tag(q), q.x, q.z, q.still ? 1.05 : 0.2, { item: q });
    q = near(items.filter(i => i.kind === 'coin' && i.t > 1 && ok(tag(i))), 6); if (q) return this.set(tag(q), q.x, q.z, 0.3, { item: q });
    if (old && old.data && (old.data.m || old.data.c || old.data.b)) return;
    q = near(mons.filter(m => !m.dead && !m.awake && (m.room === here || dist(m, h) < 6) && ok(tag(m))), 14); if (q) return this.set(tag(q), q.x, q.z, 1.2, { m: q });
    q = near(L.chests.filter(c => !c.opened && (c.room === here || L.visited.has(c.room)) && ok(tag(c))), h.key ? 14 : 24); if (q) return this.set(tag(q), q.ax, q.az, 0.25, { c: q });
    if (L.breaks.length) { q = near(L.breaks.filter(b => b.alive && ok(tag(b)) && (b.want ??= r.ch(0.45))), 4.5); if (q) { const P = reach(q.x, q.z); if (P && P.length < 9) return this.set(tag(q), q.x, q.z, 1.9, { b: q }); q.want = false; } }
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
});
const bots = [makeBot(0), makeBot(1)];
const Bot = { progress() { bots.forEach(b => b.progress()); }, coin: 0, newLevel() { bots.forEach(b => b.newLevel()); }, name: () => bots[lead.id].name() };
let tagN = 0; const tag = o => o.tag || (o.tag = (o.what || o.kind || 'chest') + ' #' + (++tagN));
function openCell(R) { let b = null, bd = 99; for (let z = R.z0 + 1; z < R.z1; z++) for (let x = R.x0 + 1; x < R.x1; x++) { const i = L.id(x, z); if (blockedCell(i) || L.trap[i]) continue; const d = Math.hypot(x - R.cx, z - R.cz); if (d < bd) { bd = d; b = [x, z]; } } return b; }
function inZone(Z, x, z, pad) { if (Z.type === 'c') return Math.hypot(x - Z.x, z - Z.z) < Z.r + pad; const dx = x - Z.x, dz = z - Z.z, f = dx * Math.sin(Z.a) + dz * Math.cos(Z.a), s = dx * Math.cos(Z.a) - dz * Math.sin(Z.a); return f > -0.6 && f < Z.len + pad && Math.abs(s) < Z.w + pad; }
