// Cho bộ máy "Siêu khó" đấu với mức "Rất khó" cũ.  node tools/match.cjs vua|tuong|up <số ván> <ms bộ máy mới> <ms mức cũ> [thư mục bộ máy]
const fs=require('fs'),path=require('path'),zlib=require('zlib'),os=require('os'),{spawn}=require('child_process');
const XQ=require('../game/xiangqi.js'),CV=require('../game/chess.js'),CU=require('../game/up.js');
const [co='vua',games=2,ms=1500,old=5000,dir=os.homedir()+'/.hermes/cache/scratch/eng']=process.argv.slice(2),L={vua:CV,tuong:XQ,up:CU}[co];
const w=co==='vua'?8:9,n=w===8?64:90,top=w===8?8:9,sq=s=>'abcdefghi'[s%w]+(top-(s/w|0)),un=t=>(top-+t[1])*w+'abcdefghi'.indexOf(t[0]);
const uci=m=>w===8?sq(m>>6&63)+sq(m&63)+['','','q','b','n','r'][m>>12]:sq((m%8100)/90|0)+sq(m%90);
const parse=t=>un(t)*n+un(t.slice(2,4))+(t[4]?{q:2,b:3,n:4,r:5}[t[4]]*4096:0);
function fenUp(pos,me){const N='.KABNRCPX';let o='';for(let r=0;r<10;r++){let e=0;if(r)o+='/';for(let c=0;c<9;c++){const p=pos.b[r*9+c];if(!p){e++;continue}if(e){o+=e;e=0}const l=N[Math.abs(p)];o+=p>0?l:l.toLowerCase()}if(e)o+=e}
 const pool={1:[0,0,2,2,2,2,2,5],'-1':[0,0,2,2,2,2,2,5]};let q=0;for(let i=0;i<pos.st.length;i+=4){const m=Math.floor(pos.st[i]/16),sd=i%8?-1:1,x=pos.st[i+1];if(CU.flip(m))pool[sd][CU.flip(m)]--;if(Math.abs(x)>=8&&sd===me&&CU.cap(m))pool[-sd][CU.cap(m)]--;q=x?0:q+1}
 const s=k=>[5,2,6,7,4,3].map(t=>pool[k][t]?(k>0?N[t]:N[t].toLowerCase())+pool[k][t]:'').join('');return `${o} ${pos.side>0?'w':'b'} ${s(1)+s(-1)||'-'} ${q} ${1+(pos.st.length>>3)}`}
async function engine(){let cb=()=>{},send;const on=l=>String(l).split('\n').forEach(x=>cb(x));
 if(co==='vua'){const e=require(dir+'/stockfish-19.0.2/package/index.js')('lite-single',on);const r=e instanceof Promise?await e:e;send=c=>r.processCommand(c)}
 else if(co==='tuong'){const d=dir+'/xiaokuihua-engine-xiangqi-1.0.1/package/',net=zlib.gunzipSync(fs.readFileSync(d+'xiangqi-net.data'));const M=await require(d+'kuihuafish.js')({preRun:[m=>m.FS.writeFile('/xiangqi-c07e94a5c7cb.nnue',net)]});M.addMessageListener(on);send=c=>M.postMessage(c)}
 else{const p=spawn(dir+'/pj/PikaJieQi',[],{stdio:['pipe','pipe','ignore']});let b='';p.stdout.on('data',d=>{b+=d;const a=b.split('\n');b=a.pop();a.forEach(on)});send=c=>p.stdin.write(c+'\n');process.on('exit',()=>p.kill())}
 const ask=(cs,re)=>new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error('bộ máy im lặng: '+cs)),60000);let sc='';cb=l=>{const k=/score (\w+ -?\d+)/.exec(l);if(k)sc=k[1];if(re.test(l)){clearTimeout(t);ok([l,sc])}};cs.forEach(send)});
 await ask(['uci'],/^uciok/);await ask(['setoption name Hash value 32','isready'],/^readyok/);return ask}
(async()=>{const ask=await engine(),T={thang:0,hoa:0,thua:0};console.log('bộ máy sẵn sàng');
 for(let g=0;g<+games;g++){const me=g%2?-1:1,pos=new L.Pos(),deal=co==='up'?CU.deal():null;let r,sc='';await ask(['ucinewgame','isready'],/^readyok/);
  // hai nước đầu ngẫu nhiên nhẹ để các ván khác nhau
  for(let i=0;i<2&&co!=='up';i++)pos.make(L.think(pos,1).move);
  while(!(r=pos.result())&&pos.st.length<4000){const mvs=[];for(let i=0,k=co==='vua'?7:4;i<pos.st.length;i+=k)mvs.push(co==='tuong'?pos.st[i]:pos.st[i]);if(mvs.length>240){r={win:0,why:'quadai'};break}let m;
   if(pos.side===me){const h=co==='up'?'position fen '+fenUp(pos,me):'position startpos moves '+mvs.map(uci).join(' ');const a=await ask([h,'go movetime '+ms],/^bestmove/);sc=a[1];m=parse(a[0].split(' ')[1]);if(!pos.isLegal(m))throw new Error(`nước sai ${a[0]} | ${h}`)}
   else{const p=co==='up'?new CU.Pos():pos;if(co==='up')CU.view(pos.st.filter((_,i)=>i%4===0).map(x=>Math.floor(x/16)),-me).forEach(x=>p.make(x));m=L.search(p,{...L.LEVELS[4],ms:+old}).move}
   pos.make(deal?pos.fill(m,deal):m)}
  const k=!r.win?'hoa':r.win===me?'thang':'thua';T[k]++;console.log(`ván ${g+1} mới cầm ${me>0?'trước':'sau'}: ${k} (${r.why}) sau ${pos.st.length/(co==='vua'?7:4)} nước, điểm cuối ${sc}`)}
 console.log(co,'TỔNG',JSON.stringify(T));process.exit(0)})().catch(e=>{console.error('LOI',e.message);process.exit(1)});
