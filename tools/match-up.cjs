// Cờ úp: bộ máy UCI đấu mức "Rất khó", mỗi cách chia quân đấu 2 ván đổi bên.  node tools/match-up.cjs <file bộ máy> <số cặp> <ms bộ máy> <ms mức cũ> <hạt giống>
const {spawn}=require('child_process'),CU=require('../game/up.js'),SK=require('../game/sieukho.js');
const [bin,pairs=5,ms=4000,old=5000,seed=1]=process.argv.slice(2);
const mk=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const js=bin.endsWith('.cjs'),fs=require('fs');let p,b,cb=()=>{},his=[],treo=0;
const mo=()=>{b='';const q=p=spawn(js?process.execPath:bin,js?[bin]:[],{stdio:['pipe','pipe','ignore']});q.stdin.on('error',()=>{});q.stdout.on('data',d=>{if(q!==p)return;b+=d;const a=b.split('\n');b=a.pop();a.forEach(l=>cb(l))})};mo();process.on('exit',()=>p.kill());
const ask=(cs,re,ms=60000)=>new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error('bộ máy im lặng')),ms);let i='';cb=l=>{l=l.trim();if(/ score /.test(l))i=l;if(re.test(l)){clearTimeout(t);ok([l,i])}};cs.forEach(c=>{his.push(c);p.stdin.write(c+'\n')})});
const nap=async()=>{await ask(['uci'],/^uciok/);await ask(['setoption name Hash value 32','isready'],/^readyok/)};
// Bộ máy treo: ghi lại mọi lệnh từ đầu ván để dựng lại lỗi, mở bộ máy mới rồi hỏi lại đúng nước đó
const hoi=async h=>{const go=[h,'go movetime '+ms];try{return await ask(go,/^bestmove/,+ms+15000)}catch(e){treo++;fs.writeFileSync(`treo-${process.pid}-${treo}.txt`,his.join('\n'));console.log('TREO',h);p.kill('SIGKILL');his=[];mo();await nap();return ask(go,/^bestmove/,+ms+15000)}};
(async()=>{await nap();const T={truoc:[0,0,0],sau:[0,0,0]};
for(let g=0;g<pairs*2;g++){const me=g%2?-1:1,deal=CU.deal(mk(+seed*1000+(g>>1))),pos=new CU.Pos(),mv=[],log=[];let r;his=[];await ask(['ucinewgame','isready'],/^readyok/);
 while(!(r=pos.result())){if(mv.length>300){r={win:0,why:'quá dài'};break}const seen=CU.view(mv,pos.side);let m;
  if(pos.side===me){const a=await hoi(SK.position('up',seen));m=SK.parse(a[0].split(' ')[1]);if(!pos.isLegal(m))throw new Error('nước sai '+a[0]+' | '+SK.position('up',seen));log.push((/score (\w+ -?\d+)/.exec(a[1])||[])[1])}
  else{const q=new CU.Pos();seen.forEach(x=>q.make(x));m=CU.search(q,{...CU.LEVELS[4],ms:+old}).move}
  m=pos.fill(m,deal);pos.make(m);mv.push(m)}
 T[me>0?'truoc':'sau'][!r.win?1:r.win===me?0:2]++;console.log(JSON.stringify({van:g+1,di:me>0?'truoc':'sau',kq:!r.win?'hoa':r.win===me?'thang':'thua',why:r.why,n:mv.length,diem:log.filter((_,i)=>i%5===0).join(' ')}))}
console.log('TONG thang/hoa/thua',JSON.stringify(T),'treo',treo);process.exit(0)})().catch(e=>{console.error('LOI',e.message);process.exit(1)});
