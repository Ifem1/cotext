import os, json, subprocess, math, wave, hashlib
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
os.chdir(Path(__file__).parent)
OUT=Path('render');OUT.mkdir(exist_ok=True)
SC=Path('qa/screens')
W,H=1920,1080
INK='#172331'; MID='#343f9d'; LIME='#d1f277'; WHITE='#f8faf8'
fontdir=Path('/usr/share/fonts/truetype/artifacts/inter')
def font(s,b=True):return ImageFont.truetype(str(fontdir/('Inter_700Bold.ttf' if b else 'Inter_400Regular.ttf')),s)
def txt(d,xy,s,sz=38,fill=INK,b=True):d.text(xy,s,font=font(sz,b),fill=fill)
def wrap(d,s,width,sz=32,b=False):
 words=s.split();lines=[];line=''
 for word in words:
  a=(line+' '+word).strip()
  if d.textlength(a,font=font(sz,b))>width and line:lines.append(line);line=word
  else:line=a
 lines.append(line);return lines
def block(d,xy,s,width,sz=32,fill=INK,b=False,leading=None):
 x,y=xy
 for l in wrap(d,s,width,sz,b):txt(d,(x,y),l,sz,fill,b);y+=leading or int(sz*1.28)
 return y
def rounded(d,box,fill,r=28,outline=None,width=2):d.rounded_rectangle(box,radius=r,fill=fill,outline=outline,width=width)
def header(d,section,n,dark=False):
 c=WHITE if dark else INK
 txt(d,(80,48),'cotext.',45,c);txt(d,(1330,62),section.upper(),23,LIME if dark else MID);txt(d,(1760,62),f'{n:02d} / 12',22,c,False)
def footer(d,tag,dark=False):
 c='#c4d0ea' if dark else '#536478';txt(d,(80,1020),tag,22,c,False);txt(d,(1400,1020),'COTEXT  •  CONTEXTCON',22,c)
def shot(d,im,src,crop,box,caption):
 x,y,w,h=box; rounded(d,(x-10,y-10,x+w+10,y+h+10),'#e0e5eb',22); src=Image.open(SC/src).convert('RGB').crop(crop);src.thumbnail((w,h),Image.Resampling.LANCZOS)
 dx=x+(w-src.width)//2;dy=y+(h-src.height)//2;im.paste(src,(dx,dy));txt(d,(x,y+h+20),caption,23,MID,False)
def screen(n,section,title,sub,src,crop=None,caption='Actual application · historical replay'):
 im=Image.new('RGB',(W,H),WHITE);d=ImageDraw.Draw(im);header(d,section,n)
 block(d,(80,150),title,1760,55,INK,True)
 block(d,(80,225),sub,1740,29,'#536478')
 if crop is None:crop=(0,0,1280,900)
 # Large application image, no recreated controls.
 if 4 <= n <= 7:
  labels={4:('USE GUIDANCE','YES','Current citizenship','Model called'),5:('USE GUIDANCE','NO','Birthplace is not citizenship','Model called'),6:('HOLD','NO CALL','Wrong project','Model skipped'),7:('HOLD','NO CALL','Explicit exception','Model skipped')}
  status,outcome,why,call=labels[n]
  rounded(d,(80,310,760,960),'#24334e',32)
  txt(d,(120,350),'VERIFIED RESULT',24,LIME)
  txt(d,(120,418),status,52,LIME if status=='USE GUIDANCE' else '#f9d495')
  txt(d,(120,533),outcome,96,WHITE)
  block(d,(120,700),why,590,36,WHITE,True)
  block(d,(120,835),call,590,35,'#c7d4ee',False)
  shot(d,im,src,(690,395,1225,1180),(805,300,1030,660),caption)
 else:
  shot(d,im,src,crop,(120,300,1680,660),caption)
 footer(d,'Public judge workspace  /  cotext-judge.vercel.app')
 return im
scenes=[]
def add(im,narr,cap,source):scenes.append((im,narr,cap,source))
# 1: editorial problem composition
im=Image.new('RGB',(W,H),INK);d=ImageDraw.Draw(im);header(d,'The problem',1,True)
txt(d,(80,160),'One mistake.',78,WHITE);txt(d,(80,257),'Three agents.',78,LIME);txt(d,(84,361),'Three repeated corrections.',38,'#b8c9de',False)
for i in range(3):
 x=90+i*595;rounded(d,(x,490,x+530,810),'#243347',30,'#42556c')
 txt(d,(x+35,530),f'AGENT 0{i+1}',25,'#a8b9d1')
 txt(d,(x+35,597),'Birthplace',38,WHITE);txt(d,(x+35,645),'≠ citizenship',36,WHITE)
 rounded(d,(x+35,720,x+290,775),'#5a363e',25);txt(d,(x+54,732),'WRONG LABEL',23,'#f4c2c5')
