"""Banner de presentación de Mantis, con mensaje claro y gráficos vectoriales.
No contiene capturas reducidas: las máquinas son ilustraciones conceptuales.
"""
from pathlib import Path
import sys
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'outputs/feria-tools'))
import qrcode
OUT = ROOT/'output/pdf/poster-stand'
OUT.mkdir(parents=True,exist_ok=True)
PDF = OUT/'Mantis_Banner_Identidad_90x120cm_v4.pdf'
URL = 'https://mantis.juancalderonx.chatgpt.site/feria'
for name in ['Display','Body','Bold']:
    pdfmetrics.registerFont(TTFont(name,str(ROOT/f'tmp/pdfs/poster-fonts/{name}.ttf')))

W,H = 900,1200
NAVY,LIME,AQUA,PURPLE = '#071422','#C7FF4A','#4CE4DC','#7051FF'
WHITE,INK,MUTED = '#F7FAF4','#102537','#C9D6E1'
c = canvas.Canvas(str(PDF),pagesize=(W*mm,H*mm),pageCompression=1)
c.setTitle('Mantis | Identidad y presentación del proyecto | Banner 90 × 120 cm')
c.setAuthor('Gabriel Santiago Calderón Ortiz')
c.setSubject('Banner para el stand presencial. Máquinas ilustradas y contenido vectorial.')
c.scale(mm,mm)
bounds=[]

def rect(x,y,w,h,color,r=0,stroke=None,lw=1):
    c.setFillColor(HexColor(color)); c.setStrokeColor(HexColor(stroke or color)); c.setLineWidth(lw)
    c.roundRect(x,H-y-h,w,h,r,fill=1,stroke=bool(stroke))

def poly(points,fill=None,stroke=None,lw=1):
    p=c.beginPath();p.moveTo(points[0][0],H-points[0][1])
    for x,y in points[1:]:p.lineTo(x,H-y)
    if fill:p.close();c.setFillColor(HexColor(fill))
    if stroke:c.setStrokeColor(HexColor(stroke));c.setLineWidth(lw)
    c.drawPath(p,fill=bool(fill),stroke=bool(stroke))

def line(x,y,x2,y2,color,lw=1):
    c.setStrokeColor(HexColor(color));c.setLineWidth(lw);c.setLineCap(1)
    c.line(x,H-y,x2,H-y2)

def ellipse(x,y,w,h,color,stroke=None,lw=1):
    c.setFillColor(HexColor(color));c.setStrokeColor(HexColor(stroke or color));c.setLineWidth(lw)
    c.ellipse(x,H-y-h,x+w,H-y,fill=1,stroke=bool(stroke))

def text(x,y,value,size=12,font='Body',color=WHITE,tracking=0):
    cap=pdfmetrics.getFont(font).face.capHeight*size/1000
    asc=pdfmetrics.getAscent(font)*size/1000;desc=pdfmetrics.getDescent(font)*size/1000
    obj=c.beginText();obj.setTextOrigin(x,H-y-cap);obj.setFont(font,size)
    obj.setFillColor(HexColor(color));obj.setCharSpace(tracking);obj.textOut(value);c.drawText(obj)
    width=pdfmetrics.stringWidth(value,font,size)+max(0,len(value)-1)*tracking
    bounds.append((x,y+cap-asc,x+width,y+cap-desc,value))
    return width

def center(x,y,value,size=12,font='Body',color=INK):
    width=pdfmetrics.stringWidth(value,font,size)
    return text(x-width/2,y,value,size,font,color)

# Brand field: same original palette and angular language, now with less copy.
rect(0,0,W,H,NAVY)
poly([(519,0),(900,0),(900,455),(705,376)],'#132741')
poly([(760,0),(900,0),(900,455),(825,373)],'#263776')
poly([(900,0),(900,234),(798,129)],PURPLE)
line(24,96,24,217,AQUA,3)
line(24,217,24,266,PURPLE,3)
text(55,49,'XIV FERIA DE CIENCIA, TECNOLOGÍA E INNOVACIÓN · 2026',10,'Bold',AQUA,.25)
c.drawImage(ImageReader(str(ROOT/'public/mantis-precision-arm.png')),48,H-250,178,178,mask='auto')
text(236,104,'MANTIS',143,'Display',WHITE,-2.5)
text(242,219,'GESTIÓN DEL MANTENIMIENTO PREVENTIVO',10.6,'Bold',AQUA,.5)
text(55,284,'El mantenimiento de tus máquinas,',36,'Display',WHITE)
text(55,334,'en un solo lugar.',57,'Display',LIME)
text(55,406,'Una plataforma para laboratorios universitarios.',18,'Body',WHITE)

