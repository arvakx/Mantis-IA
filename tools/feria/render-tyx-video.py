"""Motion-graphics film: Mantis / El camino de Tyx, 1920x1080, 30 fps.

Usage: python render-tyx-video.py --preview | --render | --audio | --check
All animations are time-driven and reproducible. No existing artwork is retouched.
"""
from pathlib import Path
import sys, json, math, wave, subprocess, bisect, functools, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'outputs/feria-tools'))
import imageio_ffmpeg
OUT=ROOT/'output/video/Mantis_Tyx_Pitch'; AS=OUT/'assets'; AU=OUT/'audio'
PRE=OUT/'preview'; PRE.mkdir(exist_ok=True)
TL=json.loads((OUT/'timeline.json').read_text(encoding='utf-8'))
SCENES=TL['scenes']; TOTAL=TL['duration']; FPS=30; W,H=1920,1080
FFMPEG=imageio_ffmpeg.get_ffmpeg_exe()
NAVY='#071422'; WHITE='#F5FAFF'; MUTED='#B9CBDC'; LIME='#C7FF4A'; AQUA='#4CE4DC'; VIOLET='#9C80FF'; RED='#FF7E97'; AMBER='#FFCE6B'
URL='mantis.juancalderonx.chatgpt.site/feria'

def rgb(h):return tuple(int(h.lstrip('#')[i:i+2],16)for i in(0,2,4))
def clamp(x):return max(0.,min(1.,x))
def ease(x):x=clamp(x);return 1-(1-x)**3
def smooth(x):x=clamp(x);return x*x*(3-2*x)
def lerp(a,b,p):return a+(b-a)*p
@functools.lru_cache(maxsize=160)
def font(name,size):return ImageFont.truetype(str(AS/f'{name}.ttf'),round(size))

def txt(im,xy,value,size=40,color=WHITE,face='Body',align='left',alpha=1):
    if alpha<=0:return
    f=font(face,size)
    d=ImageDraw.Draw(im)
    x,y=xy
    if align=='center':x-=d.textlength(value,font=f)/2
    if align=='right':x-=d.textlength(value,font=f)
    if alpha>=.999:d.text((round(x),round(y)),value,font=f,fill=color,anchor='lt')
    else:
        bb=d.textbbox((0,0),value,font=f,anchor='lt'); lay=Image.new('RGBA',(max(2,bb[2]+6),max(2,bb[3]+10)))
        ImageDraw.Draw(lay).text((0,0),value,font=f,fill=rgb(color)+(round(alpha*255),),anchor='lt')
        im.paste(lay,(round(x),round(y)),lay)

def enter(im,xy,value,size,t,delay=0,color=WHITE,face='Display',offset=34):
    p=ease((t-delay)/.65)
    txt(im,(xy[0],xy[1]+offset*(1-p)),value,size,color,face,alpha=p)

def pill(im,xy,value,color=AQUA,fill='#122C40',size=24,pad=18):
    d=ImageDraw.Draw(im);f=font('Bold',size); tw=d.textlength(value,font=f)
    x,y=xy;hh=size+pad*1.4
    d.rounded_rectangle((x,y,x+tw+pad*2,y+hh),radius=hh/2,fill=fill,outline=color,width=1)
    txt(im,(x+pad,y+pad*.65),value,size,color,'Bold')

def card(im,box,fill='#11253B',outline='#29445E',radius=22,width=2):
    ImageDraw.Draw(im).rounded_rectangle(tuple(round(v)for v in box),radius=radius,fill=fill,outline=outline,width=width)

def fit(im,size):
    target=im.copy();target.thumbnail(size,Image.Resampling.LANCZOS);return target

LOGO=Image.open(AS/'Mantis_logo.png').convert('RGBA')
LOGO_SMALL=LOGO.resize((64,64),Image.Resampling.LANCZOS)
SPRITES=[Image.open(AS/f'Tyx_{i}.png').convert('RGBA')for i in range(8)]
SHOT=Image.open(AS/'Inventario_real.png').convert('RGB').resize((1060,530),Image.Resampling.LANCZOS)
QR=Image.open(AS/'QR_Mantis_Feria.png').convert('RGB').resize((254,254),Image.Resampling.NEAREST)

