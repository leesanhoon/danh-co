// node tools/play.cjs [link] : chơi thật bằng chuột trong trình duyệt. Không có link thì tự mở máy chủ tĩnh + phòng chơi ở cổng tạm.
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process'),X=require('../game/xiangqi.js');
const {chromium}=require(os.homedir()+'/projects/seal-strike/tools/node_modules/playwright-core');
const root=path.join(__dirname,'../game'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'},out=path.join(__dirname,'../evidence/');
const live=process.argv[2];let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'ĐẠT ':'SAI ',n,x)};
const d=os.homedir()+'/.cache/ms-playwright/chromium-1254',exe=d+'/'+fs.readdirSync(d,{recursive:true}).find(x=>/chrome-linux[^/]*\/chrome$/.test(x));
(async()=>{let srv,ws,base=live,q='';
 if(!live){srv=http.createServer((r,s)=>{let f=decodeURIComponent(r.url.split('?')[0]);if(f==='/')f='/index.html';fs.readFile(root+f,(e,b)=>{s.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});s.end(b)})});await new Promise(r=>srv.listen(0,'127.0.0.1',r));ws=spawn(process.execPath,[path.join(__dirname,'../server/server.js'),'--port','8198'],{stdio:'inherit'});base=`http://127.0.0.1:${srv.address().port}/`;q='ws='+encodeURIComponent('ws://127.0.0.1:8198')}
 const b=await chromium.launch({executablePath:exe,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const errs=[],open=async(o,u)=>{const c=await b.newContext(o),p=await c.newPage();p.setDefaultTimeout(300000);p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>/âm thanh/.test(m.text())&&errs.push(m.text()));p.on('response',r=>r.status()>=400&&errs.push(r.status()+' '+r.url()));await p.goto(u);await p.waitForFunction(()=>game.state.ready||game.err);return p};
 const st=p=>p.evaluate(()=>game.state),adv=async(p,s)=>p.evaluate(async s=>{for(let i=0;i<s*60;i++){game.step(1);if(i%10===0)await new Promise(r=>setTimeout(r))}},s);
 const click=async(p,s)=>{const a=await p.evaluate(s=>game.at(s),s);await p.mouse.click(a[0],a[1])},shot=async(p,n)=>{await p.evaluate(()=>game.draw());await p.screenshot({path:out+n,timeout:180000})};
 const go=async(p,m)=>{await click(p,(m/90)|0);const s=await st(p);await click(p,m%90);return s};
 const until=async(p,f,n=60)=>{for(let i=0;i<n;i++){await adv(p,1);if(f(await st(p)))return true;await p.waitForTimeout(120)}return false};
 // bỏ qua phim mở màn bằng cách chạm màn hình như người chơi
 const skip=async p=>{const film=await p.evaluate(()=>document.body.classList.contains('film'));if(film){const v=p.viewportSize();await p.mouse.click(v.width/2,v.height/2)}for(let i=0;i<20&&(await p.evaluate(()=>document.body.classList.contains('film')||game.state.busy));i++)await adv(p,.5);return film};
 try{
  const U=base+'?manual&dep'+(q?'&'+q:'');let p=await open({viewport:{width:1920,height:1080}},U);await adv(p,.5);await shot(p,'p1-menu.png');
  await p.click('[data-go=may]');await p.click('#levels button:nth-child(2)');await p.click('#start');await adv(p,1);ok('vào trận có phim mở màn, chạm là bỏ qua',await skip(p)&&!(await p.evaluate(()=>document.body.classList.contains('film'))));
  await click(p,64);const s0=await st(p);ok('chạm quân pháo thì hiện nước đi',s0.sel===64&&s0.tg.length>0,JSON.stringify([s0.sel,s0.tg.length]));
  await click(p,55);let s=await st(p);ok('đi được bằng chuột',s.moves.length>=1);ok('máy trả lời',await until(p,s=>s.moves.length===2&&!s.busy));await shot(p,'p2-game.png');
  await p.click('#bUndo');s=await st(p);ok('đi lại rút 2 nước',s.moves.length===0&&s.side===1);
  await p.click('#bFlat');await adv(p,1.5);await shot(p,'p3-flat.png');await go(p,54*90+45);await adv(p,1);s=await st(p);ok('bàn phẳng cũng đi được',s.moves.length>=1);
  await p.click('#bMenu');await shot(p,'p4-pause.png');await p.click('#mResign');await adv(p,3);await p.waitForSelector('#end:not([hidden])');await adv(p,1);await shot(p,'p5-end.png');ok('chịu thua ra màn kết',/thua/.test(await p.textContent('#endT')));
  await p.click('#endHome');await p.click('[data-go=hai]');await adv(p,.5);await skip(p);await p.click('#bFlat');await adv(p,1);
  // Ván trọn vẹn hai người bằng nước của máy, có cảnh đánh đầy đủ
  let n=0;const pos=new X.Pos();let fin=null;const t0=Date.now();while(!(fin=pos.result())&&n<140&&Date.now()-t0<150000){const m=X.search(pos,{depth:pos.side>0?4:1,ms:120,noise:pos.side>0?0:60}).move;pos.make(m);n++;await p.evaluate(m=>{game.perform(m)},m);if(!await until(p,s=>s.moves.length===n&&!s.busy,45))break}
  s=await st(p);const dbg=await p.evaluate(()=>[GFX.info(),game.err]);ok(`ván hai người ${n} nước khớp luật, số quân 3D đúng`,s.fen===pos.fen()&&dbg[0].pieces===pos.b.filter(x=>x).length&&!dbg[1],JSON.stringify([fin,dbg]));await adv(p,2);await shot(p,'p6-late.png');await p.context().close();
  // Chịu thua ở góc nhìn 3D: cảnh thua trận rồi mới tới bảng kết quả
  {const D=await open({viewport:{width:1280,height:720}},U+'&lite');await D.click('[data-go=may]');await D.click('#start');await adv(D,.5);await skip(D);await D.click('#bMenu');await D.click('#mResign');await adv(D,.3);await D.waitForFunction(()=>document.getElementById('veil').className==='thua');ok('thua trận có cảnh phim',await D.evaluate(()=>document.body.classList.contains('film')));await adv(D,2);await shot(D,'p7-thua.png');await D.mouse.click(640,360);await D.waitForSelector('#end:not([hidden])');await adv(D,8);await shot(D,'p8-thua-ket.png');await D.click('#again');await adv(D,.5);await skip(D);const z=await D.evaluate(()=>[game.state.over,game.state.moves.length,document.getElementById('veil').className,GFX.info().pieces,game.err]);ok('đánh ván nữa thì sạch cảnh thua',!z[0]&&!z[2]&&z[3]===32&&!z[4],JSON.stringify(z));await D.context().close()}
  // Hai trình duyệt vào chung phòng
  const A=await open({viewport:{width:1280,height:720}},U+'&lite');await A.click('[data-go=mang]');await A.fill('#name','Hoon');await A.click('#start');await A.waitForFunction(()=>game.state.code&&!document.getElementById('room').hidden);const code=(await st(A)).code;await shot(A,'n1-room.png');
  const B=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2},U+'&phong='+code);await B.fill('#name','Bạn');await adv(B,.5);await shot(B,'n2-join.png');await B.click('#start');await A.waitForFunction(()=>document.getElementById('title').hidden);await B.waitForFunction(()=>document.getElementById('title').hidden);await adv(A,1);await adv(B,1);await skip(A);await skip(B);
  const sA=await go(A,64*90+55);console.log('chọn ở phòng',sA.sel,sA.tg.length,sA.busy);ok('phòng: đỏ đi, đen thấy',await until(B,s=>s.moves.length===1&&!s.busy));await until(A,s=>!s.busy);await go(A,54*90+45);ok('phòng: không đi hai lần liền',(await st(A)).moves.length===1);await shot(B,'n3-phone.png');
  await go(B,27*90+36);ok('phòng: đen đi, đỏ thấy',await until(A,s=>s.moves.length===2&&!s.busy));await until(B,s=>!s.busy);
  await B.reload();await B.waitForFunction(()=>game.state.mode==='mang');ok('tải lại trang thì vào đúng ván cũ',(await st(B)).moves.length===2);
  await A.click('#bMenu');await A.click('#mDraw');await B.waitForSelector('#ask:not([hidden])');await B.click('#askY');await A.waitForSelector('#end:not([hidden])');ok('xin hoà',/Hoà/.test(await A.textContent('#endT')));
  await A.click('#again');await B.waitForFunction(()=>/Đối thủ/.test(document.getElementById('again').textContent));await B.waitForSelector('#end:not([hidden])');await B.click('#again');for(const q of [A,B])await q.waitForFunction(()=>game.state.moves.length===0&&!game.state.over);ok('ván mới đổi bên',(await st(A)).me===-1&&(await st(B)).me===1);
  ok('trang không có lỗi',!errs.length&&!(await A.evaluate(()=>game.err))&&!(await B.evaluate(()=>game.err)),errs.slice(0,5).join(' | '));
  await A.context().close();await B.context().close();const L=await open({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2},U+'&lite');await L.click('[data-go=hai]');await adv(L,1);await shot(L,'n4-ngang.png');
 }catch(e){bad++;console.log('HỎNG',e.message.slice(0,600),errs.slice(0,5))}finally{await b.close();srv&&srv.close();ws&&ws.kill()}
 console.log(bad?bad+' LỖI':'TẤT CẢ ĐẠT');process.exit(bad?1:0)})();
