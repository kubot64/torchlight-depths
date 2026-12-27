// ---------------------------------------------------------------- turns a level into meshes and bakes the light of every torch into them
const LMR = 4; // light map cells per unit
const World = { group: null, level: null };

function buildWorld(L) {
  if (World.group) { scene.remove(World.group); World.group.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); U.uLM.value.dispose(); U.uLD.value.dispose(); }
  const G = World.group = new THREE.Group(); World.level = L; scene.add(G);
  const dim = Math.max(0.62, 1 - (L.depth - 1) * 0.045); U.uAmb.value.set(...L.th.amb.map((v, i) => v * dim * [1, 1, 1.03][i])); postMat.uniforms.uCool.value = Math.min(0.5, L.depth * 0.04);
  if (L.loop) L.lights.forEach(l => { l.I *= Math.max(0.8, 1 - L.loop * 0.06); });
  bakeMaps(L);
  moonPanes.length = 0;
  const areas = L.rooms.map(R => ({ i: R.i, x0: R.x0 - 3, z0: R.z0 - 3, x1: R.x1 + 3, z1: R.z1 + 3, R })).concat(L.corr.map(C => C.hor ? { i: C.i, x0: C.s, z0: C.k - 3, x1: C.e, z1: C.k + 4, R: C } : { i: C.i, x0: C.k - 3, z0: C.s, x1: C.k + 4, z1: C.e, R: C }));
  const owner = new Int16Array(GW * GH).fill(-1); // each cell is drawn by one area
  areas.forEach((a, k) => { for (let z = Math.max(0, a.z0); z <= Math.min(GH - 1, a.z1); z++) for (let x = Math.max(0, a.x0); x <= Math.min(GW - 1, a.x1); x++) { const i = z * GW + x; if (owner[i] < 0 || L.room[i] === a.i) owner[i] = k; } });
  areas.forEach((a, k) => {
    const solid = new Geo(), floor = new Geo(), shade = new Geo(); a.k = k;
    buildStone(L, a, k, owner, solid, floor, shade);
    for (const p of L.props) if (p.R === a.R) buildProp(L, p, solid, shade);
    if (a.R === L.exit) (L.portals || [L.stairs]).forEach(st => buildStairs(L, solid, st));
    if (solid.p.length) { const g = solid.build(); bakeVerts(L, g); const m = new THREE.Mesh(g, matSolid); m.receiveShadow = true; G.add(m); }
    if (floor.p.length) { const m = new THREE.Mesh(floor.build(), matFloor); m.receiveShadow = true; G.add(m); }
    if (shade.p.length) { const m = new THREE.Mesh(shade.build(), matProxy); m.castShadow = true; G.add(m); }
  });
  if (moonPanes.length) { // moonlight: the pattern of the grate on the floor and a faint shaft
    const g = new Geo(); for (const [x, z] of moonPanes) { const d = 0.26; g.quad([x - d, 0.015, z + d], [x + d, 0.015, z + d], [x + d, 0.015, z - d], [x - d, 0.015, z - d], [1, 1, 1], 1); g.quad([x - d, 0, z + d], [x + d, 0, z + d], [x + d - 0.9, 4.6, z + d - 0.5], [x - d - 0.9, 4.6, z + d - 0.5], [1, 1, 1], 0); g.quad([x + d, 0, z + d], [x + d, 0, z - d], [x + d - 0.9, 4.6, z - d - 0.5], [x + d - 0.9, 4.6, z + d - 0.5], [1, 1, 1], 0); }
    G.add(new THREE.Mesh(g.build(), matMoon));
  }
}
const matMoon = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'attribute float aGlow; varying float g; varying vec3 w; void main(){ g=aGlow; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying float g; varying vec3 w; void main(){ float a=g>.5?.30:.030*(1.-w.y/4.6)*smoothstep(0.,.5,w.y); gl_FragColor=vec4(vec3(.42,.62,1.)*a,1.); }' });