@functools.lru_cache(maxsize=128)
def scaled_sprite(pose,size,flip=False):
    image=SPRITES[pose].resize((size,size),Image.Resampling.LANCZOS)
    return image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)if flip else image

def mascot(im,x,feet,size,pose=4,t=0,walk=False,flip=False):
    if walk:
        phase=t*6.5; current=int(phase)%4; nxt=(current+1)%4
        p=smooth((phase%1-.55)/.45)
        sprite=scaled_sprite(current,size,flip)
        if p>0:sprite=Image.blend(sprite,scaled_sprite(nxt,size,flip),p)
        bob=math.sin(phase*math.pi)*3
    else:
        sprite=scaled_sprite(pose,size,flip);bob=math.sin(t*2.6)*3
    # A separate stage shadow anchors the character; source pixels remain intact.
    d=ImageDraw.Draw(im)
    d.ellipse((x+size*.18,feet-8,x+size*.83,feet+10),fill='#132D3B')
    im.paste(sprite,(round(x),round(feet-size+bob)),sprite)

@functools.lru_cache(maxsize=8)
def backdrop(i):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    base=np.zeros((H,W,3),dtype=np.float32);base[:]=rgb(NAVY)
    for cx,cy,rad,col,amp in [(1490,380,500,(74,34,133),.67),(1480,760,650,(12,90,95),.36),(250,880,600,(12,44,95),.26)]:
        glow=np.exp(-(((xx-cx)/rad)**2+((yy-cy)/rad)**2)*1.5)*amp
        base+=glow[:,:,None]*np.array(col,dtype=np.float32)
    im=Image.fromarray(np.uint8(np.clip(base,0,255)))
    d=ImageDraw.Draw(im)
    for x in range(0,W,96):d.line((x,0,x,H),fill='#102334',width=1)
    for y in range(0,H,96):d.line((0,y,W,y),fill='#102334',width=1)
    d.polygon([(1500,0),(1920,0),(1920,590)],fill='#182345')
    d.polygon([(1770,0),(1920,0),(1920,210)],fill='#30246A')
    return im

def background(i,t):
    im=backdrop(i).copy();d=ImageDraw.Draw(im)
    for k in range(22):
        x=(k*197.3+t*(9+(k%4)*4))%W;y=(k*137.1+math.sin(t*.4+k)*28)%850
        r=1 if k%3 else 2;d.ellipse((x-r,y-r,x+r,y+r),fill='#426179')
    return im

def header(im,i):
    im.paste(LOGO_SMALL,(64,42),LOGO_SMALL)
    txt(im,(137,52),'MANTIS',31,WHITE,'Display')
    txt(im,(137,86),'EL CAMINO DE TYX',15,AQUA,'Bold')
    tag='PROTOTIPO DE FERIA'if i<=4 else 'VISIÓN DEL MVP'if i<=6 else 'EL SIGUIENTE PASO'
    pill(im,(1460,52),tag,color=AQUA if i<=4 else VIOLET,size=22)

def route(im,i,t):
    if i in(0,7):return
    d=ImageDraw.Draw(im);xs=[160+k*(1600/7)for k in range(8)];y=919
    d.line((xs[0],y,xs[-1],y),fill='#29465E',width=3)
    prev=max(0,i-1);phase=ease(t/1.35);pos=lerp(xs[prev],xs[i],phase)
    d.line((xs[0],y,pos,y),fill=AQUA,width=4)
    for k,x in enumerate(xs):
        color=LIME if k==i else AQUA if k<i else '#3D526A'
        d.ellipse((x-8,y-8,x+8,y+8),fill=color)
        txt(im,(x,945),SCENES[k]['label'],20,color if k<=i else '#8B9CAF','Bold',align='center')
    walking=t<1.45 or t>SCENES[i]['duration']-1.1
    pose=5 if i in(1,4)else 6
    mascot(im,pos-81,925,170,pose=pose,t=t,walk=walking,flip=True if walking else False)

