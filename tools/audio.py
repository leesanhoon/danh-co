# python3 tools/audio.py : assets-src/audio/raw/*.mp3 -> game/audio/*.mp3 (cắt, cân âm lượng) + game/audio/CREDITS.md
import subprocess,json,os,re
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));S=R+'/assets-src/audio/raw/';D=R+'/game/audio/';os.makedirs(D,exist_ok=True)
# tên: (bắt đầu, dài, đỉnh dB, nối vòng)
P=dict(va1=(0,.9,-2),va2=(0,2,-3),va3=(0,.6,-3),va4=(0,.6,-2),va5=(0,.8,-3),vung1=(0,.7,-7),vung2=(0,.6,-7),trung1=(0,1.1,-4),trung2=(0,1,-4),nga1=(0,1.6,-3),nga2=(0,1.7,-3),ngua1=(0,1.5,-5),ngua2=(0,2.2,-5),voi=(0,2,-3),phao1=(0,1.4,-1),phao2=(0,2.8,-2),no=(0,4,-1),trong=(0,1.8,-2),tuva=(0,4.4,-4),reo=(1.4,9,-4),dau1=(0,.35,-6),dau2=(0,1.1,-7),cong1=(0,5,-4),sam=(0,8,-3),nhi=(0,17,-5),
 phi=(0,5.7,-6),giap=(2,9,-6),trongtran=(0,8.2,-3,'trongtran2'),chien=(2,18,-5,1),gio=(20,30,-6,1),lua=(2,16,-9,1))
for k,(a,d,pk,*lp) in P.items():
    src=S+(lp[0] if lp and isinstance(lp[0],str) else k)+'.mp3';loop=lp and lp[0]==1;x=2
    pre='silenceremove=start_periods=1:start_threshold=-45dB,' if a==0 else ''
    f=f'[0:a]{pre}aformat=channel_layouts=mono:sample_rates=44100,atrim={a}:{a+d+(x if loop else 0)},asetpts=PTS-STARTPTS'
    if loop: f+=f',asplit=3[a][b][c];[a]atrim={x}:{d},asetpts=PTS-STARTPTS[body];[b]atrim={d}:{d+x},asetpts=PTS-STARTPTS,afade=t=out:d={x}[t];[c]atrim=0:{x},afade=t=in:d={x}[h];[t][h]amix=2:normalize=0[m];[m][body]concat=n=2:v=0:a=1[o]'
    elif k=='trongtran': f+='[o]'
    else: f+=f',areverse,afade=t=in:d={min(.12,d/5) if d<3 else .8},areverse[o]'
    t='/tmp/x.wav' if not os.environ.get('TMPDIR') else os.environ['TMPDIR']+'/x.wav'
    subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-filter_complex',f,'-map','[o]',t],check=True)
    m=float(re.search(r'max_volume: (\S+)',subprocess.run(['ffmpeg','-i',t,'-af','volumedetect','-f','null','-'],capture_output=True,text=True).stderr)[1])
    subprocess.run(['ffmpeg','-v','error','-y','-i',t,'-af',f'volume={pk-m}dB,alimiter=limit=.95','-c:a','libmp3lame','-b:a','64k' if d>4 else '80k',D+k+'.mp3'],check=True)
C=json.load(open(R+'/assets-src/audio/chon.json'))
open(D+'CREDITS.md','w').write('# Âm thanh\n\nTất cả từ Freesound, giấy phép CC0 1.0 (đã kiểm từng trang).\n\n'+''.join(f"- {k}: \"{v['t']}\" của {v['u']}, https://freesound.org/s/{v['id']}/\n" for k,v in C.items() if v['cc0'] and (k in P or k=='trongtran2')))
