// ---------------------------------------------------------------- characters: small jointed figures built from shapes, one draw call each
// a rig: bones [name, parent, x, y, z] and parts [bone, shape, x,y,z, rx,ry,rz, sx,sy,sz, colour, glow]
function rigDef(bones, parts) {
  const idx = {}, rest = []; bones.forEach((b, i) => { idx[b[0]] = i; const p = b[1] ? rest[idx[b[1]]] : [0, 0, 0]; rest.push([p[0] + b[2], p[1] + b[3], p[2] + b[4]]); });
  const g = new Geo(), si = [], sw = [];
  for (const q of parts) { const b = idx[q[0]], n0 = g.p.length / 3, R = rest[b]; g.add(q[1], M(R[0], R[1], R[2]).multiply(M(q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9], q[10])), q[11], q[12] || 0, 0.12); for (let i = n0; i < g.p.length / 3; i++) { si.push(b, 0, 0, 0); sw.push(1, 0, 0, 0); } }
  const geo = g.build(); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return { bones, idx, geo };
}
function makeRig(def, mat, cast = true) {
  const m = new THREE.SkinnedMesh(def.geo, mat), B = {}, list = def.bones.map(b => { const o = new THREE.Bone(); o.position.set(b[2], b[3], b[4]); o.userData.p = o.position.clone(); B[b[0]] = o; (b[1] ? B[b[1]] : m).add(o); return o; });
  m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(list)); m.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 2.4); m.castShadow = cast; m.receiveShadow = true;
  return { mesh: m, B, mat, u: mat.userData.u, free() { scene.remove(m); m.skeleton.dispose(); mat.dispose(); } };
}
const { box, cyl, cyl6, cyl12, cone, cone4, ico, ball, ball2, tap, flare, tor } = SH, R90 = Math.PI / 2;