footer(d,'Illustrative scenario · not customer data',True)
add(im,'Imagine three AI annotation agents making the same mistake. A reviewer corrects it once, but the next agent repeats it. Or worse, the correction leaks into a completely unrelated project.','A correction should not become a new error.','Original illustration')
# 2
im=Image.new('RGB',(W,H),MID);d=ImageDraw.Draw(im);header(d,'Introducing Cotext',2,True)
txt(d,(83,168),'Correct once.',96,WHITE);txt(d,(83,283),'Carry it forward.',96,LIME)
block(d,(90,430),'Human-reviewed guidance travels between agents without becoming blind memory.',980,45,WHITE,False)
# simple original governed flow
for x,w,l,s in [(90,500,'REVIEWER','Approve correction'),(710,500,'MEKO','Version + scope'),(1330,500,'AGENT','Use or hold')]:
 rounded(d,(x,670,x+w,870),'#252f70',22,'#7180cb');txt(d,(x+28,701),l,24,LIME);txt(d,(x+28,770),s,36,WHITE)
 if x<1300:txt(d,(x+w+20,752),'→',55,WHITE)
footer(d,'Governed memory · Meko Cloud / YugabyteDB',True)
add(im,'Cotext is a decision audit control room for annotation teams. It uses Meko to share human approved guidance, version it, check its scope, and recover the exact reasoning behind an agent’s decision.','Governed learning, not blind memory.','Original visual explanation')
# 3 actual home
add(screen(3,'Public judge workspace','Try the proof. No sign-in.','Four native recorded cases, an interactive sandbox and reproducible evidence.','judge-1280.png',(0,0,1280,890),'Actual Cotext judge workspace'), 'The public workspace opens without an account. The decision viewer shows genuine Meko records captured in our isolated test environment. The interactive sandbox is clearly marked as a local simulation.','Actual Meko evidence is separated from the local sandbox.','judge-1280.png')
# 4 evidence I1 zoom decision + source
add(screen(4,'Native case I1','The right rule reaches the right agent.','Explicit current citizenship • CIVIC / nationality • verified context','trace-I1.png',(248,300,1280,1100),'Genuine native case I1 · policy v3 → model YES'), 'Here, a fresh agent checks whether an explicit statement of citizenship matches a relation. Meko returns the current approved policy and its version. The model applies that guidance, producing yes.','Case I1: approved scope and genuine model YES.','trace-I1.png')
# 5
add(screen(5,'Native case I2','A similar phrase is not the same fact.','Birthplace-only statement • same verified rule • model says NO','trace-I2.png',(248,300,1280,1100),'Genuine native case I2 · model NO'), 'A second agent sees a birthplace instead of citizenship. The same reviewed policy tells it not to infer nationality from birthplace. The real local model answers no. No separate reviewer correction was needed.','Case I2: birthplace-only evidence correctly rejected.','trace-I2.png')
# 6 I3
add(screen(6,'Native case I3','No context leak across projects.','ARCHIVE / nationality • wrong project • model never called','trace-I3.png',(248,300,1280,1100),'Genuine native case I3 · HOLD'), 'The third case looks similar but belongs to another project. Cotext withholds the guidance before inference. Meko’s context and the decision are recorded, rather than silently passing an unrelated rule to the model.','Case I3: wrong project, HOLD.','trace-I3.png')
# 7
add(screen(7,'Native case I4','Exceptions are first-class.','Pending naturalization • explicit exception • model never called','trace-I4.png',(248,300,1280,1100),'Genuine native case I4 · HOLD'), 'The fourth case is in the right project, but pending naturalization is an explicit exception. Again the system holds. Both unsafe handoffs are stopped before a model call, and the audit is recoverable.','Case I4: explicit exception, HOLD.','trace-I4.png')
# 8 sandbox approved
add(screen(8,'Local simulation','Review, scope and approve.','Experiment with the policy controls without changing the real native records.','sandbox-approved.png',(248,320,1280,1260),'Interactive local simulation · no Meko or model call'), 'In the sandbox, a reviewer can approve guidance for a specific project and relation. Try applying the rule to another agent. The simulation demonstrates the guard without affecting historical evidence.','Local simulation: approve and check.','sandbox-approved.png')
# 9 sandbox revoke
add(screen(9,'Local simulation','Revoke without erasing history.','A revoked policy is withheld instead of being reused silently.','sandbox-revoked.png',(248,320,1280,1260),'Interactive local simulation · revoked rule'), 'Now revoke it. The sandbox immediately withholds the old rule. In our genuine native validation, all four revoked cases were withheld as expected. The stored decision evidence remains available for audit.','Revocation is enforced; history remains inspectable.','sandbox-revoked.png')
# 10 measurement montage
im=Image.new('RGB',(W,H),WHITE);d=ImageDraw.Draw(im);header(d,'Measured results',10)
txt(d,(80,155),'Evidence, not inflated claims.',64,INK)
for i,(a,b,c) in enumerate([('14/14','Native governance','0 unsafe applications'),('14/14','Checkpoint readback','Independent process'),('4/4','Native + model cases','2 calls, 2 held'),('1 trace','Concurrent duplicate','Two clients, one authorization')]):
 x=80+(i%2)*900;y=320+(i//2)*305;rounded(d,(x,y,x+850,y+260),'#e8edf6',28)
 txt(d,(x+34,y+28),a,74,MID);txt(d,(x+34,y+128),b,36,INK);txt(d,(x+34,y+187),c,27,'#536478',False)
footer(d,'Measured on authored cases · no invented adoption')
add(im,'Fourteen of fourteen native governance fixtures matched expectations, with zero unsafe applications. A separate process recovered every checkpointed decision. Two simultaneous requests with the same identifier produced one stored authorization and one native trace.','14/14 governance; 14/14 recovered; one duplicate trace.','evidence/native-governance.json, evidence/native-model-integration.json, evidence/concurrent-sdk.json')
#11 baseline
im=Image.new('RGB',(W,H),WHITE);d=ImageDraw.Draw(im);header(d,'Controlled benchmark',11)
txt(d,(80,150),'Same model. Fair comparison.',60,INK);txt(d,(84,232),'16 authored holdout cases  ·  48 actual model evaluations',32,'#536478',False)
for i,(label,num,fp,col) in enumerate([('Fixed rubric',12,3,'#8493a5'),('Version-aware file',13,0,MID),('Verified Meko guidance',13,0,'#568733')]):
 y=360+i*175;txt(d,(88,y),label,42,INK);rounded(d,(91,y+65,1370,y+105),'#dfe5e9',20);rounded(d,(91,y+65,91+1279*num/16,y+105),col,20)
 txt(d,(1430,y+18),f'{num}/16',53,col);txt(d,(1430,y+83),f'{fp} false approvals',28,'#536478',False)
footer(d,'Same Qwen 2.5 1.5B model · strong file baseline tied')
add(im,'In forty eight real model attempts, both Meko guided context and a strong versioned rules file scored thirteen out of sixteen, with zero false approvals. The advantage demonstrated here is governed handoff and recoverable trace evidence, not higher accuracy than that baseline.','Honest baseline: Meko and strong file tied.','evidence/model-holdout-results.json')
# 12
im=Image.new('RGB',(W,H),INK);d=ImageDraw.Draw(im);header(d,'Open and verify',12,True)
txt(d,(80,160),'Every correction',82,WHITE);txt(d,(80,260),'has a history.',82,LIME)
block(d,(84,405),'Inspect a real decision. Try a policy change. Reproduce the evidence with your own Meko datapack.',900,42,WHITE,False)
shot(d,im,'evidence-desktop.png',(248,130,1280,850),(1020,360,800,540),'Actual evidence ledger')
rounded(d,(80,680,915,775),LIME,24);txt(d,(113,704),'cotext-judge.vercel.app',38,INK)
txt(d,(85,820),'github.com/Ifem1/cotext',34,'#b8c9de',False)
footer(d,'Correct once. Carry it forward. Explain every decision.',True)
add(im,'The evidence ledger and public source contain the reproducible integration and test records. Cotext makes a correction reusable, reviewable, and safe to withhold. Correct once. Carry it forward. Explain every decision.','Cotext · correct once, carry it forward, explain every decision.','evidence-desktop.png')
def run(args):subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def probe(p):return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(p)]))
piper='./.venv/bin/piper';model='en_US-ljspeech-medium.onnx'
if not Path(model).exists():raise SystemExit('Licensed ljspeech voice is unavailable')
timeline=[]
for i,(im,narr,cap,src) in enumerate(scenes,1):
 im.save(OUT/f'{i:02d}.png'); wav=OUT/f'{i:02d}.wav'
 if not wav.exists():
  subprocess.run([piper,'-m',model,'-f',str(wav),'--length-scale','0.88','--sentence-silence','0.12'],input=narr.encode(),check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 fast=OUT/f'{i:02d}-fast.wav'
 run(['ffmpeg','-y','-i',str(wav),'-af','atempo=1.20',str(fast)])
 dur=probe(fast); length=math.ceil((dur+0.45)*30)/30
 timeline.append({'scene':i,'narration':narr,'caption':cap,'source':src,'audio':dur,'duration':length})
Path('timeline.json').write_text(json.dumps(timeline,indent=2))
def stamp(t):
 ms=round(t*1000);return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}'
