/* Chạy bộ máy cờ tướng (KuihuaFish) hoặc cờ úp (PikaJieQi) ở luồng riêng: nhận lệnh UCI, trả từng dòng */
const Q = new URLSearchParams(self.location.search), v = Q.get('v') ? '?v=' + Q.get('v') : '', up = Q.get('co') === 'up', wait = [];
let send = null;
onmessage = e => send ? send(e.data) : wait.push(e.data);
async function get(url, size, done) {
  const r = await fetch(url + v); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const x = await rd.read(); if (x.done) break; parts.push(x.value); n += x.value.length; done(Math.min(1, n / size)); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
(async () => {
  const line = l => String(l).split('\n').forEach(x => postMessage(x)), prog = p => postMessage({ p });
  if (up) {
    importScripts('pikajieqi.js' + v); const wasmBinary = await get('pikajieqi.wasm', 330000, prog);
    const M = await PikaJieQi({ wasmBinary, print: line, printErr: () => { } }); M.cwrap('pikajieqi_initialize', null, [])(); send = M.cwrap('pikajieqi_command', null, ['string']);
  } else {
    importScripts('kuihuafish.js' + v); const wasmBinary = await get('kuihuafish.wasm', 502962, () => { }), gz = await get('xiangqi-net.data', 4883493, prog);
    const net = new Uint8Array(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const M = await KuihuaFish({ wasmBinary, preRun: [m => m.FS.writeFile('/xiangqi-c07e94a5c7cb.nnue', net)] }); M.addMessageListener(line); send = c => M.postMessage(c);
  }
  wait.splice(0).forEach(c => send(c));
})().catch(e => postMessage({ err: String(e) }));