function buildStone(L, a, k, owner, solid, floor, shade) {
  const { th, hmap } = L, id = L.id, H = (x, z) => x < 0 || z < 0 || x >= GW || z >= GH ? 0 : hmap[id(x, z)], F = L.F, st = th.stone;
  const isWall = (x, z) => x >= 0 && z >= 0 && x < GW && z < GH && !L.floor[id(x, z)] && hmap[id(x, z)] > 0;
  const own = (x, z) => x >= 0 && z >= 0 && x < GW && z < GH && owner[id(x, z)] === k;
  const mossy = (x, y, z) => th.moss * smooth(0.45, 0.75, wn(x + y, z - y, 0.55)) * (y < 0.9 ? 1 : 0.35);
  const stone = (x, y, z, k0 = 1) => { const b = k0 * (0.74 + fx() * 0.42) * (0.82 + 0.36 * wn(x + y * 0.7, z + y * 0.4, 0.3)), m = mossy(x, y, z), w = (fx() - 0.5) * 0.05; return [lerp(st[0] * b * (1 + w), 0.13, m), lerp(st[1] * b, 0.22, m), lerp(st[2] * b * (1 - w), 0.09, m)]; };
  const dark = st.map(v => v * 0.2);
  // courses of uneven blocks along one run of wall
  const face = (horizontal, line, s, e, y0, y1) => {
    const f = line; if (horizontal) solid.quad([s, y0, f], [e, y0, f], [e, y1, f], [s, y1, f], dark); else solid.quad([f, y0, e], [f, y0, s], [f, y1, s], [f, y1, e], dark);
    let y = y0; while (y < y1 - 0.05) {
      let ch = 0.4 + fx() * 0.18; if (y + ch > y1 - 0.2) ch = y1 - y; let q = s;
      while (q < e - 0.02) { let w = 0.55 + fx() * 0.75; if (q + w > e - 0.3) w = e - q; const d = fx() < 0.06 ? 0.006 : 0.03 + fx() * 0.085, g = 0.018, c = stone(horizontal ? q : f, y, horizontal ? f : q);
        { if (horizontal) solid.block(q + g, y + g, f - 0.06, q + w - g, y + ch - g, f + d, c, 0.016); else solid.block(f - 0.06, y + g, q + g, f + d, y + ch - g, q + w - g, c, 0.016); } q += w; }
      y += ch;
    }
  };
  for (let z = Math.max(0, a.z0); z <= Math.min(GH - 1, a.z1); z++) { // faces that look south
    let s = null; for (let x = Math.max(0, a.x0); x <= a.x1 + 1; x++) { const h = H(x, z), on = own(x, z) && isWall(x, z) && H(x, z + 1) < h - 0.1 && !(isWall(x, z + 1) && H(x, z + 1) >= h); if (on && s && s.h === h) continue; if (s) { face(true, z + 0.5, s.x - 0.5, x - 0.5, 0, s.h); s = null; } if (on) s = { x, h }; }
  }
  for (let x = Math.max(0, a.x0); x <= Math.min(GW - 1, a.x1); x++) { // faces that look east
    let s = null; for (let z = Math.max(0, a.z0); z <= a.z1 + 1; z++) { const h = H(x, z), on = own(x, z) && isWall(x, z) && H(x + 1, z) < h - 0.1; if (on && s && s.h === h) continue; if (s) { face(false, x + 0.5, s.z - 0.5, z - 0.5, 0, s.h); s = null; } if (on) s = { z, h }; }
  }
  for (let z = Math.max(0, a.z0); z <= Math.min(GH - 1, a.z1); z++) for (let x = Math.max(0, a.x0); x <= Math.min(GW - 1, a.x1); x++) {
    if (!own(x, z)) continue; const i = id(x, z);
    if (isWall(x, z)) { // cap stones
      const h = H(x, z), n = 2; for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) { const g = 0.015, t = h + fx() * 0.07; solid.block(x - 0.5 + u / n + g, h - 0.05, z - 0.5 + v / n + g, x - 0.5 + (u + 1) / n - g, t, z - 0.5 + (v + 1) / n - g, stone(x + u, h, z + v, h > 1 ? 0.72 : 0.9), 0.012, 4); }
      solid.quad([x - 0.5, h - 0.03, z + 0.5], [x + 0.5, h - 0.03, z + 0.5], [x + 0.5, h - 0.03, z - 0.5], [x - 0.5, h - 0.03, z - 0.5], dark);
      shade.add(SH.box, M(x, h / 2, z, 0, 0, 0, 1, h, 1), [0, 0, 0]);
    } else if (!L.floor[i]) { // raw rock outside the rooms, fading into the dark
      let d = 9; for (let p = -4; p <= 4; p++) for (let q = -4; q <= 4; q++) if (F(x + p, z + q)) d = Math.min(d, Math.hypot(p, q)); if (d > 4.3) continue; const b = smooth(4.4, 1.2, d) * 0.5;
      const y = (u, v) => 0.24 + wn(u, v, 0.9) * 0.34; for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { const X = x - 0.5 + u / 2, Z = z - 0.5 + v / 2, B = b * (0.6 + 0.6 * wn(X, Z, 1.7)); solid.quad([X, y(X, Z + 0.5), Z + 0.5], [X + 0.5, y(X + 0.5, Z + 0.5), Z + 0.5], [X + 0.5, y(X + 0.5, Z), Z], [X, y(X, Z), Z], st.map(q => q * B)); }
    } else if (L.block[i] !== 2) { // flagstones, darker towards the walls, with moss and damp
      const N = 2, near = (px, pz) => { let o = 1; for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isWall(x + ax, z + az)) { const d = ax ? 0.5 - (px - x) * ax : 0.5 - (pz - z) * az; o = Math.min(o, 0.52 + d * 0.9); } return Math.min(1, o); };
      const col = (px, pz) => { const m = th.moss * smooth(0.5, 0.78, wn(px, pz, 0.42)) * 0.9, b = near(px, pz) * (0.74 + 0.5 * wn(px, pz, 0.23)), c = th.floor; return [lerp(c[0], 0.15, m) * b, lerp(c[1], 0.235, m) * b, lerp(c[2], 0.10, m) * b]; };
      for (let u = 0; u < N; u++) for (let v = 0; v < N; v++) {
        const X = x - 0.5 + u / N, Z = z - 0.5 + v / N, e = 1 / N, q = [[X, Z + e], [X + e, Z + e], [X + e, Z], [X, Z + e], [X + e, Z], [X, Z]];
        for (const [px, pz] of q) { const c = col(px, pz); floor.p.push(px, 0, pz); floor.n.push(0, 1, 0); floor.c.push(...c); floor.g.push(0); }
      }
    }
  }
}

