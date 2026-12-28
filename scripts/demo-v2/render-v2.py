"""Reproducible local render, actual CI screenshots + original editorial motion graphics."""
import os,sys,json,math,wave,subprocess,hashlib,io
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
ROOT=Path(__file__).resolve().parent
OUT=Path(os.environ.get('COTEXT_VIDEO_OUT',ROOT/'render')).resolve();OUT.mkdir(parents=True,exist_ok=True)
SHOTS=Path(os.environ['COTEXT_QA_SHOTS'])
VOICE=Path(os.environ['COTEXT_VOICE_DIR'])
W,H=1920,1080
INK='#151f2e';MID='#353e9c';LIME='#d5f577';WHITE='#f4f7f3';MUTED='#5d6b79';PANEL='#25364d'
fontdir=Path('/usr/share/fonts/truetype/artifacts/inter')
def font(n,b=True):return ImageFont.truetype(str(fontdir/('Inter_700Bold.ttf' if b else 'Inter_400Regular.ttf')),n)
def t(d,xy,s,n=38,col=INK,b=True):d.text(xy,s,font=font(n,b),fill=col)
def block(d,xy,s,w,n=34,col=INK,b=False,leading=None):
 x,y=xy; line=''
 for tok in s.split():
  q=(line+' '+tok).strip()
  if line and d.textlength(q,font=font(n,b))>w:t(d,(x,y),line,n,col,b);y+=leading or int(n*1.27);line=tok
  else:line=q
 t(d,(x,y),line,n,col,b);return y
def r(d,box,col,r=22,outline=None):d.rounded_rectangle(box,radius=r,fill=col,outline=outline,width=2)
def canvas(n,dark=False):
 im=Image.new('RGB',(W,H),INK if dark else WHITE);d=ImageDraw.Draw(im)
 # restrained frame header and progress indicator
 t(d,(76,45),'cotext.',45,WHITE if dark else INK)
 t(d,(1440,58),'CONTEXTCON   /   2026',23,LIME if dark else MID)
 for i in range(10):r(d,(77+i*48,1002,112+i*48,1010),LIME if i==n-1 else ('#546077' if dark else '#d3dadf'),3)
 t(d,(1300,993),'FICTIONAL DATA  /  VERIFIED RECORDS',19,'#b4c2d8' if dark else MUTED)
 return im,d
