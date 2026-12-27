// ================================================================ monsters
const MK = {
  rat: { def: ratDef, r: 0.27, hp: 1, glow: [1.5, 0.14, 0.05], rim: 0.7, dmg: 1 }, skel: { def: skDef, r: 0.3, hp: 3.4, glow: [0.35, 1.0, 1.35], rim: 0.45, dmg: 2 }, slime: { def: slDef, r: 0.42, hp: 2.2, glow: [0.75, 1.5, 0.55], rim: 1.0, dmg: 1 },
  bat: { def: batDef, r: 0.3, hp: 1.5, glow: [1.7, 0.5, 0.18], rim: 0.85, dmg: 1, fly: 1 }, mage: { def: mageDef, r: 0.32, hp: 2.5, glow: [1.2, 0.42, 2.1], rim: 0.78, dmg: 2 }, golem: { def: golemDef, r: 0.48, hp: 5.2, glow: [1.9, 0.78, 0.16], rim: 0.58, dmg: 2, scale: 1.18 },
  goblin: { def: goblinDef, r: 0.27, hp: 2.0, glow: [1.5, 1.0, 0.15], rim: 0.65, dmg: 1, scale: 0.90 }, orc: { def: orcDef, r: 0.42, hp: 4.4, glow: [1.6, 0.45, 0.12], rim: 0.55, dmg: 2, scale: 1.16 },
  gargoyle: { def: gargoyleDef, r: 0.36, hp: 3.6, glow: [1.6, 0.85, 0.2], rim: 0.68, dmg: 2, fly: 1, scale: 1.06 }, snake: { def: snakeDef, r: 0.28, hp: 1.9, glow: [1.5, 0.3, 0.12], rim: 0.72, dmg: 1, scale: 1.08 },
  ghost: { def: ghostDef, r: 0.30, hp: 2.4, glow: [0.35, 1.55, 2.1], rim: 0.92, dmg: 2, fly: 1, scale: 1.04 }, demon: { def: demonDef, r: 0.40, hp: 4.6, glow: [2.2, 0.55, 0.12], rim: 0.72, dmg: 2, scale: 1.18 },
  warden: { def: wardenDef, r: 0.72, hp: 24, glow: [1.6, 0.35, 0.1], rim: 0.6, dmg: 3, boss: 1, scale: 1.95 }, ooze: { def: oozeDef, r: 0.95, hp: 25, glow: [1.2, 1.4, 0.3], rim: 1.0, dmg: 3, boss: 1, scale: 2.5 }, lich: { def: lichDef, r: 0.72, hp: 23, glow: [1.15, 0.42, 2.2], rim: 0.85, dmg: 3, boss: 1, scale: 1.85 },
};
const BOSS_NAME = { warden: 'THE WARDEN', ooze: 'OOZE LORD', lich: 'LICH LORD' };
function spawn(kind, x, z, room, size = 1) {
  const K = MK[kind], d = Game.depth, rig = makeRig(K.def, dynMat({ rim: K.rim, glow: K.glow })); scene.add(rig.mesh);
  const s = (K.scale || 1) * size * (K.boss ? 1 : fx.r(0.94, 1.08)), hpK = K.boss ? 1.7 + (d - 3) * 0.24 : 1.6 + (d - 1) * 0.6;
  const a0 = rnd.r(0, TAU), air0 = kind === 'bat' ? 0.78 : kind === 'gargoyle' ? 0.68 : kind === 'ghost' ? 0.46 : 0;
  const m = { kind, x, z, y: 0, px: x, pz: z, py: air0, pa: a0, vx: 0, vz: 0, kx: 0, kz: 0, a: a0, r: K.r * (kind === 'slime' ? 0.4 + 0.6 * size : 1), size, scale: s, hp: K.hp * hpK * (kind === 'slime' ? (size > 0.75 ? 1 : 0.42) : 1), state: 'idle', t: rnd.r(0, 2), cd: rnd.r(0.2, 1), ph: rnd.r(0, 6), room, awake: false, flash: 0, rig, boss: !!K.boss, dmg: K.dmg + (K.boss ? Math.floor(d / 4) : Math.floor(d / 2)), side: rnd.ch(0.5) ? 1 : -1, path: null, pathT: 0, rise: 0, blockT: 0, amt: 0, spd: 0, air: air0, sq: 0, wx: x, wz: z, guard: false, phase: 0 };
  m.maxHp = m.hp; rig.mesh.scale.setScalar(s); rig.mesh.boundingSphere.radius = 2.6; settle(m); mons.push(m); return m;
}
// never start inside a crate or a wall: move to the nearest open cell first
function settle(m) { if (blockedCell(cellOf(m.x, m.z))) { const cx = Math.round(m.x), cz = Math.round(m.z); let b = null, bd = 99; for (let dz = -3; dz < 4; dz++) for (let dx = -3; dx < 4; dx++) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= GW || z >= GH || blockedCell(z * GW + x)) continue; const d = Math.hypot(x - m.x, z - m.z); if (d < bd) { bd = d; b = [x, z]; } } if (b) { m.x = b[0]; m.z = b[1]; } } collide(m); }
const heroIn = (m, reach, half) => { const dx = hero.x - m.x, dz = hero.z - m.z, d = Math.hypot(dx, dz); return d < reach + hero.r && (Math.abs(angDiff(m.a, Math.atan2(dx, dz))) < half || d < m.r + 0.2); };
const slow = d => 1; 
function chase(m, dt, sp, keep = 0) { // straight if the way is free, else along a path
  const dx = hero.x - m.x, dz = hero.z - m.z, d = Math.hypot(dx, dz) || 1; let tx = hero.x, tz = hero.z; m.pathT -= dt;
  if (!clearLine(m.x, m.z, hero.x, hero.z, m.r * 0.9, false)) { if (m.pathT <= 0) { m.path = findPath(m.x, m.z, hero.x, hero.z, false); m.pathT = 0.5 + fx() * 0.3; m.pi = 0; } if (!m.path || m.path.length < 2) return go(m, dt, 0, 0, sp); const P = m.path; while (m.pi < P.length - 1 && (Math.hypot(P[m.pi][0] - m.x, P[m.pi][1] - m.z) < 0.35 || clearLine(m.x, m.z, P[m.pi + 1][0], P[m.pi + 1][1], m.r * 0.9, false))) m.pi++; tx = P[m.pi][0]; tz = P[m.pi][1]; }
  else if (keep && d < keep) return go(m, dt, -dx / d, -dz / d, sp * 0.6, true);
  const ax = tx - m.x, az = tz - m.z, l = Math.hypot(ax, az) || 1; go(m, dt, ax / l, az / l, sp);
}
function go(m, dt, nx, nz, sp, face) { m.vx = damp(m.vx, nx * sp, 9, dt); m.vz = damp(m.vz, nz * sp, 9, dt); if ((nx || nz) && !face) turn(m, Math.atan2(nx, nz), dt, 9); }
const turn = (m, a, dt, k) => { m.a += angDiff(m.a, a) * Math.min(1, dt * k); };
const toHero = m => Math.atan2(hero.x - m.x, hero.z - m.z);