// ---- props -----------------------------------------------------------------------------------------------------------------
const IRON = [0.16, 0.165, 0.18], BONE = [0.62, 0.56, 0.45], GOLD = [0.85, 0.58, 0.16];
function buildProp(L, p, g, shade) {
  const { th } = L, r = RNG(p.seed + 1), { x, z, a, s } = p, W = th.wood, S = th.stone, B = (geo, X, Y, Z, rx, ry, rz, sx, sy, sz, c, gl = 0, j = 0.18) => g.add(geo, base.clone().multiply(M(X, Y, Z, rx, ry, rz, sx, sy, sz)), c, gl, j);
  let base = M(x, 0, z, 0, a, 0, s); const dk = (c, k) => c.map(v => v * k);
  const shadow = (geo, m) => shade.add(geo, m, [0, 0, 0]);
  switch (p.kind) {
    case 'sconce': { base = M(x, 0, z, 0, p.north ? 0 : Math.PI / 2, 0); B(SH.box, 0, 1.42, 0.1, 0, 0, 0, 0.16, 0.42, 0.08, IRON); B(SH.box, 0, 1.34, 0.22, 0, 0, 0, 0.06, 0.06, 0.24, IRON); B(SH.flare, 0, 1.6, 0.34, 0, 0, 0, 0.12, 0.2, 0.12, dk(IRON, 1.3)); B(SH.cyl6, 0, 1.45, 0.34, 0, 0, 0, 0.05, 0.4, 0.05, W); break; }
    case 'brazier': { base = M(x, 0, z, 0, a, 0); for (let k = 0; k < 3; k++) { const q = k * TAU / 3; B(SH.cyl6, Math.sin(q) * 0.2, 0.3, Math.cos(q) * 0.2, 0.3 * Math.cos(q), 0, -0.3 * Math.sin(q), 0.03, 0.62, 0.03, IRON); } B(SH.flare, 0, 0.68, 0, 0, 0, 0, 0.34, 0.24, 0.34, dk(IRON, 1.25)); B(SH.tor, 0, 0.8, 0, Math.PI / 2, 0, 0, 0.32, 0.32, 0.32, IRON); for (let k = 0; k < 6; k++) B(SH.ico, r.r(-0.18, 0.18), 0.8, r.r(-0.18, 0.18), 0, r(), 0, 0.09, 0.07, 0.09, [0.12, 0.05, 0.03], r.r(0.5, 1.3)); shadow(SH.cyl, M(x, 0.62, z, 0, 0, 0, 0.28, 0.24, 0.28)); break; }
    case 'pillar': { base = M(x, 0, z, 0, 0, 0); B(SH.box, 0, 0.13, 0, 0, 0, 0, 0.92, 0.26, 0.92, dk(S, 0.95)); B(SH.box, 0, 0.32, 0, 0, 0, 0, 0.78, 0.14, 0.78, S); let y = 0.39; while (y < 2.6) { const h = r.r(0.4, 0.6), c = dk(S, r.r(0.82, 1.14)); B(SH.cyl12, r.r(-0.012, 0.012), y + h / 2, 0, 0, r.r(0, 1), 0, 0.33, h - 0.03, 0.33, c, 0, 0.1); B(SH.cyl12, 0, y + h / 2, 0, 0, 0, 0, 0.3, h, 0.3, dk(S, 0.25)); y += h; } B(SH.box, 0, y + 0.08, 0, 0, 0, 0, 0.82, 0.2, 0.82, S); B(SH.box, 0, y + 0.25, 0, 0, 0, 0, 0.94, 0.16, 0.94, dk(S, 0.85)); shadow(SH.cyl12, M(x, 1.6, z, 0, 0, 0, 0.34, 3.2, 0.34)); shadow(SH.box, M(x, 0.18, z, 0, 0, 0, 0.9, 0.36, 0.9)); break; }
    case 'banner': { base = M(x, 0, z, 0, p.north ? 0 : Math.PI / 2, 0); B(SH.cyl6, 0, 2.62, 0.1, 0, 0, Math.PI / 2, 0.03, 0.98, 0.03, W); const n = 7, C = th.cloth; for (let k = 0; k < n; k++) { const u = -0.4 + k * 0.8 / n, wv = Math.sin(k * 1.7) * 0.035, len = 1.35 - (r.ch(0.35) ? r.r(0.1, 0.4) : 0) - Math.abs(k - 3) * -0.02; B(SH.box, u + 0.057, 2.6 - len / 2, 0.1 + wv, 0, (k % 2 ? 1 : -1) * 0.35, 0, 0.125, len, 0.012, dk(C, 0.85 + 0.3 * (k % 2)), 0, 0); } B(SH.cone4, 0, 2.05, 0.155, Math.PI / 2, 0, 0, 0.17, 0.02, 0.17, dk(GOLD, 0.55)); break; }
    case 'chain': { base = M(x, 0, z, 0, p.north ? 0 : Math.PI / 2, 0); for (let q = -1; q < 2; q += 2) for (let k = 0; k < 11; k++) B(SH.tor, q * 0.2, 2.7 - k * 0.13, 0.12, 0, k % 2 ? 1.57 : 0, 0, 0.045, 0.075, 0.05, IRON); B(SH.tor, 0, 1.25, 0.14, 0, 0, 0, 0.16, 0.16, 0.12, IRON); break; }
    case 'web': { base = M(x, 0, z, 0, 0, 0, s); const wc = [0.42, 0.44, 0.48], hub = [0.03, 2.75, 0.03], ends = []; for (let k = 0; k <= 6; k++) { const q = k / 6, len = 0.95 + 0.2 * Math.sin(k * 2.1); ends.push([0.04 + Math.sin(q * 1.57) * len, 2.75 - Math.sin(q * Math.PI) * 0.35 - 0.12, 0.04 + Math.cos(q * 1.57) * len]); } const line = (A, C) => { const d = 0.009; g.quad([x + A[0] * s, A[1] - d, z + A[2] * s], [x + C[0] * s, C[1] - d, z + C[2] * s], [x + C[0] * s, C[1] + d, z + C[2] * s], [x + A[0] * s, A[1] + d, z + A[2] * s], wc); }; ends.forEach((E, k) => { line(hub, E); for (let t = 0.3; t < 1; t += 0.22) if (k) line(hub.map((v, i) => lerp(v, ends[k - 1][i], t)), hub.map((v, i) => lerp(v, E[i], t) - (i === 1 ? 0.02 : 0))); }); break; }
    case 'cell': { base = M(x, 0, z); const bars = (x0, z0, n, hor) => { for (let k = 0; k < n * 4; k++) { const u = k * 0.25 + 0.125 - 0.5, X = hor ? x0 + u : x0, Z = hor ? z0 : z0 + u; B(SH.cyl6, X, 1.05, Z, 0, 0, 0, 0.032, 2.1, 0.032, IRON); shadow(SH.cyl6, M(x + X, 1.05, z + Z, 0, 0, 0, 0.036, 2.1, 0.036)); } for (const y of [0.14, 1.15, 2.05]) { B(SH.box, hor ? x0 + n / 2 - 0.5 : x0, y, hor ? z0 : z0 + n / 2 - 0.5, 0, 0, 0, hor ? n : 0.07, 0.06, hor ? 0.07 : n, dk(IRON, 1.2)); shadow(SH.box, M(x + (hor ? x0 + n / 2 - 0.5 : x0), y, z + (hor ? z0 : z0 + n / 2 - 0.5), 0, 0, 0, hor ? n : 0.07, 0.06, hor ? 0.07 : n)); } }; bars(0, p.ch, p.cw + 1, true); bars(p.cw, 0, p.ch, false); B(SH.cyl6, p.cw, 1.1, p.ch, 0, 0, 0, 0.07, 2.2, 0.07, dk(IRON, 1.2)); B(SH.box, p.cw / 2 + 0.3, 1.02, p.ch + 0.05, 0, 0, 0, 0.18, 0.22, 0.08, dk(GOLD, 0.35)); break; }
    case 'captive': { const c = dk(BONE, 0.8); B(SH.ball, 0, 0.72, 0.12, 0.5, 0, 0.2, 0.13, 0.14, 0.14, c); for (let k = 0; k < 4; k++) B(SH.box, 0, 0.32 + k * 0.08, 0.08, 0, 0, 0, 0.26 - k * 0.01, 0.03, 0.16, c); B(SH.box, 0, 0.3, 0, 0, 0, 0, 0.05, 0.5, 0.05, c); for (const q of [-1, 1]) { B(SH.box, q * 0.14, 0.07, 0.35, 0, q * 0.2, 0, 0.05, 0.05, 0.5, c); B(SH.box, q * 0.22, 0.4, 0.1, 0.5, 0, q * 0.3, 0.04, 0.4, 0.04, c); } break; }
    case 'pedestal': { B(SH.box, 0, 0.1, 0, 0, 0, 0, 0.78, 0.2, 0.78, S); B(SH.tap, 0, 0.42, 0, 0, 0, 0, 0.3, 0.5, 0.3, dk(S, 1.1)); B(SH.box, 0, 0.72, 0, 0, 0, 0, 0.6, 0.14, 0.6, S); shadow(SH.box, M(x, 0.4, z, 0, 0, 0, 0.55, 0.8, 0.55)); break; }
    case 'tomb': { const c = dk(S, 1.02); B(SH.box, 0, 0.14, 0, 0, 0, 0, 0.92, 0.28, 1.86, dk(c, 0.8)); B(SH.box, 0, 0.42, 0, 0, 0, 0, 0.76, 0.4, 1.7, c); const o = r.ch(0.4) ? 0.16 : 0; B(SH.box, o, 0.68, 0, 0, o * 0.7, 0, 0.88, 0.13, 1.82, dk(c, 1.1)); B(SH.box, o, 0.77, 0.05, 0, o * 0.7, 0, 0.3, 0.09, 1.2, c); B(SH.ball, o, 0.8, -0.62, 0, 0, 0, 0.17, 0.09, 0.17, c); if (o) B(SH.box, -0.3, 0.63, 0, 0, 0, 0, 0.13, 0.02, 1.5, [0.02, 0.02, 0.02]); shadow(SH.box, M(x, 0.37, z, 0, 0, 0, 0.85, 0.74, 1.8)); break; }
    case 'anvil': { B(SH.tap, 0, 0.2, 0, 0, 0, 0, 0.3, 0.4, 0.3, W); B(SH.box, 0, 0.5, 0, 0, 0, 0, 0.26, 0.18, 0.3, IRON); B(SH.box, 0, 0.66, 0, 0, 0, 0, 0.62, 0.17, 0.3, dk(IRON, 1.5)); B(SH.cone, 0.44, 0.67, 0, 0, 0, -Math.PI / 2, 0.1, 0.32, 0.12, dk(IRON, 1.4)); B(SH.box, -0.1, 0.78, 0.02, 0, 0.6, 0, 0.42, 0.05, 0.07, [0.2, 0.08, 0.04], 0.9); shadow(SH.box, M(x, 0.4, z, 0, a, 0, 0.55, 0.75, 0.32)); break; }
    case 'lava': { for (let k = 0, X = 0, Z = 0, q = 0; k < 9; k++) { const len = r.r(0.22, 0.4); q += r.r(-0.8, 0.8); const X2 = X + Math.sin(q) * len, Z2 = Z + Math.cos(q) * len; for (const [w, y, c, gl] of [[0.11, 0.006, [0.05, 0.03, 0.03], 0], [0.05, 0.012, [0.3, 0.1, 0.02], 1.5]]) B(SH.box, (X + X2) / 2, y, (Z + Z2) / 2, 0, q, 0, w * r.r(0.8, 1.6), 0.012, len + 0.05, c, gl, 0); X = X2; Z = Z2; } break; }
    case 'rubble': { for (let k = 0; k < 11; k++) { const q = r.r(0, TAU), d = r.r(0, 0.38), z0 = r.r(0.09, 0.24); B(SH.rock, Math.sin(q) * d, z0 * 0.6 + (0.4 - d) * 0.5, Math.cos(q) * d, r(), r() * 6, r(), z0, z0, z0, dk(S, r.r(0.7, 1.1)), 0, 0.25); } shadow(SH.cone, M(x, 0.25, z, 0, 0, 0, 0.45, 0.5, 0.45)); break; }
    case 'pebbles': { for (let k = 0; k < 6; k++) { const z0 = r.r(0.025, 0.09); B(SH.rock, r.r(-0.4, 0.4), z0 * 0.5, r.r(-0.4, 0.4), 0, r() * 6, 0, z0, z0, z0, dk(S, r.r(0.6, 1)), 0, 0.2); } break; }
    case 'planks': { for (let k = 0; k < 3; k++) B(SH.box, r.r(-0.2, 0.2), 0.03 + k * 0.025, r.r(-0.2, 0.2), 0, r() * 3, 0, r.r(0.5, 0.8), 0.035, 0.11, dk(W, r.r(0.7, 1.1)), 0, 0); break; }
    case 'bones': { const c = dk(BONE, r.r(0.7, 0.95)); for (let k = 0; k < 4; k++) { const q = r() * 6, X = r.r(-0.25, 0.25), Z = r.r(-0.25, 0.25), l = r.r(0.14, 0.26); B(SH.box, X, 0.03, Z, 0, q, 0, 0.035, 0.035, l, c); B(SH.ico, X + Math.sin(q) * l / 2, 0.035, Z + Math.cos(q) * l / 2, 0, 0, 0, 0.035, 0.03, 0.035, c); } break; }
    case 'skull': { const c = dk(BONE, 0.95); B(SH.ball, 0, 0.1, 0, 0, 0, 0, 0.11, 0.11, 0.125, c); B(SH.box, 0, 0.04, 0.08, 0, 0, 0, 0.1, 0.06, 0.08, c); for (const q of [-1, 1]) B(SH.box, q * 0.045, 0.105, 0.105, 0, 0, 0, 0.04, 0.045, 0.04, [0.02, 0.02, 0.02], 0, 0); break; }
    case 'moon': { for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) moonPanes.push([x - 0.66 + u * 0.66, z - 0.66 + v * 0.66]); break; }
    case 'rune': { for (let k = 0; k < 16; k++) { const q = k / 16 * TAU, R = 1.05; B(SH.box, Math.sin(q) * R, 0.008, Math.cos(q) * R, 0, q, 0, 0.36, 0.012, 0.03, [0.03, 0.08, 0.15], -1, 0); if (k % 4 === 0) B(SH.box, Math.sin(q) * 0.7, 0.008, Math.cos(q) * 0.7, 0, q + 0.6, 0, 0.4, 0.012, 0.03, [0.03, 0.08, 0.15], -1, 0); }
      L.shrine.peds.forEach(q => { base = M(q.x, 0, q.z); B(SH.box, 0, 0.09, 0, 0, 0, 0, 0.8, 0.18, 0.8, dk(S, 0.9)); B(SH.tap, 0, 0.42, 0, 0, 0.4, 0, 0.32, 0.52, 0.32, S); B(SH.box, 0, 0.74, 0, 0, 0, 0, 0.58, 0.12, 0.58, dk(S, 1.12)); B(SH.box, 0, 0.45, 0.285, -0.12, 0, 0, 0.05, 0.26, 0.02, [0.03, 0.08, 0.15], -1, 0); B(SH.box, 0, 0.5, 0.285, -0.12, 0, 0, 0.17, 0.04, 0.02, [0.03, 0.08, 0.15], -1, 0); shadow(SH.box, M(q.x, 0.4, q.z, 0, 0, 0, 0.6, 0.8, 0.6)); }); break; }
  }
}
const moonPanes = [];

