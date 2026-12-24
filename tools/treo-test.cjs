// Bộ máy treo giữa ván cờ úp thì tự mở lại và vẫn trả lời.  node tools/treo-test.cjs
const {chromium}=require(process.env.HOME+'/projects/seal-strike/tools/node_modules/playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
(async()=>{const R=path.join(__dirname,'../game'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{let f=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})});await new Promise(r=>srv.listen(0,r));
const b=await chromium.launch({executablePath:process.env.HOME+'/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome',args:['--no-sandbox']}),p=await b.newPage();p.setDefaultTimeout(90000);
await p.goto(`http://127.0.0.1:${srv.address().port}/?noscene&co=up`);
const r=await p.evaluate(async()=>{const O=Worker;let n=0,treo=false;window.Worker=class extends O{constructor(u){super(u);n++;this.k=n}postMessage(m){if(treo&&this.k===1)return;super.postMessage(m)}};
 const e=SK.open('up','',()=>{}),pos=new CU.Pos(),deal=CU.deal(),mv=[],put=m=>{m=pos.fill(m,deal);pos.make(m);mv.push(m)};
 put(await e.think([]));put(pos.legal()[0]);treo=true;const t=performance.now(),m=await e.think(CU.view(mv,pos.side));const ok=pos.isLegal(m);const m2=await e.think(CU.view(mv,pos.side));return{ok,ok2:pos.isLegal(m2),n,giay:Math.round((performance.now()-t)/1000)}});
console.log(r.ok&&r.ok2&&r.n===2?'ĐẠT ':'HỎNG',JSON.stringify(r));await b.close();srv.close();process.exit(r.ok&&r.ok2&&r.n===2?0:1)})().catch(e=>{console.error('HỎNG',e.message);process.exit(1)});