# Product concept at a glance. No small interface controls, tables or data fields.
poly([(0,464),(900,444),(900,839),(0,859)],'#EAF2F2')
text(55,487,'Identifica qué atender primero.',31,'Display',INK)

# Simplified industrial illustrations, not photographs of the actual lab assets.
def pump(x,y):
    ellipse(x+5,y+110,174,15,'#D8E5E8')
    poly([(x+9,y+99),(x+163,y+99),(x+178,y+111),(x+23,y+111)],'#526C86')
    rect(x+23,y+109,143,6,'#2B4262',2)
    rect(x+81,y+52,68,45,'#143D62',8)
    ellipse(x+138,y+52,23,45,'#245C7D')
    ellipse(x+143,y+59,13,31,'#0C2845')
    for dx in range(89,136,9):line(x+dx,y+59,x+dx,y+89,'#4A9EA8',2)
    rect(x+101,y+39,28,15,'#255B7B',3)
    rect(x+73,y+71,15,16,'#6D8B9E',2)
    ellipse(x+20,y+51,62,54,'#2A9CA4')
    ellipse(x+21,y+60,43,42,'#72E8DC')
    ellipse(x+31,y+69,24,23,'#0C4D66')
    rect(x+42,y+29,21,30,'#26A0A9',3)
    rect(x+35,y+24,34,8,'#164563',2)
    rect(x+5,y+76,21,15,'#3BBFC0',2)
    rect(x,y+72,8,23,'#164563',2)
    line(x+43,y+59,x+64,y+54,'#9CF7E8',2)

def drill(x,y):
    ellipse(x+14,y+112,158,14,'#D8E5E8')
    poly([(x+37,y+101),(x+128,y+101),(x+155,y+115),(x+18,y+115)],'#25415E')
    rect(x+79,y+22,13,84,'#62859C',4)
    rect(x+80,y+26,4,77,'#C4E0E5',1)
    poly([(x+44,y+8),(x+111,y+8),(x+125,y+17),(x+57,y+17)],'#7B92DF')
    rect(x+44,y+17,81,27,'#375A99',6)
    rect(x+44,y+17,25,27,'#6F8AE4',5)
    rect(x+55,y+44,10,13,'#33445C',2)
    poly([(x+55,y+57),(x+65,y+57),(x+61,y+63),(x+58,y+63)],'#8FA9B5')
    line(x+60,y+63,x+60,y+81,'#1B344E',2)
    poly([(x+36,y+82),(x+103,y+82),(x+117,y+89),(x+28,y+89)],'#658597')
    rect(x+28,y+89,89,5,'#2F4766',1)
    line(x+111,y+27,x+140,y+44,'#304E6A',2)
    line(x+111,y+27,x+138,y+12,'#304E6A',2)
    ellipse(x+136,y+40,9,9,'#6B53D5')
    ellipse(x+135,y+7,9,9,'#6B53D5')
    ellipse(x+105,y+21,12,12,'#9EADF4')
    rect(x+49,y+21,11,6,'#BDF2EC',1)

def compressor(x,y):
    ellipse(x+8,y+112,166,15,'#D8E5E8')
    poly([(x+28,y+14),(x+127,y+14),(x+155,y+30),(x+55,y+30)],'#638D9B')
    poly([(x+127,y+14),(x+155,y+30),(x+155,y+108),(x+127,y+92)],'#14344F')
    rect(x+28,y+30,100,79,'#25647D',3)
    rect(x+35,y+36,36,67,'#1D4E6B',2)
    rect(x+77,y+36,42,24,'#0B253D',3)
    rect(x+82,y+41,23,11,'#69D5CB',1)
    ellipse(x+109,y+43,5,5,'#FF8290')
    for dy in range(69,98,7):rect(x+79,y+dy,38,3,'#0D344F',1)
    line(x+64,y+54,x+64,y+68,'#97CBD1',2)
    rect(x+37,y+109,14,6,'#152A45',2)
    rect(x+109,y+109,14,6,'#152A45',2)
    poly([(x+154,y+66),(x+169,y+66),(x+169,y+95)],stroke='#7E9AAB',lw=5)
    rect(x+164,y+93,10,5,'#153B58',1)

