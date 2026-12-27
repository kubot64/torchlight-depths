// ================================================================ movement of the bodies
const rot = (b, x, y = 0, z = 0) => b.rotation.set(x, y, z), tipV = new V3();
function legs(B, ph, amt, lift = 0.95, sw = 0.72) {
  B.legL.rotation.x = -Math.sin(ph) * sw * amt; B.legR.rotation.x = Math.sin(ph) * sw * amt; B.shinL.rotation.x = amt * lift * Math.max(0, Math.cos(ph)) + 0.06; B.shinR.rotation.x = amt * lift * Math.max(0, -Math.cos(ph)) + 0.06;
}
function poseWizard(h, dt, al = 1) {
  const B = h.rig.B, mesh = h.rig.mesh, want = h.state === 'roll' || !up(h) ? 0 : clamp(h.spd / BASE.speed, 0, 1.15); h.amt = damp(h.amt, want, 14, dt); const A = h.amt, ph = h.ph, T = U.uTime.value + h.id * 1.7, ice = h.kind === 'ice';
  const rx = lerp(h.px ?? h.x, h.x, al), ry = lerp(h.py ?? h.y, h.y, al), rz = lerp(h.pz ?? h.z, h.z, al), ra = (h.pa ?? h.a) + angDiff(h.pa ?? h.a, h.a) * al;
  mesh.position.set(rx, ry, rz); mesh.rotation.set(0, ra, 0); const fwd = h.vx * Math.sin(h.a) + h.vz * Math.cos(h.a) >= -0.2 ? 1 : -1; legs(B, ph * fwd, A, 0.8, 0.62);
  const bob = Math.abs(Math.sin(ph)) * 0.05 * A, br = Math.sin(T * 2.1) * 0.012; B.hips.position.y = 0.72 + bob; rot(B.hips, 0, Math.sin(ph) * 0.1 * A, 0); rot(B.spine, 0.07 + 0.13 * A + br, -Math.sin(ph) * 0.13 * A, Math.cos(ph) * 0.03 * A); rot(B.head, -0.04 - 0.08 * A, Math.sin(ph) * 0.07 * A + Math.sin(T * 0.7) * 0.16 * (1 - A), 0); rot(B.hat2, -0.1 - 0.28 * A + Math.sin(ph * 2) * 0.09 * A, 0, Math.sin(T * 1.3) * 0.05);
  // the staff is carried upright and rocks with each step
  let aR = -0.72 + Math.sin(ph) * 0.16 * A + br, fR = -0.95, yR = -0.1, tilt = 0.1 + Math.sin(ph + 0.6) * 0.13 * A, aL = -0.2 - Math.sin(ph) * 0.42 * A, fL = -0.5, yL = 0.12;
  if (h.state === 'attack') {
    const D = ATK[h.combo], t = h.t, w = smooth(0, D.hit * 0.8, t), k = smooth(D.hit * 0.8, D.hit + 0.09, t), r = smooth(D.end, D.d, t);
    if (h.combo === 2) { aR = lerp(aR, -2.55, w); fR = lerp(fR, -0.3, w); tilt = lerp(tilt, -0.25, w); aL = lerp(aL, -2.3, w); yL = -0.3 * w; B.spine.rotation.x -= 0.22 * w; aR = lerp(aR, -1.35, k); tilt = lerp(tilt, 1.25, k); aL = lerp(aL, -1.45, k); B.spine.rotation.x += 0.55 * k; B.hips.position.y += 0.06 * w - 0.14 * k; }
    else { const s = h.combo ? -1 : 1; aR = lerp(aR, -1.0, w); tilt = lerp(tilt, -0.45, w); yR = lerp(yR, -0.55 * s, w); aL = lerp(aL, -1.3, w); fL = lerp(fL, -0.6, w); aR = lerp(aR, -1.45, k); fR = lerp(fR, -0.2, k); tilt = lerp(tilt, 1.12, k); yR = lerp(yR, 0.25 * s, k); B.spine.rotation.y = lerp(0, 0.35 * s, k); B.spine.rotation.x += 0.18 * k; }
    if (r > 0) { aR = lerp(aR, -0.72, r); fR = lerp(fR, -0.95, r); tilt = lerp(tilt, 0.1, r); yR = lerp(yR, -0.1, r); aL = lerp(aL, -0.2, r); yL = lerp(yL, 0.12, r); B.spine.rotation.y *= 1 - r; } B.legL.rotation.x = lerp(B.legL.rotation.x, -0.4, 0.5 * (1 - r)); B.legR.rotation.x = lerp(B.legR.rotation.x, 0.35, 0.5 * (1 - r));
  } else if (h.state === 'roll') { // a low gust-driven dash, robe and hat streaming
    const c = Math.sin(clamp(h.t / 0.4, 0, 1) * Math.PI); B.hips.position.y = 0.72 - 0.24 * c; B.hips.rotation.x = 0.62 * c; B.spine.rotation.x = 0.45 * c; B.head.rotation.x = -0.6 * c; B.hat2.rotation.x = -0.9 * c; B.legL.rotation.x = 0.7 * c; B.legR.rotation.x = -0.9 * c; B.shinL.rotation.x = 0.9 * c; B.shinR.rotation.x = 1.2 * c; aL = 0.9 * c; tilt = 0.9 * c; if (fx() < 0.7) part(PK.puff, rx, 0.3 + fx() * 0.7, rz, 0, 0.2, 0, 0.35, 0.08, ...(ice ? [0.3, 0.6, 1.1] : [1.2, 0.45, 0.12]));
  } else if (h.state === 'hurt') { const k = Math.sin(clamp(h.t / 0.3, 0, 1) * Math.PI); B.spine.rotation.x -= 0.6 * k; B.head.rotation.x -= 0.3 * k; aR -= 0.4 * k; aL -= 0.8 * k; tilt -= 0.3 * k; }
  else if (h.state === 'drink') { const k = Math.sin(clamp(h.t / 0.72, 0, 1) * Math.PI); aL = lerp(aL, -1.75, k); fL = lerp(fL, -1.7, k); yL = -0.35 * k; B.head.rotation.x -= 0.45 * k; }
  else if (!up(h)) { const k = smooth(0.05, 0.75, h.t) * (1 - h.rev * 0.45); B.hips.rotation.set(-1.48 * k, 0, 0.25 * k); B.hips.position.y = lerp(0.72, 0.17, k * k); aR = lerp(aR, -0.3, k); yR = -1.0 * k; fR = lerp(fR, -0.1, k); tilt = lerp(tilt, 1.45, k); aL = lerp(aL, -0.5, k); yL = 0.9 * k; B.legL.rotation.x = 0.25 * k; B.legR.rotation.x = -0.1 * k; }
  rot(B.armR, aR, yR, 0); rot(B.foreR, fR); rot(B.staff, -R90 - aR - fR + tilt, 0, -Math.sin(ph) * 0.1 * A); rot(B.armL, aL, yL, 0); rot(B.foreL, fL);
  const lag = clamp(h.spd * 0.12, 0, 0.9) * (fwd > 0 ? 1 : -0.2), C = h.cape; C[0] = damp(C[0], 0.1 + lag * 0.62, 9, dt); C[1] = damp(C[1], 0.05 + lag * 0.42, 6.5, dt); C[2] = damp(C[2], lag * 0.35, 5, dt); const wv = Math.sin(T * 7 + ph) * 0.05 * (0.4 + A);
  rot(B.cl1, C[0] + wv - B.spine.rotation.x * 0.4, 0, Math.sin(ph) * 0.05 * A); rot(B.cl2, C[1] - wv); rot(B.cl3, C[2] + wv * 1.6);
  h.rig.u.uFlash.value = h.flash * 0.75; const bl = h.inv > 0 && h.state !== 'roll' && up(h) && Math.floor(T * 18) % 2; h.rig.u.uRim.value = 0.42 + (bl ? 1.6 : 0); h.rig.u.uGlowC.value.set(...(ice ? [0.5, 1.25, 2.6] : [2.2, 0.9, 0.2])).multiplyScalar(h.dim * (1 + h.flare * 0.8));
  mesh.updateMatrixWorld(true); h.tip.set(0, 0, 1.08).applyMatrix4(B.staff.matrixWorld);
}
function poseMon(m, dt, al = 1) {
  const B = m.rig.B, mesh = m.rig.mesh, u = m.rig.u, T = U.uTime.value; u.uFlash.value = m.flash; const rise = m.rise > 0 ? 1 - m.rise / 0.8 : 1;
  const rx = lerp(m.px ?? m.x, m.x, al), ry = lerp(m.py ?? m.air, m.air, al), rz = lerp(m.pz ?? m.z, m.z, al), ra = (m.pa ?? m.a) + angDiff(m.pa ?? m.a, m.a) * al;
  mesh.position.set(rx, ry + (rise < 1 ? (rise - 1) * 1.5 * m.scale : 0), rz); mesh.rotation.y = ra; if (m.frz > 0) { u.uTintC.value.set(0.6, 0.95, 1.7); u.uRim.value = 1.5; return; } if (m.slow > 0) u.uTintC.value.set(0.82, 0.98, 1.3); else u.uTintC.value.set(1, 1, 1); m.amt = damp(m.amt, clamp(m.spd / (m.kind === 'rat' ? 3 : 1.6), 0, 1.2), 12, dt);
  if (m.kind === 'skel' || m.kind === 'warden') {
    m.ph += m.spd * dt * (m.boss ? 2.0 : 3.3); const A = m.amt, ph = m.ph; legs(B, ph, A, 0.8, 0.62); B.hips.position.y = 0.75 + Math.abs(Math.sin(ph)) * 0.035 * A; const jit = Math.sin(T * 13 + m.x * 5) * 0.012; rot(B.spine, 0.12 + jit, Math.sin(ph) * 0.14 * A, 0); rot(B.head, 0.02, Math.sin(T * 1.3 + m.z) * 0.12, Math.sin(ph) * 0.06); rot(B.jaw, 0.1 + 0.1 * Math.max(0, Math.sin(T * 9 + m.x)));
    let aR = -0.45 + Math.sin(ph) * 0.3 * A, fR = -0.7, yR = -0.15, sw = 0.1, aL = -0.35 - Math.sin(ph) * 0.3 * A, fL = -0.8, yL = 0.1; if (m.guard || m.blockT > 0) { aL = -0.95; fL = -0.75; yL = -0.55; B.spine.rotation.y = 0.3; if (m.blockT > 0) { aL -= 0.35; B.spine.rotation.x -= 0.18; } }
    const st = m.state, two = m.kind === 'warden';
    if (st === 'wind' || st === 'w_slam') { const W = st === 'wind' ? m.windT : 1, k = smooth(0, W * 0.55, m.t); aR = lerp(aR, -2.85, k); fR = lerp(fR, -0.5, k); sw = lerp(sw, -0.5, k); B.spine.rotation.x = lerp(0.12, -0.24, k); B.spine.rotation.y = -0.35 * k; if (two) { aL = lerp(aL, -2.6, k); fL = lerp(fL, -0.6, k); yL = -0.3 * k; } }
    else if (st === 'strike') { const k = smooth(0, 0.11, m.t); aR = lerp(-2.85, -0.75, k); fR = lerp(-0.5, -0.12, k); sw = 0.9 * k; yR = lerp(-0.2, 0.45, k); B.spine.rotation.x = lerp(-0.24, 0.5, k); B.spine.rotation.y = lerp(-0.35, 0.45, k); }
    else if (st === 'recover' || st === 'charge') { const k = st === 'charge' ? 0 : smooth(m.boss ? 0.5 : 0.3, m.boss ? 1 : 0.7, m.t); aR = lerp(-0.7, aR, k); fR = lerp(-0.1, fR, k); sw = lerp(0.8, sw, k); B.spine.rotation.x = lerp(0.55, 0.12, k); if (two) aL = lerp(-0.8, aL, k); }
    else if (st === 'w_sweep') { const k = smooth(0, 0.6, m.t); aR = -1.5; fR = -0.1; yR = lerp(0, -1.5, k); sw = 1.5; B.spine.rotation.y = -0.8 * k; } else if (st === 'w_charge') { const k = smooth(0, 0.5, m.t); B.spine.rotation.x = 0.55 * k; B.hips.position.y -= 0.12 * k; aR = -0.2; B.legR.rotation.x = Math.sin(T * 16) * 0.35 * k; } else if (st === 'roar') { B.head.rotation.x = -0.5; B.jaw.rotation.x = 0.55; B.spine.rotation.x = -0.25; aR = -1.2; yR = -0.9; aL = -1.2; yL = 0.9; }
    else if (st === 'stun') { const k = Math.sin(clamp(m.t / m.stunT, 0, 1) * Math.PI); B.spine.rotation.x = -0.45 * k; B.head.rotation.x = -0.4 * k; aR = 0.2; aL = 0.1; }
    if (st === 'recover' && m.kind === 'warden' && m.t < 0.35) mesh.rotation.y += 0; rot(B.armR, aR, yR); rot(B.foreR, fR); rot(B.wpn, sw); rot(B.armL, aL, yL); rot(B.foreL, fL); rot(B.shd, -(aL + fL), -yL * 0.4);
    u.uRim.value = (m.boss ? 0.6 : 0.45) + (st === 'wind' ? 0.9 * smooth(0, m.windT, m.t) : 0);
  } else if (m.kind === 'rat') {
    m.ph += m.spd * dt * 5.2; const A = m.amt, p = m.ph; B.body.position.y = 0.23 + Math.abs(Math.sin(p)) * 0.05 * A; rot(B.body, Math.sin(p) * 0.12 * A, 0, 0); const cr = m.state === 'crouch' ? smooth(0, 0.18, m.t) : 0; if (cr) { B.body.position.y -= 0.07 * cr; B.body.rotation.x = 0.18 * cr; } if (m.state === 'dart') { B.body.rotation.x = -0.25; B.body.position.y = 0.3; } if (m.state === 'stun') B.body.rotation.z = 0.5;
    B.FL.rotation.x = Math.sin(p) * 0.9 * A; B.FR.rotation.x = Math.sin(p + 0.7) * 0.9 * A; B.BL.rotation.x = -Math.sin(p) * 0.9 * A; B.BR.rotation.x = -Math.sin(p + 0.7) * 0.9 * A; rot(B.head, (A < 0.2 ? Math.sin(T * 3 + m.x) * 0.18 : 0) - cr * 0.2, A < 0.2 ? Math.sin(T * 1.7 + m.z) * 0.4 : 0, 0); const w = T * (4 + A * 8) + m.x; rot(B.t1, 0.25, Math.sin(w) * 0.35); rot(B.t2, -0.1, Math.sin(w - 0.8) * 0.45); rot(B.t3, -0.15, Math.sin(w - 1.6) * 0.5); u.uRim.value = 0.7 + cr * 1.2;
  } else if (m.kind === 'bat') {
    const fl = Math.sin(T * (m.state === 'swoop' ? 22 : 14) + m.x * 4), cr = m.state === 'crouch' ? smooth(0, 0.25, m.t) : 0, sw = m.state === 'swoop' ? 1 : 0;
    B.body.position.y = 0.28 + fl * 0.045; rot(B.body, sw ? 0.38 : -0.28 * cr + 0.14 * m.amt, 0, Math.sin(T * 5 + m.z) * 0.1);
    rot(B.head, -0.15 - cr * 0.22, Math.sin(T * 3 + m.x) * 0.15, 0);
    const w1 = sw ? -0.35 : cr ? 0.9 : fl * 0.8, w2 = sw ? -0.45 : fl * 0.58 - 0.15;
    rot(B.wingL, 0, sw ? -0.48 : 0, w1); rot(B.tipL, 0, 0, w2); rot(B.wingR, 0, sw ? 0.48 : 0, -w1); rot(B.tipR, 0, 0, -w2);
    if (sw && fx() < 0.55) part(PK.puff, m.x + fx.r(-0.15, 0.15), m.air + 0.25, m.z + fx.r(-0.15, 0.15), fx.r(-0.4, 0.4), 0.3, fx.r(-0.4, 0.4), 0.3, 0.06, 0.32, 0.18, 0.36);
    u.uRim.value = 0.85 + cr * 1.3 + (m.scared ? 0.8 : 0);
  } else if (m.kind === 'mage' || m.kind === 'lich') {
    const bob = Math.sin(T * 3.1 + m.x * 2) * 0.08, st = m.state, cast = st === 'cast' || st === 'w_volley' || st === 'w_curse' || st === 'w_nova';
    B.hips.position.y = 0.68 + bob;
    rot(B.hips, 0.08 * m.amt, Math.sin(T * 1.8 + m.z) * 0.08, 0); rot(B.skirt, 0.18 * m.amt + Math.sin(T * 4.2 + m.x) * 0.09, 0, Math.cos(T * 3.5 + m.z) * 0.07);
    rot(B.spine, 0.06 + 0.08 * m.amt, 0, 0); rot(B.head, -0.04, Math.sin(T * 1.4 + m.z) * 0.14, 0);
    if (m.boss) rot(B.halo, 0, 0, T * (cast ? 4.2 : 1.4) + m.x); else rot(B.halo, 0, T * (cast ? 5.0 : 2.1) + m.x, 0.18);
    let aR = -0.65 + bob * 1.2, aL = -0.35 - bob * 1.2, stf = 0.2;
    if (cast) {
      const W = st === 'cast' ? m.castT : 0.9, k = smooth(0, W * 0.7, m.t);
      aR = lerp(aR, -2.55, k); aL = lerp(aL, -2.15, k); stf = lerp(0.2, -0.45, k); B.spine.rotation.x = lerp(0.06, -0.24, k);
      if (fx() < (m.boss ? 0.55 : 0.35)) { const a = fx() * TAU, q = 0.35 * m.scale; part(PK.spark, m.x + Math.sin(a) * q, (1.25 + fx() * 0.4) * m.scale * 0.7, m.z + Math.cos(a) * q, -Math.sin(a) * 0.9, 0.6, -Math.cos(a) * 0.9, 0.26, 0.06, ...HEX); }
    } else if (st === 'recover') {
      const k = smooth(0, 0.55, m.t); aR = lerp(-1.35, aR, k); aL = lerp(-1.1, aL, k); stf = lerp(1.15, 0.2, k); B.spine.rotation.x = lerp(0.28, 0.06, k);
    } else if (st === 'roar') { aR = -2.45; aL = -2.45; B.head.rotation.x = -0.4; B.spine.rotation.x = -0.26; }
    else if (st === 'stun') { const k = Math.sin(clamp(m.t / m.stunT, 0, 1) * Math.PI); B.spine.rotation.x = -0.45 * k; aR = 0.1; aL = 0.1; }
    rot(B.armR, aR, -0.15, 0); rot(B.armL, aL, 0.15, 0); rot(B.staff, -R90 - aR + stf, 0, 0);
    if (m.boss && fx() < 0.2) part(PK.ember, m.x + fx.r(-0.5, 0.5), 0.3 + fx() * 0.6, m.z + fx.r(-0.5, 0.5), 0, 0.8, 0, 0.55, 0.06, ...HEX);
    u.uRim.value = (m.boss ? 0.85 : 0.78) + (cast ? 1.25 * smooth(0, 0.7, m.t) : 0);
  } else if (m.kind === 'golem') {
    m.ph += m.spd * dt * 2.3; const A = m.amt, p = m.ph, st = m.state;
    B.hips.position.y = 0.58 + Math.abs(Math.sin(p)) * 0.05 * A; rot(B.hips, 0, Math.sin(p) * 0.13 * A, Math.cos(p) * 0.07 * A);
    B.legL.rotation.x = -Math.sin(p) * 0.54 * A; B.legR.rotation.x = Math.sin(p) * 0.54 * A;
    rot(B.spine, 0.12 + 0.06 * A, -Math.sin(p) * 0.14 * A, 0); rot(B.head, -0.05, Math.sin(T * 1.1 + m.x) * 0.1, 0);
    let aL = -0.25 - Math.sin(p) * 0.45 * A, aR = -0.25 + Math.sin(p) * 0.45 * A, fL = -0.35, fR = -0.35;
    if (st === 'w_pound') { const k = smooth(0, m.poundT * 0.7, m.t); aL = lerp(aL, -2.85, k); aR = lerp(aR, -2.85, k); fL = fR = lerp(-0.35, -0.18, k); B.spine.rotation.x = lerp(0.12, -0.30, k); if (fx() < 0.35) part(PK.ember, m.x + fx.r(-0.4, 0.4), 1.4, m.z + fx.r(-0.4, 0.4), fx.r(-0.4, 0.4), 0.7, fx.r(-0.4, 0.4), 0.35, 0.06, 2.6, 1.0, 0.2); }
    else if (st === 'recover') { const k = smooth(0.35, 0.9, m.t); aL = lerp(-0.9, aL, k); aR = lerp(-0.9, aR, k); B.spine.rotation.x = lerp(0.48, 0.12, k); }
    else if (st === 'stun') { const k = Math.sin(clamp(m.t / m.stunT, 0, 1) * Math.PI); B.spine.rotation.x = -0.38 * k; aL = aR = 0.2; }
    rot(B.armL, aL, 0.1, -0.08); rot(B.armR, aR, -0.1, 0.08); rot(B.foreL, fL); rot(B.foreR, fR);
    u.uRim.value = 0.58 + (st === 'w_pound' ? 1.2 * smooth(0, m.poundT, m.t) : 0);
  } else if (m.kind === 'goblin' || m.kind === 'orc') {
    const orc = m.kind === 'orc'; m.ph += m.spd * dt * (orc ? 2.5 : 4.2); const A = m.amt, p = m.ph, st = m.state;
    B.hips.position.y = (orc ? 0.62 : 0.50) + Math.abs(Math.sin(p)) * (orc ? 0.05 : 0.045) * A;
    B.legL.rotation.x = -Math.sin(p) * (orc ? 0.62 : 0.72) * A; B.legR.rotation.x = Math.sin(p) * (orc ? 0.62 : 0.72) * A;
    B.shinL.rotation.x = Math.max(0, Math.sin(p)) * 0.8 * A; B.shinR.rotation.x = Math.max(0, -Math.sin(p)) * 0.8 * A;
    rot(B.spine, (orc ? 0.16 : 0.24) + 0.08 * A, Math.sin(p) * 0.18 * A, Math.sin(p) * 0.06 * A);
    rot(B.head, -0.08 + (st === 'wind' ? -0.15 : 0), Math.sin(T * (orc ? 1.8 : 2.8) + m.z) * 0.16, 0);
    B.jaw.rotation.x = st === 'wind' || st === 'strike' ? 0.42 : 0.08 + Math.max(0, Math.sin(T * 3 + m.x)) * 0.12;
    let aR = -0.35 + Math.sin(p) * 0.45 * A, yR = -0.1, fR = -0.35, wpn = 0.15, aL = -0.32 - Math.sin(p) * 0.45 * A, fL = -0.4;
    if (st === 'wind') { const k = smooth(0, m.windT * 0.65, m.t); aR = lerp(aR, orc ? -2.6 : -2.1, k); yR = lerp(yR, -0.5, k); fR = lerp(-0.35, -0.85, k); wpn = lerp(0.15, -0.55, k); B.spine.rotation.y = -0.55 * k; if (orc) { aL = lerp(aL, -2.0, k); fL = lerp(-0.4, -0.9, k); } }
    else if (st === 'strike') { const k = smooth(0, 0.12, m.t); aR = lerp(orc ? -2.6 : -2.1, -0.65, k); yR = lerp(-0.5, 0.65, k); fR = lerp(-0.85, -0.15, k); wpn = 0.9 * k; B.spine.rotation.y = lerp(-0.55, 0.62, k); B.spine.rotation.x += 0.35 * k; }
    else if (st === 'recover') { const k = smooth(0.25, 0.7, m.t); aR = lerp(-0.7, aR, k); B.spine.rotation.x = lerp(0.45, 0.16, k); }
    else if (st === 'stun') { const k = Math.sin(clamp(m.t / m.stunT, 0, 1) * Math.PI); B.spine.rotation.x = -0.45 * k; aR = aL = 0.2; }
    rot(B.armR, aR, yR, 0); rot(B.foreR, fR); rot(B.armL, aL, 0.16, 0); rot(B.foreL, fL); rot(B.wpn, wpn, 0, 0);
    u.uRim.value = (orc ? 0.55 : 0.65) + (st === 'wind' ? 1.0 * smooth(0, m.windT, m.t) : 0);
  } else if (m.kind === 'gargoyle') {
    const fl = Math.sin(T * (m.state === 'swoop' ? 16 : 9.2) + m.x * 3), st = m.state, cr = st === 'w_pound' ? smooth(0, m.poundT * 0.6, m.t) : 0;
    B.hips.position.y = 0.44 + fl * 0.055; rot(B.spine, 0.22 + 0.16 * m.amt - 0.38 * cr, 0, Math.sin(T * 4 + m.z) * 0.08);
    rot(B.head, -0.16 - cr * 0.22, Math.sin(T * 2 + m.x) * 0.14, 0); B.jaw.rotation.x = 0.12 + cr * 0.42;
    const w1 = cr ? 0.92 : fl * 0.66, w2 = cr ? -0.42 : fl * 0.52 - 0.18;
    rot(B.wingL, 0, -0.14, w1); rot(B.tipL, 0, -0.1, w2); rot(B.wingR, 0, 0.14, -w1); rot(B.tipR, 0, 0.1, -w2);
    rot(B.armL, -0.4 - cr * 1.45, 0.15, -0.1); rot(B.foreL, -0.45 - cr * 0.35);
    rot(B.armR, -0.4 - cr * 1.45, -0.15, 0.1); rot(B.foreR, -0.45 - cr * 0.35);
    rot(B.legL, 0.18 - fl * 0.14, 0, 0); rot(B.legR, 0.18 + fl * 0.14, 0, 0);
    rot(B.tail1, Math.sin(T * 4 + m.x) * 0.16, Math.cos(T * 3 + m.z) * 0.24, 0); rot(B.tail2, Math.sin(T * 4 + m.x - 1) * 0.22, Math.cos(T * 3 + m.z - 1) * 0.3, 0);
    u.uRim.value = 0.68 + cr * 1.25;
  } else if (m.kind === 'snake') {
    m.ph += (2.0 + m.spd * 2.5) * dt; const p = m.ph, st = m.state, cr = st === 'crouch' ? smooth(0, 0.25, m.t) : 0, lg = st === 'dart' ? 1 : 0;
    rot(B.body, 0, Math.sin(p) * 0.24, 0);
    rot(B.neck1, lg ? 0.42 : -0.24 * cr + Math.sin(p) * 0.06, Math.sin(p - 0.4) * 0.15, 0);
    rot(B.neck2, lg ? 0.35 : -0.18 * cr + Math.cos(p) * 0.05, Math.sin(p - 0.8) * 0.14, 0);
    rot(B.head, lg ? -0.42 : 0.22 * cr, Math.sin(p) * 0.10, 0);
    B.jaw.rotation.x = lg ? 0.62 : cr ? 0.38 : 0.06 + Math.max(0, Math.sin(T * 5 + m.x)) * 0.14;
    rot(B.t1, 0, Math.sin(p - 0.8) * 0.42, 0); rot(B.t2, 0, Math.sin(p - 1.6) * 0.52, 0); rot(B.t3, 0, Math.sin(p - 2.4) * 0.58, 0); rot(B.t4, 0, Math.sin(p - 3.2) * 0.64, 0);
    u.uRim.value = 0.72 + cr * 1.3;
  } else if (m.kind === 'ghost') {
    const bob = Math.sin(T * 3.6 + m.x * 2) * 0.10, st = m.state, cast = st === 'cast';
    B.hips.position.y = 0.56 + bob;
    rot(B.hips, 0.14 * m.amt, Math.sin(T * 2.0 + m.z) * 0.10, Math.cos(T * 2.4 + m.x) * 0.08);
    rot(B.skirt, 0.22 * m.amt + Math.sin(T * 4.8 + m.x) * 0.12, 0, Math.cos(T * 3.8 + m.z) * 0.09);
    rot(B.tail1, 0.25 + Math.sin(T * 5.6 + m.z) * 0.20, Math.cos(T * 4.2 + m.x) * 0.18, 0);
    rot(B.tail2, 0.22 + Math.sin(T * 5.6 + m.z - 1) * 0.26, Math.cos(T * 4.2 + m.x - 1) * 0.24, 0);
    rot(B.halo, Math.sin(T * 1.7 + m.x) * 0.25, T * (cast ? 4.8 : 2.2) + m.z, 0.15);
    const ar = cast ? lerp(-0.5, -2.0, smooth(0, m.castT * 0.7, m.t)) : -0.52 + bob * 1.3;
    rot(B.armL, ar, 0.2, -0.14); rot(B.foreL, cast ? -0.35 : -0.55 + Math.sin(T * 4 + m.x) * 0.12);
    rot(B.armR, ar, -0.2, 0.14); rot(B.foreR, cast ? -0.35 : -0.55 - Math.sin(T * 4 + m.x) * 0.12);
    if (fx() < 0.22) part(PK.dust, m.x + fx.r(-0.22, 0.22), m.air + 0.35 + fx() * 0.5, m.z + fx.r(-0.22, 0.22), fx.r(-0.2, 0.2), 0.35, fx.r(-0.2, 0.2), 0.55, 0.055, 0.35, 0.9, 1.35);
    u.uRim.value = 0.92 + (cast ? 1.15 : 0) + Math.sin(T * 5 + m.x) * 0.18;
  } else if (m.kind === 'demon') {
    m.ph += m.spd * dt * 2.4; const A = m.amt, p = m.ph, st = m.state, fl = Math.sin(T * 6.5 + m.x * 3);
    B.hips.position.y = 0.66 + Math.abs(Math.sin(p)) * 0.055 * A;
    B.legL.rotation.x = -Math.sin(p) * 0.56 * A; B.legR.rotation.x = Math.sin(p) * 0.56 * A;
    B.shinL.rotation.x = Math.max(0, Math.sin(p)) * 0.65 * A; B.shinR.rotation.x = Math.max(0, -Math.sin(p)) * 0.65 * A;
    rot(B.spine, 0.12 + 0.08 * A, -Math.sin(p) * 0.12 * A, 0);
    rot(B.head, -0.05, Math.sin(T * 1.6 + m.z) * 0.12, 0);
    B.jaw.rotation.x = st === 'w_pound' || st === 'cast' ? 0.45 : 0.08 + Math.max(0, Math.sin(T * 2.5 + m.x)) * 0.12;
    const wg = st === 'w_pound' || st === 'cast' ? 0.55 : 0.22 + fl * 0.24, wt = st === 'w_pound' || st === 'cast' ? -0.25 : fl * 0.22 - 0.18;
    rot(B.wingL, 0, -0.18, wg); rot(B.tipL, 0, -0.12, wt); rot(B.wingR, 0, 0.18, -wg); rot(B.tipR, 0, 0.12, -wt);
    rot(B.tail1, 0.14, Math.sin(T * 4.2 + m.x) * 0.30, 0); rot(B.tail2, 0.18, Math.sin(T * 4.2 + m.x - 1.1) * 0.38, 0);
    let aL = -0.35 - Math.sin(p) * 0.38 * A, aR = -0.35 + Math.sin(p) * 0.38 * A, fL = -0.45, fR = -0.45;
    if (st === 'w_pound' || st === 'cast') { const W = st === 'cast' ? m.castT : m.poundT, k = smooth(0, W * 0.7, m.t); aL = lerp(aL, -2.5, k); aR = lerp(aR, -2.5, k); fL = fR = lerp(-0.45, -0.8, k); B.spine.rotation.x = lerp(0.12, -0.28, k); if (fx() < 0.4) part(PK.ember, m.x + fx.r(-0.35, 0.35), 1.25, m.z + fx.r(-0.35, 0.35), fx.r(-0.4, 0.4), 0.9, fx.r(-0.4, 0.4), 0.35, 0.06, 2.8, 0.9, 0.15); }
    else if (st === 'recover') { const k = smooth(0.3, 0.85, m.t); aL = lerp(-1.1, aL, k); aR = lerp(-1.1, aR, k); B.spine.rotation.x = lerp(0.38, 0.12, k); }
    else if (st === 'stun') { const k = Math.sin(clamp(m.t / m.stunT, 0, 1) * Math.PI); B.spine.rotation.x = -0.4 * k; aL = aR = 0.2; }
    rot(B.armL, aL, 0.12, -0.08); rot(B.foreL, fL); rot(B.armR, aR, -0.12, 0.08); rot(B.foreR, fR);
    if (fx() < 0.18) part(PK.ember, m.x + fx.r(-0.3, 0.3), 0.8 + fx() * 0.4, m.z + fx.r(-0.3, 0.3), 0, 0.8, 0, 0.45, 0.055, 2.6, 0.7, 0.12);
    u.uRim.value = 0.72 + (st === 'w_pound' || st === 'cast' ? 1.25 : 0);
  } else { // jelly: squash before the jump, stretch in the air
    const wob = Math.sin(T * 6 + m.x * 3) * 0.035, s = m.air > 0.05 ? 1.16 : 1 - 0.27 * m.sq + wob, q = 1 / Math.sqrt(s); m.sy = damp(m.sy || 1, s, 16, dt); m.sx = damp(m.sx || 1, q, 16, dt); B.body.scale.set(m.sx, m.sy, m.sx); u.uRim.value = 1.0 + (m.scared ? 1 : 0);
  }
}