// ---- the adventurer: hooded cloak, armour, a torch in the left hand and a sword in the right
const CLOAK = [0.34, 0.075, 0.06], CLOAK2 = [0.23, 0.052, 0.045], STEEL = [0.46, 0.48, 0.52], LEATH = [0.27, 0.165, 0.095], SKIN = [0.62, 0.42, 0.30], DARK = [0.10, 0.085, 0.08];
const IRON0 = [0.2, 0.2, 0.22], WOOD = [0.33, 0.21, 0.12], GILT = [0.72, 0.52, 0.18];
const wizBones = [['hips', '', 0, 0.74, 0], ['spine', 'hips', 0, 0.06, 0], ['head', 'spine', 0, 0.54, 0.02], ['hat2', 'head', 0, 0.42, -0.03], ['armL', 'spine', 0.24, 0.4, 0], ['foreL', 'armL', 0, -0.26, 0], ['armR', 'spine', -0.24, 0.4, 0], ['foreR', 'armR', 0, -0.26, 0], ['staff', 'foreR', 0, -0.27, 0.02], ['legL', 'hips', 0.1, -0.02, 0], ['shinL', 'legL', 0, -0.36, 0], ['legR', 'hips', -0.1, -0.02, 0], ['shinR', 'legR', 0, -0.36, 0], ['cl1', 'spine', 0, 0.4, -0.12], ['cl2', 'cl1', 0, -0.36, -0.05], ['cl3', 'cl2', 0, -0.32, -0.02]];
function wizardDef(ice) {
  const R1 = ice ? [0.16, 0.27, 0.46] : [0.42, 0.085, 0.05], R2 = ice ? [0.09, 0.16, 0.31] : [0.26, 0.05, 0.035], TR = ice ? [0.72, 0.8, 0.88] : GILT, HAIR = ice ? [0.8, 0.83, 0.88] : [0.2, 0.1, 0.05], q = [];
  for (const [s, k] of [['L', 1], ['R', -1]]) q.push(['leg' + s, cyl6, 0, -0.18, 0, 0, 0, 0, 0.085, 0.38, 0.085, R2], ['leg' + s, tap, 0.01 * k, -0.2, 0.02, 0, 0, 0.05 * k, 0.16, 0.44, 0.17, R1], ['shin' + s, cyl6, 0, -0.16, 0, 0, 0, 0, 0.065, 0.32, 0.07, R2], ['shin' + s, box, 0, -0.34, 0.05, 0, 0, 0, 0.12, 0.08, 0.24, [0.13, 0.09, 0.07]],
    ['arm' + s, cyl6, 0, -0.12, 0, 0, 0, 0, 0.075, 0.28, 0.075, R1], ['fore' + s, flare, 0, -0.1, 0, Math.PI, 0, 0, 0.115, 0.24, 0.115, R1], ['fore' + s, cyl, 0, -0.215, 0, 0, 0, 0, 0.118, 0.035, 0.118, TR], ['fore' + s, ball, 0, -0.265, 0, 0, 0, 0, 0.055, 0.06, 0.055, SKIN]);
  q.push(['hips', tap, 0, -0.16, 0, 0, 0, 0, 0.27, 0.42, 0.24, R1], ['hips', box, 0, -0.17, 0.2, -0.1, 0, 0, 0.13, 0.42, 0.03, TR], ['hips', cyl, 0, 0.05, 0, 0, 0, 0, 0.205, 0.07, 0.17, LEATH], ['hips', box, 0.19, -0.05, 0.07, 0, 0.3, 0, 0.1, 0.13, 0.09, LEATH],
    ['spine', tap, 0, 0.21, 0, 0, 0, 0, 0.215, 0.42, 0.165, R1], ['spine', box, 0, 0.2, 0.155, -0.12, 0, 0, 0.09, 0.4, 0.03, TR], ['spine', tap, 0, 0.42, -0.01, 0, 0, 0, 0.31, 0.15, 0.24, ice ? [0.74, 0.8, 0.86] : R2], ['spine', box, 0, 0.42, 0.2, 0, 0, 0.78, 0.075, 0.075, 0.04, ice ? [0.2, 0.5, 0.8] : GILT, ice ? 0.7 : 0.25],
    ['head', ball, 0, 0.12, 0.02, 0, 0, 0, 0.13, 0.145, 0.135, SKIN], ['head', box, 0.05, 0.13, 0.145, 0, 0, 0, 0.032, 0.03, 0.02, DARK], ['head', box, -0.05, 0.13, 0.145, 0, 0, 0, 0.032, 0.03, 0.02, DARK], ['head', ball, 0, 0.1, -0.05, 0, 0, 0, 0.15, 0.17, 0.13, HAIR]);
  if (ice) q.push(['head', cone, 0, -0.08, 0.12, Math.PI, 0, 0, 0.105, 0.34, 0.06, HAIR], ['head', box, 0.17, 0.02, 0.02, 0, 0, 0.1, 0.05, 0.3, 0.12, HAIR], ['head', box, -0.17, 0.02, 0.02, 0, 0, -0.1, 0.05, 0.3, 0.12, HAIR],
    ['head', cyl12, 0, 0.215, -0.01, -0.06, 0, 0, 0.235, 0.07, 0.235, [0.62, 0.7, 0.78]], ['head', tap, 0, 0.35, -0.02, -0.08, 0, 0, 0.205, 0.24, 0.205, [0.2, 0.36, 0.62]], ['hat2', cone, 0, 0.17, -0.03, -0.22, 0, 0, 0.15, 0.42, 0.15, [0.2, 0.36, 0.62]], ['hat2', ico, 0, 0.38, -0.09, 0, 0, 0, 0.045, 0.045, 0.045, [0.5, 0.8, 1.0], 0.7]);
  else q.push(['head', cone, 0, -0.01, 0.12, Math.PI, 0, 0, 0.085, 0.15, 0.05, HAIR], ['head', cyl12, 0, 0.225, 0, -0.1, 0, 0, 0.33, 0.035, 0.33, R1], ['head', cyl12, 0, 0.255, 0, -0.1, 0, 0, 0.19, 0.05, 0.19, GILT], ['head', tap, 0, 0.35, -0.015, -0.12, 0, 0, 0.18, 0.2, 0.18, R1], ['hat2', tap, 0, 0.08, -0.03, -0.35, 0, 0.12, 0.13, 0.17, 0.13, R1], ['hat2', cone, 0.02, 0.21, -0.12, -0.95, 0, 0.2, 0.095, 0.24, 0.095, R1]);
  // the staff runs along +z of its bone; the light sits at the far end
  q.push(['staff', cyl6, 0, 0, 0.22, R90, 0, 0, 0.027, 1.42, 0.027, ice ? [0.52, 0.56, 0.62] : WOOD], ['staff', cyl6, 0, 0, 0.0, R90, 0, 0, 0.034, 0.16, 0.034, LEATH]);
  if (ice) { q.push(['staff', cone4, 0, 0, 1.13, R90, 0, 0, 0.085, 0.3, 0.085, [0.3, 0.55, 0.8], 1.15], ['staff', cone4, 0, 0, 0.94, -R90, 0, 0, 0.085, 0.14, 0.085, [0.3, 0.55, 0.8], 0.9]); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; q.push(['staff', box, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.97, 0, 0, a, 0.03, 0.03, 0.2, [0.62, 0.66, 0.72]]); } }
  else { q.push(['staff', flare, 0, 0, 0.95, R90, 0, 0, 0.09, 0.14, 0.09, IRON0], ['staff', ball, 0, 0, 1.03, 0, 0, 0, 0.06, 0.06, 0.06, [0.5, 0.2, 0.05], 1.6]); for (let k = 0; k < 4; k++) { const a = k * TAU / 4; q.push(['staff', box, Math.cos(a) * 0.095, Math.sin(a) * 0.095, 1.06, 0, 0, a, 0.025, 0.025, 0.2, IRON0]); } }
  q.push(['cl1', box, 0, -0.17, -0.02, 0.08, 0, 0, 0.42, 0.4, 0.045, R2], ['cl1', box, 0.2, -0.16, 0.03, 0.05, 0.6, 0.04, 0.13, 0.38, 0.04, R1], ['cl1', box, -0.2, -0.16, 0.03, 0.05, -0.6, -0.04, 0.13, 0.38, 0.04, R1], ['cl2', box, 0, -0.16, -0.01, 0.05, 0, 0, 0.5, 0.37, 0.04, R2], ['cl3', box, 0, -0.1, 0, 0, 0, 0, 0.52, 0.22, 0.035, R2], ['cl3', box, 0, -0.21, 0, 0, 0, 0, 0.53, 0.035, 0.045, TR]);
  return rigDef(wizBones, q);
}
const fireDef = wizardDef(false), iceDef = wizardDef(true);
// ---- skeletons; the warden is the same frame, armoured and crowned
const BN = [0.72, 0.66, 0.53], RUST = [0.32, 0.2, 0.13];
function skelDef(boss) {
  const eye = boss ? 2.6 : 2.2, P = [
    ['hips', box, 0, 0, 0, 0, 0, 0, 0.26, 0.1, 0.15, BN], ['hips', box, 0, -0.08, 0.02, 0, 0, 0, 0.12, 0.12, 0.1, BN], ['spine', box, 0, 0.16, -0.02, 0, 0, 0, 0.065, 0.38, 0.065, BN],
    ['spine', box, 0, 0.2, 0.01, 0, 0, 0, 0.26, 0.045, 0.19, BN], ['spine', box, 0, 0.285, 0.01, 0, 0, 0, 0.32, 0.045, 0.21, BN], ['spine', box, 0, 0.37, 0.01, 0, 0, 0, 0.34, 0.045, 0.21, BN], ['spine', box, 0, 0.44, 0, 0, 0, 0, 0.46, 0.05, 0.1, BN], ['spine', box, 0, 0.3, 0.115, 0, 0, 0, 0.05, 0.22, 0.03, BN],
    ['head', ball, 0, 0.13, 0, 0, 0, 0, 0.15, 0.155, 0.165, BN], ['head', box, 0, 0.03, 0.08, 0, 0, 0, 0.17, 0.07, 0.13, BN], ['jaw', box, 0, -0.03, 0.08, 0, 0, 0, 0.15, 0.045, 0.13, [0.6, 0.54, 0.42]], ['head', box, 0, 0.055, 0.155, 0, 0, 0, 0.03, 0.04, 0.02, DARK],
    ['head', box, 0.06, 0.12, 0.14, 0, 0, 0, 0.07, 0.075, 0.05, DARK], ['head', box, -0.06, 0.12, 0.14, 0, 0, 0, 0.07, 0.075, 0.05, DARK], ['head', box, 0.06, 0.12, 0.165, 0, 0, 0, 0.042, 0.042, 0.02, [0.3, 0.1, 0.05], eye], ['head', box, -0.06, 0.12, 0.165, 0, 0, 0, 0.042, 0.042, 0.02, [0.3, 0.1, 0.05], eye],
  ];
  for (const [s, q] of [['L', 1], ['R', -1]]) P.push(['arm' + s, box, 0, -0.13, 0, 0, 0, 0, 0.055, 0.28, 0.055, BN], ['arm' + s, ico, 0, 0, 0, 0, 0, 0, 0.055, 0.055, 0.055, BN], ['fore' + s, box, 0, -0.13, 0, 0, 0, 0, 0.05, 0.26, 0.05, BN], ['fore' + s, ico, 0, -0.27, 0, 0, 0, 0, 0.05, 0.055, 0.05, BN], ['leg' + s, box, 0, -0.18, 0, 0, 0, 0, 0.065, 0.38, 0.065, BN], ['shin' + s, ico, 0, 0, 0.01, 0, 0, 0, 0.055, 0.055, 0.055, BN], ['shin' + s, box, 0, -0.18, 0, 0, 0, 0, 0.055, 0.36, 0.055, BN], ['shin' + s, box, 0, -0.36, 0.05, 0, 0, 0, 0.09, 0.05, 0.2, BN]);
  if (boss) {
    const AR = [0.24, 0.25, 0.29], GD = [0.66, 0.47, 0.15], CP = [0.2, 0.08, 0.2];
    P.push(['spine', box, 0, 0.31, 0, 0, 0, 0, 0.42, 0.36, 0.28, AR], ['spine', box, 0, 0.33, 0.15, 0, 0, 0.78, 0.16, 0.16, 0.03, GD], ['spine', ball, 0.3, 0.46, 0, 0, 0, -0.25, 0.19, 0.15, 0.2, AR], ['spine', ball, -0.3, 0.46, 0, 0, 0, 0.25, 0.19, 0.15, 0.2, AR], ['spine', cone4, 0.34, 0.62, 0, 0, 0, -0.4, 0.05, 0.2, 0.05, GD], ['spine', cone4, -0.34, 0.62, 0, 0, 0, 0.4, 0.05, 0.2, 0.05, GD],
      ['hips', box, 0, -0.14, 0.09, 0, 0, 0, 0.3, 0.3, 0.05, AR], ['spine', box, 0, 0.06, -0.17, 0.1, 0, 0, 0.5, 0.86, 0.04, CP], ['foreL', box, 0, -0.1, 0, 0, 0, 0, 0.13, 0.2, 0.13, AR], ['foreR', box, 0, -0.1, 0, 0, 0, 0, 0.13, 0.2, 0.13, AR], ['shinL', box, 0, -0.18, 0.01, 0, 0, 0, 0.12, 0.26, 0.13, AR], ['shinR', box, 0, -0.18, 0.01, 0, 0, 0, 0.12, 0.26, 0.13, AR],
      ['head', cyl, 0, 0.24, 0, 0, 0, 0, 0.165, 0.07, 0.17, GD]); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; P.push(['head', cone4, Math.sin(a) * 0.14, 0.33, Math.cos(a) * 0.145, 0, a, 0, 0.04, 0.15, 0.03, GD]); }
    P.push(['wpn', cyl6, 0, 0, 0.3, R90, 0, 0, 0.032, 1.3, 0.032, RUST], ['wpn', box, 0, 0, 0.92, 0, 0, 0, 0.42, 0.24, 0.26, AR], ['wpn', box, 0.22, 0, 0.92, 0, 0, 0, 0.05, 0.28, 0.3, GD], ['wpn', box, -0.22, 0, 0.92, 0, 0, 0, 0.05, 0.28, 0.3, GD], ['wpn', box, 0, 0.125, 0.92, 0, 0, 0, 0.2, 0.02, 0.05, [0.3, 0.1, 0.05], 1.4]);
  } else {
    P.push(['wpn', cyl6, 0, 0, 0, R90, 0, 0, 0.025, 0.18, 0.025, RUST], ['wpn', box, 0, 0, 0.1, 0, 0, 0, 0.18, 0.045, 0.04, RUST], ['wpn', box, 0.008, 0, 0.42, 0, 0.03, 0, 0.075, 0.022, 0.62, [0.5, 0.42, 0.36]], ['wpn', cone4, 0.02, 0, 0.77, R90, 0, 0, 0.05, 0.11, 0.015, [0.5, 0.42, 0.36]],
      ['shd', cyl, 0, 0, 0.05, R90, 0, 0, 0.27, 0.05, 0.27, [0.3, 0.19, 0.11]], ['shd', tor, 0, 0, 0.06, 0, 0, 0, 0.255, 0.255, 0.2, [0.27, 0.26, 0.27]], ['shd', ball, 0, 0, 0.1, 0, 0, 0, 0.085, 0.085, 0.05, [0.36, 0.35, 0.36]], ['shd', box, 0, 0, 0.085, 0, 0, 0, 0.48, 0.05, 0.02, [0.27, 0.26, 0.27]],
      ['hips', box, 0, -0.1, 0.06, 0.1, 0, 0.05, 0.2, 0.22, 0.03, [0.24, 0.16, 0.12]]);
  }
  return rigDef([['hips', '', 0, 0.78, 0], ['spine', 'hips', 0, 0.05, 0], ['head', 'spine', 0, 0.5, 0.02], ['jaw', 'head', 0, 0, 0], ['armL', 'spine', 0.24, 0.43, 0], ['foreL', 'armL', 0, -0.27, 0], ['shd', 'foreL', 0.02, -0.18, 0.05], ['armR', 'spine', -0.24, 0.43, 0], ['foreR', 'armR', 0, -0.27, 0], ['wpn', 'foreR', 0, -0.27, 0.02], ['legL', 'hips', 0.1, -0.03, 0], ['shinL', 'legL', 0, -0.37, 0], ['legR', 'hips', -0.1, -0.03, 0], ['shinR', 'legR', 0, -0.37, 0]], P);
}
const skDef = skelDef(false), wardenDef = skelDef(true);