cards=[
    (55,'Bomba','AL DÍA','#157A66','#D7F5E7',pump,'Mantenimiento al día'),
    (325,'Taladro','PRÓXIMO','#8C5706','#FFF0BC',drill,'Servicio por programar'),
    (595,'Compresor','VENCIDO','#AF3652','#FFE0E6',compressor,'Mantenimiento pendiente'),
]
for x,name,status,color,tint,draw_machine,description in cards:
    rect(x+3,550,250,252,'#CCDADA',12)
    rect(x,546,250,252,'#FFFFFF',12)
    rect(x+15,561,220,35,tint,8)
    ellipse(x+29,574,9,9,color)
    text(x+49,572,status,17,'Bold',color)
    draw_machine(x+35,606)
    center(x+125,746,name,25,'Display',INK)
    center(x+125,782,description,10.8,'Bold',color)

text(55,823,'Ejemplo visual de estados de mantenimiento.',12,'Body','#496071')

# The two other jobs visitors can immediately understand.
rect(55,882,8,62,AQUA,2)
text(81,883,'Registra servicios.',24,'Display',WHITE)
text(81,921,'Qué se hizo y quién lo hizo.',13,'Body',MUTED)
rect(461,882,8,62,'#B8A7FF',2)
text(487,883,'Consulta el historial.',24,'Display',WHITE)
text(487,921,'La historia de cada máquina.',13,'Body',MUTED)

# Clear action and project attribution.
poly([(0,986),(900,967),(900,1200),(0,1200)],'#142B4D')
poly([(651,972),(900,967),(900,1200),(763,1200)],'#352182')
poly([(821,969),(900,967),(900,1200),(875,1200)],PURPLE)
text(55,1006,'CONOCE MANTIS.',40,'Display',LIME)
text(55,1055,'Escanea y prueba el prototipo.',20,'Display',WHITE)
text(55,1088,'Sin cuenta · Datos simulados · Requiere internet',11.2,'Body',MUTED)
text(55,1112,'mantis.juancalderonx.chatgpt.site/feria',11.7,'Bold',AQUA)
line(55,1128,640,1128,'#4A6380',.6)
text(55,1137,'Gabriel Santiago Calderón Ortiz · Ingeniería Mecánica',10.4,'Bold',WHITE)
text(55,1152,'Universidad Santo Tomás · Seccional Villavicencio',9.5,'Body',MUTED)
qx,qy,qs=708,1006,132
rect(qx-3,qy-3,qs+6,qs+6,'#FFFFFF',3)
qr=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,border=4)
qr.add_data(URL);qr.make(fit=True)
matrix=qr.get_matrix();unit=qs/len(matrix)
c.setFillColor(HexColor(NAVY))
for row,values in enumerate(matrix):
    for col,dark in enumerate(values):
        if dark:c.rect(qx+col*unit,H-qy-(row+1)*unit,unit+.012,unit+.012,fill=1,stroke=0)
c.linkURL(URL,(qx,H-qy-qs,qx+qs,H-qy),relative=1,thickness=0)
text(723,1148,'ESCANEA EL QR',11,'Bold',WHITE,.25)

for x1,y1,x2,y2,value in bounds:
    assert x1>=45 and x2<=855,(value,x1,x2)
    assert y1>=40 and y2<=1165,(value,y1,y2)
c.showPage();c.save()
r=PdfReader(str(PDF))
assert len(r.pages)==1
assert abs(float(r.pages[0].mediabox.width)/mm-900)<.01
assert abs(float(r.pages[0].mediabox.height)/mm-1200)<.01
content=r.pages[0].extract_text()
for required in ['MANTIS','en un solo lugar.','Bomba','Taladro','Compresor','Registra servicios.','Consulta el historial.']:
    assert required in content,required
(OUT/'Instrucciones_imprenta_v4.txt').write_text('''MANTIS - BANNER DE IDENTIDAD Y PRESENTACIÓN DEL PROYECTO

Archivo: Mantis_Banner_Identidad_90x120cm_v4.pdf
Tamaño final: 90 x 120 cm (ancho x alto), orientación vertical.
Imprimir al 100 %, sin ajustar a A0 ISO.
Material: banner en lona vinílica.
Acabado: cuatro ojales, uno por esquina, dentro de los 4 cm exteriores.
PDF de una página; fuentes incrustadas, ilustraciones y QR vectoriales.
QR de 13,2 cm con zona blanca: comprobar en prueba de impresión.
No se añadieron sangrado ni marcas de corte. Si la imprenta necesita
sangrado, extender el fondo al exterior sin escalar el diseño.
El PNG solo sirve de vista previa; imprimir el PDF.

Pieza del stand presencial de segunda ronda. No es el póster académico
de la entrega anterior. Los equipos son ilustraciones conceptuales,
con ejemplos de estados de mantenimiento; no fotografías ni captura
del inventario real. El QR abre la demo con datos simulados.
''',encoding='utf-8')
print(PDF)
print('Verificado: 900 x 1200 mm, una página, texto y gráficos vectoriales.')
