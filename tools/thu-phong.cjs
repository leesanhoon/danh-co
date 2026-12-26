// node tools/thu-phong.cjs <thư mục game> <tên> : chỉ thử đoạn vào phòng cờ úp qua link, ghi giờ từng bước; kẹt thì in trạng thái hai bên
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
const {chromium}=require(os.homedir()+'/projects/seal-strike/tools/node_modules/playwright-core');
const root=path.resolve(process.argv[2]),ten=process.argv[3],T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const d=os.homedir()+'/.cache/ms-playwright/chromium-1254',exe=d+'/'+fs.readdirSync(d,{recursive:true}).find(x=>/chrome-linux[^/]*\/chrome$/.test(x));
(async()=>{const srv=http.createServer((r,s)=>{let f=decodeURIComponent(r.url.split('?')[0]);if(f==='/')f='/index.html';fs.readFile(root+f,(e,b)=>{s.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});s.end(b)})});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const ws=spawn(process.execPath,[path.join(__dirname,'../server/server.js'),'--port','8198'],{stdio:'ignore'});await new Promise(r=>setTimeout(r,1500));
const b=await chromium.launch({executablePath:exe,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const L=[],pg={},G=[];let t=Date.now(),buoc='';const xong=()=>{G.push(buoc+' '+((Date.now()-t)/1000).toFixed(0)+'s');t=Date.now()},lam=async(n,f)=>{buoc=n;t=Date.now();const r=await f();xong();return r};
const mo=async(k,o,u)=>{const p=pg[k]=await(await b.newContext(o)).newPage();p.setDefaultTimeout(240000);p.on('crash',()=>L.push(k+' SAP'));p.on('pageerror',e=>L.push(k+' '+e.message.slice(0,160)));p.on('console',m=>m.type()==='error'&&L.push(k+' '+m.text().replace(/\s+/g,' ').slice(0,160)));await p.goto(u);await p.waitForFunction(()=>window.game&&(game.state.ready||game.err));return p};
let kq='DAT';try{const U=`http://127.0.0.1:${srv.address().port}/?ws=${encodeURIComponent('ws://127.0.0.1:8198')}`;
const A=await lam('A mo',()=>mo('A',{viewport:{width:1280,height:720}},U+'&co=up&lite'));
const code=await lam('A tao phong',async()=>{await A.click('[data-go=mang]');await A.fill('#name','Hoon');await A.click('#start');await A.waitForFunction(()=>game.state.code&&!document.getElementById('room').hidden);return A.evaluate(()=>game.state.code)});
const B=await lam('B mo',()=>mo('B',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2},U+'&lite&phong='+code));
await lam('B vao phong',async()=>{await B.fill('#name','Bạn');await B.click('#start');await B.waitForFunction(()=>window.CO==='up'&&window.game&&game.state.mode==='mang'&&document.getElementById('title').hidden)});
await lam('A thay B',()=>A.waitForFunction(()=>document.getElementById('title').hidden));
}catch(e){xong();kq='KET '+e.message.slice(0,90).replace(/\s+/g,' ');for(const k in pg)L.push(k+' TT '+await Promise.race([pg[k].evaluate(()=>JSON.stringify({url:location.search.slice(-60),co:window.CO,ready:window.game&&game.state.ready,err:window.game&&game.err,mode:window.game&&game.state.mode,tai:(document.getElementById('loadT')||{}).textContent})).catch(e=>e.message.slice(0,80)),new Promise(r=>setTimeout(r,20000,'trang không trả lời'))]))}
console.log(kq,ten,'|',G.join(', '),'|',L.slice(0,8).join(' ; '));await b.close().catch(()=>{});srv.close();ws.kill();process.exit(kq==='DAT'?0:1)})();