// ---- giant rat
const FUR = [0.34, 0.265, 0.215], FUR2 = [0.43, 0.345, 0.28], PINK = [0.56, 0.33, 0.29];
const ratDef = rigDef([['body', '', 0, 0.24, 0], ['head', 'body', 0, 0.06, 0.32], ['t1', 'body', 0, 0.02, -0.36], ['t2', 't1', 0, 0, -0.24], ['t3', 't2', 0, 0, -0.22], ['FL', 'body', 0.13, -0.05, 0.2], ['FR', 'body', -0.13, -0.05, 0.2], ['BL', 'body', 0.15, -0.03, -0.2], ['BR', 'body', -0.15, -0.03, -0.2]], [
  ['body', ball, 0, 0.03, -0.1, 0, 0, 0, 0.2, 0.19, 0.3, FUR], ['body', ball, 0, 0.03, 0.15, 0, 0, 0, 0.165, 0.16, 0.22, FUR2], ['body', cone4, 0, 0.2, 0.0, 0, 0, 0, 0.05, 0.1, 0.22, FUR], ['body', cone4, 0, 0.19, -0.2, 0, 0, 0, 0.05, 0.1, 0.16, FUR],
  ['head', ball, 0, 0.02, 0.06, 0, 0, 0, 0.125, 0.115, 0.15, FUR2], ['head', cone, 0, -0.01, 0.22, R90, 0, 0, 0.08, 0.2, 0.075, FUR2], ['head', ico, 0, 0, 0.32, 0, 0, 0, 0.03, 0.03, 0.03, PINK], ['head', box, 0, -0.06, 0.22, 0, 0, 0, 0.045, 0.05, 0.02, [0.8, 0.78, 0.65]],
  ['head', cyl6, 0.1, 0.12, 0, R90 * 0.8, 0, -0.4, 0.07, 0.02, 0.08, PINK], ['head', cyl6, -0.1, 0.12, 0, R90 * 0.8, 0, 0.4, 0.07, 0.02, 0.08, PINK], ['head', ico, 0.07, 0.06, 0.15, 0, 0, 0, 0.03, 0.03, 0.03, [0.3, 0.02, 0.02], 2.2], ['head', ico, -0.07, 0.06, 0.15, 0, 0, 0, 0.03, 0.03, 0.03, [0.3, 0.02, 0.02], 2.2],
  ['t1', cyl6, 0, 0, -0.12, R90, 0, 0, 0.034, 0.26, 0.034, PINK], ['t2', cyl6, 0, 0, -0.11, R90, 0, 0, 0.026, 0.24, 0.026, PINK], ['t3', cone, 0, 0, -0.1, -R90, 0, 0, 0.02, 0.22, 0.02, PINK],
  ...['FL', 'FR', 'BL', 'BR'].flatMap(b => [[b, cyl6, 0, -0.08, 0, 0, 0, 0, 0.04, 0.17, 0.045, FUR], [b, box, 0, -0.17, 0.04, 0, 0, 0, 0.07, 0.035, 0.12, PINK]])]);

// ---- slime; the ooze lord wears a crown of swallowed bones
const slimeDef = (boss) => { const J = boss ? [0.30, 0.40, 0.12] : [0.16, 0.40, 0.20], K = J.map(v => v * 0.6); const P = [['body', ball2, 0, 0.3, 0, 0, 0, 0, 0.44, 0.36, 0.44, J, 0.045], ['body', ball2, 0, 0.12, 0, 0, 0, 0, 0.5, 0.15, 0.5, K, 0.03], ['body', ball, 0.2, 0.46, 0.05, 0, 0, 0, 0.1, 0.08, 0.1, J.map(v => v * 1.7), 0.09], ['body', ball, -0.12, 0.55, -0.1, 0, 0, 0, 0.13, 0.08, 0.13, J.map(v => v * 1.5), 0.07], ['body', ball, -0.3, 0.2, 0.22, 0, 0, 0, 0.09, 0.09, 0.09, J.map(v => v * 1.5), 0.07], ['body', ico, 0.14, 0.36, 0.38, 0, 0, 0, 0.065, 0.08, 0.05, [0.5, 0.45, 0.1], 1.5], ['body', ico, -0.14, 0.36, 0.38, 0, 0, 0, 0.065, 0.08, 0.05, [0.5, 0.45, 0.1], 1.5], ['body', box, 0, 0.2, 0.42, 0.2, 0, 0, 0.24, 0.05, 0.06, [0.03, 0.06, 0.03]]];
  if (boss) { for (let k = 0; k < 7; k++) { const a = k * TAU / 7; P.push(['body', cone4, Math.sin(a) * 0.22, 0.7, Math.cos(a) * 0.22, Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35, 0.04, 0.26, 0.04, BN]); } P.push(['body', ball, 0.28, 0.28, 0.24, 0.3, 0.7, 0.2, 0.1, 0.1, 0.11, BN]); }
  return rigDef([['body', '', 0, 0, 0]], P); };
const slDef = slimeDef(false), oozeDef = slimeDef(true);

// ---- giant bat: wider plum wings, bony ribs, fangs, and bright glowing eyes
const BAT1 = [0.30, 0.18, 0.29], BAT2 = [0.18, 0.11, 0.21], BATB = [0.13, 0.08, 0.12], BEYE = [0.45, 0.14, 0.04];
const batDef = rigDef([['body', '', 0, 0.28, 0], ['head', 'body', 0, 0.06, 0.19], ['wingL', 'body', 0.14, 0.05, 0.02], ['tipL', 'wingL', 0.40, 0, -0.02], ['wingR', 'body', -0.14, 0.05, 0.02], ['tipR', 'wingR', -0.40, 0, -0.02]], [
  ['body', ball, 0, 0, 0, 0, 0, 0, 0.17, 0.155, 0.21, BAT1], ['body', cone4, 0, -0.08, -0.17, -R90 * 0.72, 0, 0, 0.09, 0.18, 0.055, BAT2],
  ['body', box, 0, 0.06, 0.05, 0, 0, 0, 0.22, 0.08, 0.14, BAT2],
  ['head', ball, 0, 0.02, 0.04, 0, 0, 0, 0.12, 0.11, 0.13, BAT1], ['head', cone4, 0.085, 0.16, 0.02, 0, 0, -0.28, 0.05, 0.16, 0.045, BAT1], ['head', cone4, -0.085, 0.16, 0.02, 0, 0, 0.28, 0.05, 0.16, 0.045, BAT1],
  ['head', ico, 0.058, 0.045, 0.13, 0, 0, 0, 0.032, 0.032, 0.03, BEYE, 2.6], ['head', ico, -0.058, 0.045, 0.13, 0, 0, 0, 0.032, 0.032, 0.03, BEYE, 2.6],
  ['head', cone4, 0.04, -0.05, 0.14, Math.PI, 0, 0, 0.02, 0.065, 0.02, BN], ['head', cone4, -0.04, -0.05, 0.14, Math.PI, 0, 0, 0.02, 0.065, 0.02, BN],
  ['wingL', box, 0.20, 0.035, 0.05, 0, 0, 0, 0.42, 0.034, 0.04, BATB], ['wingL', box, 0.20, -0.01, -0.07, 0, 0, 0, 0.42, 0.024, 0.29, BAT2], ['wingL', cone4, 0.38, 0.06, 0.08, 0.5, 0, -0.2, 0.025, 0.09, 0.025, BN],
  ['tipL', box, 0.20, 0.01, 0.02, 0, -0.26, 0, 0.42, 0.028, 0.034, BATB], ['tipL', box, 0.19, -0.01, -0.08, 0, -0.24, 0, 0.40, 0.022, 0.26, BAT1], ['tipL', box, 0.16, 0, -0.14, 0, -0.52, 0, 0.34, 0.02, 0.03, BATB],
  ['wingR', box, -0.20, 0.035, 0.05, 0, 0, 0, 0.42, 0.034, 0.04, BATB], ['wingR', box, -0.20, -0.01, -0.07, 0, 0, 0, 0.42, 0.024, 0.29, BAT2], ['wingR', cone4, -0.38, 0.06, 0.08, 0.5, 0, 0.2, 0.025, 0.09, 0.025, BN],
  ['tipR', box, -0.20, 0.01, 0.02, 0, 0.26, 0, 0.42, 0.028, 0.034, BATB], ['tipR', box, -0.19, -0.01, -0.08, 0, 0.24, 0, 0.40, 0.022, 0.26, BAT1], ['tipR', box, -0.16, 0, -0.14, 0, 0.52, 0, 0.34, 0.02, 0.03, BATB]]);

