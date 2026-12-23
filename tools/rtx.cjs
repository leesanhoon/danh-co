// node tools/rtx.cjs <thư mục ảnh> : chụp các pha và đo FPS trên Chrome của máy nhà (đã mở cổng 19333, máy đó thấy game ở 127.0.0.1:8197)
const {chromium}=require(require('os').homedir()+'/projects/seal-strike/tools/node_modules/playwright-core');
const out=process.argv[2],B='http://127.0.0.1:8197/',F='rheakaehr/9/1c5c1/p1p3p1p/4p4/4P4/P1P3P1P/1C5C1/9/RHEAKAEHR%20w';
const S=[['ban','pitch=.5&zoom=.8&yaw=.3'],['ban-mac-dinh',''],...[1.0,1.33,1.9,2.4,2.7,2.95,3.12,3.3,4.3].map(t=>['linh-'+t,`fen=${F}&mv=49-40&t=${t}`]),...[.85,.95,1.1,1.9,2.05,2.3,2.9].map(t=>['phao-'+t,`mv=64-1&t=${t}`])];
(async()=>{const b=await chromium.connectOverCDP('http://127.0.0.1:19333'),p=b.contexts()[0].pages()[0]||await b.contexts()[0].newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text().slice(0,200)));
await p.setViewportSize({width:1920,height:1080});
for(const[n,q]of S){await p.goto(B+'dev/board.html?'+q);await p.waitForFunction(()=>window.done,null,{timeout:60000});const d=await p.evaluate(()=>[window.done,window.loi]);if(d[0]!==1||d[1])console.log(n,JSON.stringify(d));await p.screenshot({path:`${out}/${n}.png`})}
const fps=()=>p.evaluate(()=>new Promise(r=>{const d=[];let l=performance.now(),a=l;const f=n=>{d.push(n-l);l=n;n-a<8000?requestAnimationFrame(f):r((d.sort((x,y)=>x-y),{fps:+(1000*d.length/d.reduce((x,y)=>x+y)).toFixed(1),p95:+d[d.length*.95|0].toFixed(1),max:+d.at(-1).toFixed(1)}))};requestAnimationFrame(f)}));
await p.goto(B);await p.waitForTimeout(6000);await p.getByText('Đánh với máy',{exact:true}).first().click();await p.waitForTimeout(800);await p.getByText('Vào trận',{exact:true}).first().click();await p.waitForTimeout(4000);
console.log('đang chơi',JSON.stringify(await fps()));await p.screenshot({path:out+'/choi-that.png'});
console.log('gpu',await p.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)}),'lỗi',JSON.stringify([...new Set(errs)]));await b.close()})().catch(e=>{console.error('LOI',e.message);process.exit(1)});
