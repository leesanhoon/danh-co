/* Điều khiển ván cờ: menu, đánh với máy, hai người, phòng mạng */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), V = document.body.dataset.v, ver = V.startsWith('__') ? '' : V;
  const VUA = window.CO === 'vua', UP = window.CO === 'up', LU = VUA ? CV : UP ? CU : XQ, N = VUA ? 64 : 90, fr = m => VUA ? (m >> 6) & 63 : ((m % 8100) / 90) | 0, dst = m => VUA ? m & 63 : m % 90, CO = window.CO, VAN = { tuong: '.van', up: '.vanup', vua: '.vanvua' }[CO], COQ = CO === 'tuong' ? '' : 'co=' + CO;
  const TEN = ['', 'Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt'];
  const KEY = 'danhco', load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(KEY + k) || '{}')); } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { } };
  const S = load('.cai', { fight: 'day', sound: true, label: true, level: 2, side: 1, name: '', hint: false, gfx: 'auto' });
  // Mức đồ hoạ: 0 nhẹ, 1 vừa, 2 đẹp. S.gfx là mức người chơi chọn; 'auto' thì đoán theo card đồ hoạ rồi theo tốc độ đo được (lưu ở .may)
  const GPU = (() => { try { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)), x = g.getExtension('WEBGL_lose_context'); x && x.loseContext(); return n; } catch { return ''; } })();
  const SOFT = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(GPU), PHONE = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700, MUC = { auto: 'tự chọn', 0: 'nhẹ', 1: 'vừa', 2: 'đẹp' };
  function guessTier() {
    if (PHONE || SOFT || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 2) return 0;
    if (/\b(GT ?\d{3}M?|GTX ?[4-7]\d\dM?|9[1-4]0MX?|MX ?\d{3}|HD Graphics|HD \d{4}|R[57] M?\d{3})\b/i.test(GPU)) return 0;
    if (/Arc.*[AB]\d{3}/i.test(GPU)) return 2;
    if (/Iris|Arc|GTX ?(9[56]0|10[35]0)|RX ?[45][56]0/i.test(GPU)) return 1;
    return /intel|Vega|Radeon(\(TM\))? Graphics/i.test(GPU) ? 0 : 2;
  }
  const may = load('.may', { gpu: '', max: 2 }); if (may.gpu !== GPU) { may.gpu = GPU; may.max = 2; }
  const TIER = Q.has('lite') ? 0 : Q.has('dep') ? 2 : Q.has('muc') ? +Q.get('muc') : S.gfx !== 'auto' ? +S.gfx : Math.min(guessTier(), may.max), LITE = TIER === 0, AUTO = S.gfx === 'auto' && !['lite', 'dep', 'muc'].some(k => Q.has(k));
  const WS = Q.get('ws') || (location.hostname === 'danhco.tanninh.id.vn' ? 'wss://danhco-ws.tanninh.id.vn' : 'ws://127.0.0.1:8108');
  const FIGHT = { day: 'đầy đủ', nhanh: 'lướt nhanh', tat: 'tắt' }, SIDE = { 1: VUA ? 'Trắng' : 'Đỏ', '-1': 'Đen' }, GL = VUA ? { 1: '♚♛♝♞♜♟', '-1': '♚♛♝♞♜♟' } : { 1: '帥仕相傌俥炮兵', '-1': '將士象馬車砲卒' };
  const WHY = { chieubi: 'Chiếu hết.', hetnuoc: VUA ? 'Hết nước đi mà vua không bị chiếu.' : 'Bên thua không còn nước đi.', '50nuoc': '50 lượt liền không ăn quân, không đi tốt.', chieudai: 'Chiếu liên tục lặp lại thế cờ 3 lần nên bị xử thua.', laplai: 'Thế cờ lặp lại 3 lần.', hetquan: VUA ? 'Hai bên không đủ quân để chiếu hết.' : 'Hai bên không còn quân tấn công.', '60nuoc': '60 lượt liền không ăn quân.', chiuthua: 'Bên thua xin chịu thua.', thoathuan: 'Hai bên đồng ý hoà.', roiphong: 'Đối thủ đã rời phòng.' };
  let pos = new LU.Pos(), moves = [], mode = null, me = 1, level = 2, sel = -1, tg = [], busy = false, over = null, chain = Promise.resolve(), gen = 0, net = null, ready = false, goMode = 'may', viewSide = 1, fighting = false, deal = null, wait = false; // deal: quân úp thật ra là gì (đánh qua mạng thì chỉ máy chủ giữ, hết ván mới gửi)
  $('choT').textContent = 'Đang mở ' + { tuong: 'cờ tướng', up: 'cờ úp', vua: 'cờ vua' }[CO];
  const cv0 = $('gl'), G = window.GFX, show = (id, v) => { $(id).hidden = !v; };
  // ---------- Màn hình chờ ----------
  const cho = (t, s) => { if (t) { $('choT').textContent = t; $('choS').textContent = s || 'Chờ một chút nhé'; } show('cho', !!t); };
  const painted = () => new Promise(r => { if (document.hidden || Q.has('manual')) return setTimeout(r); requestAnimationFrame(() => requestAnimationFrame(r)); }); // đợi màn hình chờ hiện ra thật rồi mới làm việc nặng
  addEventListener('pageshow', e => { if (e.persisted) cho(); }); // bấm Back quay lại trang cũ
  const LV = [...LU.LEVELS, { name: 'Siêu khó' }], SIEU = LU.LEVELS.length;

  // ---------- Hiển thị ----------
  let tt; const toast = (s, small, ms = 1300) => { const t = $('toast'); t.textContent = s; t.className = 'on' + (small ? ' small' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = small ? 'small' : '', ms); };
  const mine = () => mode === 'hai' ? pos.side : me, canPlay = () => mode && !wait && !busy && !over && ready && (mode === 'hai' || pos.side === me) && (mode !== 'mang' || (net && net.st && net.st.names[-me]));
  const kingSq = s => pos.k[s];
  function mark() { const l = moves[moves.length - 1]; G.mark({ sel, to: tg, b: pos.b, last: l === undefined ? null : [fr(l), dst(l)], check: !over && pos.inCheck(pos.side) ? kingSq(pos.side) : -1 }); }
  function nameOf(s) { if (mode === 'may') return s === me ? 'Bạn' : 'Máy, ' + LV[level].name.toLowerCase(); if (mode === 'hai') return 'Bên ' + SIDE[s].toLowerCase(); const n = net && net.st && net.st.names[s]; return !n ? 'Chờ bạn vào' : (s === me ? n + ' (bạn)' : n) + (net.st.on[s] ? '' : ', mất mạng'); }
  function hud() {
    show('top', !!mode && !film); show('bar', !!mode && !film); if (!mode) return;
    const c0 = VUA ? [0, 1, 2, 2, 2, 8] : [0, 2, 2, 2, 2, 2, 5], cnt = { 1: c0.slice(), '-1': c0.slice() }; for (const p of pos.b) if (Math.abs(p) > 1) cnt[p > 0 ? 1 : -1][Math.abs(p) - 1]--; if (VUA) for (const s of [1, -1]) for (let i = 1; i < 5; i++) if (cnt[s][i] < 0) cnt[s][5] += cnt[s][i]; // tốt đã phong cấp không tính là mất
    for (const [id, s] of [['foe', -viewSide], ['me', viewSide]]) { const e = $(id); e.children[0].textContent = nameOf(s); e.children[1].textContent = UP ? pos.lost(over ? 2 : mode === 'hai' ? 0 : me, deal)[-s].sort().map(t => t ? GL[-s][t - 1] : '?').join('') : cnt[-s].map((n, i) => GL[-s][i].repeat(Math.max(0, n))).join(''); e.children[1].className = 'lost' + (s < 0 ? ' r' : ''); e.classList.toggle('on', !over && pos.side === s); }
    const nghi = mode === 'may' && !over && !fighting && pos.side !== me; $('turn').classList.toggle('nghi', nghi);
    $('turn').firstElementChild.textContent = over ? 'Hết ván' : fighting ? 'Chạm để tua nhanh' : mode === 'mang' && !(net.st && net.st.names[-me]) ? 'Đang chờ bạn vào' : mode === 'hai' ? `Lượt ${SIDE[pos.side].toLowerCase()}` : pos.side === me ? 'Lượt của bạn' : mode === 'may' ? (level === SIEU && skP < 1 ? `Đang tải máy siêu khó ${Math.round(skP * 100)}%` : 'Máy đang nghĩ') : 'Lượt đối thủ';
    show('bUndo', mode !== 'mang'); $('bUndo').disabled = !moves.length || busy && mode === 'hai' || mode === 'may' && moves.length < (me > 0 ? 1 : 2);
    show('mDraw', mode === 'mang' && !over); show('mResign', !over && mode !== 'hai'); $('bFlat').setAttribute('aria-pressed', !!S.flat); $('bLabel').setAttribute('aria-pressed', !!S.label); show('bLabel', !S.flat); $('bFight').lastElementChild.textContent = 'Cảnh đánh: ' + FIGHT[S.fight];
  }
  function settings() { $('sFight').textContent = 'Cảnh đánh: ' + FIGHT[S.fight]; $('sSound').textContent = 'Âm thanh: ' + (S.sound ? 'bật' : 'tắt'); $('sLabel').textContent = 'Biển tên quân: ' + (S.label ? 'hiện' : 'ẩn'); $('sGfx').textContent = $('gfxHome').textContent = 'Đồ hoạ: ' + MUC[S.gfx] + (S.gfx === 'auto' ? ' (' + MUC[TIER] + ')' : ''); SFX.set(S.sound); if (ready && mode) { G.labels(S.label); } save('.cai', S); hud(); }
  const cycleFight = () => { S.fight = { day: 'nhanh', nhanh: 'tat', tat: 'day' }[S.fight]; settings(); toast('Cảnh đánh: ' + FIGHT[S.fight], true); };

  // ---------- Cảnh phim mở màn ----------
  let film = false, seen = false;
  function opening() { if (S.fight !== 'day' || S.flat || !ready) return; const g = gen, brief = seen; seen = true; busy = true; chain = chain.then(async () => { if (g !== gen) return; await G.intro(me, brief); if (g !== gen) return; busy = false; mark(); hud(); if (mode === 'mang') toast(`Bạn cầm quân ${SIDE[me].toLowerCase()}, đi ${me > 0 ? 'trước' : 'sau'}`, true, 2600); }); hud(); }
  const caption = (a, b) => { $('cap').className = a ? 'on' : ''; if (a) { $('cap').children[0].textContent = b === undefined || b === 0 ? 'Quân ' + SIDE[a].toLowerCase() : a; $('cap').children[1].textContent = b === 0 ? nameOf(a) : b || ''; } };
  const veil = c => { $('veil').className = c || ''; };

  // ---------- Ván cờ ----------
  const store = () => { if (mode === 'may' || mode === 'hai') save(VAN, over ? {} : { mode, me, level, moves, deal }); };
  function setup(m, side, ms = [], d = null) {
    gen++; wait = false; deal = d || (UP && m !== 'mang' ? CU.deal() : null); mode = m; me = side; moves = []; pos = new LU.Pos(); over = null; busy = fighting = false; sel = -1; tg = []; chain = Promise.resolve(); show('end', false); show('ask', false); show('promo', false); show('title', false); show('menu', false); veil(); caption();
    for (const x of ms) { pos.make(x); moves.push(x); } viewSide = side; G.set(pos.b); G.view(side); G.flat(!!S.flat); over = pos.result(); mark(); hud(); G.resize(); begin();
    if (!S.hint && m !== 'mang') { toast('Chạm một quân, rồi chạm chấm xanh', true, 4200); S.hint = true; save('.cai', S); }
  }
  // Diễn một nước đi rồi mới cho đi tiếp
  function perform(m, meta) {
    const g = gen; chain = chain.then(async () => {
      if (g !== gen) return; if (UP && deal && mode !== 'mang') m = pos.fill(m, deal); if (!pos.isLegal(m)) throw new Error('nước sai ' + m); busy = true; sel = -1; tg = []; const I = VUA ? pos.info(m) : null, sd = pos.side, lat = UP && CU.flip(m), an = UP && CU.cap(m), more = lat ? { flip: lat * sd } : null, x = pos.make(m); moves.push(m); fighting = !!x && S.fight === 'day' && !S.flat; store(); mark(); hud();
      const a = fr(m), b = dst(m); await G.move(a, b, S.fight === 'day' ? 'day' : S.fight === 'nhanh' ? (x ? 'nhanh' : 'day') : false, x, I ? { ep: I.ep, cap: I.cap, rook: I.rook, promo: I.promo * sd } : more); fighting = false; if (g !== gen) return;
      busy = false; over = meta && meta.over || pos.result(); store(); mark(); hud(); if (over) return finish(over); if (pos.inCheck(pos.side)) { toast(VUA ? 'Chiếu vua!' : 'Chiếu tướng!'); SFX.play('chieu'); } else if (an && mode !== 'hai' && sd === me) toast('Quân úp vừa ăn là ' + TEN[an], true, 2600); next();
    }).catch(e => { console.error(e); window.game.err = String(e); }); return chain;
  }
  function finish(o) {
    over = o; hud(); mark(); const my = mode === 'hai' ? 0 : me, won = o.win === my; $('endT').textContent = !o.win ? 'Hoà cờ' : my ? (won ? 'Bạn thắng!' : 'Bạn thua') : `Bên ${SIDE[o.win].toLowerCase()} thắng!`; $('endW').textContent = WHY[o.why] || ''; $('again').textContent = 'Đánh ván nữa'; $('again').disabled = false;
    const sad = o.win && my && !won, g = gen, full = o.win && S.fight === 'day' && !S.flat; if (sad) SFX.play('thua'); else if (!o.win) SFX.play('thang'); else setTimeout(() => g === gen && SFX.play('thang'), full ? 5200 : 0);
    veil(sad ? 'thua' : o.win ? 'thang' : ''); caption(o.win ? $('endT').textContent : 0, WHY[o.why] || ' '); clearTimeout(endT); endT = setTimeout(() => endShow(g), !o.win ? 900 : full ? 25000 : 1500); // có phim thì đợi phim xong, 25 giây chỉ là chốt an toàn
    if (o.win && full) G.ending(o.win, sad).then(() => g === gen && over && $('end').hidden && endShow(g), e => { console.error(e); endShow(g); });
  }
  let endT; function endShow(g) { clearTimeout(endT); if (g !== gen || !over) return; caption(); show('end', true); }
  // Máy siêu khó: tải khi người chơi chọn mức này; hỏng thì lùi về mức Rất khó và nói rõ
  let sk = null, skP = 0, skBad = false; const sieu = () => { if (!sk && !skBad) { skP = 0; sk = SK.open(CO, ver, p => { skP = p; hud(); }); } return sk; };
  let W, wid = 0; function next() {
    if (mode !== 'may' || over || pos.side === me) return; const g = gen, id = ++wid, t0 = performance.now(), seen = UP ? CU.view(moves, -me) : moves.slice();
    if (level === SIEU && !skBad) { hud(); sieu().think(seen, () => g === gen && id === wid).then(m => { if (g !== gen || id !== wid || m === null) return; if (!pos.isLegal(m)) throw new Error('nước sai ' + m); setTimeout(() => { if (g === gen && id === wid) perform(m); }, Math.max(0, 450 - (performance.now() - t0))); }).catch(e => { console.warn('máy siêu khó', e); if (!skBad) { skBad = true; sk && sk.stop(); sk = null; } if (g !== gen || id !== wid) return; level = SIEU - 1; store(); toast('Máy này không chạy được mức Siêu khó, chuyển sang Rất khó', true, 5000); next(); }); return; }
    if (!W) { W = new Worker('ai.js?v=' + (ver || Date.now())); W.onerror = e => { window.game.err = 'máy: ' + e.message; toast('Máy gặp lỗi, hãy tải lại trang', true, 5000); }; }
    W.onmessage = e => { if (e.data.id !== wid || g !== gen) return; setTimeout(() => { if (g === gen && id === wid) perform(e.data.move); }, Math.max(0, 450 - (performance.now() - t0))); }; W.postMessage({ id, moves: seen, level: Math.min(level, SIEU - 1), co: CO }); hud();
  }
  function undo() { if (mode === 'mang' || !moves.length) return; let n = 1; if (mode === 'may') n = pos.side === me ? 2 : 1; if (moves.length < n) return; wid++; const lat = UP && moves.slice(-n).some(x => CU.flip(x)), m = moves.slice(0, -n), v = viewSide, c = G.camera.get(); setup(mode, me, m, deal); if (v !== viewSide) { viewSide = v; G.view(v); } const o = G.debug().orbit; o.yaw = c.yaw; o.pitch = c.pitch; o.zoom = c.zoom; G.resize(); G.camera.snap(); G.step(0); /* camera về chỗ ngay, chạm liền sau khi đi lại không bị lệch ô */ hud(); store(); if (lat) toast('Quân úp giữ nguyên, muốn chia lại hãy mở ván mới', true, 3200); next(); }
  // Tốt tới cuối bàn: hỏi muốn hoá thành quân nào
  let pick = null; const send = m => { if (mode === 'mang') { net.send({ t: 'move', m, n: moves.length }); if (UP) { wait = true; sel = -1; tg = []; return mark(); } } perform(m); }; // cờ úp qua mạng: đợi máy chủ cho biết quân vừa lật
  const promoOff = () => { pick = null; show('promo', false); };
  document.querySelectorAll('#promo [data-p]').forEach(b => b.onclick = () => { const k = pick; promoOff(); if (k && k.g === gen && canPlay()) { const m = k.m + b.dataset.p * 4096; if (pos.isLegal(m)) send(m); } });
  $('promoX').onclick = () => { promoOff(); sel = -1; tg = []; mark(); };
  function tap(x, y) {
    if (over && film) { G.skip(); return endShow(gen); } if (film || fighting) return G.skip(); if (!canPlay()) return; const h = G.pick(x, y), own = s => s >= 0 && pos.b[s] * mine() > 0; let to = -1;
    if (sel >= 0) { if (tg.includes(h.piece)) to = h.piece; else if (tg.includes(h.ground)) { const a = G.at(h.ground), near = Math.hypot(a[0] - x, a[1] - y) < Math.min(innerWidth, innerHeight) * .035; if (!own(h.piece) || !h.sure || near) to = h.ground; } }
    if (to >= 0) { const m = sel * N + to; if (VUA && Math.abs(pos.b[sel]) === LU.P && (to < 8 || to > 55)) { pick = { m, g: gen }; return show('promo', true); } return void send(m); }
    const c = [h.piece, h.ground].filter((s, i, a) => own(s) && a.indexOf(s) === i); if (c.length > 1 && !pos.moves(c[0]).length && pos.moves(c[1]).length) c.reverse(); // chỗ bấm trúng hai quân chồng nhau: ưu tiên quân đi được, bấm lại lần nữa thì đổi sang quân kia
    const s = c.length > 1 && sel === c[0] ? c[1] : c.length ? c[0] : -1; if (s >= 0 && s !== sel) { sel = s; tg = pos.moves(s); SFX.play('chon'); if (!tg.length) toast('Quân này chưa đi được', true); } else { sel = -1; tg = []; } mark();
  }

  // ---------- Phòng mạng ----------
  function connect(first) {
    const n = net = { st: null, dead: false, try: 0, send: o => n.ws && n.ws.readyState === 1 && n.ws.send(JSON.stringify(o)) };
    const open = msg => { const w = n.ws = new WebSocket(WS); w.onopen = () => { n.try = 0; w.send(JSON.stringify(msg())); }; w.onmessage = e => { const m = JSON.parse(e.data); if (n === net) recv(n, m); }; w.onclose = () => { if (n !== net || n.dead) return; if (!n.code) { n.dead = true; toast('Không vào được phòng, thử lại sau', true, 3500); return home(); } if (n.try++ > 40) return; if (n.try === 2) toast('Mất mạng, đang nối lại', true, 2500); setTimeout(() => n === net && !n.dead && open(() => ({ t: 'join', code: n.code, token: n.token })), Math.min(5000, 400 * n.try)); }; };
    open(() => first); n.tick = setInterval(() => n === net && !n.dead ? n.send({ t: 'ping' }) : clearInterval(n.tick), 20e3);
  }
  const url = c => `${location.origin}${location.pathname}?${COQ && COQ + '&'}phong=${c}`;
  function recv(n, m) {
    if (m.t === 'err') { n.dead = true; toast({ khongco: 'Phòng này không còn nữa', dunguoi: 'Phòng đã đủ hai người', day: 'Đang quá đông, thử lại sau', noikhac: 'Ván này đang mở ở nơi khác' }[m.why] || 'Có lỗi', true, 4000); if (n.code) save('.phong', {}); return home(); }
    if (m.t === 'seat') { n.code = m.code; n.token = m.token; save('.phong', { code: m.code, token: m.token }); history.replaceState(null, '', '?' + (COQ && COQ + '&') + 'phong=' + m.code + (Q.get('ws') ? '&ws=' + encodeURIComponent(Q.get('ws')) : '')); return; }
    if (m.t !== 'state') return; if (m.game !== CO) { n.dead = true; const p = new URLSearchParams(Q); p.set('co', m.game); p.set('phong', m.code); return location.replace(location.pathname + '?' + p); } const old = n.st; n.st = m; wait = false; const full = m.names[1] && m.names[-1], fresh = !old || old.no !== m.no || old.you !== m.you || mode !== 'mang' || full && !(old.names[1] && old.names[-1]) && !m.moves.length;
    const same = !fresh && moves.every((x, i) => i >= m.moves.length ? false : x === m.moves[i]), pend = !fresh && moves.length === m.moves.length + 1 && m.moves.every((x, i) => x === moves[i]) && old.moves.length === m.moves.length;
    if (!full) { $('rCode').textContent = m.code; if (mode !== 'mang' || fresh) { setup('mang', m.you, m.moves); } show('title', true); for (const k of ['home', 'setup', 'load']) show(k, false); show('room', true); hud(); return; }
    show('room', false); if (fresh) { setup('mang', m.you, m.moves); n.sent = m.moves.length; if (!m.moves.length && !m.over) opening(); }
    else if (!same && !(pend && !m.over)) { if (moves.length > m.moves.length || !moves.every((x, i) => x === m.moves[i])) { setup('mang', m.you, m.moves); } }
    show('title', false); const have = Math.max(moves.length, n.sent || 0); m.moves.slice(have).forEach((x, i, a) => perform(x, i === a.length - 1 && m.over ? { over: m.over } : null)); n.sent = m.moves.length; if (m.deal) deal = m.deal;
    if (m.over && !over) chain = chain.then(() => { if (n === net && !over && n.st.over) finish(n.st.over); }); else if (m.over && fresh) finish(m.over);
    if (old && old.on[-me] && !m.on[-me] && !m.over) toast('Đối thủ mất mạng, chờ chút nhé', true, 2500);
    if (m.draw === -me && !m.over) { $('ask').firstElementChild.textContent = m.names[-me] + ' xin hoà'; show('ask', true); } else show('ask', false);
    if (m.over && m.again) { $('again').textContent = m.again === me ? 'Đang chờ đối thủ' : 'Đối thủ muốn đánh nữa. Vào trận'; $('again').disabled = m.again === me; } hud();
  }
  function leave() { if (net) { net.send({ t: 'leave' }); net.dead = true; const w = net.ws; setTimeout(() => w && w.close(), 200); net = null; save('.phong', {}); } }
  function home() { veil(); caption(); fighting = false; gen++; wid++; if (net && net.dead) net = null; mode = null; over = null; busy = false; sel = -1; tg = []; pos = new LU.Pos(); moves = []; for (const k of ['promo', 'menu', 'end', 'help', 'ask', 'setup', 'room', 'load']) show(k, false); show('home', true); show('title', true); const v = load(VAN, {}); show('resume', !!(v.moves && v.moves.length)); G.set(pos.b); G.flat(false); G.view(1); titleCam(); hud(); if (location.search.includes('phong=')) history.replaceState(null, '', location.pathname + (COQ && '?' + COQ)); }
  function titleCam() { const o = G.debug().orbit; const d = innerWidth < innerHeight; o.pitch = d ? .95 : .42; o.zoom = d ? .95 : .62; o.yaw = d ? .3 : .5; G.labels(false); G.resize(); G.camera.snap(); }
  function begin() { G.labels(S.label); G.camera.reset(); G.camera.snap(); }

  // ---------- Nút bấm ----------
  LV.forEach((l, i) => { const b = document.createElement('button'); b.textContent = l.name; b.dataset.l = i; $('levels').append(b); });
  const opts = () => { document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', +b.dataset.l === S.level)); document.querySelectorAll('#sides button').forEach(b => b.classList.toggle('on', +b.dataset.s === S.side)); $('name').value = S.name; };
  $('levels').onclick = e => { if (e.target.dataset.l) { S.level = +e.target.dataset.l; opts(); if (S.level === SIEU) sieu(); } }; $('sides').onclick = e => { if (e.target.dataset.s) { S.side = +e.target.dataset.s; opts(); } }; $('name').oninput = e => S.name = e.target.value;
  // Mỗi loại cờ một bối cảnh riêng nên đổi cờ là tải lại trang
  for (const [id, co] of [['gTuong', 'tuong'], ['gUp', 'up'], ['gVua', 'vua']]) { $(id).classList.toggle('on', co === CO); $(id).setAttribute('aria-pressed', co === CO); $(id).onclick = () => { if (co === CO) return; const p = new URLSearchParams(Q); p.delete('phong'); p.set('co', co); cho('Đang mở ' + { tuong: 'cờ tướng', up: 'cờ úp', vua: 'cờ vua' }[co]); painted().then(() => location.href = location.pathname + '?' + p); }; }
  if (VUA) { $('sides').children[0].textContent = 'Trắng, đi trước'; document.title = 'Đánh Cờ 3D: cờ vua Đá Thức'; cv0.setAttribute('aria-label', 'Bàn cờ vua 3D'); } if (UP) { document.title = 'Đánh Cờ 3D: cờ tướng úp'; cv0.setAttribute('aria-label', 'Bàn cờ tướng úp 3D'); }
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { goMode = b.dataset.go; if (goMode === 'hai') return vao(() => { setup('hai', 1); begin(); store(); opening(); }); show('home', false); show('setup', true); $('setT').textContent = goMode === 'may' ? 'Đánh với máy' : 'Mời bạn qua link'; show('fLevel', goMode === 'may'); show('fSide', true); show('fName', goMode === 'mang'); $('start').textContent = goMode === 'may' ? 'Vào trận' : 'Tạo phòng'; opts(); });
  // Vào trận lần đầu phải dựng thêm hình, máy yếu mất vài giây: hiện màn hình chờ trước
  const vao = f => { if (Q.has('manual')) return f(); cho('Đang vào trận'); painted().then(() => { f(); return painted(); }).then(() => cho()); };
  let joinCode = null; $('start').onclick = () => { save('.cai', S); if (joinCode) { const c = joinCode; joinCode = null; return connect({ t: 'join', code: c, name: S.name }); } if (goMode === 'mang') return connect({ t: 'create', game: CO, side: S.side, name: S.name }); level = S.level; vao(() => { setup('may', S.side); begin(); opening(); next(); }); };
  $('back').onclick = () => { joinCode = null; home(); }; $('rLeave').onclick = () => { leave(); home(); };
  $('share').onclick = async () => { const u = url(net.code); try { if (navigator.share && LITE) await navigator.share({ title: 'Đánh Cờ 3D', text: `Vào đánh ${VUA ? 'cờ vua' : UP ? 'cờ úp' : 'cờ tướng'} với mình`, url: u }); else { await navigator.clipboard.writeText(u); toast('Đã chép link, dán gửi bạn nhé', true, 2500); } } catch (e) { if (e.name !== 'AbortError') toast(u, true, 9000); } };
  $('resume').onclick = () => { const v = load(VAN, {}); level = Math.min(v.level || 0, SIEU); vao(() => { setup(v.mode, v.me, v.moves, v.deal); begin(); next(); }); };
  $('bUndo').onclick = undo; $('bFlat').onclick = () => { S.flat = !S.flat; G.flat(S.flat); save('.cai', S); hud(); mark(); }; $('bFight').onclick = cycleFight; $('bTurn').onclick = () => { viewSide = -viewSide; G.view(viewSide); hud(); }; $('bMenu').onclick = () => show('menu', true);
  $('sFight').onclick = cycleFight; $('sSound').onclick = () => { S.sound = !S.sound; settings(); }; $('sGfx').onclick = $('gfxHome').onclick = () => { const L = ['auto', 0, 1, 2]; S.gfx = L[(L.findIndex(x => String(x) === String(S.gfx)) + 1) % 4]; settings(); show('gfxGo', true); show('gfxGo2', true); }; $('gfxGo').onclick = $('gfxGo2').onclick = () => { cho('Đang đổi đồ hoạ'); painted().then(() => location.reload()); };
  $('sLabel').onclick = $('bLabel').onclick = () => { S.label = !S.label; settings(); };
  $('mDraw').onclick = () => { net.send({ t: 'draw' }); show('menu', false); toast('Đã gửi lời xin hoà', true); }; $('mResign').onclick = () => { show('menu', false); if (mode === 'mang') net.send({ t: 'resign' }); else { wid++; const g = ++gen; over = { win: -me, why: 'chiuthua' }; store(); if (fighting) G.skip(); fighting = false; chain.then(() => { if (g === gen) { busy = false; finish(over); } }); } };
  $('askY').onclick = () => { net.send({ t: 'draw' }); show('ask', false); }; $('askN').onclick = () => { net.send({ t: 'nodraw' }); show('ask', false); };
  $('mHome').onclick = $('endHome').onclick = () => { leave(); home(); }; $('again').onclick = () => { if (mode === 'mang') return net.send({ t: 'again' }); setup(mode, me); begin(); store(); opening(); next(); };
  document.querySelectorAll('[data-help]').forEach(b => b.onclick = () => show('help', true)); document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.screen').hidden = true);
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !mode) return; if (!$('help').hidden) return show('help', false); if (!over) show('menu', $('menu').hidden); });
  const cv = $('gl'), pt = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { SFX.unlock(); cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 1) moved = 0; else { moved = 99; const a = [...pt.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } });
  cv.addEventListener('pointermove', e => { const p = pt.get(e.pointerId); if (!p || !mode) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (pt.size === 2) { p[0] = e.clientX; p[1] = e.clientY; const a = [...pt.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); G.camera.zoom(pinch / d); pinch = d; return; } moved += Math.abs(dx) + Math.abs(dy); if (moved > 9) G.camera.drag(dx, dy); p[0] = e.clientX; p[1] = e.clientY; });
  const up = e => { if (pt.delete(e.pointerId) && e.type === 'pointerup' && moved <= 9 && !pt.size) tap(e.clientX, e.clientY); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); if (mode) G.camera.zoom(Math.exp(e.deltaY * .001)); }, { passive: false }); addEventListener('pointerdown', () => SFX.unlock()); addEventListener('resize', () => ready && layout());
  function layout() { const w = innerWidth, h = innerHeight; G.pad(h < 480 ? { t: .06, b: .03, l: .02, r: .1 } : { t: Math.min(.16, 70 / h), b: Math.min(.16, 84 / h), l: .01, r: .01 }); G.resize(); }

  // ---------- Vòng chạy ----------
  let last = 0, manual = Q.has('manual'), nF = 0, tF = 0, skipT = 2, bad = 0; const fps = [];
  function loop(t) { requestAnimationFrame(loop); if (manual) return; const dt = (t - last) / 1000; last = t; if (dt <= 0) return; if (dt > 1 || document.hidden) { nF = tF = 0; skipT = Math.max(skipT, .5); return; } G.step(dt); G.render(); watch(dt); }
  // Đo tốc độ thật mỗi giây; chậm 2 giây liền thì bớt hình. Hết thứ để bớt mà vẫn chậm thì nhớ lại để lần sau mở bản nhẹ hơn
  function watch(dt) {
    if (skipT > 0) { skipT -= dt; return; } nF++; tF += dt; if (tF < 1) return; const f = nF / tF; nF = tF = 0; fps.push(Math.round(f)); if (fps.length > 60) fps.shift();
    bad = f < 42 ? bad + (f < 20 ? 2 : 1) : 0; if (bad < 2) return; bad = 0; skipT = .7; if (G.quality()) { if (f < 20) G.quality(); return; }
    if (!AUTO || !TIER || f >= 30 || may.max < TIER) return; may.max = f < 12 ? 0 : TIER - 1; save('.may', may);
    if (!mode && !$('home').hidden) location.reload(); else toast('Máy hơi chậm. Lần mở sau game tự dùng hình nhẹ hơn', true, 4000);
  }
  // Khi chuyển tab, trình duyệt ngừng vẽ: vẫn đẩy nước đi cho xong để không kẹt lượt
  setInterval(() => { if (document.hidden && ready && !manual) for (let i = 0; i < 20; i++) G.step(.05); }, 1000);
  window.game = { get state() { return { mode, me, side: pos.side, moves: moves.slice(), over, busy, ready, code: net && net.code, fen: pos.fen(), sel, tg }; }, legal: () => pos.legal(), tapSq: s => tap(...G.at(s)), at: s => G.at(s), perform, step: n => { for (let i = 0; i < n; i++) G.step(1 / 60); }, draw: () => G.render(), S, err: null, get may() { return { GPU, TIER, AUTO, fps }; } };
  if (Q.has('noscene')) { cho(); show('load', false); show('home', true); if (Q.get('screen')) { show('title', false); show(Q.get('screen'), true); mode = 'may'; hud(); $('endT').textContent = 'Bạn thắng!'; $('endW').textContent = WHY.chieubi; settings(); } return; }
  const safe = f => (...a) => { try { f(...a); } catch (e) { console.warn('âm thanh', e); } }; G.onSound = safe((n, o) => SFX.play(n, o)); G.onMood = safe(m => SFX.mood(m)); G.onCaption = caption; G.onCine = v => { film = v; document.body.classList.toggle('film', v); hud(); }; G.onStep = safe((t, d) => SFX.steps(t, d));
  // Card đồ hoạ ngắt giữa chừng (thường do máy cạn bộ nhớ): báo cho người chơi, lần sau mở bản nhẹ hơn. Lúc rời trang thì game tự ngắt, không tính
  let roi = false; addEventListener('pagehide', () => { roi = true; });
  cv.addEventListener('webglcontextlost', () => { if (roi) return; if (AUTO && TIER && may.max >= TIER) { may.max = TIER - 1; save('.may', may); } cho(); toast('Máy đang thiếu bộ nhớ nên mất hình 3D. Hãy đóng bớt ứng dụng, tắt hẳn trình duyệt rồi mở lại', true, 600000); });
  G.init(cv, { lite: LITE, mid: TIER === 1, pc: !PHONE, soft: SOFT && AUTO, v: ver }, p => { $('loadB').style.transform = `scaleX(${p})`; $('choS').textContent = p < 1 ? `Đang tải hình ${Math.round(p * 100)}%` : 'Đang dựng bàn cờ, sắp xong'; }).then(async () => {
    ready = true; settings(); show('soft', SOFT && AUTO); layout(); home(); if (!manual) { await painted(); G.step(1 / 60); G.render(); await painted(); } cho(); requestAnimationFrame(loop);
    const c = (Q.get('phong') || '').toUpperCase(); if (!c) return; const r = load('.phong', {}); if (r.code === c && r.token) return connect({ t: 'join', code: c, token: r.token, name: S.name });
    joinCode = c; goMode = 'mang'; show('home', false); show('setup', true); $('setT').textContent = 'Bạn được mời vào trận'; show('fLevel', false); show('fSide', false); show('fName', true); $('start').textContent = 'Vào phòng ' + c; opts();
  }).catch(e => { window.game.err = String(e); cho(); $('loadT').textContent = 'Không tải được hình 3D. Hãy tắt hẳn trình duyệt rồi mở lại, hoặc đổi trình duyệt.'; console.error(e); });
})();
