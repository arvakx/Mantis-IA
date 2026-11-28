"""Banner de marca/producto para segunda ronda presencial: 900 x 1200 mm.

La captura es real, sin retoques, obtenida del inventario de la aplicación
a 6400 x 3200 px. Todo el texto del banner y su QR son vectoriales.
"""
from pathlib import Path
import shutil
import sys
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'outputs/feria-tools'))
import qrcode

OUT = ROOT/'output/pdf/poster-stand'
ASSETS = OUT/'assets'
ASSETS.mkdir(parents=True, exist_ok=True)
SCREEN = ASSETS/'Mantis_Inventario_6400.png'
if (ROOT/'tmp/pdfs/mantis-inventory-6400.png').exists():
    shutil.copy2(ROOT/'tmp/pdfs/mantis-inventory-6400.png', SCREEN)
assert Image.open(SCREEN).size == (6400, 3200)

for name in ['Display', 'Body', 'Bold', 'Number']:
    pdfmetrics.registerFont(TTFont(name, str(ROOT/f'tmp/pdfs/poster-fonts/{name}.ttf')))

PDF = OUT/'Mantis_Banner_Stand_90x120cm_v3.pdf'
URL = 'https://mantis.juancalderonx.chatgpt.site/feria'
W, H = 900, 1200
NAVY, LIME, AQUA, PURPLE = '#071422', '#C7FF4A', '#4CE4DC', '#7051FF'
WHITE, INK, MUTED = '#F7FAF4', '#102537', '#D1DCE7'
c = canvas.Canvas(str(PDF), pagesize=(W*mm, H*mm), pageCompression=1)
c.setTitle('Mantis | Banner de stand | Marca y producto | 90 × 120 cm')
c.setAuthor('Gabriel Santiago Calderón Ortiz')
c.setSubject('Segunda ronda presencial. Banner en lona vinílica con cuatro ojales.')
c.scale(mm, mm)
boxes = []

def rect(x,y,w,h,color,r=0,stroke=None,line_width=1):
    c.setFillColor(HexColor(color)); c.setStrokeColor(HexColor(stroke or color))
    c.setLineWidth(line_width)
    c.roundRect(x,H-y-h,w,h,r,fill=1,stroke=bool(stroke))

def poly(points,fill=None,stroke=None,width=1):
    p = c.beginPath(); p.moveTo(points[0][0],H-points[0][1])
    for x,y in points[1:]: p.lineTo(x,H-y)
    if fill: p.close(); c.setFillColor(HexColor(fill))
    if stroke: c.setStrokeColor(HexColor(stroke)); c.setLineWidth(width)
    c.drawPath(p,fill=bool(fill),stroke=bool(stroke))

def line(x1,y1,x2,y2,color,width=1):
    c.setStrokeColor(HexColor(color)); c.setLineWidth(width)
    c.line(x1,H-y1,x2,H-y2)

def text(x,y,value,size=12,font='Body',color=WHITE,tracking=0):
    # Align to the visible capital height rather than the generous ascender.
    cap = pdfmetrics.getFont(font).face.capHeight*size/1000
    asc = pdfmetrics.getAscent(font)*size/1000
    desc = pdfmetrics.getDescent(font)*size/1000
    obj = c.beginText(); obj.setTextOrigin(x,H-y-cap)
    obj.setFont(font,size); obj.setCharSpace(tracking)
    obj.setFillColor(HexColor(color)); obj.textOut(value); c.drawText(obj)
    width = pdfmetrics.stringWidth(value,font,size)+max(0,len(value)-1)*tracking
    boxes.append((x,y+cap-asc,x+width,y+cap-desc,value))
    return width

def circle(x,y,r,color,fill=False,width=1):
    c.setStrokeColor(HexColor(color)); c.setFillColor(HexColor(color)); c.setLineWidth(width)
    c.circle(x,H-y,r,stroke=not fill,fill=fill)

def icon_gauge(x,y,color):
    c.setStrokeColor(HexColor(color)); c.setLineWidth(2); c.setLineCap(1)
    c.arc(x,H-y-30,x+30,H-y,startAng=0,extent=180)
    line(x+3,y+20,x+3,y+23,color,2)
    line(x+27,y+20,x+27,y+23,color,2)
    line(x+15,y+17,x+23,y+8,color,2)
    circle(x+15,y+17,2,color,True)

