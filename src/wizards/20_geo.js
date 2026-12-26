// ---------------------------------------------------------------- geometry builder: merges boxes, blocks and small shapes into one mesh
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; }
  quad(a, b, c, d, col, glow = 0) { // counter-clockwise corners
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const q of [a, b, c, a, c, d]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); this.g.push(glow); }
  }
  // only the three sides the fixed camera can see
  block(x0, y0, z0, x1, y1, z1, col, j = 0, faces = 7) {
    const r = () => (fx() - 0.5) * 2 * j;
    const A = [x0, y0, z1], B = [x1 + r(), y0, z1 + r()], C = [x1 + r(), y1 + r(), z1 + r()], D = [x0 + r(), y1 + r(), z1 + r()], E = [x1 + r(), y0, z0], F = [x1 + r(), y1 + r(), z0], G = [x0, y1 + r(), z0];
    if (faces & 1) this.quad(A, B, C, D, col);
    if (faces & 2) this.quad(B, E, F, C, col);
    if (faces & 4) this.quad(D, C, F, G, col.map(v => v * 1.06));
  }
  // any three.js geometry, moved by a matrix
  add(geo, m, col, glow = 0, jit = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, nm = _nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(_v.x, _v.y, _v.z);
      const k = 1 + (jit ? (hash3(i / 3 | 0) - 0.5) * jit : 0);
      this.c.push(col[0] * k, col[1] * k, col[2] * k); this.g.push(glow);
    }
    return this;
  }
  build() {
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); b.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.g, 1));
    b.computeBoundingSphere(); return b;
  }
}
const _v = new V3(), _nm = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _m = new THREE.Matrix4(), _p = new V3();
const hash3 = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(sx, sy, sz));

// unit shapes, flat shaded, shared by every builder
const flat = g => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
const SH = {
  box: flat(new THREE.BoxGeometry(1, 1, 1)),
  cyl: flat(new THREE.CylinderGeometry(1, 1, 1, 8)), cyl6: flat(new THREE.CylinderGeometry(1, 1, 1, 6)), cyl12: flat(new THREE.CylinderGeometry(1, 1, 1, 12)),
  tap: flat(new THREE.CylinderGeometry(0.72, 1, 1, 8)), flare: flat(new THREE.CylinderGeometry(1, 0.62, 1, 8)),
  cone: flat(new THREE.ConeGeometry(1, 1, 8)), cone4: flat(new THREE.ConeGeometry(1, 1, 4)),
  ico: flat(new THREE.IcosahedronGeometry(1, 0)), ball: flat(new THREE.IcosahedronGeometry(1, 1)), ball2: flat(new THREE.IcosahedronGeometry(1, 2)),
  tor: flat(new THREE.TorusGeometry(1, 0.2, 5, 10)), barrel: flat(new THREE.LatheGeometry([[0, 0], [0.8, 0], [0.95, 0.25], [1, 0.5], [0.95, 0.75], [0.8, 1], [0, 1]].map(p => new THREE.Vector2(p[0], p[1])), 10)),
};
const rock = (() => { const g = SH.ball.clone(), P = g.attributes.position; for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i); const k = 0.75 + 0.5 * hash3(Math.round(_v.x * 9) + Math.round(_v.y * 9) * 31 + Math.round(_v.z * 9) * 97); P.setXYZ(i, _v.x * k, _v.y * k * 0.8, _v.z * k); } g.computeVertexNormals(); return g; })();
SH.rock = rock;

// ---------------------------------------------------------------- stone textures, made in code
// floor: 4 x 4 units of irregular flagstones. r = brightness, g/b = slope, a = height
function makeFloorTexture() {
  const S = 256, r = RNG(11), h = new Float32Array(S * S), alb = new Float32Array(S * S);
  const n1 = noiseTile(8, 1), n2 = noiseTile(32, 2), n3 = noiseTile(90, 3);
  const rows = [0, 0.27, 0.49, 0.76, 1], slabs = [];
  for (let k = 0; k < 4; k++) { const cuts = []; let x = r.r(0, 0.2); const x0 = x; while (x < x0 + 1 - 0.14) { cuts.push(x); x += r.r(0.2, 0.36); } slabs.push(cuts.map(c => ({ x: c % 1, b: r.r(0.72, 1.12), tx: r.r(-0.12, 0.12), ty: r.r(-0.12, 0.12) })).sort((a, b) => a.x - b.x)); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let u = x / S + (n1(x / S, y / S) - 0.5) * 0.022, v = y / S + (n1(y / S + 0.3, x / S) - 0.5) * 0.022; u -= Math.floor(u); v = clamp(v, 0, 0.9999);
    let k = 0; while (v > rows[k + 1]) k++;
    const L = slabs[k]; let i = L.length - 1; for (let q = 0; q < L.length; q++) if (u >= L[q].x) i = q;
    const s = L[i], nx = L[(i + 1) % L.length].x; let a = u - s.x; if (a < 0) a += 1; let b = nx - u; if (b < 0) b += 1;
    const edge = Math.min(a, b, v - rows[k], rows[k + 1] - v), e = smooth(0.002, 0.02, edge), rough = (n2(x / S, y / S) - 0.5) * 0.3 + (n3(x / S, y / S) - 0.5) * 0.22;
    h[y * S + x] = e * (0.8 + s.tx * a * 4 + s.ty * (v - rows[k]) * 4) + rough * 0.5; alb[y * S + x] = (0.45 + 0.55 * e) * s.b * (0.9 + rough * 0.9);
  }
  for (let c = 0; c < 7; c++) { // cracks
    let x = r.i(0, S), y = r.i(0, S), a = r.r(0, TAU); const len = r.i(25, 75);
    for (let i = 0; i < len; i++) { a += r.r(-0.55, 0.55); x += Math.cos(a) * 1.1; y += Math.sin(a) * 1.1; const q = ((y | 0) & 255) * S + ((x | 0) & 255); h[q] -= 0.45; alb[q] *= 0.5; }
  }
  return pack(S, h, alb, 1.5);
}
// walls and props: a rough grain, sampled in world space on three planes
function makeGrainTexture() {
  const S = 128, a = noiseTile(9, 21), b = noiseTile(24, 22), c = noiseTile(60, 23), h = new Float32Array(S * S), alb = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, n = a(u, v) * 0.5 + b(u, v) * 0.3 + c(u, v) * 0.2; let p = b(v + 0.2, u); p = smooth(0.72, 0.85, p); h[y * S + x] = n - p * 0.35; alb[y * S + x] = 0.62 + n * 0.72 - p * 0.22; }
  return pack(S, h, alb, 2.4);
}
function pack(S, h, alb, k) {
  const d = new Uint8Array(S * S * 4), H = (x, y) => h[((y + S) % S) * S + (x + S) % S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4; d[i] = clamp(alb[y * S + x] * 180, 0, 255);
    d[i + 1] = clamp(127.5 + (H(x - 1, y) - H(x + 1, y)) * k * 64, 0, 255); d[i + 2] = clamp(127.5 + (H(x, y - 1) - H(x, y + 1)) * k * 64, 0, 255); d[i + 3] = clamp(h[y * S + x] * 200, 0, 255);
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