def scene_intro(im,t,dur):
    d=ImageDraw.Draw(im)
    for r,shift in [(235,0),(270,40),(302,100)]:
        d.arc((1500-r,470-r,1500+r,470+r),start=(t*24+shift)%360,end=(t*24+shift)%360+235,fill=AQUA if r==270 else '#3F4186',width=2)
    enter(im,(120,198),'SOY TYX.',29,t,color=AQUA,face='Bold')
    enter(im,(111,278),'MANTIS',158,t,.3,face='Display')
    enter(im,(120,475),'Plataforma web para el',46,t,.7)
    enter(im,(120,534),'mantenimiento de laboratorios.',46,t,1.0)
    enter(im,(120,640),'Menos búsqueda. Más control.',34,t,1.5,color=LIME)
    x=lerp(1540,1200,ease(t/1.2))
    mascot(im,x,850,635,pose=7 if t<2.9 else 5 if t<5.6 else 4,t=t)
    pill(im,(120,757),'PROTOTIPO ACTUAL + VISIÓN DE PRODUCTO',AQUA,size=22)
    txt(im,(120,924),'Una historia guiada por Tyx, la mantis de Mantis.',26,MUTED)

def scene_problem(im,t,dur):
    enter(im,(120,176),'Información dispersa.',73,t)
    enter(im,(120,269),'Decisiones lentas.',73,t,.22,color=AMBER)
    d=ImageDraw.Draw(im)
    names=['Inventario','Servicios','Evidencias'];colors=[AQUA,VIOLET,AMBER]
    for k in range(3):
        p=ease((t-.5-k*.2)/.7);x=150+k*590;y=407+math.sin(t*1.3+k)*8+(1-p)*50
        card(im,(x,y,x+440,y+220),outline=colors[k])
        d.rectangle((x+30,y+28,x+89,y+84),outline=colors[k],width=3)
        for q in range(3):d.line((x+40,y+42+q*13,x+78,y+42+q*13),fill=colors[k],width=2)
        txt(im,(x+113,y+38),names[k],38,WHITE,'Display')
        for q in range(3):d.rounded_rectangle((x+30,y+117+q*25,x+380-q*53,y+126+q*25),radius=4,fill='#35516B')
        if k<2:
            for seg in range(4):
                a=x+456+seg*29;d.line((a,y+100,a+15,y+100),fill=RED,width=3)
    enter(im,(120,705),'¿Qué máquina atendemos primero?',45,t,1.4,color=WHITE)

def scene_solution(im,t,dur):
    enter(im,(110,186),'Cada máquina.',66,t)
    enter(im,(110,266),'Una sola historia.',66,t,.2,color=LIME)
    items=['Inventario','Horas de uso','Servicios + historial']
    d=ImageDraw.Draw(im)
    for k,item in enumerate(items):
        p=ease((t-.6-k*.3)/.6);y=421+k*81
        d.ellipse((110,y+8,124,y+22),fill=AQUA if k<2 else VIOLET)
        txt(im,(146+(1-p)*28,y),item,34,WHITE,'Bold',alpha=p)
    p=ease((t-.4)/.9);sx=round(760+(1-p)*140);sy=211
    card(im,(sx-10,sy-10,sx+1070,sy+540),fill='#06111E',outline=AQUA,radius=18)
    im.paste(SHOT,(sx,sy))
    pill(im,(sx+14,sy+552),'VISTA REAL DEL PROTOTIPO · DATOS SIMULADOS',AQUA,size=20)
    for k in range(3):
        phase=((t*.28+k/3)%1);x=lerp(520,748,phase);y=lerp(462+k*42,475,phase)
        d.ellipse((x-3,y-3,x+3,y+3),fill=AQUA)

def scene_demo(im,t,dur):
    enter(im,(120,166),'LA MISIÓN DE LA FERIA',26,t,color=AQUA,face='Bold')
    enter(im,(120,220),'Encuentra. Registra. Comprueba.',65,t,.2)
    active=min(2,int(max(0,t-.7)/2.4))
    d=ImageDraw.Draw(im)
    for k,x in enumerate([120,700,1280]):
        color=[RED,AQUA,LIME][k];p=ease((t-.7-k*.25)/.7)
        y=338+(1-p)*50;card(im,(x,y,x+520,y+355),outline=color if k<=active else '#344C63',width=3)
        txt(im,(x+28,y+24),['01 / PRIORIDAD','02 / REGISTRO','03 / RESULTADO'][k],24,color,'Bold')
        txt(im,(x+28,y+88),['Compresor · COMP-01','Servicio registrado','Próximo servicio'][k],32,WHITE,'Display')
        values=['47 h','2.500 h','3.000 h'];txt(im,(x+26,y+162),values[k],87,color if k<=active else MUTED,'Number')
        txt(im,(x+28,y+277),['de retraso','Intervención de ejemplo','453 h disponibles'][k],29,WHITE,'Body')
        if k<2:
            d.line((x+534,y+177,x+565,y+177),fill=AQUA if k<active else '#577087',width=3)
            d.polygon([(x+558,y+170),(x+567,y+177),(x+558,y+184)],fill=AQUA if k<active else '#577087')
    txt(im,(120,742),'Demostración con datos simulados. El horómetro sigue en 2.547 h.',26,MUTED)