const AI = {
  skel(m, dt, d) {
    const K = 1 + Game.depth * 0.025;
    switch (m.state) {
      case 'chase': { m.guard = d < 3.4 && m.cd > 0.1; const near = d < 1.5; if (near) { go(m, dt, 0, 0, 0); turn(m, toHero(m), dt, 7); } else if (m.guard && d < 2.6 && m.cd > 0.5) { const a = toHero(m); go(m, dt, Math.sin(a + 1.3 * m.side), Math.cos(a + 1.3 * m.side), 1.2, true); turn(m, a, dt, 7); } else chase(m, dt, (m.guard ? 1.7 : 2.15) * K);
        if (d < 1.62 && m.cd <= 0) { m.state = 'wind'; m.t = 0; m.guard = false; m.windT = Math.max(0.46, 0.68 - Game.depth * 0.012); snd('windup', 0.8, m); } break; }
      case 'wind': go(m, dt, 0, 0, 0); if (m.t < m.windT * 0.7) turn(m, toHero(m), dt, 6); if (m.t > m.windT) { m.state = 'strike'; m.t = 0; m.hitDone = false; const a = m.a; m.vx = Math.sin(a) * 3; m.vz = Math.cos(a) * 3; snd('swing', 0.7, m); slash(m.x, m.z, m.a, 1.65, 1.15, 0.3, 1, 0.18, [0.55, 0.75, 0.9]); } break;
      case 'strike': go(m, dt, 0, 0, 0); if (m.t > 0.03 && !m.hitDone && heroIn(m, 1.5, 1.1)) { m.hitDone = true; hurtHero(m.dmg, m.x, m.z); } if (m.t > 0.17) { m.state = 'recover'; m.t = 0; } break;
      case 'recover': go(m, dt, 0, 0, 0); if (m.t > 0.7) { m.state = 'chase'; m.cd = rnd.r(0.4, 1.3) / K; m.side = rnd.ch(0.5) ? 1 : -1; } break;
    }
  },
  rat(m, dt, d) {
    const K = 1 + Game.depth * 0.02;
    switch (m.state) {
      case 'chase': { const los = clearLine(m.x, m.z, hero.x, hero.z, 0.2, false); if (d > 4 || !los) { chase(m, dt, 4.0 * K); break; } // circle, then dart in
        const a = Math.atan2(m.x - hero.x, m.z - hero.z) + m.side * 0.7, tx = hero.x + Math.sin(a) * 2.5 - m.x, tz = hero.z + Math.cos(a) * 2.5 - m.z, l = Math.hypot(tx, tz) || 1; go(m, dt, tx / l, tz / l, 3.3 * K); if (m.stuck > 0.25) { m.side *= -1; m.stuck = 0; }
        if (m.cd <= 0 && mons.filter(o => o.kind === 'rat' && o.state === 'dart').length < 2 + (Game.depth > 2)) { m.state = 'crouch'; m.t = 0; } break; }
      case 'crouch': go(m, dt, 0, 0, 0); turn(m, toHero(m), dt, 14); if (m.t > 0.26) { m.state = 'dart'; m.t = 0; m.hitDone = false; const a = toHero(m); m.a = a; m.dx = Math.sin(a); m.dz = Math.cos(a); snd('squeal', 0.6, m); } break;
      case 'dart': m.vx = m.dx * 7.4 * K; m.vz = m.dz * 7.4 * K; if (!m.hitDone && d < m.r + hero.r + 0.2) { m.hitDone = true; if (hurtHero(m.dmg, m.x, m.z, 3)) snd('squeal', 0.7, m); m.t = Math.max(m.t, 0.4); } if (m.t > 0.5) { m.state = 'flee'; m.t = 0; m.fleeT = rnd.r(0.45, 0.8); m.cd = rnd.r(0.7, 1.7); } break;
      case 'flee': flee(m, dt, 4.6 * K); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  bat(m, dt, d) {
    const K = 1 + Game.depth * 0.02;
    switch (m.state) {
      case 'chase': { m.air = damp(m.air, 0.78, 7, dt); const los = clearLine(m.x, m.z, hero.x, hero.z, 0.2, false); if (d > 4.4 || !los) { chase(m, dt, 3.8 * K); break; }
        const a = Math.atan2(m.x - hero.x, m.z - hero.z) + m.side * 0.85, tx = hero.x + Math.sin(a) * 3.0 - m.x, tz = hero.z + Math.cos(a) * 3.0 - m.z, l = Math.hypot(tx, tz) || 1; go(m, dt, tx / l, tz / l, 3.2 * K); if (m.stuck > 0.25) { m.side *= -1; m.stuck = 0; }
        if (m.cd <= 0 && mons.filter(o => o.kind === 'bat' && o.state === 'swoop').length < 2 + (Game.depth > 3)) { m.state = 'crouch'; m.t = 0; snd('bat', 0.6, m); } break; }
      case 'crouch': go(m, dt, 0, 0, 0); m.air = damp(m.air, 0.96, 8, dt); turn(m, toHero(m), dt, 12); if (m.t > 0.32) { m.state = 'swoop'; m.t = 0; m.hitDone = false; const a = toHero(m); m.a = a; m.dx = Math.sin(a); m.dz = Math.cos(a); snd('bat', 0.8, m); } break;
      case 'swoop': m.air = damp(m.air, 0.26, 12, dt); m.vx = m.dx * 7.0 * K; m.vz = m.dz * 7.0 * K; if (!m.hitDone && d < m.r + hero.r + 0.22) { m.hitDone = true; if (hurtHero(m.dmg, m.x, m.z, 3.5)) snd('bat', 0.75, m); m.t = Math.max(m.t, 0.38); } if (m.t > 0.48) { m.state = 'flee'; m.t = 0; m.fleeT = rnd.r(0.55, 0.95); m.cd = rnd.r(0.9, 1.8); } break;
      case 'flee': m.air = damp(m.air, 0.86, 7, dt); flee(m, dt, 4.2 * K); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  slime(m, dt, d) {
    const rest = m.size > 0.75 ? 0.62 : 0.42;
    switch (m.state) {
      case 'chase': go(m, dt, 0, 0, 0); m.sq = Math.sin(clamp(m.t / rest, 0, 1) * Math.PI * 0.5) * (m.t > rest * 0.55 ? 1 : 0.3); turn(m, toHero(m), dt, 5); if (m.t > rest) { m.state = 'hop'; m.t = 0; m.hitDone = false; let a = toHero(m); if (!clearLine(m.x, m.z, hero.x, hero.z, m.r * 0.8, false)) { const P = findPath(m.x, m.z, hero.x, hero.z, false); if (P && P.length > 1) a = Math.atan2(P[1][0] - m.x, P[1][1] - m.z); } m.a = a; m.dx = Math.sin(a); m.dz = Math.cos(a); m.leap = clamp(d * 1.05, 0.9, 1.9) / 0.44; snd('hop', 0.7, m); } break;
      case 'hop': { const k = m.t / 0.44; m.air = Math.sin(clamp(k, 0, 1) * Math.PI) * 0.75; m.vx = m.dx * m.leap; m.vz = m.dz * m.leap; if (k > 0.45 && !m.hitDone && d < m.r + hero.r + 0.1) { m.hitDone = true; hurtHero(m.dmg, m.x, m.z, 4); } if (k >= 1) { m.air = 0; m.state = 'chase'; m.t = 0; m.sq = 1; snd('slime', 0.25, m); burst(PK.drop, 4, m.x, 0.1, m.z, 1.2, 1, 0.4, 0.07, GOO); } break; }
      case 'flee': m.air = Math.abs(Math.sin(m.t * 9)) * 0.3; flee(m, dt, 2.3); if (m.t > m.fleeT) { m.state = 'chase'; m.t = 0; m.air = 0; m.scared = 0; } break;
    }
  },
  mage(m, dt, d) {
    const K = 1 + Game.depth * 0.02;
    switch (m.state) {
      case 'chase': { const los = clearLine(m.x, m.z, hero.x, hero.z, 0.16, false); if (!los || d > 6.0 || d < 3.4) { chase(m, dt, 2.0 * K, 3.6); turn(m, toHero(m), dt, 7); } else { const a = toHero(m); go(m, dt, Math.sin(a + 1.4 * m.side), Math.cos(a + 1.4 * m.side), 1.35 * K, true); turn(m, a, dt, 8); if (m.stuck > 0.25) { m.side *= -1; m.stuck = 0; } }
        if (los && d < 6.8 && m.cd <= 0) { m.state = 'cast'; m.t = 0; m.castT = Math.max(0.55, 0.78 - Game.depth * 0.012); snd('windup', 0.65, m); } break; }
      case 'cast': go(m, dt, 0, 0, 0); if (m.t < m.castT * 0.75) turn(m, toHero(m), dt, 8); if (m.t > m.castT) { castEnemyBolt(m, m.a, 6.0 * K, m.dmg, false); snd('hex', 0.85, m); m.state = 'recover'; m.t = 0; } break;
      case 'recover': go(m, dt, 0, 0, 0); if (m.t > 0.65) { m.state = 'chase'; m.cd = rnd.r(1.15, 1.95) / K; m.side = rnd.ch(0.5) ? 1 : -1; } break;
      case 'flee': flee(m, dt, 2.4 * K); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  golem(m, dt, d) {
    const K = 1 + Game.depth * 0.018;
    switch (m.state) {
      case 'chase': if (d > m.r + 1.15) chase(m, dt, 1.42 * K); else { go(m, dt, 0, 0, 0); turn(m, toHero(m), dt, 5); }
        if (d < 2.25 && m.cd <= 0) { m.state = 'w_pound'; m.t = 0; m.poundT = Math.max(0.72, 0.96 - Game.depth * 0.012); snd('windup', 0.85, m); } break;
      case 'w_pound': { go(m, dt, 0, 0, 0); const T = m.poundT; if (m.t < T * 0.55) turn(m, toHero(m), dt, 5); m.zone = { type: 'c', x: m.x + Math.sin(m.a) * 1.15, z: m.z + Math.cos(m.a) * 1.15, r: 1.4, k: m.t / T, left: T - m.t };
        if (m.t > T) { const Z = m.zone; shake(0.18); snd('slam', 0.68, m); rings.push({ x: Z.x, z: Z.z, r: Z.r, t: 0, col: 0 }); burst(PK.puff, 18, Z.x, 0.1, Z.z, 2.6, 0.7, 0.65, 0.11, DUST); burst(PK.chip, 12, Z.x, 0.1, Z.z, 1.8, 3.2, 0.7, 0.08, CHIP); for (const h of party) if (Math.hypot(h.x - Z.x, h.z - Z.z) < Z.r + h.r * 0.45) as(h, () => hurtHero(m.dmg, Z.x, Z.z, 6)); m.zone = null; m.state = 'recover'; m.t = 0; } break; }
      case 'recover': go(m, dt, 0, 0, 0); if (m.t > 0.95) { m.state = 'chase'; m.cd = rnd.r(0.7, 1.35) / K; } break;
      case 'flee': flee(m, dt, 1.5); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  goblin(m, dt, d) {
    const K = 1 + Game.depth * 0.022;
    switch (m.state) {
      case 'chase': { const los = clearLine(m.x, m.z, hero.x, hero.z, 0.2, false); if (d > 3.6 || !los) chase(m, dt, 3.35 * K); else { const a = Math.atan2(m.x - hero.x, m.z - hero.z) + m.side * 0.9, tx = hero.x + Math.sin(a) * 1.7 - m.x, tz = hero.z + Math.cos(a) * 1.7 - m.z, l = Math.hypot(tx, tz) || 1; go(m, dt, tx / l, tz / l, 3.0 * K); if (m.stuck > 0.22) { m.side *= -1; m.stuck = 0; } }
        if (d < 1.85 && m.cd <= 0) { m.state = 'wind'; m.t = 0; m.windT = Math.max(0.32, 0.42 - Game.depth * 0.008); snd('squeal', 0.55, m); } break; }
      case 'wind': go(m, dt, 0, 0, 0); if (m.t < m.windT * 0.75) turn(m, toHero(m), dt, 10); if (m.t > m.windT) { m.state = 'strike'; m.t = 0; m.hitDone = false; m.vx = Math.sin(m.a) * 5.2; m.vz = Math.cos(m.a) * 5.2; snd('swing', 0.75, m); slash(m.x, m.z, m.a, 1.4, 1.05, 0.25, 1, 0.15, [0.95, 0.92, 0.45]); } break;
      case 'strike': go(m, dt, 0, 0, 0); if (m.t > 0.02 && !m.hitDone && heroIn(m, 1.45, 1.05)) { m.hitDone = true; hurtHero(m.dmg, m.x, m.z, 4); } if (m.t > 0.16) { m.state = 'flee'; m.t = 0; m.fleeT = rnd.r(0.35, 0.65); m.cd = rnd.r(0.55, 1.15) / K; m.side = rnd.ch(0.5) ? 1 : -1; } break;
      case 'flee': flee(m, dt, 3.6 * K); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  orc(m, dt, d) {
    const K = 1 + Game.depth * 0.02;
    switch (m.state) {
      case 'chase': if (d > 1.75) chase(m, dt, 2.0 * K); else { go(m, dt, 0, 0, 0); turn(m, toHero(m), dt, 7); }
        if (d < 2.05 && m.cd <= 0) { m.state = 'wind'; m.t = 0; m.windT = Math.max(0.50, 0.68 - Game.depth * 0.01); snd('windup', 0.9, m); } break;
      case 'wind': go(m, dt, 0, 0, 0); if (m.t < m.windT * 0.65) turn(m, toHero(m), dt, 6); if (m.t > m.windT) { m.state = 'strike'; m.t = 0; m.hitDone = false; m.vx = Math.sin(m.a) * 4.4; m.vz = Math.cos(m.a) * 4.4; snd('swing', 0.95, m); slash(m.x, m.z, m.a, 1.95, 1.4, 0.2, 1, 0.22, [1.45, 0.72, 0.28]); } break;
      case 'strike': go(m, dt, 0, 0, 0); if (m.t > 0.03 && !m.hitDone && heroIn(m, 1.9, 1.35)) { m.hitDone = true; hurtHero(m.dmg, m.x, m.z, 7); } if (m.t > 0.2) { m.state = 'recover'; m.t = 0; } break;
      case 'recover': go(m, dt, 0, 0, 0); if (m.t > 0.72) { m.state = 'chase'; m.cd = rnd.r(0.55, 1.2) / K; } break;
      case 'flee': flee(m, dt, 2.1); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  gargoyle(m, dt, d) {
    const K = 1 + Game.depth * 0.02;
    switch (m.state) {
      case 'chase': { m.air = damp(m.air, 0.68, 7, dt); const los = clearLine(m.x, m.z, hero.x, hero.z, 0.24, false); if (d > 3.6 || !los) chase(m, dt, 2.85 * K); else { const a = Math.atan2(m.x - hero.x, m.z - hero.z) + m.side * 0.8, tx = hero.x + Math.sin(a) * 2.5 - m.x, tz = hero.z + Math.cos(a) * 2.5 - m.z, l = Math.hypot(tx, tz) || 1; go(m, dt, tx / l, tz / l, 2.6 * K); if (m.stuck > 0.25) { m.side *= -1; m.stuck = 0; } }
        if (los && d < 3.4 && m.cd <= 0) { m.state = 'w_pound'; m.t = 0; m.poundT = Math.max(0.60, 0.78 - Game.depth * 0.01); m.tx = hero.x; m.tz = hero.z; snd('windup', 0.8, m); } break; }
      case 'w_pound': { const T = m.poundT; go(m, dt, 0, 0, 0); m.air = damp(m.air, 1.15, 7, dt); if (m.t < T * 0.5) { turn(m, toHero(m), dt, 7); m.tx = lerp(m.tx, hero.x, dt * 4); m.tz = lerp(m.tz, hero.z, dt * 4); } m.zone = { type: 'c', x: m.tx, z: m.tz, r: 1.25, k: m.t / T, left: T - m.t };
        if (m.t > T) { const Z = m.zone, dx = Z.x - m.x, dz = Z.z - m.z; if (clearLine(m.x, m.z, Z.x, Z.z, m.r * 0.7, false)) { m.x = Z.x; m.z = Z.z; collide(m); } m.air = 0.08; shake(0.14); snd('slam', 0.6, m); rings.push({ x: Z.x, z: Z.z, r: Z.r, t: 0, col: 0 }); burst(PK.chip, 12, Z.x, 0.1, Z.z, 2.0, 3.0, 0.65, 0.08, CHIP); for (const h of party) if (Math.hypot(h.x - Z.x, h.z - Z.z) < Z.r + h.r * 0.45) as(h, () => hurtHero(m.dmg, Z.x, Z.z, 5.5)); m.zone = null; m.state = 'recover'; m.t = 0; } break; }
      case 'recover': go(m, dt, 0, 0, 0); m.air = damp(m.air, 0.68, 4, dt); if (m.t > 0.78) { m.state = 'chase'; m.cd = rnd.r(0.95, 1.65) / K; m.side *= -1; } break;
      case 'flee': m.air = damp(m.air, 0.72, 7, dt); flee(m, dt, 3.0 * K); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  snake(m, dt, d) {
    const K = 1 + Game.depth * 0.02;
    switch (m.state) {
      case 'chase': { const los = clearLine(m.x, m.z, hero.x, hero.z, 0.16, false); if (!los || d > 5.2) chase(m, dt, 3.2 * K); else { const a = toHero(m) + Math.sin(m.ph * 0.7) * 0.55; go(m, dt, Math.sin(a), Math.cos(a), 2.9 * K); }
        if (los && d < 5.4 && m.cd <= 0) { m.state = 'crouch'; m.t = 0; m.spit = d > 2.5; snd('squeal', 0.45, m); } break; }
      case 'crouch': go(m, dt, 0, 0, 0); turn(m, toHero(m), dt, 12); if (m.t > 0.34) { m.a = toHero(m); if (m.spit) { castEnemyBolt(m, m.a, 6.4 * K, m.dmg, false); snd('hex', 0.65, m); m.state = 'recover'; m.t = 0; } else { m.state = 'dart'; m.t = 0; m.hitDone = false; m.dx = Math.sin(m.a); m.dz = Math.cos(m.a); snd('squeal', 0.7, m); } } break;
      case 'dart': m.vx = m.dx * 6.9 * K; m.vz = m.dz * 6.9 * K; if (!m.hitDone && d < m.r + hero.r + 0.2) { m.hitDone = true; hurtHero(m.dmg, m.x, m.z, 3.5); m.t = Math.max(m.t, 0.38); } if (m.t > 0.46) { m.state = 'flee'; m.t = 0; m.fleeT = rnd.r(0.45, 0.75); m.cd = rnd.r(0.85, 1.5) / K; } break;
      case 'recover': go(m, dt, 0, 0, 0); if (m.t > 0.5) { m.state = 'chase'; m.cd = rnd.r(1.1, 1.8) / K; } break;
      case 'flee': flee(m, dt, 3.5 * K); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  ghost(m, dt, d) {
    const K = 1 + Game.depth * 0.02;
    switch (m.state) {
      case 'chase': { m.air = damp(m.air, 0.46, 7, dt); const los = clearLine(m.x, m.z, hero.x, hero.z, 0.16, false); m.blinkCd = (m.blinkCd ?? 2.2) - dt;
        if (m.blinkCd <= 0 && d < 6.2 && d > 1.8) { // spectral side-phase
          m.blinkCd = rnd.r(2.8, 4.2); const a = toHero(m) + m.side * 1.25, nx = m.x + Math.sin(a) * 1.9, nz = m.z + Math.cos(a) * 1.9, ci = cellOf(nx, nz);
          if (L.floor[ci] && !blockedCell(ci) && !L.trap[ci]) { burst(PK.puff, 8, m.x, 0.8, m.z, 1.4, 0.8, 0.45, 0.08, FROST); m.x = m.px = nx; m.z = m.pz = nz; collide(m); m.px = m.x; m.pz = m.z; burst(PK.spark, 8, m.x, 0.8, m.z, 1.4, 0.8, 0.35, 0.06, FROST); m.side *= -1; }
        }
        if (!los || d > 5.0 || d < 2.6) { chase(m, dt, 2.35 * K, 2.8); turn(m, toHero(m), dt, 7); } else { const a = toHero(m); go(m, dt, Math.sin(a + 1.35 * m.side), Math.cos(a + 1.35 * m.side), 1.85 * K, true); turn(m, a, dt, 8); }
        if (los && d < 5.8 && m.cd <= 0) { m.state = 'cast'; m.t = 0; m.castT = Math.max(0.50, 0.68 - Game.depth * 0.01); snd('windup', 0.55, m); } break; }
      case 'cast': go(m, dt, 0, 0, 0); if (m.t < m.castT * 0.75) turn(m, toHero(m), dt, 8); if (m.t > m.castT) { castEnemyBolt(m, m.a, 5.6 * K, m.dmg, false); snd('hex', 0.75, m); m.state = 'recover'; m.t = 0; } break;
      case 'recover': go(m, dt, 0, 0, 0); if (m.t > 0.58) { m.state = 'chase'; m.cd = rnd.r(1.15, 1.9) / K; } break;
      case 'flee': m.air = damp(m.air, 0.5, 7, dt); flee(m, dt, 2.7 * K); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  demon(m, dt, d) {
    const K = 1 + Game.depth * 0.02;
    switch (m.state) {
      case 'chase': { const los = clearLine(m.x, m.z, hero.x, hero.z, 0.2, false); if (d > 2.2) chase(m, dt, 1.9 * K); else { go(m, dt, 0, 0, 0); turn(m, toHero(m), dt, 6); }
        if (d < 2.55 && m.cd <= 0) { m.state = 'w_pound'; m.t = 0; m.poundT = Math.max(0.65, 0.84 - Game.depth * 0.01); snd('roar', 0.55, m); }
        else if (los && d >= 2.8 && d < 6.6 && m.cd <= 0) { m.state = 'cast'; m.t = 0; m.castT = Math.max(0.58, 0.78 - Game.depth * 0.01); snd('windup', 0.75, m); } break; }
      case 'cast': go(m, dt, 0, 0, 0); if (m.t < m.castT * 0.75) turn(m, toHero(m), dt, 7); if (m.t > m.castT) { for (const o of [-0.16, 0.16]) castEnemyBolt(m, m.a + o, 6.2 * K, m.dmg, false); snd('hex', 0.9, m); m.state = 'recover'; m.t = 0; } break;
      case 'w_pound': { go(m, dt, 0, 0, 0); const T = m.poundT; if (m.t < T * 0.55) turn(m, toHero(m), dt, 6); m.zone = { type: 'c', x: m.x, z: m.z, r: 1.55, k: m.t / T, left: T - m.t };
        if (m.t > T) { const Z = m.zone; shake(0.2); snd('blast', 0.75, m); rings.push({ x: Z.x, z: Z.z, r: Z.r, t: 0, col: 0 }); burst(PK.ember, 24, Z.x, 0.3, Z.z, 3.2, 2.2, 0.65, 0.09, [3.0, 1.0, 0.2]); for (const h of party) if (Math.hypot(h.x - Z.x, h.z - Z.z) < Z.r + h.r * 0.45) as(h, () => hurtHero(m.dmg, Z.x, Z.z, 6.5)); m.zone = null; m.state = 'recover'; m.t = 0; } break; }
      case 'recover': go(m, dt, 0, 0, 0); if (m.t > 0.82) { m.state = 'chase'; m.cd = rnd.r(0.85, 1.55) / K; } break;
      case 'flee': flee(m, dt, 2.0); if (m.t > m.fleeT) { m.state = 'chase'; m.scared = 0; } break;
    }
  },
  // the bosses: every big attack is drawn on the floor before it lands
  warden(m, dt, d) { boss(m, dt, d, ['slam', 'charge', 'sweep']); }, ooze(m, dt, d) { boss(m, dt, d, ['leap', 'burst', 'leap']); }, lich(m, dt, d) { boss(m, dt, d, ['volley', 'curse', 'nova']); },
};
function flee(m, dt, sp) { let a = Math.atan2(m.x - hero.x, m.z - hero.z); if (m.stuck > 0.15) { m.fa = (m.fa || 0) + 1.1 * m.side; m.stuck = 0; } a += m.fa || 0; if (m.t < 0.05) m.fa = 0; go(m, dt, Math.sin(a), Math.cos(a), sp); }
function boss(m, dt, d, moves) {
  const rage = m.hp < m.maxHp * 0.5, w = rage ? 0.82 : 1;
  const summon = () => {
    snd('roar', 0.9); shake(0.15);
    if (m.kind === 'lich') { rings.push({ x: m.x, z: m.z, r: 2.8, t: 0, col: 2 }); glow.hex.x = m.x; glow.hex.z = m.z; glow.hex.k = 1.6; }
    const list = Game.dungeon === 'b3f' ? (m.phase > 1 ? ['slime', 'bat', 'rat'] : ['slime', 'bat']) : m.kind === 'warden' ? (m.phase > 1 ? ['goblin', 'orc', 'skel'] : ['goblin', 'skel']) : m.kind === 'ooze' ? (m.phase > 1 ? ['slime', 'snake', 'bat'] : ['slime', 'snake']) : (m.phase > 1 ? ['ghost', 'demon', 'mage'] : ['ghost', 'gargoyle']);
    for (const kind of list) for (let t = 0; t < 20; t++) { const a = rnd.r(0, TAU), q = rnd.r(2, 4.2), x = m.x + Math.sin(a) * q, z = m.z + Math.cos(a) * q, c = cellOf(x, z); if (!L.floor[c] || blockedCell(c) || L.trap[c] || Math.hypot(x - hero.x, z - hero.z) < 1.4) continue; const s = spawn(kind, x, z, m.room, kind === 'slime' ? 0.62 : 1); s.awake = true; s.rise = 0.8; break; }
  };
  const area = (x, z, r) => { shake(0.3); snd('slam'); burst(PK.puff, 26, x, 0.1, z, r * 2.2, 0.7, 0.7, 0.12, DUST); burst(PK.chip, 16, x, 0.1, z, r * 1.3, 4, 0.8, 0.09, [0.4, 0.38, 0.36]); for (const h of party) if (Math.hypot(h.x - x, h.z - z) < r + h.r * 0.5) as(h, () => hurtHero(m.dmg, x, z, 8)); for (const o of mons) if (o !== m && !o.dead && Math.hypot(o.x - x, o.z - z) < r) { o.kx += (o.x - x) * 3; o.kz += (o.z - z) * 3; } };
  switch (m.state) {
    case 'chase': if (m.phase < 1 && m.hp < m.maxHp * 0.62) { m.phase = 1; summon(); m.state = 'roar'; m.t = 0; break; } if (m.phase < 2 && m.hp < m.maxHp * 0.3) { m.phase = 2; summon(); m.state = 'roar'; m.t = 0; break; }
      if (m.kind === 'ooze') { go(m, dt, 0, 0, 0); m.sq = 0.5 + 0.5 * Math.sin(m.ph * 2); m.ph += dt * 3; turn(m, toHero(m), dt, 4); }
      else if (m.kind === 'lich') { chase(m, dt, rage ? 1.85 : 1.5, 3.8); turn(m, toHero(m), dt, 5); }
      else if (d > m.r + 1.1) chase(m, dt, rage ? 2.1 : 1.7); else { go(m, dt, 0, 0, 0); turn(m, toHero(m), dt, 4); }
      if (m.cd <= 0) { let k = rnd.pick(moves); if (k === 'charge' && (d < 2.4 || !clearLine(m.x, m.z, hero.x, hero.z, 0.5, false))) k = 'slam'; if (k === 'sweep' && d > 3) k = 'slam'; if (k === 'slam' && d > 3.6) k = clearLine(m.x, m.z, hero.x, hero.z, 0.5, false) ? 'charge' : ''; if (k === 'burst' && d > 3) k = 'leap'; if (k === 'nova' && d > 3.2) k = rnd.ch(0.5) ? 'volley' : 'curse'; if (k === 'volley' && !clearLine(m.x, m.z, hero.x, hero.z, 0.2, false)) k = 'curse'; if (!k) break;
        m.t = 0; m.hitDone = false; if (k === 'leap') { m.state = 'crouch'; } else { m.state = 'w_' + k; m.a = toHero(m); if (k === 'curse') { m.tx = hero.x; m.tz = hero.z; } } snd(k === 'charge' || k === 'burst' || k === 'nova' ? 'roar' : 'windup', 0.6); } break;
    case 'roar': go(m, dt, 0, 0, 0); if (m.t > 0.9) { m.state = 'chase'; m.cd = 0.4; } break;
    case 'w_slam': { go(m, dt, 0, 0, 0); const T = 1.0 * w; if (m.t < T * 0.55) turn(m, toHero(m), dt, 5); m.zone = { type: 'c', x: m.x + Math.sin(m.a) * 1.95, z: m.z + Math.cos(m.a) * 1.95, r: 1.75, k: m.t / T, left: T - m.t }; if (m.t > T) { rings.push({ x: m.zone.x, z: m.zone.z, r: m.zone.r, t: 0, col: 0 }); area(m.zone.x, m.zone.z, m.zone.r); m.zone = null; m.state = 'recover'; m.t = 0; m.rec = 1.15; } break; }
    case 'w_sweep': case 'w_burst': case 'w_nova': { go(m, dt, 0, 0, 0); const T = (m.kind === 'ooze' ? 1.1 : 0.95) * w; m.zone = { type: 'c', x: m.x, z: m.z, r: m.kind === 'ooze' ? 2.9 : m.kind === 'lich' ? 2.75 : 2.55, k: m.t / T, left: T - m.t }; m.sq = m.t / T; if (m.t > T) { if (m.kind === 'warden') slash(m.x, m.z, m.a, 2.7, 3.05, 0, 1, 0.3, [1.5, 0.7, 0.3], 1.0); if (m.kind === 'lich') { snd('hex', 1, m); rings.push({ x: m.x, z: m.z, r: m.zone.r, t: 0, col: 2 }); glow.hex.x = m.x; glow.hex.z = m.z; glow.hex.k = 1.8; burst(PK.spark, 28, m.x, 0.7, m.z, 4, 3, 0.7, 0.09, HEX); } else rings.push({ x: m.x, z: m.z, r: m.zone.r, t: 0, col: 0 }); area(m.x, m.z, m.zone.r); m.zone = null; m.state = 'recover'; m.t = 0; m.rec = 1.0; } break; }
    case 'w_volley': { go(m, dt, 0, 0, 0); const T = 0.85 * w; if (m.t < T * 0.7) turn(m, toHero(m), dt, 7); if (m.t > T) { const n = rage ? 5 : 3; for (let i = 0; i < n; i++) castEnemyBolt(m, m.a + (i - (n - 1) / 2) * 0.28, 6.4, m.dmg, true); snd('hex', 1, m); m.state = 'recover'; m.t = 0; m.rec = 1.05; } break; }
    case 'w_curse': { go(m, dt, 0, 0, 0); const T = 1.05 * w; turn(m, toHero(m), dt, 5); m.zone = { type: 'c', x: m.tx, z: m.tz, r: 1.85, k: m.t / T, left: T - m.t }; if (m.t > T) { snd('hex', 1, m); rings.push({ x: m.tx, z: m.tz, r: 1.95, t: 0, col: 2 }); glow.hex.x = m.tx; glow.hex.z = m.tz; glow.hex.k = 1.7; burst(PK.spark, 26, m.tx, 0.5, m.tz, 3.6, 3.2, 0.7, 0.09, HEX); area(m.tx, m.tz, 1.85); m.zone = null; m.state = 'recover'; m.t = 0; m.rec = 1.0; } break; }
    case 'w_charge': { go(m, dt, 0, 0, 0); const T = 0.95 * w; if (m.t < T * 0.6) turn(m, toHero(m), dt, 7); let len = 1; while (len < 7.5 && clearLine(m.x, m.z, m.x + Math.sin(m.a) * (len + 0.4), m.z + Math.cos(m.a) * (len + 0.4), 0.55, false)) len += 0.4; m.len = len; m.zone = { type: 'l', x: m.x, z: m.z, a: m.a, len: len + 0.6, w: 0.85, k: m.t / T, left: T - m.t }; if (m.t > T) { m.zone = null; m.state = 'charge'; m.t = 0; snd('roar', 0.7); } break; }
    case 'charge': m.vx = Math.sin(m.a) * 9; m.vz = Math.cos(m.a) * 9; for (const h of party) if (dist(m, h) < m.r + h.r + 0.35) as(h, () => hurtHero(m.dmg, m.x, m.z, 9)); if (fx() < 0.6) part(PK.puff, m.x, 0.1, m.z, fx.r(-1, 1), 0.6, fx.r(-1, 1), 0.5, 0.13, ...DUST); if (m.t > m.len / 9 || m.stuck > 0.05) { if (m.stuck > 0.05) { shake(0.3); snd('slam', 0.8); } m.state = 'recover'; m.t = 0; m.rec = 1.35; } break;
    case 'crouch': { go(m, dt, 0, 0, 0); turn(m, toHero(m), dt, 6); m.sq = 1; if (m.t > 0.4 * w) { m.state = 'leap'; m.t = 0; let q = Math.min(5.5, d), a = toHero(m); while (q > 0.5 && !clearLine(m.x, m.z, m.x + Math.sin(a) * q, m.z + Math.cos(a) * q, 0.8, false)) q -= 0.3; m.x0 = m.x; m.z0 = m.z; m.tx = m.x + Math.sin(a) * q; m.tz = m.z + Math.cos(a) * q; snd('hop', 1); } break; }
    case 'leap': { const T = 1.0 * w, k = clamp(m.t / T, 0, 1); m.zone = { type: 'c', x: m.tx, z: m.tz, r: 1.95, k, left: T - m.t }; m.air = Math.sin(k * Math.PI) * 2.6; m.vx = (m.tx - m.x0) / T; m.vz = (m.tz - m.z0) / T; m.sq = 0; if (k >= 1) { m.air = 0; area(m.x, m.z, 1.95); burst(PK.drop, 26, m.x, 0.3, m.z, 4, 4, 0.9, 0.11, GOO); m.zone = null; m.state = 'recover'; m.t = 0; m.sq = 1; m.rec = 1.1; } break; }
    case 'recover': go(m, dt, 0, 0, 0); m.sq = Math.max(0, 1 - m.t * 2); if (m.t > m.rec) { m.state = 'chase'; m.cd = rnd.r(0.3, rage ? 0.8 : 1.3); } break;
  }
}
function stepMons(dt0) {
  let awake = 0, near = 0;
  for (const m of mons) {
    if (m.dead) continue; m.flash = Math.max(0, m.flash - dt0 * 8); m.tgtT = (m.tgtT || 0) - dt0;
    if (!m.tgt || !up(m.tgt) || m.tgtT <= 0) { const n = nearWiz(m), o = m.tgt; m.tgtT = 0.5; if (!o || !up(o) || dist(n, m) < dist(o, m) - 0.7) m.tgt = n; } hero = m.tgt;
    if (m.frz > 0) { m.frz -= dt0; m.vx = m.vz = 0; m.guard = false; m.spd = 0; if (m.air > 0) m.air = Math.max(0, m.air - dt0 * 5); const f = Math.exp(-5 * dt0); m.kx *= f; m.kz *= f; move(m, m.kx * dt0, m.kz * dt0); if (m.frz <= 0) { m.state = 'chase'; m.t = 0; m.cd = Math.max(m.cd, 0.3); } if (dist(m, hero) < 8.5) near++; awake++; continue; }
    m.slow = Math.max(0, (m.slow || 0) - dt0); const dt = m.slow > 0 ? dt0 * (m.boss ? 0.75 : 0.55) : dt0; m.t += dt; m.cd -= dt; m.blockT = Math.max(0, m.blockT - dt); const d = dist(m, hero);
    if (m.rise > 0) { m.rise -= dt; if (fx() < 0.4) part(PK.puff, m.x + fx.r(-0.3, 0.3), 0.05, m.z + fx.r(-0.3, 0.3), 0, 0.7, 0, 0.5, 0.08, ...DUST); if (m.rise <= 0) { m.state = 'chase'; m.t = 0; m.cd = 0.4; } continue; }
    if (!m.awake) { // idle: wander around the home spot, notice the hero by sight
      if (d > 26) continue;
      if (up(hero) && d < 8.2 && (d < 2.5 || clearLine(m.x, m.z, hero.x, hero.z, 0, false))) { m.awake = true; m.state = 'chase'; m.t = 0; m.cd = rnd.r(0.3, 0.9); alert(m); if (m.kind === 'rat') snd('squeal', 0.5, m); if (m.kind === 'bat') snd('bat', 0.5, m); if (m.boss) { snd('roar'); m.cd = 1; if (BOSS_NAME[m.kind]) say(BOSS_NAME[m.kind]); } continue; }
      if (m.boss) { go(m, dt, 0, 0, 0); m.ph += dt; } else if (m.state === 'walk') { const ax = m.wx - m.x, az = m.wz - m.z, l = Math.hypot(ax, az); if (l < 0.3 || m.t > 3 || m.stuck > 0.3) { m.state = 'idle'; m.t = rnd.r(-1.5, 0); } else { go(m, dt, ax / l, az / l, m.kind === 'rat' ? 2 : m.kind === 'bat' ? 2.4 : m.kind === 'goblin' ? 1.9 : m.kind === 'snake' ? 1.7 : m.kind === 'ghost' ? 1.45 : m.kind === 'gargoyle' ? 1.4 : m.kind === 'orc' ? 0.9 : m.kind === 'demon' ? 1.0 : m.kind === 'golem' ? 0.75 : m.kind === 'slime' ? 0.8 : 1.1); if (m.kind === 'slime') m.air = Math.abs(Math.sin(m.t * 5)) * 0.25; if (m.kind === 'bat') m.air = 0.78 + Math.sin(m.ph += dt * 4) * 0.1; else if (m.kind === 'gargoyle') m.air = 0.68 + Math.sin(m.ph += dt * 3) * 0.08; else if (m.kind === 'ghost') m.air = 0.46 + Math.sin(m.ph += dt * 2.6) * 0.1; } } else { go(m, dt, 0, 0, 0); m.air = m.kind === 'bat' ? 0.78 + Math.sin(m.ph += dt * 4) * 0.1 : m.kind === 'gargoyle' ? 0.68 + Math.sin(m.ph += dt * 3) * 0.08 : m.kind === 'ghost' ? 0.46 + Math.sin(m.ph += dt * 2.6) * 0.1 : 0; m.sq = 0.4 + 0.4 * Math.sin(m.ph += dt * 2.4); if (m.t > 1) { const a = rnd.r(0, TAU), q = rnd.r(0.8, 2.2), x = m.x + Math.sin(a) * q, z = m.z + Math.cos(a) * q; m.t = 0; if (clearLine(m.x, m.z, x, z, m.r, true)) { m.state = 'walk'; m.wx = x; m.wz = z; } } }
    } else {
      awake++; if (d < 8.5) near++; if (m.state === 'idle' || m.state === 'walk') m.state = 'chase';
      if (!up(hero) || hero.state === 'stairs') { m.guard = false; m.zone = null; if (m.air > 0 && m.kind !== 'bat' && m.kind !== 'gargoyle' && m.kind !== 'ghost') m.air = Math.max(0, m.air - dt * 3); m.state = 'chase'; if (hero.state === 'dead' && d > 1.8) chase(m, dt, 1); else go(m, dt, 0, 0, 0); m.cd = 1; }
      else if (m.state === 'stun') { go(m, dt, 0, 0, 0); m.zone = null; if (m.t > m.stunT) { m.state = 'chase'; m.t = 0; m.cd = Math.min(m.cd, rnd.r(0.15, 0.6)); } } else AI[m.kind](m, dt, d);
    }
    const f = Math.exp(-7 * dt), ox = m.x, oz = m.z; m.kx *= f; m.kz *= f; const want = Math.hypot(m.vx, m.vz); move(m, (m.vx + m.kx) * dt, (m.vz + m.kz) * dt); const real = Math.hypot(m.x - ox, m.z - oz) / dt; m.stuck = want > 0.6 && real < want * 0.35 ? (m.stuck || 0) + dt : 0; m.spd = damp(m.spd, real, 10, dt);
  }
  hero = lead;
  // bodies push each other apart; walls always win
  for (let i = 0; i < mons.length; i++) { const a = mons[i]; if (a.dead) continue; for (let j = i + 1; j < mons.length; j++) { const b = mons[j]; if (b.dead) continue; const dx = b.x - a.x, dz = b.z - a.z, R = (a.r + b.r) * 0.95, q = dx * dx + dz * dz; if (q >= R * R || a.air > 1 || b.air > 1) continue; const d = Math.sqrt(q) || 0.01, p = (R - d) / d, wa = a.boss ? 0 : b.boss ? 1 : 0.5; a.x -= dx * p * wa; a.z -= dz * p * wa; b.x += dx * p * (1 - wa); b.z += dz * p * (1 - wa); } }
  for (const h of party) { hero = h; if (h.state === 'stairs' || !up(h)) continue; for (let it = 0; it < 2; it++) for (const m of mons) { if (m.dead || m.air > 1) continue; const dx = m.x - hero.x, dz = m.z - hero.z, R = m.r + hero.r, q = dx * dx + dz * dz; if (q >= R * R) continue; const d = Math.sqrt(q) || 0.01, p = (R - d) / d, w = m.boss ? 0 : 0.7; m.x += dx * p * w; m.z += dz * p * w; collide(m); const ex = m.x - hero.x, ez = m.z - hero.z, e = Math.hypot(ex, ez) || 0.01; if (e < R) { const c = Math.min(0.16, R - e); hero.x -= ex / e * c; hero.z -= ez / e * c; collide(hero); } } } hero = lead; partPair();
  for (const m of mons) if (!m.dead) collide(m);
  if (mons.some(m => m.dead)) { mons = mons.filter(m => { if (m.dead) m.rig.free(); return !m.dead; }); }
  L.near = near; L.awake = awake;
}

// ---------------------------------------------------------------- traps, doors, chests, coins, shrine, stairs
function stepWorld(dt) {
  L.t += dt; let h = lead; hero = lead;
  for (const s of L.spikes) { // plates: click, spikes up, down again; they hurt anything standing there
    const t = (L.t + s.off) % 3.1; s.up = t < 0.09 ? t / 0.09 : t < 0.95 ? 1 : t < 1.2 ? 1 - (t - 0.95) / 0.25 : t > 2.65 ? 0.14 : 0; if (s.up > 0.6 && s.was <= 0.6) { snd('spike', 0.7, { x: s.cells[0][0], z: s.cells[0][1] }); s.hit = new Set(); } s.was = s.up; s.warn = t > 2.65;
    s.idx.forEach((i, k) => L.spikeMesh.setMatrixAt(i, _m.makeTranslation(s.cells[k][0], -0.62 + s.up * 0.62, s.cells[k][1]))); L.spikeMesh.instanceMatrix.needsUpdate = true;
    if (s.up > 0.6) for (const c of s.cells) { const on = e => Math.abs(e.x - c[0]) < 0.5 && Math.abs(e.z - c[1]) < 0.5 && !s.hit.has(e); for (const q of party) if (on(q)) { s.hit.add(q); as(q, () => hurtHero(2, c[0], c[1], 3)); } for (const m of mons) if (!m.dead && !(m.air > 0.3) && on(m)) { s.hit.add(m); hitMon(m, 2, fx.r(-1, 1), fx.r(-1, 1), 2, false, true); } }
  }
  for (const b of L.blades) { const p = b.ang; b.ph = L.t * 2.5 + b.off; b.ang = Math.sin(b.ph) * 0.44; b.m.rotation.z = b.ang; const x = b.x + Math.sin(b.ang) * 3.5; if ((p < 0) !== (b.ang < 0)) { snd('blade', 1, b); b.hit = new Set(); } b.bx = x; b.hit = b.hit || new Set();
    for (const e of [...party, ...mons]) { if (e.dead || b.hit.has(e) || Math.abs(e.x - x) > 0.38 + e.r || Math.abs(e.z - b.z) > 0.1 + e.r) continue; b.hit.add(e); const s = Math.sign(Math.cos(b.ph)) || 1; if (e.id !== undefined) as(e, () => hurtHero(2, e.x - s, e.z, 7)); else hitMon(e, 3, s, 0, 7, true, true); } }
  for (const d of L.doors) { h = nearWiz(d);
    const q = Math.hypot(h.x - d.x, h.z - d.z); if (d.lock) { if (h.key && q < 1.45 && up(h)) { d.lock = false; d.un = 0.55; h.key = false; say('DOOR UNLOCKED'); snd('unlock'); Bot.progress(); } } else if (d.un > 0) { d.un -= dt; if (d.k) { d.k.position.y -= dt * 2.2 * (0.6 - d.un); d.k.rotation.z += dt * 3; if (d.un <= 0) { d.k.visible = false; burst(PK.spark, 12, d.x, 1, d.z, 2, 2, 0.4, 0.07, SPARK); } } }
    if (!d.lock && !(d.un > 0) && !d.go && (q < 1.95 || mons.some(m => m.awake && !m.dead && Math.hypot(m.x - d.x, m.z - d.z) < 1.1))) { d.go = true; const s = d.hor ? h.x - d.x : h.z - d.z; d.dir = s > 0 ? -1 : 1; snd('door', 0.8, d); }
    if (d.go && d.open < 1) { d.open = Math.min(1, d.open + dt * 3.4); const e = smooth(0, 1, d.open) * 1.5 * d.dir * (d.hor ? 1 : 1); d.a.rotation.y = -e; d.b.rotation.y = Math.PI + e; }
  }
  for (const c of L.chests) { h = nearWiz({ x: c.ax, z: c.az }); if (!c.opened && h.state === 'move' && Math.hypot(h.x - c.ax, h.z - c.az) < 0.62) { c.opened = true; snd('chest'); Bot.progress(); coins(rnd.i(9, 14) + Game.depth * 2, c.x, c.z, 0.7); if (c.potion) dropItem('potion', c.x + (c.ax - c.x) * 0.6, c.z + (c.az - c.z) * 0.6, 0.8); burst(PK.ember, 20, c.x, 0.6, c.z, 0.8, 2, 0.9, 0.06, [2.4, 1.5, 0.4]); } if (c.opened && c.open < 1) { c.open = Math.min(1, c.open + dt * 2.6); c.lid.rotation.x = -smooth(0, 1, c.open) * 1.9; } }
  // coins fly to the hero, potions and the key are taken by walking over them
  let n = 0; for (const i of items) {
    i.t += dt; h = nearWiz(i); const dx = h.x - i.x, dz = h.z - i.z, d = Math.hypot(dx, dz), pull = i.kind === 'coin' ? 3.4 : i.kind === 'potion' ? 1.3 : i.still ? 0 : 2.5;
    if (!i.still) { i.a += dt * 3; const mag = i.t > 0.55 && d < pull && up(h); if (mag) { const v = 3 + 9 * (1 - d / pull) + i.t; i.vx = damp(i.vx, dx / (d || 1) * v, 10, dt); i.vz = damp(i.vz, dz / (d || 1) * v, 10, dt); i.vy = damp(i.vy, (0.6 - i.y) * 5, 8, dt); i.x += i.vx * dt; i.z += i.vz * dt; i.y += i.vy * dt; }
      else { i.vy -= 13 * dt; move(i, i.vx * dt, i.vz * dt); i.y += i.vy * dt; const g = i.kind === 'coin' ? 0.05 : 0.12; if (i.y < g) { i.y = g; i.vy = Math.abs(i.vy) > 1 ? -i.vy * 0.45 : 0; i.vx *= 0.6; i.vz *= 0.6; } } }
    else i.a += dt * 1.6;
    if (i.t > 0.35 && up(h) && d < (i.still ? 1.12 : 0.5)) { i.gone = true; if (i.kind === 'coin') { Game.gold++; snd('coin', 0.8); part(PK.spark, h.x, 1, h.z, fx.r(-1, 1), 2, fx.r(-1, 1), 0.3, 0.06, 3, 2, 0.6); if (++Bot.coin % 6 === 0) Bot.progress(); } else if (i.kind === 'potion') { if (h.potions < 3) { h.potions++; snd('potion', 0.6); Bot.progress(); } else i.gone = false; } else { h.key = true; say('KEY FOUND'); snd('key'); Bot.progress(); L.keyTaken = true; burst(PK.ember, 26, i.x, 1.1, i.z, 1.2, 2.4, 1, 0.07, [2.6, 1.7, 0.5]); wave(); } }
    if (i.kind === 'coin') { if (!i.gone && n < 160) { _e.set(i.y > 0.08 ? i.a * 2 : 0, i.a, i.y > 0.08 ? 0.7 : 0); coinMesh.setMatrixAt(n++, _m.compose(_p.set(i.x, i.y, i.z), _q.setFromEuler(_e), _s.setScalar(1))); } } else if (i.m) { i.m.position.set(i.x, i.y + (i.still ? Math.sin(L.t * 2) * 0.06 : 0), i.z); i.m.rotation.y = i.a; if (i.gone) scene.remove(i.m); }
  }
  items = items.filter(i => !i.gone); coinMesh.count = n; coinMesh.instanceMatrix.needsUpdate = true;
  // shrine: stand before a pedestal and the gold turns into strength
  for (const p of L.shrine.peds) { h = nearWiz({ x: p.bx, z: p.bz }); p.cd -= dt; p.m.rotation.y += dt * (p.cost && Game.gold >= p.cost ? 1.8 : 0.5); p.m.position.y = 1.12 + Math.sin(L.t * 2 + p.x) * 0.05; p.cost = upCost(h.lv[p.what]); if (h.state === 'move' && p.cd <= 0 && Math.hypot(h.x - p.bx, h.z - p.bz) < 0.55) { p.stay = (p.stay || 0) + dt; if (p.stay > 0.3 && Game.gold >= p.cost) as(h, () => buy(p)); } else p.stay = 0; if (Game.gold >= p.cost && fx() < dt * 5) part(PK.ember, p.x + fx.r(-0.3, 0.3), 0.85, p.z + fx.r(-0.3, 0.3), 0, 0.8, 0, 1, 0.06, 0.3, 0.9, 2.4); }
  // stairs (in the entrance hub, either staircase picks the destination dungeon)
  h = lead; const sList = L.portals || [L.stairs];
  for (const S of sList) {
    if (up(h) && h.state !== 'stairs' && Game.phase === 'play' && Math.abs(h.x - S.x) < (L.hub ? 1.0 : 0.85) && h.z < S.z + (L.hub ? 0.35 : 0.12) && h.z > S.z - 0.6 && h.state === 'move' && Game.intent.mz < -0.5) {
      if ((S.hold = (S.hold || 0) + dt) > (L.hub ? 0.14 : 0.22)) {
        L.stairs = S; if (S.id) { Game.dungeon = S.id; Game.maxDepth = maxDepthOf(S.id); }
        h.state = 'stairs'; h.t = 0; h.ghost = true; Game.phase = 'down'; Game.phaseT = 0; snd('stairs'); Bot.progress(); break;
      }
    } else S.hold = 0;
  }
  // never a long quiet spell: something crawls out when nothing has been near for a while
  if (up(h) && Game.phase === 'play' && !L.hub) { L.quiet = L.near ? 0 : L.quiet + dt; const inExit = L.room[cellOf(h.x, h.z)] === L.exit.i; if (L.quiet > (inExit ? 2.5 : 0.7) && L.ambush < 18) { L.quiet = 0; L.ambush++; const pool = Game.dungeon === 'b3f' ? ['slime', 'rat', 'bat'] : Game.dungeon === 'b5f' ? (Game.depth <= 2 ? ['goblin', 'snake', 'orc', 'skel', 'bat'] : Game.depth === 3 ? ['ghost', 'gargoyle', 'goblin', 'orc', 'mage', 'skel'] : ['demon', 'gargoyle', 'ghost', 'orc', 'golem', 'mage']) : L.th.name === 'crypt' ? ['ghost', 'gargoyle', 'bat', 'mage', 'skel', 'demon'] : L.th.name === 'forge' ? ['demon', 'orc', 'golem', 'gargoyle', 'goblin', 'mage'] : L.th.name === 'cells' ? ['snake', 'goblin', 'ghost', 'slime', 'rat', 'orc'] : ['goblin', 'snake', 'orc', 'ghost', 'gargoyle', 'skel', 'bat', 'rat', 'demon']; ambush(rnd.pick(pool)); } }
}
function ambush(kind, n = kind === 'rat' ? 3 + (Game.depth > 3) : kind === 'bat' || kind === 'goblin' || kind === 'snake' ? 2 + (Game.depth > 3) : kind === 'golem' || kind === 'orc' || kind === 'gargoyle' || kind === 'demon' ? 1 : 1 + (Game.depth > 2)) { let k = 0; for (let t = 0; t < 60 && k < n; t++) { const a = rnd.r(0, TAU), q = rnd.r(3.6, 6.5), x = hero.x + Math.sin(a) * q, z = hero.z + Math.cos(a) * q, i = cellOf(x, z); if (x < 1 || z < 1 || x > GW - 2 || z > GH - 2 || !L.floor[i] || blockedCell(i) || L.trap[i] || L.doorAt.has(i) || !clearLine(hero.x, hero.z, x, z, 0.1, false)) continue; const m = spawn(kind, x, z, L.room[i]); m.awake = true; m.rise = 0.75; m.a = toHero(m); k++; } }
function wave() { if (Game.dungeon === 'b3f') { ambush('slime', Math.min(3, 1 + (Game.depth >> 1))); ambush(rnd.ch(0.55) ? 'bat' : 'rat', 2 + (Game.depth > 2)); return; } const main = Game.dungeon === 'b5f' ? (Game.depth <= 2 ? rnd.pick(['orc', 'goblin', 'snake']) : Game.depth === 3 ? rnd.pick(['gargoyle', 'ghost', 'orc']) : rnd.pick(['demon', 'gargoyle', 'golem'])) : L.th.name === 'cells' ? rnd.pick(['orc', 'snake', 'slime']) : L.th.name === 'forge' ? rnd.pick(['demon', 'golem', 'gargoyle']) : L.th.name === 'crypt' ? rnd.pick(['ghost', 'gargoyle', 'mage']) : rnd.pick(['orc', 'goblin', 'skel']); const heavy = main === 'golem' || main === 'orc' || main === 'gargoyle' || main === 'demon'; ambush(main, heavy ? 1 : Math.min(3, 1 + (Game.depth >> 1))); ambush(rnd.pick(['goblin', 'snake', 'bat', 'rat']), 2 + (Game.depth > 2)); if (Game.depth > 1 && main !== 'mage' && main !== 'ghost' && main !== 'demon') ambush(rnd.pick(Game.dungeon === 'b5f' && Game.depth <= 3 ? ['ghost', 'mage', 'gargoyle'] : ['ghost', 'mage', 'demon']), 1); }
function buy(p) {
  const h = hero; Game.gold -= p.cost; h.lv[p.what]++; p.cd = 0.75; p.stay = 0; Game.bought = (Game.bought || 0) + 1; Bot.progress(); snd('upgrade'); if (p.what === 'heart') for (const q of party) { q.maxHp = Math.min(20, q.maxHp + 2); if (up(q)) q.hp = Math.min(q.maxHp, q.hp + 2); }
  const c = p.what === 'heart' ? [2.4, 0.3, 0.3] : p.what === 'sword' ? [1.6, 0.9, 2.8] : [3, 1.4, 0.3]; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU * 3, y = i / 40 * 1.9; part(PK.ember, h.x + Math.sin(a) * 0.55, y, h.z + Math.cos(a) * 0.55, Math.cos(a) * 0.8, 1.2, -Math.sin(a) * 0.8, 0.9 + fx() * 0.5, 0.08, ...c); } h.flash = 0.5; h.flare = 1;
}