function buildStairs(L, g, st = L.stairs) {
  const { x0, z0 } = st, S = L.th.stone, n = 7, D = 3 / n; let c;
  const trim = st.id === 'b3f' ? [0.68, 0.52, 0.24] : st.id === 'b5f' ? [0.24, 0.54, 0.72] : st.id === 'endless' ? [0.46, 0.34, 0.68] : S;
  const X0 = x0 - 0.5, X1 = x0 + 1.5, Z1 = z0 + 2.5, Z0 = z0 - 0.5;
  for (let k = 0; k < n; k++) { const y = -(k + 1) * 0.3, z = Z1 - k * D; c = S.map(v => v * (1.0 - k * 0.105)); g.quad([X0, y, z], [X1, y, z], [X1, y, z - D], [X0, y, z - D], c); g.quad([X0, y - 0.3, z - D + 0.001], [X1, y - 0.3, z - D + 0.001], [X1, y, z - D + 0.001], [X0, y, z - D + 0.001], c.map(v => v * 0.6)); g.block(X0 + 0.04, y, z - D, X1 - 0.04, y + 0.025, z - 0.02, c.map(v => v * 1.15), 0.01); }
  for (let k = 0; k < 6; k++) { const z = Z0 + k * 0.5; c = S.map(v => v * 0.7 * (0.85 + fx() * 0.3)); g.quad([X0, -2.4, z + 0.5], [X0, -2.4, z], [X0, 0, z], [X0, 0, z + 0.5], c); }
  g.quad([X0, -2.4, Z0], [X1, -2.4, Z0], [X1, 0, Z0], [X0, 0, Z0], S.map(v => v * 0.35));
  for (const [a, b, d, e] of [[X0 - 0.12, Z0, X0 + 0.06, Z1], [X1 - 0.06, Z0, X1 + 0.12, Z1]]) for (let k = 0; k < 6; k++) { const q = lerp(b, e, k / 6); g.block(a, 0, q + 0.01, d, 0.22 + fx() * 0.05, q + 0.49, trim.map(v => v * (0.9 + fx() * 0.3)), 0.012); }
}