def scene_evidence(im,t,dur):
    enter(im,(120,178),'Una señal para seguir.',72,t)
    p=ease((t-.5)/2.1);number=f'{43.89*p:.2f}'.replace('.',',')+' %'
    txt(im,(110,311),number,152,LIME,'Number')
    enter(im,(120,511),'menos tiempo promedio',45,t,.45)
    txt(im,(120,584),'en las tres tareas evaluadas',30,MUTED)
    txt(im,(120,652),'5 participantes · 4 de 5 más rápidos',30,AQUA,'Bold')
    d=ImageDraw.Draw(im)
    for k,(label,val,color,y)in enumerate([('Office',268.32,'#6989A5',326),('Mantis',150.55,AQUA,510)]):
        txt(im,(1080,y),label,34,WHITE,'Bold')
        frac=ease((t-.6-k*.3)/1.6);bw=650*val/300*frac
        d.rounded_rectangle((1080,y+60,1080+max(1,bw),y+130),radius=7,fill=color)
        if frac>.5:txt(im,(1100,y+77),f'{val:.2f}'.replace('.',',')+' s',38,NAVY if k else WHITE,'Bold',alpha=frac)
    txt(im,(1080,680),'Tiempo total promedio',25,MUTED)
    pill(im,(120,740),'EXPLORATORIO · DATOS SIMULADOS · ORDEN OFFICE → MANTIS',AMBER,fill='#29263B',size=24)

def icon(im,kind,cx,cy,color):
    d=ImageDraw.Draw(im);w=4
    if kind=='people':
        d.ellipse((cx-24,cy-30,cx-1,cy-7),outline=color,width=w)
        d.ellipse((cx+10,cy-22,cx+32,cy),outline=color,width=w)
        d.arc((cx-40,cy-1,cx+13,cy+43),180,360,fill=color,width=w)
        d.arc((cx+1,cy+10,cx+43,cy+44),180,360,fill=color,width=w)
    elif kind=='order':
        d.rounded_rectangle((cx-28,cy-33,cx+28,cy+34),radius=5,outline=color,width=w)
        d.line((cx-15,cy-12,cx+15,cy-12),fill=color,width=w);d.line((cx-15,cy+3,cx+15,cy+3),fill=color,width=w);d.line((cx-15,cy+18,cx+5,cy+18),fill=color,width=w)
    elif kind=='evidence':
        d.line([(cx-36,cy+30),(cx-36,cy-23),(cx-9,cy-23),(cx+1,cy-11),(cx+36,cy-11),(cx+36,cy+30),(cx-36,cy+30)],fill=color,width=w)
        d.line([(cx-12,cy+9),(cx-2,cy+19),(cx+19,cy-2)],fill=color,width=w)
    else:d.line([(cx-30,cy),(cx-7,cy+23),(cx+34,cy-25)],fill=color,width=6)