// ---- wraith acolyte (mage) & lich lord: floating hooded casters with orbiting arcane shards
function casterDef(boss) {
  const R1 = boss ? [0.24, 0.075, 0.26] : [0.18, 0.10, 0.29], R2 = boss ? [0.12, 0.045, 0.17] : [0.10, 0.06, 0.19], TR = boss ? GILT : [0.52, 0.28, 0.72], ORB = boss ? [0.45, 0.24, 0.95] : [0.58, 0.24, 0.92];
  const P = [
    ['hips', tap, 0, 0.05, 0, 0, 0, 0, 0.24, 0.28, 0.22, R1], ['skirt', flare, 0, -0.26, 0, Math.PI, 0, 0, 0.31, 0.50, 0.29, R2], ['skirt', box, 0, -0.24, 0.18, -0.12, 0, 0, 0.12, 0.44, 0.03, TR],
    ['skirt', cone4, 0.18, -0.44, -0.06, Math.PI, 0, 0.15, 0.08, 0.24, 0.08, R2], ['skirt', cone4, -0.18, -0.44, -0.06, Math.PI, 0, -0.15, 0.08, 0.24, 0.08, R2],
    ['spine', tap, 0, 0.22, 0, 0, 0, 0, 0.22, 0.44, 0.18, R1], ['spine', tap, 0, 0.44, -0.02, 0, 0, 0, 0.36, 0.16, 0.26, R2],
    ['spine', cone4, 0.24, 0.50, 0, 0, 0, -0.55, 0.055, 0.18, 0.055, BN], ['spine', cone4, -0.24, 0.50, 0, 0, 0, 0.55, 0.055, 0.18, 0.055, BN],
    ['head', tap, 0, 0.18, -0.02, -0.12, 0, 0, 0.21, 0.31, 0.23, R1], ['head', cone, 0, 0.38, -0.11, -0.62, 0, 0, 0.16, 0.32, 0.17, R1],
    ['head', ball, 0, 0.13, 0.03, 0, 0, 0, 0.125, 0.135, 0.125, boss ? BN : DARK],
    ['head', ico, 0.055, 0.14, 0.145, 0, 0, 0, 0.034, 0.034, 0.025, ORB, 2.5], ['head', ico, -0.055, 0.14, 0.145, 0, 0, 0, 0.034, 0.034, 0.025, ORB, 2.5],
    ['armL', flare, 0, -0.16, 0, Math.PI, 0, 0, 0.11, 0.36, 0.11, R1], ['armL', ico, 0, -0.34, 0, 0, 0, 0, 0.05, 0.055, 0.05, BN],
    ['armR', flare, 0, -0.16, 0, Math.PI, 0, 0, 0.11, 0.36, 0.11, R1], ['armR', ico, 0, -0.34, 0, 0, 0, 0, 0.05, 0.055, 0.05, BN],
    ['staff', cyl6, 0, 0, 0.26, R90, 0, 0, 0.028, 1.42, 0.028, DARK], ['staff', tor, 0, 0, 0.98, 0, 0, 0, 0.12, 0.12, 0.15, TR], ['staff', ico, 0, 0, 1.0, 0, 0, 0, 0.095, 0.095, 0.095, ORB, 2.2],
  ];
  if (boss) {
    // exposed ribcage, royal cloak, horned golden crown, and 4 orbiting arcane shards
    for (const y of [0.22, 0.30, 0.38]) P.push(['spine', box, 0, y, 0.15, 0, 0, 0, 0.22, 0.035, 0.04, BN]);
    P.push(['spine', box, 0, 0.30, 0.165, 0, 0, 0, 0.05, 0.24, 0.035, BN], ['spine', ico, 0, 0.31, 0.19, 0, 0, 0, 0.065, 0.085, 0.04, ORB, 2.2],
      ['spine', box, 0, 0.06, -0.19, 0.14, 0, 0, 0.58, 0.94, 0.045, [0.30, 0.06, 0.22]], ['spine', box, 0, 0.06, -0.215, 0.14, 0, 0, 0.14, 0.88, 0.02, GILT],
      ['spine', cone4, 0.34, 0.56, 0, 0, 0, -0.45, 0.075, 0.28, 0.075, GILT], ['spine', cone4, -0.34, 0.56, 0, 0, 0, 0.45, 0.075, 0.28, 0.075, GILT],
      ['head', cyl, 0, 0.27, 0, 0, 0, 0, 0.165, 0.075, 0.165, GILT], ['head', ico, 0, 0.30, 0.16, 0, 0, 0, 0.045, 0.06, 0.035, ORB, 2.3],
      ['head', cone4, 0.16, 0.43, 0.02, 0, 0, -0.36, 0.048, 0.28, 0.048, GILT], ['head', cone4, -0.16, 0.43, 0.02, 0, 0, 0.36, 0.048, 0.28, 0.048, GILT],
      ['staff', cone4, 0, 0.13, 1.12, 0.3, 0, 0, 0.045, 0.24, 0.045, GILT], ['staff', cone4, 0, -0.13, 1.12, Math.PI - 0.3, 0, 0, 0.045, 0.24, 0.045, GILT]);
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4; P.push(['halo', cone4, Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0, 0, 0, a - R90, 0.055, 0.18, 0.055, ORB, 1.9]); }
  } else {
    for (let k = 0; k < 2; k++) { const a = k * Math.PI; P.push(['halo', ico, Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34, 0, 0, 0, 0.045, 0.08, 0.045, ORB, 1.8]); }
  }
  return rigDef([['hips', '', 0, 0.68, 0], ['skirt', 'hips', 0, -0.06, 0], ['spine', 'hips', 0, 0.1, 0], ['halo', 'spine', 0, boss ? 0.48 : 0.22, boss ? -0.16 : 0], ['head', 'spine', 0, 0.48, 0.02], ['armL', 'spine', 0.24, 0.4, 0], ['armR', 'spine', -0.24, 0.4, 0], ['staff', 'armR', 0, -0.34, 0.02]], P);
}
const mageDef = casterDef(false), lichDef = casterDef(true);

// ---- runic stone golem: craggy basalt shoulders with magma runes visible from front and back
const ST1 = [0.40, 0.37, 0.33], ST2 = [0.21, 0.22, 0.25], RUNE = [0.92, 0.34, 0.06];
const golemDef = rigDef([['hips', '', 0, 0.58, 0], ['spine', 'hips', 0, 0.12, 0], ['head', 'spine', 0, 0.52, 0.08], ['armL', 'spine', 0.44, 0.48, 0], ['foreL', 'armL', 0.04, -0.34, 0.05], ['armR', 'spine', -0.44, 0.48, 0], ['foreR', 'armR', -0.04, -0.34, 0.05], ['legL', 'hips', 0.19, -0.04, 0], ['legR', 'hips', -0.19, -0.04, 0]], [
  ['hips', box, 0, 0, 0, 0, 0, 0, 0.50, 0.22, 0.34, ST2],
  ['spine', box, 0, 0.28, 0, 0, 0, 0, 0.66, 0.54, 0.42, ST2], ['spine', box, 0, 0.48, -0.02, 0, 0, 0, 0.78, 0.22, 0.46, ST1],
  ['spine', ico, 0, 0.30, 0.22, 0, 0, 0, 0.12, 0.15, 0.06, RUNE, 2.3], ['spine', box, 0, 0.32, -0.22, 0, 0, 0.78, 0.18, 0.18, 0.04, RUNE, 2.1],
  ['spine', box, 0, 0.58, -0.08, 0.2, 0, 0, 0.32, 0.06, 0.08, RUNE, 1.8],
  ['spine', SH.rock, 0.42, 0.54, 0, 0.2, 0.4, -0.2, 0.22, 0.22, 0.24, ST1], ['spine', SH.rock, -0.42, 0.54, 0, -0.2, -0.4, 0.2, 0.22, 0.22, 0.24, ST1],
  ['spine', ico, 0.44, 0.64, -0.04, 0, 0, 0, 0.06, 0.08, 0.06, RUNE, 1.9], ['spine', ico, -0.44, 0.64, -0.04, 0, 0, 0, 0.06, 0.08, 0.06, RUNE, 1.9],
  ['head', SH.rock, 0, 0.12, 0, 0, 0.3, 0, 0.20, 0.18, 0.19, ST2], ['head', box, 0, 0.12, 0.145, 0, 0, 0, 0.22, 0.06, 0.035, RUNE, 2.4],
  ['armL', box, 0.04, -0.16, 0, 0, 0, -0.08, 0.22, 0.35, 0.24, ST2], ['foreL', box, 0.02, -0.18, 0.04, 0, 0, 0, 0.28, 0.40, 0.28, ST1], ['foreL', box, 0.02, -0.20, 0.18, 0, 0, 0, 0.12, 0.10, 0.035, RUNE, 1.8], ['foreL', box, 0.16, -0.18, 0.02, 0, 0, 0, 0.035, 0.14, 0.10, RUNE, 1.6],
  ['armR', box, -0.04, -0.16, 0, 0, 0, 0.08, 0.22, 0.35, 0.24, ST2], ['foreR', box, -0.02, -0.18, 0.04, 0, 0, 0, 0.28, 0.40, 0.28, ST1], ['foreR', box, -0.02, -0.20, 0.18, 0, 0, 0, 0.12, 0.10, 0.035, RUNE, 1.8], ['foreR', box, -0.16, -0.18, 0.02, 0, 0, 0, 0.035, 0.14, 0.10, RUNE, 1.6],
  ['legL', box, 0, -0.25, 0, 0, 0, 0, 0.24, 0.52, 0.28, ST2], ['legL', box, 0, -0.49, 0.05, 0, 0, 0, 0.27, 0.13, 0.36, ST1],
  ['legR', box, 0, -0.25, 0, 0, 0, 0, 0.24, 0.52, 0.28, ST2], ['legR', box, 0, -0.49, 0.05, 0, 0, 0, 0.27, 0.13, 0.36, ST1]]);

