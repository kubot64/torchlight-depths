// ================================================================ movement of the bodies
const rot = (b, x, y = 0, z = 0) => b.rotation.set(x, y, z), tipV = new V3();
function legs(B, ph, amt, lift = 0.95, sw = 0.72) {
  B.legL.rotation.x = -Math.sin(ph) * sw * amt; B.legR.rotation.x = Math.sin(ph) * sw * amt; B.shinL.rotation.x = amt * lift * Math.max(0, Math.cos(ph)) + 0.06; B.shinR.rotation.x = amt * lift * Math.max(0, -Math.cos(ph)) + 0.06;
}
function poseHero(dt) {
  const h = hero, B = h.rig.B, mesh = h.rig.mesh, want = h.state === 'roll' ? 0 : clamp(h.spd / BASE.speed, 0, 1.15); h.amt = damp(h.amt, want, 14, dt); const A = h.amt, ph = h.ph, T = U.uTime.value;
  mesh.position.set(h.x, h.y, h.z); mesh.rotation.set(0, h.a, 0);
  // which way the body moves against the way it faces: legs run backwards when it backs off
  const fwd = h.vx * Math.sin(h.a) + h.vz * Math.cos(h.a) >= -0.2 ? 1 : -1; legs(B, ph * fwd, A);
  const bob = Math.abs(Math.sin(ph)) * 0.055 * A, br = Math.sin(T * 2.1) * 0.012; B.hips.position.y = 0.76 + bob; rot(B.hips, 0, Math.sin(ph) * 0.1 * A, 0); rot(B.spine, 0.06 + 0.13 * A + br, -Math.sin(ph) * 0.16 * A, Math.cos(ph) * 0.03 * A); rot(B.head, -0.04 - 0.08 * A, Math.sin(ph) * 0.08 * A + Math.sin(T * 0.7) * 0.12 * (1 - A), 0);
  let aL = -1.42 + Math.sin(ph) * 0.1 * A + br, fL = -1.02, yL = 0.22, aR = -0.18 + Math.sin(ph) * 0.42 * A, fR = -0.5 - 0.15 * A, yR = -0.12, sw = -0.35, swy = 0, tilt = 0.12 + Math.sin(ph * 1 + 0.6) * 0.16 * A - 0.1 * A, tx = 0;
  if (h.state === 'attack') {
    const D = ATK[h.combo], t = h.t, k = clamp((t - D.hit * 0.55) / (D.end - D.hit * 0.55), 0, 1), e = 1 - Math.pow(1 - k, 2.4), r = smooth(D.end, D.d, t), w = smooth(0, D.hit * 0.6, t);
    if (h.combo === 0) { yR = lerp(lerp(-0.12, -1.75, w), 1.35, e); aR = lerp(-1.25, -1.5, e); fR = lerp(-0.9, -0.12, e); sw = -(aR + fR) - 0.1; B.spine.rotation.y = lerp(-0.65 * w, 0.75, e); }
    else if (h.combo === 1) { yR = lerp(1.35, -1.75, e); aR = -1.45; fR = -0.15; sw = -(aR + fR); B.spine.rotation.y = lerp(0.75, -0.7, e); yL = lerp(0.9, -0.75, e); aL = lerp(-1.35, -1.55, e); fL = lerp(-0.9, -0.1, e); tilt = lerp(0.1, 0.95, Math.sin(e * Math.PI)); }
    else { yR = lerp(-1.2 * w, -1.45, e); aR = -1.52; fR = -0.05; sw = -(aR + fR); mesh.rotation.y = h.a - 0.9 * w + e * (TAU + 0.9); B.hips.position.y -= 0.1 * Math.sin(k * Math.PI); yL = 0.9; aL = -1.5; fL = -0.4; tilt = 0.5 * Math.sin(k * Math.PI); }
    if (r > 0) { yR = lerp(yR, -0.12, r); aR = lerp(aR, -0.18, r); fR = lerp(fR, -0.5, r); sw = lerp(sw, -0.35, r); yL = lerp(yL, 0.22, r); aL = lerp(aL, -1.42, r); fL = lerp(fL, -1.02, r); B.spine.rotation.y *= 1 - r; }
    B.spine.rotation.x += 0.16; B.legL.rotation.x = lerp(B.legL.rotation.x, -0.55, 0.6 * (1 - r)); B.shinL.rotation.x = lerp(B.shinL.rotation.x, 0.4, 0.6 * (1 - r)); B.legR.rotation.x = lerp(B.legR.rotation.x, 0.45, 0.6 * (1 - r));
  } else if (h.state === 'roll') {
    const k = clamp(h.t / 0.4, 0, 1), c = Math.sin(k * Math.PI); mesh.rotation.x = 0; B.hips.rotation.set(k * TAU, 0, 0); B.hips.position.y = lerp(0.76, 0.42, Math.min(1, c * 1.6)); B.spine.rotation.x = 0.95 * c; B.head.rotation.x = 0.5 * c; B.legL.rotation.x = B.legR.rotation.x = -1.75 * c; B.shinL.rotation.x = B.shinR.rotation.x = 1.8 * c; aR = -0.7; fR = -1.2 * c; aL = -1.5 + 0.5 * c;
  } else if (h.state === 'hurt') { const k = Math.sin(clamp(h.t / 0.3, 0, 1) * Math.PI); B.spine.rotation.x -= 0.6 * k; B.head.rotation.x -= 0.3 * k; aR -= 0.5 * k; tx = -0.12 * k; }
  else if (h.state === 'drink') { const k = Math.sin(clamp(h.t / 0.72, 0, 1) * Math.PI); aR = lerp(aR, -1.7, k); fR = lerp(fR, -1.7, k); yR = 0.35 * k; B.head.rotation.x -= 0.45 * k; sw = lerp(sw, 2.2, k); }
  else if (h.state === 'dead') { const k = smooth(0.05, 0.75, h.t), q = smooth(0.7, 0.85, h.t); B.hips.rotation.set(-1.48 * k, 0, 0.25 * k); B.hips.position.y = lerp(0.76, 0.17, k * k) + Math.sin(q * Math.PI) * 0.03; aR = lerp(aR, -0.4, k); yR = -0.9 * k; fR = lerp(fR, -0.1, k); aL = lerp(aL, -0.5, k); yL = 1.0 * k; fL = lerp(fL, -0.2, k); tilt = lerp(tilt, 1.4, k); B.legL.rotation.x = 0.25 * k; B.legR.rotation.x = -0.1 * k; }
  rot(B.armL, aL, yL, 0); rot(B.foreL, fL); rot(B.armR, aR, yR, 0); rot(B.foreR, fR); rot(B.sword, sw, swy, 0); rot(B.torch, -R90 - aL - fL + tilt + tx, 0, -Math.sin(ph) * 0.12 * A);
  // cloak: three stiff panels that trail behind the movement
  const lag = clamp(h.spd * 0.12, 0, 0.9) * (fwd > 0 ? 1 : -0.2) + (h.state === 'attack' && h.combo === 2 ? 0.5 : 0); const C = h.cape; C[0] = damp(C[0], 0.1 + lag * 0.62, 9, dt); C[1] = damp(C[1], 0.05 + lag * 0.42, 6.5, dt); C[2] = damp(C[2], lag * 0.35, 5, dt); const wv = Math.sin(T * 7 + ph) * 0.05 * (0.4 + A);
  rot(B.cl1, C[0] + wv - B.spine.rotation.x * 0.4, 0, Math.sin(ph) * 0.05 * A); rot(B.cl2, C[1] - wv, 0, 0); rot(B.cl3, C[2] + wv * 1.6, 0, 0);
  h.rig.u.uFlash.value = h.flash * 0.75; const bl = h.inv > 0 && h.state !== 'roll' && h.state !== 'dead' && Math.floor(T * 18) % 2; h.rig.u.uRim.value = 0.3 + (bl ? 1.6 : 0) + h.lv.heart * 0.02;
  mesh.updateMatrixWorld(true); tipV.set(0, 0, 0.5).applyMatrix4(B.torch.matrixWorld);
}
function poseMon(m, dt) {
  const B = m.rig.B, mesh = m.rig.mesh, u = m.rig.u, T = U.uTime.value; u.uFlash.value = m.flash; const rise = m.rise > 0 ? 1 - m.rise / 0.8 : 1; mesh.position.set(m.x, m.air + (rise < 1 ? (rise - 1) * 1.5 * m.scale : 0), m.z); mesh.rotation.y = m.a; m.amt = damp(m.amt, clamp(m.spd / (m.kind === 'rat' ? 3 : 1.6), 0, 1.2), 12, dt);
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
  } else { // jelly: squash before the jump, stretch in the air
    const wob = Math.sin(T * 6 + m.x * 3) * 0.035, s = m.air > 0.05 ? 1.16 : 1 - 0.27 * m.sq + wob, q = 1 / Math.sqrt(s); m.sy = damp(m.sy || 1, s, 16, dt); m.sx = damp(m.sx || 1, q, 16, dt); B.body.scale.set(m.sx, m.sy, m.sx); u.uRim.value = 1.0 + (m.scared ? 1 : 0);
  }
}