def scene_vision(im,t,dur):
    enter(im,(120,162),'DEL PROTOTIPO AL MVP',28,t,color=VIOLET,face='Bold')
    enter(im,(120,218),'El siguiente paso: laboratorios reales.',57,t,.2)
    pill(im,(120,312),'VISIÓN A VALIDAR EN CAMPO',VIOLET,size=23)
    d=ImageDraw.Draw(im);nodes=[(270,510),(720,600),(1170,510),(1620,600)]
    d.line(nodes,fill='#36526C',width=4)
    p=clamp((t-.7)/5.7)*3
    for k in range(3):
        a,b=nodes[k],nodes[k+1];f=clamp(p-k)
        if f>0:d.line([a,(lerp(a[0],b[0],f),lerp(a[1],b[1],f))],fill=AQUA,width=6)
    titles=[('Usuarios','y roles'),('Órdenes','de trabajo'),('Evidencias','por servicio'),('Cierres','validados')]
    for k,(x,y)in enumerate(nodes):
        on=p+.3>=k;color=LIME if on else '#7A8DA7'
        d.ellipse((x-66,y-66,x+66,y+66),fill='#102A40',outline=color,width=3)
        icon(im,['people','order','evidence','check'][k],x,y,color)
        for j,line in enumerate(titles[k]):txt(im,(x,y+88+j*39),line,32,WHITE,'Bold',align='center')

def scene_pilot(im,t,dur):
    enter(im,(120,184),'Buscamos',77,t)
    enter(im,(120,277),'laboratorios',77,t,.15,color=LIME)
    enter(im,(120,370),'aliados.',77,t,.3)
    pill(im,(120,540),'PRÓXIMO HITO: PILOTO REAL',AQUA,size=26)
    txt(im,(120,623),'Construyamos el siguiente paso.',33,WHITE,'Display')
    items=[('Piloto real','Validar el flujo con responsables y técnicos.'),('Uso y cumplimiento','Medir adopción y trazabilidad.'),('Modelo a validar','Explorar una suscripción por laboratorio.')]
    for k,(title,desc)in enumerate(items):
        p=ease((t-.4-k*.3)/.7);x=940+(1-p)*100;y=207+k*181
        card(im,(x,y,x+845,y+146),outline=[AQUA,LIME,VIOLET][k])
        txt(im,(x+25,y+21),f'0{k+1}',38,[AQUA,LIME,VIOLET][k],'Number')
        txt(im,(x+108,y+23),title,38,WHITE,'Display')
        txt(im,(x+108,y+87),desc,26,MUTED)

def scene_outro(im,t,dur):
    d=ImageDraw.Draw(im)
    logo=LOGO.resize((155,155),Image.Resampling.LANCZOS);im.paste(logo,(105,183),logo)
    enter(im,(283,205),'MANTIS',132,t,.1)
    enter(im,(120,407),'Menos búsqueda.',69,t,.3)
    enter(im,(120,499),'Más control.',84,t,.6,color=LIME)
    enter(im,(120,646),'El camino de Tyx apenas comienza.',34,t,1.1)
    txt(im,(120,727),URL,27,AQUA,'Bold')
    mascot(im,1070,828,525,pose=7 if t>5.5 else 6,t=t)
    card(im,(1543,425,1836,745),fill=WHITE,outline=AQUA,radius=18)
    im.paste(QR,(1563,445))
    txt(im,(1690,712),'PRUEBA LA DEMO',21,INK if 'INK'in globals()else NAVY,'Bold',align='center')
    txt(im,(120,917),'Gabriel Santiago Calderón Ortiz · Ingeniería Mecánica',25,WHITE,'Bold')
    txt(im,(120,954),'Universidad Santo Tomás · Seccional Villavicencio',23,MUTED)

RENDERERS=[scene_intro,scene_problem,scene_solution,scene_demo,scene_evidence,scene_vision,scene_pilot,scene_outro]

# Word-aligned captions, grouped into short readable phrases.
CAPTIONS=[]
for i,s in enumerate(SCENES):
    records=[json.loads(x)for x in(AU/f'{i:02}_{s["id"]}.jsonl').read_text(encoding='utf-8').splitlines()]
    words=[x for x in records if x['type']=='WordBoundary']
    group=[]
    def flush():
        if not group:return
        start=s['start']+.55+group[0]['offset']/1e7
        end=s['start']+.55+(group[-1]['offset']+group[-1]['duration'])/1e7
        CAPTIONS.append((start,end+.14,' '.join(x['text']for x in group).replace('Tix','Tyx')))
        group.clear()
    for word in words:
        group.append(word)
        joined=' '.join(x['text']for x in group)
        if len(joined)>73 or len(group)>=11 or (len(group)>=5 and str(word['text']).endswith(('.', '?', ':'))):flush()
    flush()