// ---- goblin: nimble green raider with splayed pointed ears and a jagged dagger
const GOB1 = [0.34, 0.56, 0.20], GOB2 = [0.22, 0.38, 0.14], GEYE = [1.0, 0.88, 0.18];
const goblinDef = rigDef([['hips', '', 0, 0.52, 0], ['spine', 'hips', 0, 0.08, 0], ['head', 'spine', 0, 0.36, 0.05], ['armL', 'spine', 0.20, 0.28, 0], ['armR', 'spine', -0.20, 0.28, 0], ['wpn', 'armR', 0, -0.26, 0.05], ['legL', 'hips', 0.10, -0.02, 0], ['legR', 'hips', -0.10, -0.02, 0]], [
  ['hips', box, 0, 0, 0, 0, 0, 0, 0.28, 0.16, 0.20, LEATH], ['hips', box, 0, -0.09, 0.07, 0, 0, 0, 0.18, 0.14, 0.06, [0.38, 0.22, 0.12]],
  ['spine', box, 0, 0.16, 0, 0.12, 0, 0, 0.30, 0.32, 0.20, GOB1], ['spine', box, 0, 0.14, 0, 0.12, 0, 0, 0.32, 0.14, 0.22, LEATH],
  ['head', ball, 0, 0.12, 0.02, 0, 0, 0, 0.16, 0.15, 0.17, GOB1], ['head', cone, 0, 0.08, 0.18, R90 + 0.15, 0, 0, 0.045, 0.14, 0.045, GOB2],
  ['head', cone, 0.24, 0.15, -0.02, 0, 0, -1.25, 0.055, 0.26, 0.04, GOB1], ['head', cone, -0.24, 0.15, -0.02, 0, 0, 1.25, 0.055, 0.26, 0.04, GOB1],
  ['head', box, 0.065, 0.14, 0.155, 0, 0, 0, 0.048, 0.036, 0.025, GEYE, 2.2], ['head', box, -0.065, 0.14, 0.155, 0, 0, 0, 0.048, 0.036, 0.025, GEYE, 2.2],
  ['armL', cyl6, 0, -0.14, 0, 0, 0, 0, 0.06, 0.30, 0.06, GOB1], ['armR', cyl6, 0, -0.14, 0, 0, 0, 0, 0.06, 0.30, 0.06, GOB1],
  ['wpn', box, 0, 0, 0.16, 0, 0, 0, 0.03, 0.075, 0.36, STEEL], ['wpn', box, 0, 0, 0, 0, 0, 0, 0.12, 0.04, 0.05, WOOD],
  ['legL', cyl6, 0, -0.22, 0, 0, 0, 0, 0.065, 0.44, 0.065, GOB2], ['legL', box, 0, -0.45, 0.05, 0, 0, 0, 0.10, 0.08, 0.18, LEATH],
  ['legR', cyl6, 0, -0.22, 0, 0, 0, 0, 0.065, 0.44, 0.065, GOB2], ['legR', box, 0, -0.45, 0.05, 0, 0, 0, 0.10, 0.08, 0.18, LEATH]]);

// ---- orc: hulking olive brute with jutting tusks, spiked pauldron, and massive greataxe
const ORC1 = [0.28, 0.42, 0.17], ORC2 = [0.18, 0.28, 0.12];
const orcDef = rigDef([['hips', '', 0, 0.62, 0], ['spine', 'hips', 0, 0.10, 0], ['head', 'spine', 0, 0.48, 0.07], ['armL', 'spine', 0.38, 0.42, 0], ['armR', 'spine', -0.38, 0.42, 0], ['wpn', 'armR', 0, -0.38, 0.04], ['legL', 'hips', 0.16, -0.02, 0], ['legR', 'hips', -0.16, -0.02, 0]], [
  ['hips', box, 0, 0, 0, 0, 0, 0, 0.46, 0.22, 0.30, LEATH], ['hips', box, 0, 0.02, 0.16, 0, 0, 0, 0.16, 0.12, 0.04, IRON0],
  ['spine', box, 0, 0.24, 0, 0.14, 0, 0, 0.60, 0.46, 0.36, ORC1], ['spine', box, 0, 0.24, 0.02, 0.14, 0, 0, 0.12, 0.48, 0.38, LEATH],
  ['spine', ball, 0.35, 0.44, 0, 0, 0, -0.2, 0.20, 0.16, 0.22, IRON0], ['spine', cone4, 0.44, 0.56, 0, 0, 0, -0.5, 0.05, 0.16, 0.05, STEEL],
  ['head', box, 0, 0.12, 0.02, 0, 0, 0, 0.28, 0.26, 0.26, ORC1], ['head', box, 0, 0.02, 0.10, 0, 0, 0, 0.26, 0.10, 0.18, ORC2],
  ['head', cone4, 0.09, 0.08, 0.18, 0.25, 0, -0.18, 0.032, 0.12, 0.032, BN], ['head', cone4, -0.09, 0.08, 0.18, 0.25, 0, 0.18, 0.032, 0.12, 0.032, BN],
  ['head', box, 0.075, 0.16, 0.155, 0, 0, 0, 0.05, 0.035, 0.025, [1.0, 0.42, 0.10], 2.2], ['head', box, -0.075, 0.16, 0.155, 0, 0, 0, 0.05, 0.035, 0.025, [1.0, 0.42, 0.10], 2.2],
  ['armL', box, 0.02, -0.20, 0, 0, 0, -0.08, 0.18, 0.44, 0.18, ORC1], ['armL', box, 0.02, -0.34, 0, 0, 0, 0, 0.20, 0.14, 0.20, IRON0],
  ['armR', box, -0.02, -0.20, 0, 0, 0, 0.08, 0.18, 0.44, 0.18, ORC1], ['armR', box, -0.02, -0.34, 0, 0, 0, 0, 0.20, 0.14, 0.20, IRON0],
  ['wpn', cyl6, 0, 0, 0.36, R90, 0, 0, 0.04, 1.05, 0.04, WOOD], ['wpn', box, 0, 0.08, 0.72, 0, 0, 0, 0.055, 0.36, 0.30, STEEL], ['wpn', box, 0, -0.10, 0.72, 0, 0, 0, 0.055, 0.18, 0.24, IRON0],
  ['legL', box, 0, -0.28, 0, 0, 0, 0, 0.20, 0.56, 0.22, ORC2], ['legL', box, 0, -0.54, 0.05, 0, 0, 0, 0.22, 0.12, 0.30, LEATH],
  ['legR', box, 0, -0.28, 0, 0, 0, 0, 0.20, 0.56, 0.22, ORC2], ['legR', box, 0, -0.54, 0.05, 0, 0, 0, 0.22, 0.12, 0.30, LEATH]]);

// ---- gargoyle: hovering horned stone sentinel with wide jagged wings
const GAR1 = [0.40, 0.43, 0.50], GAR2 = [0.24, 0.27, 0.33];
const gargoyleDef = rigDef([['hips', '', 0, 0.42, 0], ['spine', 'hips', 0, 0.10, 0], ['head', 'spine', 0, 0.42, 0.08], ['wingL', 'spine', 0.22, 0.36, -0.12], ['tipL', 'wingL', 0.48, 0.12, -0.04], ['wingR', 'spine', -0.22, 0.36, -0.12], ['tipR', 'wingR', -0.48, 0.12, -0.04], ['armL', 'spine', 0.28, 0.32, 0.04], ['armR', 'spine', -0.28, 0.32, 0.04], ['tail', 'hips', 0, -0.04, -0.16]], [
  ['hips', box, 0, 0, 0, 0, 0, 0, 0.30, 0.20, 0.24, GAR2],
  ['spine', box, 0, 0.20, 0, 0.24, 0, 0, 0.42, 0.38, 0.28, GAR1], ['spine', box, 0, 0.34, -0.12, 0.2, 0, 0, 0.34, 0.18, 0.14, GAR2],
  ['head', box, 0, 0.10, 0.04, 0, 0, 0, 0.24, 0.22, 0.24, GAR1], ['head', cone4, 0.10, 0.24, -0.02, -0.35, 0, -0.35, 0.045, 0.22, 0.045, GAR2], ['head', cone4, -0.10, 0.24, -0.02, -0.35, 0, 0.35, 0.045, 0.22, 0.045, GAR2],
  ['head', box, 0.065, 0.12, 0.165, 0, 0, 0, 0.05, 0.036, 0.025, [1.0, 0.72, 0.15], 2.3], ['head', box, -0.065, 0.12, 0.165, 0, 0, 0, 0.05, 0.036, 0.025, [1.0, 0.72, 0.15], 2.3],
  ['wingL', box, 0.24, 0.06, -0.02, 0.12, 0, 0.22, 0.50, 0.28, 0.05, GAR2], ['tipL', box, 0.24, -0.02, 0, 0.1, 0, -0.22, 0.52, 0.22, 0.04, GAR1],
  ['wingR', box, -0.24, 0.06, -0.02, 0.12, 0, -0.22, 0.50, 0.28, 0.05, GAR2], ['tipR', box, -0.24, -0.02, 0, 0.1, 0, 0.22, 0.52, 0.22, 0.04, GAR1],
  ['armL', box, 0, -0.18, 0.04, -0.25, 0, -0.1, 0.13, 0.38, 0.13, GAR1], ['armR', box, 0, -0.18, 0.04, -0.25, 0, 0.1, 0.13, 0.38, 0.13, GAR1],
  ['tail', cyl6, 0, -0.06, -0.24, R90 - 0.35, 0, 0, 0.05, 0.48, 0.05, GAR2], ['tail', cone4, 0, -0.02, -0.48, -R90, 0, 0, 0.08, 0.16, 0.08, GAR1]]);