// ---- light baking ------------------------------------------------------------------------------------------------------------
// march from a point towards a light over the height map of walls, pillars and tombs
function lit(L, x, y, z, l, skip) {
  const dx = l.x - x, dy = l.y - y, dz = l.z - z, d = Math.hypot(dx, dz), n = Math.ceil(d / 0.3); let v = 1;
  for (let i = 1; i < n; i++) { const t = i / n; if (t * d < skip || (1 - t) * d < 0.4) continue; const px = x + dx * t, pz = z + dz * t, cx = Math.round(px), cz = Math.round(pz), k = cz * GW + cx, h = L.hmap[k]; if (h > 0) { const s = L.floor[k] ? L.hs[k] : 0.5; if (Math.abs(px - cx) < s && Math.abs(pz - cz) < s && y + dy * t < h) return 0; } }
  return v;
}
const fall = (d, l) => { const q = d / l.rad; if (q >= 1) return 0; const w = 1 - q * q; return l.I * 0.6 * w * w / (0.5 + d * 0.08 + d * d * 0.6); };
function bakeMaps(L) {
  const W = GW * LMR, H = GH * LMR, acc = new Float32Array(W * H * 3), dir = new Float32Array(W * H * 3), wet = new Float32Array(W * H);
  const jit = [[0.12, 0.08], [-0.1, 0.12], [0.02, -0.14]];
  for (const l of L.lights) {
    const x0 = Math.max(0, Math.floor((l.x - l.rad + 0.5) * LMR)), x1 = Math.min(W - 1, Math.ceil((l.x + l.rad + 0.5) * LMR)), z0 = Math.max(0, Math.floor((l.z - l.rad + 0.5) * LMR)), z1 = Math.min(H - 1, Math.ceil((l.z + l.rad + 0.5) * LMR));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const x = (i + 0.5) / LMR - 0.5, z = (j + 0.5) / LMR - 0.5, c = Math.round(z) * GW + Math.round(x); if (!L.floor[c]) continue;
      const d = Math.hypot(l.x - x, l.y - 0.1, l.z - z), f = fall(d, l); if (f <= 0.004) continue;
      let v = 0; for (const q of jit) v += lit(L, x, 0.12, z, { x: l.x + q[0], y: l.y, z: l.z + q[1] }, 0.05); v /= jit.length; if (!v) continue;
      const k = (j * W + i) * 3, a = f * v; acc[k] += l.col[0] * a; acc[k + 1] += l.col[1] * a; acc[k + 2] += l.col[2] * a; dir[k] += (l.x - x) / d * a; dir[k + 1] += l.y / d * a; dir[k + 2] += (l.z - z) / d * a;
    }
  }
  for (const p of L.puddles) for (let j = Math.floor((p.z - p.r * 1.7 + 0.5) * LMR); j < (p.z + p.r * 1.7 + 0.5) * LMR; j++) for (let i = Math.floor((p.x - p.r * 1.7 + 0.5) * LMR); i < (p.x + p.r * 1.7 + 0.5) * LMR; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; const x = (i + 0.5) / LMR - 0.5, z = (j + 0.5) / LMR - 0.5, d = Math.hypot(x - p.x, z - p.z) / p.r, k = j * W + i; wet[k] = Math.max(wet[k], smooth(1.6, 0.4, d + (wn(x, z, 1.3) - 0.5) * 0.7)); }
  // cells without floor take the light of their neighbours, so edges do not go black
  const A = new Uint8Array(W * H * 4), D = new Uint8Array(W * H * 4), isF = (i, j) => i >= 0 && j >= 0 && i < W && j < H && L.floor[Math.round((j + 0.5) / LMR - 0.5) * GW + Math.round((i + 0.5) / LMR - 0.5)];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let s = j * W + i; const o = s * 4; if (!isF(i, j)) { let f = -1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (isF(i + a, j + b)) { f = (j + b) * W + i + a; break; } if (f < 0) { D[o + 1] = 255; continue; } s = f; }
    const k = s * 3, dl = Math.hypot(dir[k], dir[k + 1], dir[k + 2]) || 1;
    for (let c = 0; c < 3; c++) { A[o + c] = clamp(Math.sqrt(acc[k + c] / 4) * 255, 0, 255); D[o + c] = clamp((dir[k + c] / dl * 0.5 + 0.5) * 255, 0, 255); } A[o + 3] = wet[s] * 255; if (dl === 1 && !dir[k + 1]) { D[o] = 127; D[o + 1] = 255; D[o + 2] = 127; }
  }
  const tex = d => { const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  U.uLM.value = tex(A); U.uLD.value = tex(D); L.acc = acc;
}
function bakeVerts(L, g) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, out = new Float32Array(P.length); g.computeBoundingSphere(); const bs = g.boundingSphere;
  const ls = L.lights.filter(l => Math.hypot(l.x - bs.center.x, l.z - bs.center.z) < l.rad + bs.radius); let lx = NaN, ly, lz, lnx, lny, last = 0;
  for (let i = 0; i < n; i++) {
    const k = i * 3, x = P[k], y = P[k + 1], z = P[k + 2], nx = N[k], ny = N[k + 1], nz = N[k + 2]; let r = 0, gg = 0, b = 0;
    for (const l of ls) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.rad * l.rad) continue; const d = Math.sqrt(d2) || 0.01, nl = (nx * dx + ny * dy + nz * dz) / d; if (nl < -0.25) continue; let f = fall(d, l) * (nl * 0.8 + 0.2); if (f < 0.006) continue; if (!lit(L, x + nx * 0.12, y + 0.02, z + nz * 0.12, l, 0.55)) continue; r += l.col[0] * f; gg += l.col[1] * f; b += l.col[2] * f; }
    out[k] = r; out[k + 1] = gg; out[k + 2] = b;
  }
  g.setAttribute('aBake', new THREE.BufferAttribute(out, 3));
}
