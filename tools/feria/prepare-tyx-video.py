"""Prepare Tyx assets and Spanish narration for the Mantis investor-style film."""
from pathlib import Path
import asyncio, json, shutil, sys, subprocess, wave, math
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tmp/video-tools'))
sys.path.insert(0,str(ROOT/'outputs/feria-tools'))
import edge_tts, imageio_ffmpeg
from PIL import Image
OUT=ROOT/'output/video/Mantis_Tyx_Pitch'
ASSETS=OUT/'assets'; AUDIO=OUT/'audio'
ASSETS.mkdir(parents=True,exist_ok=True); AUDIO.mkdir(exist_ok=True)
SOURCE=Path('C:/Users/gabri/.codex/generated_images/01a16fb2-736b-7293-800e-6704cf643ae5/exec-e579769b-b523-4dc6-89e9-a5ac3df8fd2d.png')
shutil.copy2(SOURCE,ASSETS/'Tyx_sprite_sheet.png')
shutil.copy2(ROOT/'public/mantis-precision-arm.png',ASSETS/'Mantis_logo.png')
shutil.copy2(ROOT/'output/pdf/poster-stand/assets/Mantis_Inventario_6400.png',ASSETS/'Inventario_real.png')
shutil.copy2(ROOT/'docs/feria/kit_acceso/QR_Mantis_Feria.png',ASSETS/'QR_Mantis_Feria.png')
for f in ['Display','Body','Bold','Number']:
    shutil.copy2(ROOT/f'tmp/pdfs/poster-fonts/{f}.ttf',ASSETS/f'{f}.ttf')
sheet=Image.open(ASSETS/'Tyx_sprite_sheet.png').convert('RGBA')
for i in range(8):
    col,row=i%4,i//4
    sheet.crop((round(col*sheet.width/4),round(row*sheet.height/2),round((col+1)*sheet.width/4),round((row+1)*sheet.height/2))).save(ASSETS/f'Tyx_{i}.png')

scenes=[
 {'id':'intro','label':'Inicio','text':'Soy Tix. Te presento Mantis: la plataforma web para el mantenimiento de laboratorios.','min_duration':6.5},
 {'id':'problem','label':'El reto','text':'Entre hojas de cálculo y carpetas, una pregunta se pierde: ¿qué máquina necesita atención primero?','min_duration':7},
 {'id':'solution','label':'Mantis','text':'Mantis conecta inventario, horas de uso, servicios e historial. Información clara para decidir y dejar trazabilidad.','min_duration':8},
 {'id':'demo','label':'La feria','text':'Hoy puedes probarlo: identifica una prioridad, registra un servicio y comprueba el siguiente mantenimiento.','min_duration':8.5},
 {'id':'evidence','label':'Evidencia','text':'En una prueba exploratoria con cinco personas, el tiempo promedio bajó cerca del cuarenta y cuatro por ciento frente a Office.','min_duration':9.5},
 {'id':'vision','label':'MVP','text':'El siguiente paso es validar un MVP en laboratorios reales: roles, órdenes de trabajo, evidencias y cierres verificados.','min_duration':9},
 {'id':'pilot','label':'Piloto','text':'Buscamos laboratorios aliados para medir el uso y el cumplimiento, y explorar un modelo por suscripción.','min_duration':8},
 {'id':'outro','label':'Futuro','text':'Mantis. Menos búsqueda, más control. Soy Tix. Y este camino apenas comienza.','min_duration':7},
]

async def main():
    voices=await edge_tts.list_voices()
    candidates=[v['ShortName'] for v in voices if v.get('Locale')=='es-CO']
    print('Voces es-CO disponibles:',candidates,flush=True)
    voice='es-CO-SalomeNeural'
    assert voice in candidates
    sem=asyncio.Semaphore(2)
    async def produce(i,s):
        async with sem:
            mp3=AUDIO/f'{i:02}_{s["id"]}.mp3'; meta=AUDIO/f'{i:02}_{s["id"]}.jsonl'
            if not mp3.exists() or not meta.exists():
                await edge_tts.Communicate(s['text'],voice,rate='+4%',pitch='+0Hz',boundary='WordBoundary').save(str(mp3),str(meta))
            wav=AUDIO/f'{i:02}_{s["id"]}.wav'
            subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-v','error','-i',str(mp3),'-ar','48000','-ac','1','-c:a','pcm_s16le',str(wav)],check=True)
            with wave.open(str(wav)) as w: duration=w.getnframes()/w.getframerate()
            s.update({'audio':wav.name,'audio_duration':duration,'duration':math.ceil(max(s['min_duration'],duration+1.5)*2)/2,'voice':voice})
            print(i,s['id'],round(duration,2),'s audio /',s['duration'],'s escena',flush=True)
    await asyncio.gather(*(produce(i,s)for i,s in enumerate(scenes)))
    offset=0
    for s in scenes:s['start']=offset;offset+=s['duration']
    (OUT/'timeline.json').write_text(json.dumps({'title':'Mantis · El camino de Tyx','fps':30,'resolution':[1920,1080],'duration':offset,'scenes':scenes},ensure_ascii=False,indent=2),encoding='utf-8')
    lines=['# Mantis · El camino de Tyx','',f'Duración: {offset:.1f} segundos. Narración sintética en español colombiano.','',
           '## Criterio del pitch','Prototipo de feria actual, evidencia exploratoria y visión futura claramente identificados. La suscripción es una hipótesis comercial por validar; no se afirman ventas, clientes ni inversión obtenida.','',
           '## Guion de voz','La mascota se escribe Tyx; en síntesis se usa “Tix” para guiar su pronunciación.','']
    for i,s in enumerate(scenes):lines.extend([f'### {i+1}. {s["label"]} · {s["start"]:.1f}-{s["start"]+s["duration"]:.1f} s',s['text'].replace('Tix','Tyx'),''])
    lines.extend(['## Bases del contenido','- docs/product/MVP_PREVENTIVO.md','- docs/feria/07_prueba_definitiva_10_participantes.md (muestra real: cinco)','- docs/feria/kit_acceso/LEEME.md','',
    '## Tyx: prompt y procedencia','Generada con la herramienta integrada image_gen; sprite sheet transparente, 4 columnas y 2 filas.','',
    'Prompt: Tyx, a premium friendly 3D praying mantis mascot for a laboratory-maintenance web platform. Triangular head, luminous cyan eyes, antennae, slender dark navy exoskeleton, lime panels, turquoise accents, restrained violet edges. Eight consistent full-body poses in a transparent 4-by-2 sheet: four walking poses, idle, presenting left, presenting right, welcoming wave. Same camera, scale and baseline; no text, grids or background.','',
    'La animación combina las poses, movimiento sobre un recorrido, gestos, respiración, transiciones tipográficas y gráficos. La música y los efectos se sintetizan para esta pieza.'])
    (OUT/'Guion_y_produccion.md').write_text('\n'.join(lines),encoding='utf-8')
    print('DURACIÓN TOTAL:',offset,flush=True)

asyncio.run(main())
