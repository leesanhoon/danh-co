// node tools/shot.cjs <đường dẫn trong game/> <ảnh ra> [rộng cao] : tự mở máy chủ tĩnh, chờ window.done rồi chụp
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const {chromium}=require(os.homedir()+'/projects/seal-strike/tools/node_modules/playwright-core');
const root=path.join(__dirname,'../game'),[url,out,w,h]=process.argv.slice(2),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2'};
const d=os.homedir()+'/.cache/ms-playwright/',find=(p,re)=>fs.readdirSync(p,{recursive:true}).map(x=>p+'/'+x).find(x=>re.test(x));
const srv=http.createServer((q,s)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{s.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});s.end(b)})}).listen(0,'127.0.0.1',async()=>{
 const b=await chromium.launch({executablePath:find(d+'chromium-1254',/chrome-linux[^/]*\/chrome$/),args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 try{const p=await b.newPage({viewport:{width:+w||1920,height:+h||1080}});p.on('pageerror',e=>console.log('LOI',e.message));p.on('console',m=>/error|warn/.test(m.type())&&console.log(m.type(),m.text().slice(0,300)));
 await p.goto(`http://127.0.0.1:${srv.address().port}/${url}`);await p.waitForFunction(()=>window.done,null,{timeout:400000});console.log(JSON.stringify(await p.evaluate(()=>[window.done,window.info])));fs.mkdirSync(path.dirname(out),{recursive:true});await p.screenshot({path:out,timeout:180000})}finally{await b.close();srv.close()}});