def shot(im,d,name,box,crop=None):
 src=Image.open(SHOTS/name).convert('RGB');src=src.crop(crop) if crop else src
 x,y,w,h=box;r(d,(x-12,y-12,x+w+12,y+h+12),'#a9b4c2' if y<200 else '#d5dce4',24)
 scale=min(w/src.width,h/src.height);src=src.resize((round(src.width*scale),round(src.height*scale)),Image.Resampling.LANCZOS);im.paste(src,(x+(w-src.width)//2,y+(h-src.height)//2))
def title(d,head,sub='',dark=False):
 t(d,(76,155),head,62,WHITE if dark else INK)
 if sub:block(d,(80,237),sub,1750,32,'#b9c6da' if dark else MUTED)
def screen(n,head,sub,name,crop=None):
 im,d=canvas(n);title(d,head,sub);shot(im,d,name,(95,320,1730,636),crop);return im
def metrics(d,x,y,value,label,accent=MID,w=550,h=230):
 r(d,(x,y,x+w,y+h),'#e6ebf2',28);t(d,(x+24,y+26),value,70,accent);block(d,(x+24,y+123),label,w-48,29,INK,True)
frames=[]
# 1: fictional hook, not claimed real client story
im,d=canvas(1,True);t(d,(74,155),'A target is not',82,WHITE);t(d,(74,251),'an achievement.',82,LIME);t(d,(80,356),'But three AI drafts can make that same mistake.',38,'#c3cde0',False)
for i,(lab,claim) in enumerate([('RESUME','Delivered $50M'),('COVER LETTER','I saved $50M'),('LINKEDIN','Achieved $50M')]):
 x=80+i*600;r(d,(x,510,x+548,851),PANEL,28,'#53627c');t(d,(x+30,548),lab,28,'#b6c5da');t(d,(x+30,617),claim,46,WHITE);r(d,(x+30,733,x+390,795),'#583642',24);t(d,(x+51,749),'UNSUPPORTED CLAIM',24,'#ffcad4')
t(d,(82,898),'ILLUSTRATIVE FICTIONAL SCENARIO',23,LIME)
frames.append(im)
# 2: application appears early
im,d=canvas(2);title(d,'Correct once. Carry it forward.','Actual Cotext correction workspace · native captured evidence')
metrics(d,80,345,'32','Real recorded decision histories',MID,520,240)
metrics(d,80,610,'27','Affected earlier records',MID,520,240)
shot(im,d,'v2-chromium-1280-overview.png',(660,315,1160,640),(225,100,1280,800));frames.append(im)
# 3 actual H01 evidence side-by-side label
im,d=canvas(3);title(d,'The source comes first.','H01 · actual native audit · reviewed guidance v1')
r(d,(80,340,720,932),'#25364d',28)
t(d,(118,376),'PROPOSED CLAIM',25,LIME);block(d,(118,443),'Achieved $2.4M in confirmed savings.',560,57,WHITE,True)
r(d,(118,740,668,817),'#68404b',20);t(d,(144,761),'UNSUPPORTED',36,'#ffe0e5')
t(d,(118,860),'Human review pending',25,'#dce3ef',False)
shot(im,d,'v2-chromium-H01-detail.png',(782,334,1042,598),(0,0,578,466))
frames.append(im)
# 4 explanatory shared context
im,d=canvas(4,True);title(d,'Shared, not blindly copied.','One reviewed correction; immutable versions and separate decision histories.',True)
nodes=[(100,'SOURCE','Exact claim + evidence'),(680,'MEKO','Approved rule + scope'),(1260,'VERIFY','Proposal, not approval')]
for x,c,sub in nodes:
 r(d,(x,370,x+510,620),'#273951',34,'#566d88');t(d,(x+30,410),c,38,LIME);block(d,(x+30,486),sub,455,31,WHITE)
 if x<1200:t(d,(x+520,460),'→',54,WHITE)
r(d,(450,695,1470,871),'#39469e',32);t(d,(490,724),'AUDIT AGENT',30,LIME);t(d,(490,785),'Durable source + verification + policy history',37,WHITE)
frames.append(im)
# 5 actual impact
im,d=canvas(5);title(d,'One correction changes.','A native read-back identifies exact prior policy references, not speculative impact.')
metrics(d,80,340,'27','Older outputs flagged',MID,565,225);metrics(d,80,606,'31','Original histories preserved',MID,565,225)
shot(im,d,'v2-chromium-1280-impact.png',(705,322,1118,622),(210,105,1280,720))
frames.append(im)
# 6 actual R01/H01 contrast
im,d=canvas(6);title(d,'Reconsider. Never overwrite.','Actual linked model decisions • same fictional workflow; newer confirmed financial evidence')
r(d,(80,320,923,955),'#e8ecf5',24);r(d,(997,320,1840,955),'#e8ecf5',24)
t(d,(108,343),'H01  /  POLICY V1',29,MID);t(d,(1025,343),'R01  /  POLICY V2',29,MID)
t(d,(110,395),'$2.4M',65,'#b34758');t(d,(1025,395),'$1.1M',65,'#407d37')
shot(im,d,'v2-chromium-H01-detail.png',(120,485,763,430),(0,0,578,330))
shot(im,d,'v2-chromium-R01-detail.png',(1037,485,763,430),(0,0,578,330))
t(d,(938,590),'→',50,MID)
frames.append(im)
# 7 actual evidence summary from private hosted smoke
im,d=canvas(7,True);title(d,'Reload. Recover. Don’t repeat.','Actual isolated protected-browser test · deterministic review, not another model inference.',True)
for i,(head,desc,trace) in enumerate([('SOURCE','Request ID retained after reload','3bf81327…'),('VERIFY','UNSUPPORTED · model skipped','1a70872f…'),('AUDIT','Recovered; one confirmed history','555c2e7b…')]):
 x=80+i*599;r(d,(x,355,x+540,790),PANEL,32,'#63728b')
 t(d,(x+30,405),f'0{i+1}   {head}',35,LIME);block(d,(x+30,495),desc,480,39,WHITE,True);t(d,(x+30,720),trace,30,'#c5d1e0',False)
t(d,(80,866),'Fresh reviewer run blocked until its audit was confirmed. No duplicate dispatch.',32,WHITE,False)
frames.append(im)
# 8 fair measured benchmark (visualization not simulated UI)
im,d=canvas(8);title(d,'Evidence, not inflated claims.','28 frozen synthetic cases • same Qwen checkpoint and strong versioned file comparison')
for i,(a,v,complete,color) in enumerate([('Meko workflow',19,27,MID),('Durable file',20,28,'#688293')]):
 y=340+i*202;t(d,(80,y),a,40,INK);r(d,(80,y+65,1370,y+111),'#dce3e8',20);r(d,(80,y+65,80+1290*v/28,y+111),color,20);t(d,(1420,y+30),f'{v}/28',61,color);t(d,(1420,y+107),f'{complete}/28 complete',25,MUTED,False)
r(d,(80,775,1838,942),'#dfeee4',22);t(d,(110,803),'0 false supported dispositions in each arm',42,'#2f6340');t(d,(112,878),'27/27 paired outcomes matched; no accuracy advantage claimed.',29,INK,False)
frames.append(im)
# 9 real audit results
im,d=canvas(9);title(d,'Every decision has a history.','Actual downloadable audit report · honest limitations visible')
r(d,(80,335,610,936),'#25364d',28);t(d,(118,378),'INSPECT',32,LIME);block(d,(118,443),'Exact source and model question',450,45,WHITE,True);t(d,(118,610),'DOWNLOAD',32,LIME);block(d,(118,675),'Linked audit and unresolved cases',450,43,WHITE,True)
shot(im,d,'v2-chromium-1280-reports.png',(670,315,1160,640),(225,100,1280,900));frames.append(im)
# 10 closer
im,d=canvas(10,True);t(d,(76,177),'Correct once.',105,WHITE);t(d,(76,302),'Carry it forward.',105,LIME);block(d,(82,470),'And when the facts change, know what needs to change too.',1480,49,WHITE)
r(d,(80,715,1130,835),LIME,24);t(d,(114,748),'cotext-judge.vercel.app/v2/',44,INK);t(d,(84,882),'github.com/Ifem1/cotext',37,'#bac8de',False);frames.append(im)
story=json.loads((ROOT/'story.json').read_text());assert len(story)==len(frames)
def run(args):subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def probe(p):return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(p)]))
def stamp(s):
 ms=round(s*1000);return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}'
