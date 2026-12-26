// ================================================================ hud: a small pixel font and a few sprites on their own canvas
const Hud = window.Hud = (() => {
  const cv = document.getElementById('hud'), cx = cv.getContext('2d'), sb = document.getElementById('snd'), sc = document.getElementById('sndc'), sx = sc.getContext('2d');
  const F = {};
  const src = { A: '7C1211127C', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901', G: '3E41415132', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807', Z: '6151494543', 0: '3E5149453E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E', ' ': '0000000000' };
  for (const k in src) F[k] = src[k].match(/../g).map(h => parseInt(h, 16));
  const SP = { // sprites: one letter per picture cell
    heart: ['.oo...oo.', 'orro.orro', 'orwrorrro', 'orrrrrrro', '.orrrrro.', '..orrro..', '...oro...', '....o....'], coin: ['..ooo..', '.oyyyo.', 'oywyygo', 'oywyygo', 'oyyyygo', '.oygyo.', '..ooo..'], skull: ['.ooooo.', 'obbbbbo', 'obobobo', 'obobobo', 'obbobbo', '.obbbo.', '.obobo.', '..ooo..'], stair: ['oooo....', 'obbo....', 'obboooo.', 'occobbo.', '.ooobboo', '...occbo', '....oobo', '......oo'], potion: ['..ooo..', '..odo..', '..obo..', '.orrro.', 'orwrrro', 'orrrrro', '.orrro.', '..ooo..'], hat: ['....oo...', '...ohho..', '...ohho..', '..ohhhho.', '..otttto.', 'ohhhhhhho', '.ooooooo.'],
    key: ['.ooo.....', 'oyyyooooo', 'oyoyyyyyo', 'oyyyooyoy', '.ooo..o.o'], spk: ['...bb..b.', '..bbb...b', 'bbbbb.b.b', 'bbbbb.b.b', 'bbbbb.b.b', 'bbbbb.b.b', '..bbb...b', '...bb..b.'], mute: ['...bb....', '..bbb....', 'bbbbb.r.r', 'bbbbb..r.', 'bbbbb.r.r', 'bbbbb....', '..bbb....', '...bb....'],
  };
  const PAL = { o: '#0a0705', r: '#c8342c', w: '#ffc9b0', y: '#f0b63c', g: '#a86a1c', b: '#d9ceb4', c: '#8d8473', d: '#8a5a34', x: '#3a1a1a', h: '#b5392a', t: '#e0b04a' };
  const HAT = [{ h: '#b5392a', t: '#e0b04a' }, { h: '#4a7fc4', t: '#dbe8f2' }], GREY = { h: '#4a4540', t: '#6b645a' };
  let S = 3, W = 1, H = 1, dpr = 1, last = '';
  const sprite = (c, s, x, y, k, half = 1, tint = null) => { const p = SP[s]; for (let j = 0; j < p.length; j++) for (let i = 0; i < p[j].length; i++) { let q = p[j][i]; if (q === '.') continue; if (s === 'heart' && q !== 'o' && i > 4 && half < 1 || s === 'heart' && q !== 'o' && half <= 0) q = 'x'; c.fillStyle = tint && tint[q] || PAL[q]; c.fillRect(x + i * k, y + j * k, k, k); } };
  const width = (t, k) => t.length * 6 * k - k;
  const text = (c, t, x, y, k, col, al = 1) => { c.globalAlpha = al; for (const pass of [0, 1]) { c.fillStyle = pass ? col : '#080504'; let X = x; for (const ch of t) { const g = F[ch] || F[' ']; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) if (g[i] >> j & 1) { if (pass) c.fillRect(X + i * k, y + j * k, k, k); else c.fillRect(X + i * k - k, y + j * k - k, k * 3, k * 3); } X += 6 * k; } } c.globalAlpha = 1; };
  const coarse = () => window.matchMedia && matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  // on a touch screen the mark is drawn about 24 pixels wide, to be seen and hit
  function soundHint() { const k = Math.max(1, Math.round(S * 0.62)), q = coarse() ? Math.max(k, Math.round(3 * dpr)) : k, t = Snd.on ? '' : (coarse() ? 'TAP' : 'CLICK') + ' FOR SOUND', w = (t ? width(t, k) + 5 * k : 0) + 9 * q, h = 9 * q; sc.width = w; sc.height = h; sc.style.width = w / dpr + 'px'; sc.style.height = h / dpr + 'px'; sx.clearRect(0, 0, w, h); if (t) text(sx, t, k, Math.round((h - 7 * k) / 2), k, '#b9ab8c'); sprite(sx, Snd.on ? 'spk' : 'mute', w - 9 * q, 0, q); }
  return {
    resize(w, h) { dpr = Math.min(3, window.devicePixelRatio || 1); W = Math.round(w * dpr); H = Math.round(h * dpr); cv.width = W; cv.height = H; cv.style.width = w + 'px'; cv.style.height = h + 'px'; S = Math.max(2, Math.round(clamp(Math.min(w, h) / 250, 2.1, 4) * dpr)); last = ''; soundHint(); },
    soundHint,
    draw(touch) {
      const h = lead, bossM = mons.find(m => m.boss && m.awake && !m.dead), card = Game.phase === 'dead' && Game.phaseT > 1.5, ti = Game.title > 0 ? clamp(Math.min(Game.title * 2, (2.4 - Game.title) * 3), 0, 1) : 0, ma = Game.msgT > 0 ? clamp(Game.msgT * 2.5, 0, 1) : 0;
      const key = [party.map(q => [q.hp, q.maxHp, q.state === 'down']).join(), lead.id, Game.mode, h.potions, h.key, Game.gold, Game.depth, Game.slain, card, ti.toFixed(1), Game.msg, ma.toFixed(1), bossM ? (bossM.hp / bossM.maxHp).toFixed(2) + bossM.kind : '', touch ? touch.key : '', W, H].join(); if (key === last) return; last = key;
      cx.clearRect(0, 0, W, H); const k = S, m = k * 5, narrow = W < H; let y = m; party.forEach((q, r) => { const yy = m + r * 10 * k; sprite(cx, 'hat', m, yy, k, 1, up(q) ? HAT[r] : GREY); if (Game.mode === 'player' && q === lead) { cx.fillStyle = '#f3c65a'; cx.fillRect(m - 3 * k, yy + 2 * k, k, 4 * k); cx.fillRect(m - 2 * k, yy + 3 * k, k, 2 * k); } for (let i = 0; i < Math.ceil(q.maxHp / 2); i++) sprite(cx, 'heart', m + 12 * k + i * 10 * k, yy, k, clamp((q.hp - i * 2) / 2, 0, 1)); }); y = m + 21 * k;
      for (let i = 0; i < h.potions; i++) sprite(cx, 'potion', m + i * 8 * k, y, k); if (h.key) sprite(cx, 'key', m + h.potions * 8 * k + 2 * k, y + 2 * k, k);
      const row = (s, v, yy, col) => { const t = String(v), w = width(t, k); text(cx, t, W - m - w, yy, k, col); sprite(cx, s, W - m - w - 11 * k, yy - (SP[s].length > 7 ? k / 2 | 0 : 0), k); }; row('coin', Game.gold, m, '#f3c65a'); row('stair', Game.depth, m + 11 * k, '#d9ceb4'); row('skull', Game.slain, m + 22 * k, '#d9ceb4');
      if (bossM) {
        const w = Math.min(W * 0.56, 150 * k), bx = (W - w) / 2 | 0, by = H - m - 14 * k - (narrow ? 16 * k : 0);
        const bn = bossM.kind === 'ooze' ? 'OOZE LORD' : bossM.kind === 'lich' ? 'LICH LORD' : 'THE WARDEN', bk = Math.max(1, Math.round(k * 0.72));
        const bc = bossM.kind === 'ooze' ? ['#4a7f24', '#8dc740'] : bossM.kind === 'lich' ? ['#74268c', '#c362e0'] : ['#a3261f', '#dd5a3a'];
        text(cx, bn, bx + ((w - width(bn, bk)) / 2 | 0), by - 9 * bk - k, bk, '#e6dac0');
        cx.fillStyle = '#0a0705'; cx.fillRect(bx - 2 * k, by - 2 * k, w + 4 * k, 9 * k); cx.fillStyle = '#6b5330'; cx.fillRect(bx - k, by - k, w + 2 * k, 7 * k); cx.fillStyle = '#1d0d0b'; cx.fillRect(bx, by, w, 5 * k);
        const f = Math.max(0, Math.round(w * bossM.hp / bossM.maxHp / k) * k); cx.fillStyle = bc[0]; cx.fillRect(bx, by, f, 5 * k); cx.fillStyle = bc[1]; cx.fillRect(bx, by, f, k); sprite(cx, 'skull', bx - 11 * k, by - 2 * k, k);
      }
      if (ma > 0 && !card) { const q = k; text(cx, Game.msg, (W - width(Game.msg, q)) / 2 | 0, H * 0.2 | 0, q, '#f3c65a', ma); }
      if (ti > 0) { const t = narrow ? ['TORCHLIGHT', 'DEPTHS'] : ['TORCHLIGHT DEPTHS']; const q = Math.min(k * 2, Math.floor(W * 0.82 / (t[0].length * 6))); t.forEach((s, i) => text(cx, s, (W - width(s, q)) / 2 | 0, (H * 0.13 | 0) + i * 10 * q, q, '#f0a04a', ti)); }
      if (card) { const q = Math.max(2, Math.round(k * 1.5)), rows = [['stair', 'DEPTH ' + Game.depth], ['skull', 'SLAIN ' + Game.slain]], w = 74 * q, hh = 40 * q, X = (W - w) / 2 | 0, Y = (H * 0.36 - hh / 2) | 0; cx.fillStyle = 'rgba(8,5,4,.86)'; cx.fillRect(X, Y, w, hh); cx.fillStyle = '#6b5330'; for (const r of [[X, Y, w, q], [X, Y + hh - q, w, q], [X, Y, q, hh], [X + w - q, Y, q, hh]]) cx.fillRect(...r); rows.forEach((r, i) => { sprite(cx, r[0], X + 7 * q, Y + (8 + i * 15) * q, q); text(cx, r[1], X + 20 * q, Y + (8 + i * 15) * q, q, i ? '#d9ceb4' : '#f0a04a'); }); }
      if (touch && touch.on) { cx.globalAlpha = 0.34; const ring = (X, Y, r, fill) => { cx.fillStyle = '#d9ceb4'; for (let a = 0; a < 40; a++) { const q = a / 40 * TAU; cx.fillRect(Math.round((X * dpr + Math.cos(q) * r * dpr) / k) * k, Math.round((Y * dpr + Math.sin(q) * r * dpr) / k) * k, k, k); } if (fill) cx.fillRect(X * dpr - 3 * k, Y * dpr - 3 * k, 6 * k, 6 * k); }; ring(touch.sx, touch.sy, 46); ring(touch.x, touch.y, 14, true); cx.globalAlpha = 1; }
    }
  };
})();
