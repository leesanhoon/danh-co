/* Chạy bộ máy cờ tướng (KuihuaFish) hoặc cờ úp (AB-JChess) ở luồng riêng: nhận lệnh UCI, trả từng dòng */
const Q = new URLSearchParams(self.location.search), v = Q.get('v') ? '?v=' + Q.get('v') : '', up = Q.get('co') === 'up', wait = [];
let send = null;
onmessage = e => send ? send(e.data) : wait.push(e.data);
async function get(url, size, done, q = v) {
  const r = await fetch(url + q); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const x = await rd.read(); if (x.done) break; parts.push(x.value); n += x.value.length; done(Math.min(1, n / size)); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
(async () => {
  const line = l => String(l).split('\n').forEach(x => postMessage(x)), prog = p => postMessage({ p });
  if (up) {
    // Tên file mạng đã có ngày nên không gắn số bản: đăng game mới không phải tải lại 12 MB
    importScripts('abjchess.js' + v); const N = 'abjchess-20261215.nnue', [wasmBinary, net] = await Promise.all([get('abjchess.wasm', 456698, () => { }), get(N, 11866735, prog, '')]);
    const M = await AbjChess({ wasmBinary, preRun: [m => m.FS.writeFile('/' + N, net)], print: line, printErr: () => { } }); send = M.cwrap('abj_command', null, ['string']);
  } else {
    importScripts('kuihuafish.js' + v); const wasmBinary = await get('kuihuafish.wasm', 502962, () => { }), gz = await get('xiangqi-net.data', 4883493, prog);
    const net = new Uint8Array(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const M = await KuihuaFish({ wasmBinary, preRun: [m => m.FS.writeFile('/xiangqi-c07e94a5c7cb.nnue', net)] }); M.addMessageListener(line); send = c => M.postMessage(c);
  }
  wait.splice(0).forEach(c => send(c));
})().catch(e => postMessage({ err: String(e) }));