timeline=[];srt=[];start=0
previous=json.loads((OUT/"timeline.json").read_text()) if (OUT/"timeline.json").exists() else []
for i,(frame,scene) in enumerate(zip(frames,story),1):
 png=OUT/f'{i:02d}.png';narr=scene['narration'];wav=OUT/f'{i:02d}.wav';buf=io.BytesIO();frame.save(buf,format='PNG');encoded=buf.getvalue()
 reuse=bool(i<=len(previous) and previous[i-1]['narration']==narr and png.exists() and png.read_bytes()==encoded and (OUT/f'{i:02d}.mp4').exists() and (OUT/f'{i:02d}-voice.wav').exists())
 png.write_bytes(encoded)
 if not reuse:subprocess.run([str(VOICE/'.venv/bin/piper'),'-m',str(VOICE/'en_US-ljspeech-medium.onnx'),'-f',str(wav),'--length-scale','0.94','--sentence-silence','0.14'],input=narr.encode(),check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 audio=OUT/f'{i:02d}-voice.wav'
 if not reuse:run(['ffmpeg','-y','-i',str(wav),'-af','atempo=1.05',str(audio)])
 spoken=probe(audio);dur=math.ceil((spoken+0.53)*30)/30;n=round(dur*30)
 vf=f"scale=3840:2160,zoompan=z='1+0.024*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1920x1080:fps=30,fade=t=in:st=0:d=0.12,fade=t=out:st={max(0,dur-.18)}:d=0.17,format=yuv420p"
 if not reuse:run(['ffmpeg','-y','-i',str(png),'-i',str(audio),'-vf',vf,'-af','apad','-t',str(dur),'-c:v','libx264','-preset','veryfast','-crf','20','-threads','4','-c:a','aac','-b:a','160k','-ar','48000','-ac','2',str(OUT/f'{i:02d}.mp4')])
 words=narr.split();k=0
 for j in range(0,len(words),10):
  chunk=words[j:j+10];a=start+spoken*k/len(words);k+=len(chunk);b=start+spoken*k/len(words);srt.append(f'{len(srt)+1}\n{stamp(a)} --> {stamp(b)}\n'+' '.join(chunk)+'\n')
 timeline.append({**scene,'start':start,'duration':dur,'spoken':spoken});start+=dur
 print(f'scene {i}: {dur:.2f}s',flush=True)
(OUT/'timeline.json').write_text(json.dumps(timeline,indent=2));(OUT/'cotext-demo-v2.srt').write_text('\n'.join(srt))
(OUT/'list.txt').write_text(''.join(f"file '{i:02d}.mp4'\n" for i in range(1,len(frames)+1)));run(['ffmpeg','-y','-f','concat','-safe','0','-i',str(OUT/'list.txt'),'-c','copy',str(OUT/'voice-cut.mp4')])
# Original light tutorial-style bed, generated locally, no source recording or copied melody.
sr=48000;N=math.ceil(start*sr);music=np.zeros(N);rng=np.random.default_rng(712);beat=60/98
chords=[(110.,138.59,164.81),(98.,123.47,146.83),(130.81,164.81,196.),(146.83,174.61,220.)]
for i in range(math.ceil(start/beat)):
 st=int(i*beat*sr);nd=min(N-st,int(sr*beat*1.4));tt=np.arange(nd)/sr
 if nd<=0:continue
 ch=chords[(i//8)%4];freq=ch[(i*2+i//4)%3]*2;env=np.exp(-tt*6)*(1-np.exp(-tt*80));music[st:st+nd]+=.017*env*(np.sin(2*np.pi*freq*tt)+.16*np.sin(4*np.pi*freq*tt))
 if i%2==0:music[st:st+nd]+=.025*np.sin(2*np.pi*ch[0]/2*tt)*np.exp(-tt*3)*(1-np.exp(-tt*70))
 else:
  n=min(nd,int(.085*sr));music[st:st+n]+=.006*rng.normal(0,1,n)*np.exp(-tt[:n]*40)
fade=min(N,int(sr*1.7));music[:fade]*=np.linspace(0,1,fade);music[-fade:]*=np.linspace(1,0,fade)
with wave.open(str(OUT/'original-bed.wav'),'wb') as w:w.setparams((1,2,sr,0,'NONE','not compressed'));w.writeframes((np.clip(music,-1,1)*32767).astype('<i2').tobytes())
final=OUT/'cotext-demo-v2.mp4';run(['ffmpeg','-y','-i',str(OUT/'voice-cut.mp4'),'-i',str(OUT/'original-bed.wav'),'-filter_complex','[0:a]loudnorm=I=-17:TP=-1.5:LRA=8[v];[1:a]volume=0.65[m];[v][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]','-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart',str(final)])
frames[0].save(OUT/'cotext-v2-thumbnail.png');(OUT/'cotext-demo-v2.sha256').write_text(hashlib.sha256(final.read_bytes()).hexdigest()+'  cotext-demo-v2.mp4\n')
print(f'RENDERED {probe(final):.3f}s',flush=True)
