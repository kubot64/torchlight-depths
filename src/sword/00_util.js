// ---------------------------------------------------------------- utilities
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const V3 = THREE.Vector3;

// seeded generator: rnd(), rnd.r(a,b), rnd.i(a,b) inclusive, rnd.pick(list), rnd.ch(probability)
function RNG(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.r = (a, b) => a + (b - a) * f();
  f.i = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = l => l[Math.floor(f() * l.length)];
  f.ch = p => f() < p;
  f.shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = f.i(0, i);[l[i], l[j]] = [l[j], l[i]]; } return l; };
  return f;
}
// effects use their own generator, so pictures never change what the game does
const fx = RNG(77);

// tileable value noise on a period of `per` cells, u and v in 0..1
function noiseTile(per, seed) {
  const r = RNG(seed), g = new Float32Array(per * per);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (u, v) => {
    u = (u - Math.floor(u)) * per; v = (v - Math.floor(v)) * per;
    const x = u | 0, y = v | 0; let fx = u - x, fy = v - y; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = g[y % per * per + x % per], b = g[y % per * per + (x + 1) % per], c = g[(y + 1) % per * per + x % per], d = g[(y + 1) % per * per + (x + 1) % per];
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  };
}
const worldNoise = noiseTile(64, 5);
const wn = (x, z, s) => worldNoise(x * s / 64 + 0.31, z * s / 64 + 0.77);