// ---- dungeon viper (snake): coiled emerald serpent with flared cobra hood and undulating tail
const SNK1 = [0.16, 0.50, 0.22], SNK2 = [0.68, 0.56, 0.20];
const snakeDef = rigDef([['body', '', 0, 0.14, 0], ['neck', 'body', 0, 0.12, 0.18], ['head', 'neck', 0, 0.34, 0.08], ['t1', 'body', 0, 0, -0.22], ['t2', 't1', 0, -0.01, -0.28], ['t3', 't2', 0, -0.01, -0.26]], [
  ['body', ball, 0, 0, 0, 0, 0, 0, 0.20, 0.14, 0.24, SNK1], ['body', box, 0, -0.04, 0.04, 0, 0, 0, 0.16, 0.08, 0.26, SNK2],
  ['neck', cyl6, 0, 0.18, 0.02, 0.22, 0, 0, 0.10, 0.38, 0.10, SNK1], ['neck', box, 0, 0.22, 0.06, 0.22, 0, 0, 0.32, 0.24, 0.055, SNK1], ['neck', box, 0, 0.22, 0.085, 0.22, 0, 0, 0.18, 0.18, 0.03, SNK2],
  ['head', box, 0, 0.04, 0.08, 0, 0, 0, 0.16, 0.10, 0.22, SNK1], ['head', box, 0.065, 0.07, 0.13, 0, 0, 0, 0.04, 0.035, 0.035, [1.0, 0.18, 0.10], 2.4], ['head', box, -0.065, 0.07, 0.13, 0, 0, 0, 0.04, 0.035, 0.035, [1.0, 0.18, 0.10], 2.4],
  ['head', box, 0, 0.01, 0.25, 0, 0, 0, 0.035, 0.018, 0.14, [0.95, 0.16, 0.18], 1.4],
  ['t1', cyl6, 0, 0, -0.14, R90, 0, 0, 0.12, 0.30, 0.10, SNK1], ['t2', cyl6, 0, 0, -0.13, R90, 0, 0, 0.09, 0.28, 0.08, SNK2], ['t3', cone, 0, 0, -0.13, -R90, 0, 0, 0.065, 0.26, 0.065, SNK1]]);

// ---- ghost: floating cyan spectral wraith with hollow hood and glowing phantom eyes
const GHO1 = [0.46, 0.80, 0.96], GHO2 = [0.22, 0.48, 0.68], GHOE = [0.45, 0.98, 1.0];
const ghostDef = rigDef([['hips', '', 0, 0.56, 0], ['skirt', 'hips', 0, -0.08, 0], ['spine', 'hips', 0, 0.10, 0], ['head', 'spine', 0, 0.44, 0.02], ['armL', 'spine', 0.24, 0.34, 0.02], ['armR', 'spine', -0.24, 0.34, 0.02], ['tail', 'skirt', 0, -0.26, -0.06]], [
  ['skirt', cone, 0, -0.18, 0, Math.PI, 0, 0, 0.26, 0.46, 0.24, GHO2, 0.35], ['tail', cone, 0, -0.14, -0.06, Math.PI + 0.35, 0, 0, 0.14, 0.34, 0.14, GHO1, 0.6],
  ['spine', tap, 0, 0.22, 0, 0, 0, 0, 0.24, 0.42, 0.20, GHO1, 0.45], ['spine', ico, 0, 0.24, 0.11, 0, 0, 0, 0.09, 0.12, 0.06, GHOE, 2.2],
  ['head', ball, 0, 0.12, 0, 0, 0, 0, 0.17, 0.18, 0.18, GHO1, 0.45], ['head', box, 0, 0.10, 0.12, 0, 0, 0, 0.17, 0.15, 0.10, [0.05, 0.08, 0.14]],
  ['head', box, 0.055, 0.12, 0.175, 0, 0, 0, 0.045, 0.04, 0.025, GHOE, 2.6], ['head', box, -0.055, 0.12, 0.175, 0, 0, 0, 0.045, 0.04, 0.025, GHOE, 2.6],
  ['armL', cone, 0.04, -0.16, 0.06, -0.45, 0, -0.15, 0.08, 0.38, 0.08, GHO1, 0.5], ['armR', cone, -0.04, -0.16, 0.06, -0.45, 0, 0.15, 0.08, 0.38, 0.08, GHO1, 0.5]]);

// ---- demon: tall crimson hellfiend with curved obsidian horns, magma core, and devil wings
const DEM1 = [0.60, 0.12, 0.10], DEM2 = [0.24, 0.08, 0.09], HORN = [0.10, 0.09, 0.11], MAG = [1.0, 0.48, 0.08];
const demonDef = rigDef([['hips', '', 0, 0.66, 0], ['spine', 'hips', 0, 0.10, 0], ['head', 'spine', 0, 0.52, 0.04], ['wingL', 'spine', 0.24, 0.42, -0.14], ['wingR', 'spine', -0.24, 0.42, -0.14], ['armL', 'spine', 0.34, 0.44, 0], ['armR', 'spine', -0.34, 0.44, 0], ['legL', 'hips', 0.15, -0.02, 0], ['legR', 'hips', -0.15, -0.02, 0], ['tail', 'hips', 0, -0.02, -0.18]], [
  ['hips', box, 0, 0, 0, 0, 0, 0, 0.40, 0.20, 0.26, DEM2],
  ['spine', box, 0, 0.26, 0, 0.10, 0, 0, 0.52, 0.48, 0.32, DEM1], ['spine', ico, 0, 0.28, 0.17, 0, 0, 0, 0.12, 0.16, 0.06, MAG, 2.4],
  ['head', box, 0, 0.12, 0.02, 0, 0, 0, 0.24, 0.24, 0.24, DEM1],
  ['head', cone4, 0.13, 0.26, -0.02, -0.25, 0, -0.55, 0.05, 0.28, 0.05, HORN], ['head', cone4, -0.13, 0.26, -0.02, -0.25, 0, 0.55, 0.05, 0.28, 0.05, HORN],
  ['head', cone4, 0.21, 0.36, -0.06, 0.35, 0, -0.18, 0.036, 0.20, 0.036, HORN], ['head', cone4, -0.21, 0.36, -0.06, 0.35, 0, 0.18, 0.036, 0.20, 0.036, HORN],
  ['head', box, 0.065, 0.14, 0.145, 0, 0, 0, 0.05, 0.036, 0.025, MAG, 2.6], ['head', box, -0.065, 0.14, 0.145, 0, 0, 0, 0.05, 0.036, 0.025, MAG, 2.6],
  ['wingL', box, 0.34, 0.10, -0.04, 0.15, 0, 0.32, 0.68, 0.34, 0.045, DEM2], ['wingL', box, 0.36, 0.26, -0.04, 0.15, 0, 0.32, 0.68, 0.05, 0.06, HORN],
  ['wingR', box, -0.34, 0.10, -0.04, 0.15, 0, -0.32, 0.68, 0.34, 0.045, DEM2], ['wingR', box, -0.36, 0.26, -0.04, 0.15, 0, -0.32, 0.68, 0.05, 0.06, HORN],
  ['armL', box, 0.02, -0.22, 0, 0, 0, -0.08, 0.15, 0.46, 0.15, DEM1], ['armL', ico, 0.03, -0.46, 0.05, 0, 0, 0, 0.09, 0.10, 0.11, MAG, 1.8],
  ['armR', box, -0.02, -0.22, 0, 0, 0, 0.08, 0.15, 0.46, 0.15, DEM1], ['armR', ico, -0.03, -0.46, 0.05, 0, 0, 0, 0.09, 0.10, 0.11, MAG, 1.8],
  ['legL', box, 0, -0.30, 0, 0, 0, 0, 0.16, 0.60, 0.18, DEM2], ['legL', box, 0, -0.58, 0.05, 0, 0, 0, 0.18, 0.10, 0.26, HORN],
  ['legR', box, 0, -0.30, 0, 0, 0, 0, 0.16, 0.60, 0.18, DEM2], ['legR', box, 0, -0.58, 0.05, 0, 0, 0, 0.18, 0.10, 0.26, HORN],
  ['tail', cyl6, 0, -0.04, -0.28, R90 - 0.25, 0, 0, 0.04, 0.56, 0.04, DEM2], ['tail', cone4, 0, 0.04, -0.56, -R90, 0, 0, 0.09, 0.16, 0.09, HORN]]);

