// Siêu khó đấu Rất khó ngay trong trình duyệt, đúng bộ máy và thời gian nghĩ như khi chơi.  node tools/match-web.cjs tuong|up|vua <số ván>
const {chromium}=require(process.env.HOME+'/projects/seal-strike/tools/node_modules/playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
(async()=>{const [co='tuong',games=2]=process.argv.slice(2),R=path.join(__dirname,'../game'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{let f=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:process.env.HOME+'/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome',args:['--no-sandbox']}),p=await b.newPage();p.setDefaultTimeout(0);p.on('console',m=>/^ván/.test(m.text())&&console.log(m.text()));
await p.goto(`http://127.0.0.1:${srv.address().port}/?noscene&co=${co}`);
const t=await p.evaluate(async([co,games])=>{const L={vua:CV,tuong:XQ,up:CU}[co],e=SK.open(co,'',()=>{}),T={thang:0,hoa:0,thua:0};await e.ready;
 for(let g=0;g<games;g++){const me=g%2?-1:1,pos=new L.Pos(),deal=co==='up'?CU.deal():null,mv=[];let r;const put=m=>{if(!pos.isLegal(m))throw new Error('nước sai '+m);if(deal)m=pos.fill(m,deal);pos.make(m);mv.push(m)};
  if(!deal)for(let i=0;i<2;i++)put(L.think(pos,1).move);
  while(!(r=pos.result())){if(mv.length>240){r={win:0,why:'quá dài'};break}const seen=deal?CU.view(mv,pos.side):mv;if(pos.side===me)put(await e.think(seen));else{const q=new L.Pos();seen.forEach(m=>q.make(m));put(L.think(q,4).move);await new Promise(r=>setTimeout(r))}}
  const k=!r.win?'hoa':r.win===me?'thang':'thua';T[k]++;console.log(`ván ${g+1} siêu khó đi ${me>0?'trước':'sau'}: ${k} (${r.why}) sau ${mv.length} nước`)}return T},[co,+games]);
console.log(co,'TỔNG',JSON.stringify(t));await b.close();srv.close()})().catch(e=>{console.error('LOI',e.message);process.exit(1)});
