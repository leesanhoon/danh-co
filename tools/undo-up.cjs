// Cờ úp: bấm Đi lại thì báo quân úp giữ nguyên; cờ tướng thì không báo. Bỏ phần vẽ 3D cho nhanh.  node tools/undo-up.cjs [url]
const {chromium}=require(process.env.HOME+'/projects/seal-strike/tools/node_modules/playwright-core'),http=require('http'),fs=require('fs'),path=require('path'),O=process.env.HOME+'/.hermes/cache/scratch/';
(async()=>{let bad=0,srv,base=process.argv[2];const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'ĐẠT ':'HỎNG',n,x)};
if(!base){const R=path.join(__dirname,'../game'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'};srv=http.createServer((q,r)=>{let f=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(8197,'127.0.0.1');base='http://127.0.0.1:8197/'}
const b=await chromium.launch({executablePath:process.env.HOME+'/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome',args:['--no-sandbox']}),errs=[];
const GFX=`window.GFX=new Proxy({debug:()=>({orbit:{}}),camera:{get:()=>({yaw:0,pitch:0,zoom:1}),snap(){},reset(){}},init:async()=>{},move:async()=>{},at:()=>[0,0],quality:{}},{get:(t,k)=>k in t?t[k]:()=>Promise.resolve(),set:(t,k,v)=>(t[k]=v,true)});`;
try{for(const [ten,o] of [['pc',{viewport:{width:1920,height:1080}}],['doc',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],['ngang',{viewport:{width:844,height:390},isMobile:true,hasTouch:true}]])for(const [co,muc] of [['up','last'],['up','first'],['tuong','first']]){
 const c=await b.newContext(o),p=await c.newPage();p.setDefaultTimeout(45000);p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/gfx.js*',r=>r.fulfill({contentType:'text/javascript',body:GFX}));await p.route(/(three|env|hall|xe)\.js/,r=>r.fulfill({contentType:'text/javascript',body:'window.THREE=window.THREE||{};'}));
 const bam=s=>o.hasTouch?p.tap(s):p.click(s),wait=f=>p.waitForFunction(f,null,{polling:100}),tag=ten+' '+co+' '+(muc==='last'?'siêu khó':'dễ');
 await p.goto(base+'?manual&co='+co);await wait(()=>window.game&&game.state.ready);await bam('[data-go=may]');await bam(`#levels button:${muc}-child`);await bam('#start');await wait(()=>game.state.mode==='may'&&!game.state.busy);
 const di=async()=>{await p.evaluate(()=>{game.perform(58*90+49)});await wait(()=>game.state.moves.length===2&&!game.state.busy);return p.evaluate(()=>game.state.moves.join())};
 const m1=await di();await p.waitForTimeout(4500);await bam('#bUndo');await p.waitForTimeout(400);
 const t=await p.evaluate(()=>{const e=document.getElementById('toast'),r=e.getBoundingClientRect();return{s:e.textContent,on:e.classList.contains('on'),trong:r.left>=0&&r.right<=innerWidth&&r.top>=0,n:game.state.moves.length}});
 if(co==='up'){ok(tag+': hiện lời báo, nằm gọn trong màn hình',t.on&&/Quân úp giữ nguyên/.test(t.s)&&t.trong&&t.n===0,JSON.stringify(t));if(muc==='last')await p.screenshot({path:O+'undo-'+ten+'.png'});
  await p.waitForTimeout(3300);ok(tag+': lời báo tự tắt',!await p.evaluate(()=>document.getElementById('toast').classList.contains('on')));const m2=await di();ok(tag+': quân mình lật ra vẫn như cũ',m1.split(',')[0]===m2.split(',')[0],m1+' / '+m2)}
 else ok(tag+': không báo',!(t.on&&/Quân úp/.test(t.s))&&t.n===0,JSON.stringify(t));
 await c.close()}ok('trang không có lỗi',!errs.length,errs.slice(0,4).join(' | '))}catch(e){bad++;console.log('HỎNG',e.message.slice(0,400),errs.slice(0,4))}finally{await b.close();srv&&srv.close()}
console.log(bad?bad+' LỖI':'TẤT CẢ ĐẠT');process.exit(bad?1:0)})();