// ================================================================ effects
// ---- flames: camera-facing cards with a moving noise shape
const NFL = 96, flameGeo = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(1, 1); flameGeo.index = p.index; flameGeo.setAttribute('position', p.attributes.position); flameGeo.setAttribute('uv', p.attributes.uv); }
const flA = new THREE.InstancedBufferAttribute(new Float32Array(NFL * 4), 4), flB = new THREE.InstancedBufferAttribute(new Float32Array(NFL * 4), 4); flA.setUsage(THREE.DynamicDrawUsage); flB.setUsage(THREE.DynamicDrawUsage); flameGeo.setAttribute('iA', flA); flameGeo.setAttribute('iB', flB);
const flames = new THREE.Mesh(flameGeo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
  vertexShader: `attribute vec4 iA,iB; varying vec2 vU; varying float vS,vC; uniform vec3 uCR,uCU,uCF; uniform float uTime; void main(){ vU=uv; vS=iB.w; vC=iB.z; float s=iA.w; vec3 up=normalize(vec3(0.,1.,0.)*.85+uCU*.5); vec2 q=position.xy+vec2(0.,iB.z>1.5?0.:.36); vec3 p=iA.xyz+uCR*(q.x*.56*s+q.y*q.y*iB.x)+up*q.y*.76*s-uCF*.12; p.xz+=vec2(0.,q.y*q.y*iB.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  fragmentShader: `varying vec2 vU; varying float vS,vC; uniform float uTime; uniform sampler2D uGrain;
  void main(){ vec2 u=vU; float t=uTime*1.15+vS*7.3;
  if(vC>1.5){ vec2 q=(u-.5)*2.; float a=texture2D(uGrain,vec2(atan(q.y,q.x)*.16+t*.9,length(q)*.3-t*1.4)).a; float r=1.-length(q)*(1.05+a*.9); if(r<.02) discard; if(vC>2.5){ gl_FragColor=vec4(r>.4?vec3(2.4,1.6,3.2):r>.2?vec3(1.5,.35,2.4):vec3(.55,.1,.95),1.); return; } gl_FragColor=vec4(r>.4?vec3(3.2,2.5,1.2):r>.2?vec3(2.7,1.15,.2):vec3(1.5,.32,.04),1.); return; } /* a flying spell orb */ float n=texture2D(uGrain,vec2(u.x*.22+vS,u.y*.17-t*.42)).a*.62+texture2D(uGrain,vec2(u.x*.45-vS,u.y*.36-t*.8)).a*.38; n=(n-.36)*1.5;
  float x=(u.x-.5)*2.; x+=(n-.45)*.75*u.y; float w=(.66*pow(1.-u.y,.85)+.03)*smoothstep(-.06,.24,u.y); float b=1.-abs(x)/w; b-=max(0.,u.y-.35)*n*1.5; b*=smoothstep(0.,.05,u.y); if(b<.06) discard;
  vec3 hot=vec3(3.1,2.45,1.15), mid=vec3(2.5,1.02,.16), edge=vec3(1.25,.26,.03); if(vC>.5){ hot=vec3(1.5,2.6,3.2); mid=vec3(.3,1.1,2.5); edge=vec3(.05,.25,1.1);} 
  float k=b*(1.25-u.y*.75); vec3 c=k>.5?hot:k>.24?mid:edge; gl_FragColor=vec4(c,1.); }` }));
flames.frustumCulled = false; flames.renderOrder = 3; scene.add(flames);

// ---- particles: single picture cells for embers, sparks, dust, chips and drops
const NP = 1500, pt = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), t: new Float32Array(NP), l: new Float32Array(NP).fill(1), k: new Uint8Array(NP), r: new Float32Array(NP), g: new Float32Array(NP), b: new Float32Array(NP), s: new Float32Array(NP), n: 0 };
const pGeo = new THREE.BufferGeometry(), pPos = new THREE.BufferAttribute(new Float32Array(NP * 3), 3), pCol = new THREE.BufferAttribute(new Float32Array(NP * 4), 4); pPos.setUsage(THREE.DynamicDrawUsage); pCol.setUsage(THREE.DynamicDrawUsage); pGeo.setAttribute('position', pPos); pGeo.setAttribute('aC', pCol);
const partU = { uTexel: { value: 1 } };
const points = new THREE.Points(pGeo, new THREE.ShaderMaterial({ uniforms: partU, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aC; varying vec3 c; uniform float uTexel; void main(){ c=aC.rgb; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_PointSize=max(1.,floor(aC.a*uTexel+.5)); if(aC.a<=0.) gl_Position=vec4(9.,9.,9.,1.); }', fragmentShader: 'varying vec3 c; void main(){ gl_FragColor=vec4(c,1.); }' }));
points.frustumCulled = false; points.renderOrder = 4; scene.add(points);
const PK = { ember: 0, spark: 1, dust: 2, chip: 3, drop: 4, puff: 5 };
function part(k, x, y, z, vx, vy, vz, life, size, r, g, b) { const i = pt.n; pt.n = (i + 1) % NP; pt.x[i] = x; pt.y[i] = y; pt.z[i] = z; pt.vx[i] = vx; pt.vy[i] = vy; pt.vz[i] = vz; pt.t[i] = life; pt.l[i] = life; pt.k[i] = k; pt.s[i] = size; pt.r[i] = r; pt.g[i] = g; pt.b[i] = b; }
const burst = (k, n, x, y, z, sp, up, life, size, c, dx = 0, dz = 0) => { for (let i = 0; i < n; i++) { const a = fx() * TAU, v = sp * (0.35 + fx() * 0.8); part(k, x, y, z, Math.cos(a) * v + dx * fx.r(0.4, 1), up * (0.4 + fx() * 0.8), Math.sin(a) * v + dz * fx.r(0.4, 1), life * (0.6 + fx() * 0.6), size * (0.7 + fx() * 0.7), c[0], c[1], c[2]); } };
const SPARK = [3, 1.7, 0.5], CHIP = [0.6, 0.54, 0.42], GOO = [0.16, 0.5, 0.2], DUST = [0.2, 0.19, 0.18], BLOOD = [0.5, 0.05, 0.04], HEX = [1.8, 0.45, 2.8];
function stepParticles(dt) {
  const hx = U.uHero.value.x, hz = U.uHero.value.z, P = pPos.array, C = pCol.array;
  for (let i = 0; i < NP; i++) {
    const j = i * 3, q = i * 4; if (pt.t[i] <= 0) { C[q + 3] = 0; continue; } pt.t[i] -= dt; const k = pt.k[i], u = clamp(pt.t[i] / pt.l[i], 0, 1); let m = 1;
    if (k === 0) { pt.vx[i] += fx.r(-3, 3) * dt; pt.vz[i] += fx.r(-3, 3) * dt; pt.vy[i] = damp(pt.vy[i], 0.75, 1.2, dt); m = u; }
    else if (k === 1) { pt.vy[i] -= 9 * dt; m = u; } else if (k === 3 || k === 4) { pt.vy[i] -= 11 * dt; }
    else if (k === 5) { const f = Math.exp(-3 * dt); pt.vx[i] *= f; pt.vz[i] *= f; pt.vy[i] *= f; m = u; }
    pt.x[i] += pt.vx[i] * dt; pt.y[i] += pt.vy[i] * dt; pt.z[i] += pt.vz[i] * dt;
    if (pt.y[i] < 0.03 && k !== 2) { pt.y[i] = 0.03; pt.vy[i] *= -0.35; pt.vx[i] *= 0.6; pt.vz[i] *= 0.6; }
    let r = pt.r[i] * m, g = pt.g[i] * m, b = pt.b[i] * m;
    if (k === 2) { const d = Math.hypot(pt.x[i] - hx, pt.z[i] - hz), f = clamp(1 - d / 6.5, 0, 1) * Math.min(1, (1 - u) * 5, u * 5); r *= f; g *= f; b *= f; if (f < 0.12) { C[q + 3] = 0; continue; } }
    if (k === 0) { g *= 0.35 + 0.65 * u; b *= u; } if (k < 2 && r + g + b < 0.42 || k === 5 && u < 0.2) { C[q + 3] = 0; continue; }
    P[j] = pt.x[i]; P[j + 1] = pt.y[i]; P[j + 2] = pt.z[i]; C[q] = r; C[q + 1] = g; C[q + 2] = b; C[q + 3] = pt.s[i];
  }
  pPos.needsUpdate = pCol.needsUpdate = true;
}

// ---- things that lie around: bones, skulls, goo, splinters, coins
class Pile {
  constructor(geo, cap, mat, y0, o = {}) { this.m = new THREE.InstancedMesh(geo, mat, cap); this.m.frustumCulled = false; this.m.receiveShadow = true; this.cap = cap; this.y0 = y0; this.o = o; this.i = 0; this.list = Array.from({ length: cap }, () => ({ on: false })); this.clear(); scene.add(this.m); }
  clear() { this.list.forEach((q, i) => { q.on = false; this.m.setMatrixAt(i, ZERO); }); this.m.instanceMatrix.needsUpdate = true; }
  add(x, y, z, vx, vy, vz, s = 1) { const i = this.i; this.i = (i + 1) % this.cap; const q = this.list[i]; Object.assign(q, { on: true, x, y, z, vx, vy, vz, s, a: fx() * TAU, b: fx() * TAU, wa: fx.r(-12, 12), wb: fx.r(-12, 12), t: 0, rest: false, i, taken: false }); return q; }
  step(dt, L) {
    let ch = false; for (const q of this.list) { if (!q.on) continue; q.t += dt; const life = this.o.life || 26;
      if (!q.rest) { ch = true; q.vy -= 13 * dt; const nx = q.x + q.vx * dt, nz = q.z + q.vz * dt, c = Math.round(nz) * GW + Math.round(nx); if (L.floor[c] && L.block[c] !== 1 || L.block[c] === 1 && L.hmap[c] < 0.1) { q.x = nx; q.z = nz; } else { q.vx *= -0.4; q.vz *= -0.4; } q.y += q.vy * dt; q.a += q.wa * dt; q.b += q.wb * dt; if (q.y < this.y0 * q.s) { q.y = this.y0 * q.s; if (Math.abs(q.vy) < 1.2) { q.rest = true; q.b = this.o.lie ?? 0; } q.vy *= -0.38; q.vx *= 0.55; q.vz *= 0.55; q.wa *= 0.5; q.wb *= 0.4; } this.set(q, 1); }
      else if (q.t > life) { ch = true; const k = 1 - (q.t - life) / 1.5; if (k <= 0) { q.on = false; this.m.setMatrixAt(q.i, ZERO); } else this.set(q, k); } }
    if (ch) this.m.instanceMatrix.needsUpdate = true;
  }
  set(q, k) { _e.set(q.b, q.a, 0, 'YXZ'); this.m.setMatrixAt(q.i, _m.compose(_p.set(q.x, q.y, q.z), _q.setFromEuler(_e), _s.setScalar(q.s * k))); }
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0); ZERO.elements[15] = 1;
const gBone = new Geo().add(box, M(0, 0, 0, 0, 0, 0, 0.045, 0.045, 0.26), BN).add(ico, M(0, 0, 0.13, 0, 0, 0, 0.045), BN).add(ico, M(0, 0, -0.13, 0, 0, 0, 0.045), BN).build();
const gSkull = new Geo().add(ball, M(0, 0.02, 0, 0, 0, 0, 0.14, 0.14, 0.155), BN).add(box, M(0, -0.07, 0.07, 0, 0, 0, 0.13, 0.06, 0.1), BN).add(box, M(0.055, 0.02, 0.13, 0, 0, 0, 0.055, 0.06, 0.04), DARK).add(box, M(-0.055, 0.02, 0.13, 0, 0, 0, 0.055, 0.06, 0.04), DARK).build();
const gGoo = new Geo().add(ball, M(0, 0, 0, 0, 0, 0, 0.17, 0.055, 0.14), [0.14, 0.36, 0.17], 0.03).add(ball, M(0.12, -0.01, 0.05, 0, 0, 0, 0.09, 0.04, 0.08), [0.12, 0.3, 0.15], 0.02).build();
const gMeat = new Geo().add(ball, M(0, 0, 0, 0, 0, 0, 0.1, 0.07, 0.13), FUR).add(ico, M(0.05, 0.02, 0.06, 0, 0, 0, 0.05), [0.4, 0.09, 0.07]).build();
const gWood = new Geo().add(box, M(0, 0, 0, 0, 0, 0, 0.1, 0.035, 0.42), [0.34, 0.22, 0.13]).build();
const gStone = new Geo().add(ico, M(0, 0, 0, 0, 0, 0, 0.12, 0.09, 0.11), ST1).add(box, M(0.05, -0.02, 0.04, 0.3, 0.4, 0, 0.08, 0.07, 0.08), ST2).build();
const gShard = new Geo().add(cone4, M(0, 0, 0.16, R90, 0, 0, 0.09, 0.5, 0.09), [0.35, 0.6, 0.85], 1).add(cone4, M(0, 0, -0.13, -R90, 0, 0, 0.09, 0.14, 0.09), [0.35, 0.6, 0.85], 0.9).build(); // points along +z
const gCoin = new Geo().add(cyl, M(0, 0, 0, 0, 0, 0, 0.085, 0.03, 0.085), [0.95, 0.66, 0.18], 0.32).build();
const pileMat = dynMat({ rim: 0.15 }), coinMat = dynMat({ rim: 0.8, glow: [1, 0.62, 0.14] }), gooMat = dynMat({ rim: 0.7, glow: [0.4, 1, 0.45] });
const Piles = { bone: new Pile(gBone, 170, pileMat, 0.04, { lie: 0 }), skull: new Pile(gSkull, 30, pileMat, 0.12, { lie: 0.4 }), goo: new Pile(gGoo, 110, gooMat, 0.035, { lie: 0, life: 20 }), meat: new Pile(gMeat, 60, pileMat, 0.06, { lie: 0 }), wood: new Pile(gWood, 80, pileMat, 0.03, { lie: 0 }), stone: new Pile(gStone, 60, pileMat, 0.07, { lie: 0 }) };

// ---- flat marks on the floor: contact shadows, stains, boss warnings
const markGeo = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(2, 2).rotateX(-R90); markGeo.index = p.index; markGeo.setAttribute('position', p.attributes.position); }
const NM = 200, mkA = new THREE.InstancedBufferAttribute(new Float32Array(NM * 4), 4), mkB = new THREE.InstancedBufferAttribute(new Float32Array(NM * 4), 4); mkA.setUsage(THREE.DynamicDrawUsage); mkB.setUsage(THREE.DynamicDrawUsage); markGeo.setAttribute('iA', mkA); markGeo.setAttribute('iB', mkB);
const marks = new THREE.Mesh(markGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'attribute vec4 iA,iB; varying vec2 u; varying vec4 b; void main(){ u=position.xz; b=iB; float c=cos(iA.w),s=sin(iA.w); vec2 q=u*vec2(iA.z,iA.z*(iB.x>2.5&&iB.x<3.5?1.:iB.w)); if(iB.x>2.5&&iB.x<3.5) q=vec2(u.x*iB.w,(u.y+1.)*.5*iA.z); q=vec2(q.x*c+q.y*s,-q.x*s+q.y*c); gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+q.x,.022,iA.y+q.y,1.); if(iA.z<=0.) gl_Position=vec4(9.); }',
  fragmentShader: `varying vec2 u; varying vec4 b; void main(){ float d=length(u); vec4 c=vec4(0.);
  if(b.x<.5){ c=vec4(0.,0.,0.,(1.-smoothstep(.2,1.,d))*b.y); }                                   // shadow
  else if(b.x<1.5){ float a=atan(u.y,u.x); float r=.72+.14*sin(a*3.+b.z)+.1*sin(a*7.+b.z*2.); c=vec4(b.z>50.?vec3(.05,.13,.055):vec3(.13,.025,.02),step(d,r)*b.y); } // stain
  else if(b.x<2.5){ if(d>1.) discard; float e=smoothstep(.9,.97,d), f=step(d,b.y), p=smoothstep(b.y-.07,b.y,d)*step(d,b.y+.02); c=vec4(vec3(1.9,.42,.08)*(.55+.45*max(e,p)),max(e*.95,max(f*.32,p*.72))); } // round warning
  else if(b.x>3.5){ if(d>1.) discard; float r=smoothstep(.72,.92,d)*step(d,1.); vec3 k=b.z>1.5?vec3(1.45,.4,2.2):b.z>.5?vec3(.35,.85,1.7):vec3(1.8,.62,.12); c=vec4(k,r*b.y+(.18*b.y)*step(d,.92)); } // spell ring
  else { float e=step(.88,abs(u.x)), f=step((u.y+1.)*.5,b.y); c=vec4(vec3(1.9,.42,.08)*(.55+.45*e),max(e*.9,f*.34)); } // straight warning
  if(c.a<.01) discard; gl_FragColor=c; }` })); marks.frustumCulled = false; marks.renderOrder = 1; scene.add(marks);
let markN = 0; const mark = (kind, x, z, size, ang, v, seed = 0, w = 1) => { if (markN >= NM) return; mkA.setXYZW(markN, x, z, size, ang); mkB.setXYZW(markN++, kind, v, seed, w); };
const stains = []; const stain = (x, z, s, goo) => { stains.push({ x, z, s, t: 0, k: fx.r(1, 40) + (goo ? 100 : 0) }); if (stains.length > 34) stains.shift(); };

// ---- sword arcs
const arcMat = () => new THREE.ShaderMaterial({ uniforms: { p: { value: 0 }, c: { value: new V3(1, 1, 1) }, dir: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec2 u; uniform float p,dir; uniform vec3 c; void main(){ float a=dir>0.?u.x:1.-u.x; float head=min(1.,p*1.7), tail=max(0.,p*1.7-.7); float k=smoothstep(tail,head,a)*step(a,head); float w=smoothstep(0.,.55,u.y)*smoothstep(1.,.93,u.y); float v=k*k*w; if(v<.05) discard; gl_FragColor=vec4(c*(v>.6?.72:v>.28?.3:.1),1.); }' });
const arcs = Array.from({ length: 5 }, () => { const n = 22, g = new THREE.BufferGeometry(), P = [], T = [], I = []; for (let i = 0; i <= n; i++) for (let k = 0; k < 2; k++) { const a = (i / n - 0.5) * 2, r = k ? 1 : 0.7; P.push(a, r, 0); T.push(i / n, k); } for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.userData = { base: P.slice() }; const m = new THREE.Mesh(g, arcMat()); m.visible = false; m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return { m, t: 0, d: 1 }; });
let arcI = 0;
function slash(x, z, ang, reach, half, tilt, dir, dur, col, y = 0.95) { const A = arcs[arcI = (arcI + 1) % arcs.length], b = A.m.geometry.userData.base, P = A.m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const a = b[i * 3] * half, r = b[i * 3 + 1] * reach; P.setXYZ(i, Math.sin(a) * r, Math.sin(a) * r * tilt, Math.cos(a) * r); } P.needsUpdate = true; A.m.position.set(x, y, z); A.m.rotation.y = ang; A.m.visible = true; A.t = 0; A.d = dur; A.m.material.uniforms.c.value.set(...col); A.m.material.uniforms.dir.value = dir; }
