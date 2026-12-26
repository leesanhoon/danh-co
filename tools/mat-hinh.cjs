// node tools/mat-hinh.cjs : mở bàn nhiều lần, bản cũ (_cu/) và bản mới, xem có mất kết nối card đồ hoạ không
const {chromium}=require(require('os').homedir()+'/projects/seal-strike/tools/node_modules/playwright-core');
const F='rheakaehr/9/1c5c1/p1p3p1p/4p4/4P4/P1P3P1P/1C5C1/9/RHEAKAEHR%20w';
(async()=>{const b=await chromium.connectOverCDP('http://127.0.0.1:19333'),c=b.contexts()[0],e4=new Set();
for(const [ten,g] of [['cu','_cu/'],['moi-chua-tra','_chua/'],['moi','']]){const p=await c.newPage();let L=[],sap=false,dat=0;
p.on('crash',()=>sap=true);p.on('console',m=>m.type()==='error'&&L.push(m.text().replace(/\s+/g,' ').slice(0,120)));p.on('pageerror',e=>L.push(e.message));p.on('response',r=>r.status()>=400&&e4.add(r.url()));await p.setViewportSize({width:1920,height:1080});
for(let i=0;i<12&&!sap;i++){L=[];const t=Date.now();let r;try{await p.goto(`http://127.0.0.1:8197/${g}dev/board.html?fen=${F}&mat=${i%2?40:49}&xa=4.2&cao=-.5`);await p.waitForFunction(()=>window.info,null,{timeout:45000});await p.waitForTimeout(400);r=await p.evaluate(()=>({mat:GFX.debug().R.getContext().isContextLost()}));if(!r.mat&&!L.some(x=>/Shader/.test(x)))dat++}catch(e){r={hong:e.message.slice(0,80)}}
console.log(ten,i,((Date.now()-t)/1000).toFixed(1)+'s',JSON.stringify(r),'loi',L.length,L[0]||'')}
console.log('KET',ten,'mo dat',dat,'/12',sap?'SAP':'');await p.close().catch(()=>{})}
console.log('404',[...e4]);await b.close()})().catch(e=>{console.error('LOI',e.message);process.exit(1)});
