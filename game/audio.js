/* Âm thanh tổng hợp bằng WebAudio, chỉ bật sau lần chạm đầu tiên */
(function () {
  let A, out, nb, on = true;
  const init = () => { if (A) { if (A.state === 'suspended') A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createDynamicsCompressor(); const g = A.createGain(); g.gain.value = .7; out.connect(g); g.connect(A.destination); nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; };
  const env = (v, a, d, t) => { const g = A.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g; };
  const noise = (v, d, f, q = 1, type = 'lowpass', at = 0, f2) => { const t = A.currentTime + at, s = A.createBufferSource(), b = A.createBiquadFilter(); s.buffer = nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); s.connect(b); b.connect(env(v, .004, d, t)); s.start(t, Math.random()); s.stop(t + d + .05); };
  const tone = (v, d, f, f2 = f, type = 'sine', at = 0) => { const t = A.currentTime + at, o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(env(v, .004, d, t)); o.start(t); o.stop(t + d + .05); };
  const S = {
    dat() { tone(.5, .09, 240, 120); noise(.25, .05, 1800); }, chon() { tone(.18, .06, 520, 640, 'triangle'); }, an() { S.dat(); noise(.5, .16, 700); },
    chem() { for (const f of [2350, 3120, 4480]) tone(.1, .32, f, f * .985, 'triangle'); noise(.35, .09, 5200, 1, 'highpass'); }, giam() { tone(.9, .35, 95, 38); noise(.7, .28, 420); }, huc() { tone(.8, .25, 130, 45); noise(.8, .3, 900); noise(.3, .2, 3200, 1, 'highpass', .03); },
    phao() { tone(1, .5, 110, 30); noise(1, .6, 1400, .7, 'lowpass', 0, 120); }, no() { tone(1, .7, 80, 26); noise(1, 1, 900, .7, 'lowpass', 0, 70); }, nga() { noise(.4, .18, 380, 1, 'lowpass', .25); tone(.4, .16, 85, 45, 'sine', .25); },
    chieu() { for (const a of [0, .16]) { tone(.6, .3, 150, 82, 'sine', a); noise(.25, .12, 500, 1, 'lowpass', a); } tone(.16, .5, 660, 655, 'triangle', .05); }, thang() { [392, 494, 587, 784].forEach((f, i) => tone(.22, .5, f, f, 'triangle', i * .14)); }, thua() { [392, 349, 311, 262].forEach((f, i) => tone(.2, .55, f, f, 'triangle', i * .2)); }
  };
  window.SFX = {
    unlock: init, set(v) { on = v; }, play(n) { if (on && A && A.state === 'running' && S[n]) S[n](); },
    steps(t, d) { if (!on || !A || A.state !== 'running') return; const p = t === 4 || t === 5 ? .14 : t === 3 ? .34 : .3; for (let i = 0, a = 0; a < Math.min(d, 3); a += p, i++) { if (t === 4 || t === 5) noise(.22, .05, i % 2 ? 900 : 650, 3, 'bandpass', a); else if (t === 3) tone(.45, .14, 75, 45, 'sine', a); else noise(.12, .06, 480, 1, 'lowpass', a); } if (t >= 5 && t <= 6) noise(.12, Math.min(d, 3), 260); }
  };
})();