secs=0;srt=[]
for t in timeline:
 i=t['scene']; dur=t['duration']; n=round(dur*30); wav=OUT/f'{i:02d}-fast.wav'
 # Subtle fade-through-black and slight frame-driven crop motion, with generous type-safe area.
 vf=f"scale=1920:1080,zoompan=z='1.0+0.019*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1920x1080:fps=30,fade=t=in:st=0:d=0.15,fade=t=out:st={max(0,dur-.16)}:d=0.15,format=yuv420p"
 run(['ffmpeg','-y','-i',str(OUT/f'{i:02d}.png'),'-i',str(wav),'-vf',vf,'-af','apad,volume=1.0','-t',str(dur),'-c:v','libx264','-preset','veryfast','-crf','20','-threads','3','-c:a','aac','-b:a','160k','-ar','48000','-ac','2',str(OUT/f'{i:02d}.mp4')])
 # split speech into readable synchronous chunks estimated from measured scene speech duration
 words=t['narration'].split();chunks=[words[j:j+11] for j in range(0,len(words),11)]; k=0
 for ch in chunks:
  start=secs+t['audio']*k/len(words); k+=len(ch); end=secs+t['audio']*k/len(words)
  srt.append(f'{len(srt)+1}\n{stamp(start)} --> {stamp(end)}\n'+' '.join(ch)+'\n')
 secs+=dur
 print(f'Scene {i}: {dur:.2f}s',flush=True)
