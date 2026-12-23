/* Âm thanh: tiếng thật (CC0, game/audio) có nền theo không khí trận; chưa tải xong thì dùng tiếng tổng hợp. Chỉ bật sau lần chạm đầu tiên */
(function () {
  let A, out, nb, fx, mus, on = true, mood = null; const buf = {}, raw = {}, last = {}, loops = {};
  const ver = document.body ? document.body.dataset.v : '', q = !ver || ver.startsWith('__') ? '' : '?v=' + ver;
  // nhóm tiếng: mỗi lần phát chọn một biến thể khác lần trước
  const BANK = { va: ['va1', 'va2', 'va3', 'va4', 'va5'], luot: ['vung1', 'vung2'], chem: ['trung1', 'trung2'], nga: ['nga1', 'nga2'], ngua: ['ngua1', 'ngua2'], voi: ['voi'], phao: ['phao1', 'phao2'], no: ['no'], trong: ['trong'], tuva: ['tuva'], reo: ['reo'], dau: ['dau1', 'dau2'], cong: ['cong1'], sam: ['sam'], nhi: ['nhi'], phi: ['phi'], giap: ['giap'] };
  const GAIN = { va: .55, luot: .4, chem: .7, nga: .8, ngua: .55, voi: .75, phao: 1, no: 1, trong: .9, tuva: .7, reo: .75, dau: .5, cong: .6, sam: .8, nhi: .75, phi: .5, giap: .6 };
  // tiếng nền từng không khí: gió, lửa trại, trống trận, tiếng giao tranh xa
  const LOOP = ['gio', 'lua', 'trongtran', 'chien', 'mua'], MOOD = { choi: [.30, .12, 0, 0, 0], mo: [.4, .12, .32, .10, 0], danh: [.22, .05, .5, .22, 0], thang: [.2, .1, .3, 0, 0], thua: [.75, 0, 0, 0, .05] }; if (window.CO === 'vua') { MOOD.choi = [.2, .2, 0, 0, 0]; MOOD.mo = [.35, .2, .22, 0, 0]; MOOD.danh = [.2, .1, .45, 0, 0]; MOOD.thua = [.8, .05, 0, 0, 0]; }
 
  const files = [...new Set([...Object.values(BANK).flat(), ...LOOP])].filter(n => n !== 'mua'), decode = n => raw[n] && A && !buf[n] && (buf[n] = raw[n].then(b => b && A.decodeAudioData(b.slice(0))).then(b => { buf[n] = b || null; if (b && LOOP.includes(n)) amb(); }).catch(() => { buf[n] = null; }));
  const preload = () => { if (raw.va1) return; for (const n of files) { raw[n] = fetch(`audio/${n}.mp3${q}`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); decode(n); } };
  const init = () => { if (A) { if (A.state === 'suspended') A.resume().then(amb); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createDynamicsCompressor(); const g = A.createGain(); g.gain.value = .75; out.connect(g); g.connect(A.destination); fx = A.createGain(); fx.connect(out); mus = A.createGain(); mus.connect(out); nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; buf.mua = nb; preload(); files.forEach(decode); };
  const live = () => on && A && A.state === 'running';
  function amb() {
    if (!A) return; const m = on && mood ? MOOD[mood] : null; LOOP.forEach((n, i) => { const v = m ? m[i] : 0; let l = loops[n]; const b = buf[n];
      if (!l) { if (!v || !b || b.then) return; const s = A.createBufferSource(), g = A.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(mus); s.start(); l = loops[n] = { g }; }
      l.g.gain.cancelScheduledValues(A.currentTime); l.g.gain.setTargetAtTime(v, A.currentTime, v ? .5 : .8); });
  }
  function sample(k, { gain = 1, rate = 1, max = 0 } = {}) {
    const L = BANK[k]; if (!L) return false; let i = Math.random() * L.length | 0; if (L.length > 1 && i === last[k]) i = (i + 1) % L.length; last[k] = i; const b = buf[L[i]];
    if (!b) return false; if (b.then) { const t = performance.now(); if (!['tuva', 'nhi', 'reo'].includes(k)) return false; b.then(() => performance.now() - t < 1500 && live() && sample(k, { gain, rate, max })); return true; }
    const s = A.createBufferSource(), g = A.createGain(), t = A.currentTime; s.buffer = b; s.playbackRate.value = rate * (L.length > 1 || k === 'trong' ? .94 + Math.random() * .12 : 1); g.gain.value = (GAIN[k] || .6) * gain; if (max) { g.gain.setValueAtTime(g.gain.value, t + Math.max(0, max - .15)); g.gain.linearRampToValueAtTime(0, t + max); } s.connect(g); g.connect(fx); s.start(); if (max) s.stop(t + max + .05); return true;
  }
  const env = (v, a, d, t) => { const g = A.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(fx); return g; };
  const noise = (v, d, f, q = 1, type = 'lowpass', at = 0, f2) => { const t = A.currentTime + at, s = A.createBufferSource(), b = A.createBiquadFilter(); s.buffer = nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); s.connect(b); b.connect(env(v, .004, d, t)); s.start(t, Math.random()); s.stop(t + d + .05); };
  const tone = (v, d, f, f2 = f, type = 'sine', at = 0) => { const t = A.currentTime + at, o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(env(v, .004, d, t)); o.start(t); o.stop(t + d + .05); };
  const S = {
    dat() { tone(.5, .09, 240, 120); noise(.25, .05, 1800); }, chon() { tone(.18, .06, 520, 640, 'triangle'); }, an() { S.dat(); noise(.5, .16, 700); },
    va() { for (const f of [2350, 3120, 4480]) tone(.1, .32, f, f * .985, 'triangle'); noise(.35, .09, 5200, 1, 'highpass'); }, luot() { noise(.25, .22, 900, 2, 'bandpass', 0, 2600); },
    chem() { sample('chem') || S.va(); noise(.3, .12, 1400); }, giam() { tone(.9, .35, 95, 38); noise(.7, .28, 420); }, huc() { tone(.8, .25, 130, 45); noise(.8, .3, 900); noise(.3, .2, 3200, 1, 'highpass', .03); sample('nga', { gain: .7 }); },
    phao() { tone(1, .5, 110, 30); sample('phao') || noise(1, .6, 1400, .7, 'lowpass', 0, 120); }, no() { tone(1, .7, 80, 26); noise(.7, .8, 900, .7, 'lowpass', 0, 70); sample('no'); }, nga() { noise(.4, .18, 380, 1, 'lowpass', .25); tone(.4, .16, 85, 45, 'sine', .25); },
    da(o) { tone(.8, .5, 70, 34); noise(.5, .55, 260, 1.5, 'lowpass', 0, 90); }, vo() { sample('no', { gain: .45, rate: 1.5, max: 1.2 }); for (let i = 0; i < 9; i++) noise(.5 - i * .04, .07, 700 + Math.random() * 2600, 2, 'bandpass', i * .045 + Math.random() * .03); tone(.7, .3, 90, 38); },
    phep(o) { const r = (o && o.rate) || 1; [520, 780, 1170, 1560].forEach((f, i) => tone(.13, .5 / r, f * r, f * r * 1.9, 'sine', i * .035)); noise(.18, .45 / r, 1800 * r, 3, 'bandpass', 0, 6000); },
    chieu() { if (sample('trong')) return sample('cong', { gain: .5 }); for (const a of [0, .16]) { tone(.6, .3, 150, 82, 'sine', a); noise(.25, .12, 500, 1, 'lowpass', a); } },
    thang() { if (sample('tuva')) return sample('reo'); [392, 494, 587, 784].forEach((f, i) => tone(.22, .5, f, f, 'triangle', i * .14)); }, thua() { if (sample('cong', { rate: .7 })) return void sample('nhi'); [392, 349, 311, 262].forEach((f, i) => tone(.2, .55, f, f, 'triangle', i * .2)); }
  }, MIX = ['chem', 'huc', 'phao', 'no', 'chieu', 'thang', 'thua'];
  window.SFX = {
    unlock: init, preload, set(v) { on = v; if (A) { fx.gain.value = v ? 1 : 0; amb(); } }, mood(m) { if (m === mood) return; mood = m; amb(); },
    play(n, o) { if (!live()) return; if (!MIX.includes(n) && sample(n, o)) return; if (S[n]) S[n](o); },
    steps(t, d) { if (!live()) return; if ((t === 4 || t === 5) && sample('phi', { max: Math.min(d, 5) })) { if (t === 5) noise(.12, Math.min(d, 3), 260); return; } const p = t === 4 || t === 5 ? .14 : t === 3 ? .34 : .3; for (let i = 0, a = 0; a < Math.min(d, 3); a += p, i++) { if (t === 4 || t === 5) noise(.22, .05, i % 2 ? 900 : 650, 3, 'bandpass', a); else if (t === 3) tone(.45, .14, 75, 45, 'sine', a); else noise(.12, .06, 480, 1, 'lowpass', a); } if (t >= 5 && t <= 6) noise(.12, Math.min(d, 3), 260); },
    info: () => ({ state: A && A.state, on, mood, ready: Object.keys(buf).filter(k => buf[k] && !buf[k].then).length, all: files.length, loops: Object.fromEntries(Object.entries(loops).map(([k, l]) => [k, +l.g.gain.value.toFixed(2)])) })
  };
})();