def icon_clipboard(x,y,color):
    p = c.beginPath()
    for i,(px,py) in enumerate([(x+7,y+3),(x+2,y+3),(x+2,y+29),(x+27,y+29),(x+27,y+3),(x+22,y+3)]):
        (p.moveTo if i==0 else p.lineTo)(px,H-py)
    c.setStrokeColor(HexColor(color)); c.setLineWidth(1.8); c.drawPath(p,stroke=1)
    c.roundRect(x+9,H-y-6,11,7,2,stroke=1,fill=0)
    poly([(x+8,y+17),(x+13,y+22),(x+22,y+12)],stroke=color,width=2)

def icon_history(x,y,color):
    c.setStrokeColor(HexColor(color)); c.setLineWidth(1.8)
    c.arc(x,H-y-30,x+30,H-y,startAng=140,extent=300)
    poly([(x-1,y+1),(x,y+10),(x+9,y+9)],stroke=color,width=2)
    line(x+15,y+7,x+15,y+15,color,1.8)
    line(x+15,y+15,x+21,y+19,color,1.8)

# Brand architecture: large shapes mirror the angular existing emblem.
rect(0,0,W,H,NAVY)
poly([(540,0),(900,0),(900,438),(729,320)],'#132741')
poly([(758,0),(900,0),(900,420),(831,305)],'#223671')
poly([(900,0),(900,199),(808,103)],PURPLE)
line(24,91,24,210,AQUA,3)
line(24,210,24,248,PURPLE,3)

text(55,48,'XIV FERIA DE CIENCIA, TECNOLOGÍA E INNOVACIÓN · 2026',10,'Bold',AQUA,.28)
c.drawImage(ImageReader(str(ROOT/'public/mantis-precision-arm.png')),48,H-250,178,178,mask='auto')
text(236,104,'MANTIS',143,'Display',WHITE,-2.5)
text(242,218,'GESTIÓN VISUAL DEL MANTENIMIENTO',11.5,'Bold',AQUA,.6)

# One direct proposition, large enough to establish the purpose at a glance.
poly([(0,268),(900,246),(900,379),(0,401)],LIME)
text(55,286,'El mantenimiento de tu',37,'Display',INK)
text(55,330,'laboratorio, bajo control.',48,'Display',INK)
poly([(768,280),(834,314),(795,352)],stroke='#6C9D27',width=4)
poly([(800,280),(866,314),(827,352)],stroke='#6C9D27',width=1)

# Product image is deliberately flat to preserve the real UI's readability.
# Source stays at native resolution (no upscaling): 209 ppi at final print size.
poly([(0,461),(292,391),(520,827),(0,889)],'#112B40')
poly([(900,385),(900,973),(691,869),(802,587)],'#382592')
poly([(900,487),(900,968),(847,943),(858,689)],PURPLE)
line(16,514,16,758,AQUA,2)
line(877,444,877,714,'#A997FF',1)

# Device-like display surround, with a matte border and an offset vector shadow.
rect(56,433,796,428,'#020914',12)
rect(49,420,802,433,'#71869C',10)
rect(51,422,798,429,'#E2EAF1',9)
rect(54,425,792,421,'#102537',7)
circle(71,436,2.1,AQUA,True)
circle(80,436,2.1,'#A997FF',True)
circle(89,436,2.1,LIME,True)
text(107,431,'MANTIS / INVENTARIO DE ACTIVOS',9,'Bold',MUTED,.2)
text(691,431,'DATOS SIMULADOS',8.6,'Bold',AQUA,.25)
sx,sy,sw,sh = 60,450,780,390
c.drawImage(ImageReader(str(SCREEN)),sx,H-sy-sh,sw,sh,mask='auto')
poly([(49,851),(851,851),(873,860),(27,860)],'#8E9EAF')
poly([(27,860),(873,860),(849,866),(51,866)],'#526779')
rect(398,851,104,3,'#41556A',1)