Path('cotext-demo.srt').write_text('\n'.join(srt))
Path('render/list.txt').write_text(''.join(f"file '{i:02d}.mp4'\n" for i in range(1,len(timeline)+1)))
run(['ffmpeg','-y','-f','concat','-safe','0','-i','render/list.txt','-c','copy','render/voice-cut.mp4'])
# Original minimalist tutorial instrumental: gentle plucked harmonics, brush pulses and bass.
sr=48000;length=math.ceil(secs*sr);music=np.zeros(length); rng=np.random.default_rng(22);beat=60/98
chords=[(146.832,174.614,220.0),(130.813,164.814,196.0),(110.,130.813,164.814),(98.,123.471,146.832)]
for i in range(math.ceil(secs/beat)):
 st=int(i*beat*sr);ch=chords[(i//8)%4]; dur=min(length-st,int(sr*beat*1.3)); t=np.arange(dur)/sr
 if dur<1:continue
 f=ch[(i*2+i//4)%3]*2; env=np.exp(-t*6.8)*(1-np.exp(-t*80));music[st:st+dur]+=0.022*env*(np.sin(2*np.pi*f*t)+.24*np.sin(2*np.pi*2*f*t))
 if i%2==0:
  bass=ch[0]/2; music[st:st+dur]+=0.035*np.sin(2*np.pi*bass*t)*np.exp(-t*3.5)*(1-np.exp(-t*80))
 if i%2==1:
  n=min(dur,int(sr*.085));tt=np.arange(n)/sr;music[st:st+n]+=0.009*rng.normal(0,1,n)*np.exp(-tt*42)
n=min(length,int(1.7*sr));music[:n]*=np.linspace(0,1,n);music[-n:]*=np.linspace(1,0,n)
with wave.open('render/original-bed.wav','wb') as w:w.setparams((1,2,sr,0,'NONE','not compressed'));w.writeframes((np.clip(music,-1,1)*32767).astype('<i2').tobytes())
run(['ffmpeg','-y','-i','render/voice-cut.mp4','-i','render/original-bed.wav','-filter_complex','[0:a]loudnorm=I=-17:TP=-1.5:LRA=9[v];[1:a]volume=0.75[m];[v][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]','-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart','cotext-demo.mp4'])
scenes[1][0].save('cotext-thumbnail.png')
digest=hashlib.sha256(Path('cotext-demo.mp4').read_bytes()).hexdigest();Path('cotext-demo.sha256').write_text(digest+'  cotext-demo.mp4\n')
print(f'RENDERED {probe("cotext-demo.mp4"):.3f} seconds {digest}',flush=True)