CAPTIONS.sort()

def caption(im,t):
    active=next((v for v in CAPTIONS if v[0]<=t<=v[1]),None)
    if not active:return
    value=active[2];d=ImageDraw.Draw(im);f=font('Body',29);width=d.textlength(value,font=f)
    y=1010
    d.rounded_rectangle(((W-width)/2-22,y-11,(W+width)/2+22,y+43),radius=12,fill='#020B15')
    txt(im,(W/2,y),value,29,WHITE,'Body',align='center')

def frame(t):
    i=min(len(SCENES)-1,bisect.bisect_right([s['start']for s in SCENES],t)-1)
    s=SCENES[i];local=t-s['start']
    im=background(i,t);header(im,i);RENDERERS[i](im,local,s['duration']);route(im,i,local)
    # Short luminous cut ties every chapter to the same moving path.
    if i>0 and local<.48:
        p=local/.48;overlay=Image.new('RGB',(W,H),NAVY);im=Image.blend(overlay,im,ease(p))
        dx=int(p*(W+300)-300);ImageDraw.Draw(im).polygon([(dx,0),(dx+18,0),(dx+318,H),(dx+300,H)],fill=AQUA)
    caption(im,t)
    return im

def srt_time(t):
    ms=round(t*1000);h=ms//3600000;ms%=3600000;m=ms//60000;ms%=60000
    return f'{h:02}:{m:02}:{ms//1000:02},{ms%1000:03}'

def write_captions():
    content='\n\n'.join(f'{i+1}\n{srt_time(a)} --> {srt_time(b)}\n{v}'for i,(a,b,v)in enumerate(CAPTIONS))+'\n'
    (OUT/'Mantis_Tyx_subtitulos.srt').write_text(content,encoding='utf-8')

def audio():
    rate=48000;n=round(TOTAL*rate);voice=np.zeros(n,dtype=np.float32)
    for s in SCENES:
        with wave.open(str(AU/s['audio']))as w:samples=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(np.float32)/32768
        start=round((s['start']+.55)*rate);end=min(n,start+len(samples));voice[start:end]+=samples[:end-start]*1.25
    music=np.zeros(n,dtype=np.float32)
    # Original D-minor ambient/electronic cue, synthesized for this project.
    chords=[[146.83,174.61,220.,261.63],[116.54,146.83,174.61,220.],[98.,146.83,174.61,220.],[110.,164.81,220.,261.63]]
    for block,start in enumerate(np.arange(0,TOTAL,8)):
        length=min(8.6,TOTAL-start);tt=np.arange(round(length*rate))/rate
        env=np.minimum(1,tt/1.1)*np.minimum(1,np.maximum(0,(length-tt)/1.3))
        pad=np.zeros(len(tt))
        for k,f in enumerate(chords[block%4]):pad+=np.sin(2*np.pi*f*tt+.8*np.sin(2*np.pi*.13*tt+k))*.006
        a=round(start*rate);music[a:a+len(tt)]+=pad*env
    bpm=108;beat=60/bpm;notes=[293.66,440.,349.23,523.25,440.,349.23,293.66,391.995]
    rng=np.random.default_rng(19)
    for k,start in enumerate(np.arange(.1,TOTAL,beat)):
        length=min(.65,TOTAL-start);tt=np.arange(round(length*rate))/rate
        env=(1-np.exp(-tt*160))*np.exp(-tt*7)
        f=notes[k%len(notes)];sig=(np.sin(2*np.pi*f*tt)+.2*np.sin(2*np.pi*f*2*tt))*.022*env
        if k%2==0:sig+=np.sin(2*np.pi*(52*tt+18*(1-np.exp(-tt*20))/20))*.052*np.exp(-tt*25)
        if k%4==2:sig+=rng.normal(0,1,len(tt))*.012*np.exp(-tt*55)
        a=round(start*rate);music[a:a+len(tt)]+=sig
    for s in SCENES[1:]:
        a=round((s['start']-.15)*rate);length=min(.65,TOTAL-s['start']);tt=np.arange(round(length*rate))/rate
        sweep=np.sin(2*np.pi*(250*tt+450*tt**2))*np.sin(np.pi*tt/max(length,.001))**2*.026
        music[a:a+len(tt)]+=sweep
    duck=np.ones(n,dtype=np.float32)
    for s in SCENES:
        a=round((s['start']+.4)*rate);b=min(n,round((s['start']+.75+s['audio_duration'])*rate));duck[a:b]=.40
    music*=duck
    fade=np.minimum(1,np.arange(n)/(rate*1.5))*np.minimum(1,(n-np.arange(n))/(rate*2))
    music*=fade
    mix=voice+music
    peak=float(np.max(np.abs(mix)))
    if peak>.95:mix*=.95/peak
    with wave.open(str(AU/'mix_original.wav'),'wb')as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(np.int16(np.clip(mix,-1,1)*32767).tobytes())
    subprocess.run([FFMPEG,'-y','-v','error','-i',str(AU/'mix_original.wav'),'-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','48000','-ac','2',str(AU/'mezcla_final.wav')],check=True)
    print('Audio: voz, música original, efectos y normalización completados.',flush=True)