# Three large capabilities: no paragraphs or scientific sections.
features = [
    (55,'Prioriza','equipos',AQUA,icon_gauge),
    (325,'Registra','servicios','#C2B5FF',icon_clipboard),
    (595,'Consulta','el historial',LIME,icon_history),
]
for x,verb,noun,color,icon in features:
    icon(x,898,color)
    text(x+44,896,verb,28,'Display',WHITE)
    text(x+44,930,noun,20,'Body',color)

# Action strip: emphatic invitation, practical access information, authorship.
poly([(0,986),(900,967),(900,1200),(0,1200)],'#142B4D')
poly([(651,972),(900,967),(900,1200),(763,1200)],'#352182')
poly([(821,969),(900,967),(900,1200),(875,1200)],PURPLE)
text(55,1005,'PRUÉBALO AQUÍ.',43,'Display',LIME)
text(55,1053,'Hoy tú diriges el laboratorio.',20,'Display',WHITE)
text(55,1086,'Sin cuenta · Datos simulados · Requiere internet',11.2,'Body',MUTED)
text(55,1110,'mantis.juancalderonx.chatgpt.site/feria',11.7,'Bold',AQUA)
line(55,1127,640,1127,'#4A6380',.6)
text(55,1136,'Gabriel Santiago Calderón Ortiz · Ingeniería Mecánica',10.7,'Bold',WHITE)
text(55,1150,'Universidad Santo Tomás · Seccional Villavicencio',9.7,'Body',MUTED)

# QR remains black/navy on white with four quiet modules on each side.
qx,qy,qs = 708,1006,132
rect(qx-3,qy-3,qs+6,qs+6,'#FFFFFF',3)
qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,border=4)
qr.add_data(URL); qr.make(fit=True)
matrix = qr.get_matrix(); unit = qs/len(matrix)
c.setFillColor(HexColor(NAVY))
for row,values in enumerate(matrix):
    for col,dark in enumerate(values):
        if dark:
            c.rect(qx+col*unit,H-qy-(row+1)*unit,unit+.012,unit+.012,fill=1,stroke=0)
c.linkURL(URL,(qx,H-qy-qs,qx+qs,H-qy),relative=1,thickness=0)
text(723,1148,'ESCANEA EL QR',11,'Bold',WHITE,.25)

for x1,y1,x2,y2,value in boxes:
    assert 45 <= x1 and x2 <= 855,(value,x1,x2)
    assert y1 >= 40 and y2 <= 1165,(value,y1,y2)
c.showPage(); c.save()
reader = PdfReader(str(PDF))
assert len(reader.pages)==1
assert abs(float(reader.pages[0].mediabox.width)/mm-900)<.01
assert abs(float(reader.pages[0].mediabox.height)/mm-1200)<.01
content = reader.pages[0].extract_text()
for required in ['MANTIS','laboratorio, bajo control.','Prioriza','Registra','Consulta','PRUÉBALO AQUÍ.','Gabriel Santiago']:
    assert required in content,required
(OUT/'Instrucciones_imprenta_v3.txt').write_text('''MANTIS - BANNER DEL STAND, VERSIÓN 3 (MARCA Y PRODUCTO)

Archivo: Mantis_Banner_Stand_90x120cm_v3.pdf
Medida final: 90 cm de ancho x 120 cm de alto, orientación vertical.
Imprimir al 100 %, sin ajustar a un tamaño A0 ISO.
Material: banner en lona vinílica.
Acabado: cuatro ojales, uno en cada esquina, dentro de los 4 cm exteriores.
Las esquinas están reservadas para el montaje; no imprimir círculos de ojales.
Texto del banner y QR vectoriales, fuentes incrustadas.
Captura real de la aplicación, 6400 x 3200 px: 208 ppi a 78 cm de ancho.
QR de 13,2 cm con zona blanca. Escanear una prueba física antes de producción.
Una página sin marcas de corte ni sangrado añadido.
Si se necesita sangrado, extender el fondo al exterior sin escalar el diseño.
El PNG es solo una vista previa. Imprimir desde el PDF.
Comprobar el color según el perfil de la impresora y la lona elegida.

Esta pieza corresponde al stand presencial de segunda ronda.
No es el póster académico enviado con el video en la etapa anterior.
La captura muestra el inventario del prototipo con datos simulados.
''',encoding='utf-8')
print(PDF)
print('Verificado: 1 página de 900 x 1200 mm; captura de 6400 x 3200 px.')
