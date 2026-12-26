// ---------------------------------------------------------------- sound: everything is synthesized, nothing starts before a tap.
// the first tap, click or key anywhere turns it on; the corner button mutes, and a mute stays until that button is pressed again.
// it only lives as long as the page is really drawn: every frame allows it one more second, so it dies by itself when the frames stop, whatever the app does with the page
const Snd = (() => {
  let ac = null, out = null, wet = null, noise = null, muted = false, last = {}, quiet = null, tries = 0, stall = 0, seen = -1, clock = 0, tried = -1e9, life = null, fed = -1, drawn = -1e9, touched = 0, away = false;
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ac = new AC(); } catch (e) { ac = null; return false; }
    stall = tries = 0; seen = -1; last = {};
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    // a phone speaker has no bass: lift the middle, then round the peaks off softly, which also gives low thuds overtones it can play
    const cut = ac.createBiquadFilter(); cut.type = 'highpass'; cut.frequency.value = 60; const lift = ac.createBiquadFilter(); lift.type = 'highshelf'; lift.frequency.value = 700; lift.gain.value = 5;
    const push = ac.createGain(); push.gain.value = 2.4; const soft = ac.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 2.6) * 0.86; } soft.curve = curve; const pad = ac.createGain(); pad.gain.value = 1 / 2.6;
    out = ac.createGain(); out.gain.value = 0.0001; out.connect(comp); comp.connect(cut); cut.connect(lift); lift.connect(push); push.connect(pad); pad.connect(soft); life = ac.createGain(); life.gain.value = 0; fed = -1; soft.connect(life); life.connect(ac.destination);
    // stone-room reverb from decaying noise
    const len = ac.sampleRate * 1.6 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const conv = ac.createConvolver(); conv.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.35; wet.connect(conv); conv.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    drone(); crackle();
    return true;
  }
  function bus(g) { g.connect(out); g.connect(wet); }
  function env(t, a, peak, d) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); bus(g); return g; }
  function tone(type, f0, f1, dur, vol, at = 0, atk = 0.004) {
    const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(env(t, atk, vol, dur)); o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(type, f0, f1, q, dur, vol, at = 0, atk = 0.003) {
    const t = ac.currentTime + at, s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    s.connect(f); f.connect(env(t, atk, vol, dur)); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function drone() {
    const g = ac.createGain(); g.gain.value = 0.028; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; f.connect(g); bus(g);
    for (const [hz, d] of [[41.2, 0], [41.2, 9], [61.7, -6], [82.4, 5]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz; o.detune.value = d; o.connect(f); o.start(); }
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.07; lg.gain.value = 90; l.connect(lg); lg.connect(f.frequency); l.start();
  }
  function crackle() {
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const g = ac.createGain(); g.gain.value = 0.03; s.connect(f); f.connect(g); g.connect(out); s.start();
    const mine = ac, pop = () => { if (ac !== mine) return; if (live()) hiss('bandpass', 1200 + Math.random() * 2600, 900, 3, 0.02 + Math.random() * 0.03, 0.03 + Math.random() * 0.08); setTimeout(pop, 40 + Math.random() * 260); };
    pop();
  }
  const lib = {
    step: v => { hiss('lowpass', 700 + Math.random() * 300, 180, 1, 0.07, 0.16 * v); tone('sine', 95, 55, 0.06, 0.1 * v); },
    swing: v => hiss('bandpass', 600, 2600, 1.4, 0.17, 0.22 * v, 0, 0.05),
    heavy: v => hiss('bandpass', 300, 1700, 1.2, 0.28, 0.3 * v, 0, 0.09),
    hit: v => { hiss('highpass', 1800, 900, 0.7, 0.09, 0.3 * v); tone('square', 210, 70, 0.1, 0.16 * v); tone('sine', 120, 45, 0.16, 0.4 * v); },
    bone: v => { for (let i = 0; i < 4; i++) tone('triangle', 900 + Math.random() * 900, 420, 0.05, 0.12 * v, i * 0.035 + Math.random() * 0.02); hiss('bandpass', 2200, 900, 2, 0.16, 0.16 * v); },
    firebolt: v => { hiss('bandpass', 500, 1500, 0.9, 0.2, 0.26 * v, 0, 0.02); tone('sawtooth', 210, 90, 0.16, 0.07 * v); },
    fireball: v => { hiss('bandpass', 260, 1100, 0.8, 0.42, 0.34 * v, 0, 0.05); tone('sawtooth', 130, 55, 0.35, 0.12 * v); },
    blast: v => { tone('sine', 110, 32, 0.42, 0.55 * v); hiss('lowpass', 1500, 140, 0.9, 0.5, 0.42 * v); },
    iceshard: v => { for (const f of [2100, 3150]) tone('sine', f, f * 0.72, 0.16, 0.07 * v); hiss('highpass', 4200, 6500, 1, 0.1, 0.1 * v); },
    icelance: v => { for (const f of [1250, 1870, 2800]) tone('triangle', f, f * 0.6, 0.34, 0.06 * v); hiss('highpass', 3000, 7000, 1, 0.26, 0.13 * v); },
    freeze: v => { [1570, 2090, 2640, 3520].forEach((f, i) => tone('sine', f, f * 1.02, 0.4, 0.06 * v, i * 0.035)); hiss('highpass', 5200, 2600, 1, 0.35, 0.14 * v); },
    shatter: v => { for (let i = 0; i < 6; i++) tone('triangle', 1700 + Math.random() * 2600, 900, 0.09, 0.09 * v, i * 0.022); hiss('highpass', 3200, 1400, 0.8, 0.24, 0.3 * v); hiss('bandpass', 700, 300, 0.7, 0.5, 0.14 * v, 0.04, 0.05); },
    charge: v => tone('triangle', 240, 620, 0.26, 0.06 * v),
    clank: v => { for (const f of [1870, 2790, 3620]) tone('triangle', f, f * 0.97, 0.22, 0.09 * v); hiss('highpass', 3500, 3000, 1, 0.05, 0.2 * v); },
    squeal: v => { tone('sawtooth', 1500 + Math.random() * 500, 2300, 0.07, 0.05 * v); tone('sawtooth', 2300, 900, 0.14, 0.06 * v, 0.07); },
    bat: v => { tone('sawtooth', 2500 + Math.random() * 600, 1500, 0.08, 0.045 * v); tone('triangle', 3200, 1900, 0.1, 0.04 * v, 0.05); hiss('bandpass', 900, 420, 1.4, 0.12, 0.08 * v); },
    hex: v => { tone('sawtooth', 340, 145, 0.26, 0.08 * v); tone('triangle', 680, 310, 0.24, 0.06 * v, 0.02); tone('sine', 1020, 480, 0.2, 0.04 * v, 0.04); hiss('bandpass', 1400, 520, 2.2, 0.24, 0.12 * v); },
    slime: v => { tone('sine', 170, 420, 0.1, 0.24 * v); tone('sine', 380, 90, 0.18, 0.24 * v, 0.08); hiss('lowpass', 900, 200, 3, 0.16, 0.14 * v); },
    hop: v => tone('sine', 120, 230, 0.12, 0.1 * v),
    windup: v => tone('triangle', 260, 520, 0.24, 0.07 * v),
    roar: v => { tone('sawtooth', 95, 48, 0.9, 0.3 * v, 0, 0.1); tone('sawtooth', 101, 52, 0.9, 0.24 * v, 0, 0.1); hiss('lowpass', 700, 200, 1, 0.9, 0.24 * v, 0, 0.1); },
    slam: v => { tone('sine', 90, 28, 0.5, 0.7 * v); hiss('lowpass', 1200, 90, 1, 0.45, 0.45 * v); },
    hurt: v => { tone('square', 240, 120, 0.13, 0.12 * v); tone('sine', 150, 60, 0.2, 0.35 * v); },
    roll: v => hiss('bandpass', 420, 900, 0.8, 0.24, 0.18 * v, 0, 0.06),
    coin: v => { const f = 1700 + Math.random() * 500; tone('triangle', f, f, 0.06, 0.1 * v); tone('triangle', f * 1.5, f * 1.5, 0.16, 0.09 * v, 0.05); },
    chest: v => { hiss('bandpass', 300, 700, 4, 0.35, 0.2 * v, 0, 0.1); tone('triangle', 520, 780, 0.2, 0.1 * v, 0.25); tone('triangle', 780, 1170, 0.3, 0.1 * v, 0.38); },
    crate: v => { hiss('lowpass', 1600, 300, 1, 0.18, 0.4 * v); for (let i = 0; i < 3; i++) tone('square', 240 + Math.random() * 160, 90, 0.05, 0.09 * v, i * 0.04); },
    potion: v => { for (let i = 0; i < 4; i++) tone('sine', 380 + i * 90, 560 + i * 120, 0.09, 0.16 * v, i * 0.11); },
    key: v => [880, 1175, 1568, 2093].forEach((f, i) => tone('triangle', f, f, 0.25, 0.1 * v, i * 0.08)),
    door: v => { hiss('bandpass', 180, 420, 6, 0.4, 0.3 * v, 0, 0.1); tone('sawtooth', 70, 110, 0.35, 0.05 * v, 0, 0.1); },
    unlock: v => { tone('square', 900, 300, 0.04, 0.14 * v); tone('square', 600, 200, 0.05, 0.16 * v, 0.14); tone('sine', 140, 60, 0.3, 0.4 * v, 0.2); },
    upgrade: v => [392, 523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f * 1.01, 0.5, 0.13 * v, i * 0.07)),
    stairs: v => { for (let i = 0; i < 5; i++) { hiss('lowpass', 600, 160, 1, 0.09, 0.26 * v * (1 - i * 0.15), i * 0.21); tone('sine', 90 - i * 8, 45, 0.08, 0.16 * v, i * 0.21); } },
    spike: v => { hiss('highpass', 3000, 5000, 1, 0.09, 0.16 * v); tone('triangle', 1400, 2600, 0.07, 0.06 * v); },
    blade: v => hiss('bandpass', 260, 800, 1.5, 0.34, 0.13 * v, 0, 0.15),
    scare: v => hiss('bandpass', 380, 1500, 0.7, 0.32, 0.26 * v, 0, 0.08),
    death: v => { tone('sawtooth', 220, 50, 1.3, 0.16 * v, 0, 0.02); tone('sine', 110, 32, 1.6, 0.4 * v); },
  };
  const now = () => performance.now(), phone = () => navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  // heard only while the browser really runs the audio clock, so the corner icon never claims more than that
  const live = () => !!ac && !muted && ac.state === 'running' && stall < 3;
  // an iPhone with its silent switch on mutes Web Audio, but not a page that is playing media: so play eight seconds of silence beside it.
  // it does not loop: feed() winds it back while the page is drawn, otherwise it runs out
  function silence() {
    const rate = 8000, n = rate * 8, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), str = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
    let t = ''; for (let i = 0; i < b.length; i++) t += String.fromCharCode(b[i]);
    const a = document.createElement('audio'); a.setAttribute('playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny'); a.disableRemotePlayback = true; a.preload = 'auto'; a.src = 'data:audio/wav;base64,' + btoa(t); return a;
  }
  const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { } };
  const calm = p => { if (p && p.catch) p.catch(() => { }); };
  // the full stop: nothing is left that could go on sounding
  function kill() {
    const old = ac, q = quiet; ac = quiet = null; stall = tries = 0;
    if (old) { try { life.gain.cancelScheduledValues(0); life.gain.value = 0; life.disconnect(); } catch (e) { } try { calm(old.close()); } catch (e) { } }
    if (q) try { q.pause(); q.removeAttribute('src'); q.load(); } catch (e) { }
    session('auto');
  }
  // everything a phone wants to happen inside the tap itself
  function wake() {
    away = false; if (ac && (ac.state === 'closed' || stall >= 3 || tries >= 3)) kill(); // a stuck one is thrown away
    session('playback');
    try { quiet = quiet || silence(); if (quiet.paused) calm(quiet.play()); } catch (e) { }
    if (!ac && !init()) return;
    if (ac.state !== 'running') { if (now() - tried > 600) { tries++; tried = now(); } calm(ac.resume()); } // one tap sends several events
    try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, ac.sampleRate); s.connect(ac.destination); s.start(0); } catch (e) { }
    out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(1, ac.currentTime, 0.05);
  }
  function feed() {
    const t = ac.currentTime; if (fed >= 0 && t - fed < 0.15) return; fed = t;
    const g = life.gain; g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.setValueAtTime(1, t + 0.8); g.linearRampToValueAtTime(0, t + 1.1);
    try { if (quiet && !quiet.paused && quiet.currentTime > 4) quiet.currentTime = 0; } catch (e) { }
  }
  const IDLE = 180; // on a phone, seconds without a touch before the sound goes to sleep: the last resort for a page that is covered but still drawn
  const leave = () => { if (ac) { away = !muted; kill(); } };
  // no frame for a while and nobody told us: let go of the phone's audio altogether
  setInterval(() => { if (ac && now() - drawn > 1500) leave(); }, 500);
  return {
    get on() { return live(); }, get muted() { return muted; }, get state() { return ac ? ac.state : 'none'; }, names: Object.keys(lib),
    gesture() { touched = now(); if (!muted && (!live() || quiet && quiet.paused)) { drawn = now(); wake(); } },
    toggle() { touched = drawn = now(); if (live()) { muted = true; kill(); } else { muted = false; wake(); } },
    leave, phone,
    // back again: a phone waits for the next tap, a computer goes on where it was
    back() { drawn = now(); if (away && !muted && !ac && !phone()) wake(); },
    // once per drawn frame
    watch(dt, busy) {
      drawn = now(); if (busy) touched = drawn; if (ac && ac.state === 'running') feed(); if ((clock += dt) < 0.5) return; clock = 0; if (!ac) return;
      if (phone() && now() - touched > IDLE * 1000) { leave(); return; }
      if (ac.state !== 'running') { stall = 0; return; } tries = 0; stall = ac.currentTime === seen ? stall + 1 : 0; seen = ac.currentTime; // does the clock still move?
    },
    // dist fades far sounds; the same sound is never stacked within a few milliseconds
    play(name, vol = 1, dist = 0) {
      if (!live()) return;
      const v = vol * clamp(1.15 - dist / 16, 0, 1); if (v < 0.03) return;
      const t = ac.currentTime; if (last[name] && t - last[name] < 0.035) return; last[name] = t;
      try { lib[name](v); } catch (e) { }
    }
  };
})();