def preview():
    thumbs=[]
    for i,s in enumerate(SCENES):
        t=s['start']+min(s['duration']*.55,5.5)
        im=frame(t);im.save(PRE/f'{i+1:02}_{s["id"]}.jpg',quality=93)
        thumb=im.resize((640,360),Image.Resampling.LANCZOS);thumbs.append(thumb)
    sheet=Image.new('RGB',(1280,4*390),NAVY);d=ImageDraw.Draw(sheet)
    for i,im in enumerate(thumbs):
        x=(i%2)*640;y=(i//2)*390;sheet.paste(im,(x,y));d.text((x+12,y+365),f'{i+1:02} · {SCENES[i]["label"]}',font=font('Body',17),fill=WHITE)
    sheet.save(PRE/'Storyboard_Tyx.jpg',quality=92)
    poster=frame(3.5);poster.save(OUT/'Mantis_Tyx_Portada.jpg',quality=95)
    write_captions();print(PRE/'Storyboard_Tyx.jpg',flush=True)

def render():
    if not(AU/'mezcla_final.wav').exists():audio()
    write_captions()
    target=OUT/'Mantis_El_Camino_De_Tyx_1080p.mp4'
    cmd=[FFMPEG,'-y','-hide_banner','-loglevel','warning','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
         '-i',str(AU/'mezcla_final.wav'),'-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-threads','4','-c:a','aac','-b:a','192k','-movflags','+faststart','-t',str(TOTAL),
         '-metadata','title=Mantis - El camino de Tyx','-metadata','artist=Gabriel Santiago Calderón Ortiz',str(target)]
    with open(OUT/'render.log','w',encoding='utf-8')as log:
        p=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=log)
        try:
            for k in range(round(TOTAL*FPS)):
                p.stdin.write(frame(k/FPS).tobytes())
                if k%150==0:print(f'Render {k/FPS:5.1f} / {TOTAL:.1f} s ({k/(TOTAL*FPS):.0%})',flush=True)
        finally:p.stdin.close()
        code=p.wait()
        if code:raise RuntimeError((OUT/'render.log').read_text())
    print('VIDEO FINAL:',target,flush=True)

def check():
    target=OUT/'Mantis_El_Camino_De_Tyx_1080p.mp4'
    subprocess.run([FFMPEG,'-v','error','-i',str(target),'-f','null','-'],check=True)
    g=imageio_ffmpeg.read_frames(str(target));metadata=next(g);g.close()
    assert metadata['size']==(W,H)
    assert abs(metadata['duration']-TOTAL)<.15
    # Read the QR from a decoded video frame, not just the source PNG.
    last=PRE/'QR_video_final.png'
    subprocess.run([FFMPEG,'-y','-v','error','-ss',str(TOTAL-3),'-i',str(target),'-frames:v','1',str(last)],check=True)
    import zxingcpp
    codes=zxingcpp.read_barcodes(Image.open(last))
    assert any(x.text=='https://'+URL for x in codes),codes
    print('VERIFICADO: decodificación completa, 1080p, duración exacta y QR legible en el MP4.',flush=True)

if __name__=='__main__':
    mode=sys.argv[1]if len(sys.argv)>1 else '--preview'
    {'--preview':preview,'--render':render,'--audio':audio,'--check':check}[mode]()
