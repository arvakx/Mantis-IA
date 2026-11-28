"""Regreso al diseño 2: nombre completo y tipografía ampliada para el stand."""
from pathlib import Path
import sys
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'outputs/feria-tools'))
import qrcode
OUT=ROOT/'output/pdf/poster-stand'
PDF=OUT/'Mantis_Banner_Nombre_Completo_90x120cm_v5.pdf'
URL='https://mantis.juancalderonx.chatgpt.site/feria'
TITLE='Mantis Plataforma Web Para El Mantenimiento De Laboratorios'
for name in ['Display','Body','Bold','Number']:
    pdfmetrics.registerFont(TTFont(name,str(ROOT/f'tmp/pdfs/poster-fonts/{name}.ttf')))
W,H=900,1200
NAVY,LIME,AQUA,PURPLE='#071422','#C7FF4A','#4CE4DC','#7051FF'
WHITE,INK,MUTED,BLACK='#F7FAF4','#102537','#D0DFE9','#102218'
c=canvas.Canvas(str(PDF),pagesize=(W*mm,H*mm),pageCompression=1)
c.setTitle(TITLE);c.setAuthor('Gabriel Santiago Calderón Ortiz')
c.setSubject('Banner del stand, diseño 2 ampliado, 90 x 120 cm.')
c.scale(mm,mm)
bounds=[]

def rect(x,y,w,h,color,r=0):
    c.setFillColor(HexColor(color));c.roundRect(x,H-y-h,w,h,r,fill=1,stroke=0)
def poly(points,fill=None,stroke=None,lw=1):
    p=c.beginPath();p.moveTo(points[0][0],H-points[0][1])
    for x,y in points[1:]:p.lineTo(x,H-y)
    if fill:p.close();c.setFillColor(HexColor(fill))
    if stroke:c.setStrokeColor(HexColor(stroke));c.setLineWidth(lw)
    c.drawPath(p,fill=bool(fill),stroke=bool(stroke))
def line(x,y,x2,y2,color,lw=1):
    c.setStrokeColor(HexColor(color));c.setLineWidth(lw);c.line(x,H-y,x2,H-y2)
def text(x,y,value,size=15,font='Body',color=WHITE,tracking=0):
    cap=pdfmetrics.getFont(font).face.capHeight*size/1000
    obj=c.beginText();obj.setTextOrigin(x,H-y-cap);obj.setFont(font,size)
    obj.setCharSpace(tracking);obj.setFillColor(HexColor(color));obj.textOut(value);c.drawText(obj)
    width=pdfmetrics.stringWidth(value,font,size)+max(0,len(value)-1)*tracking
    bounds.append((x,y,x+width,y+cap-pdfmetrics.getDescent(font)*size/1000,value))
    return width
def arrow(x,y,color=AQUA):
    line(x,y,x+15,y,color,1.5)
    poly([(x+9,y-5),(x+15,y),(x+9,y+5)],stroke=color,lw=1.5)

# Original v2 geometry, midnight/lime identity, and prominent brand mark.
rect(0,0,W,H,NAVY)
poly([(507,0),(900,0),(900,494),(726,414),(622,183)],'#10223A')
poly([(760,0),(900,0),(900,480),(850,385),(789,176)],'#172A52')
poly([(900,38),(900,360),(790,254)],'#203875')
for offset in [0,28,56]:
    poly([(643+offset,83),(836+offset,210),(765+offset,381)],stroke='#30477A',lw=.8)
line(20,110,20,390,PURPLE,3)
line(20,110,20,225,AQUA,3)

text(55,47,'XIV Feria de Ciencia, Tecnología e Innovación · 2026',12.7,'Bold',AQUA)
text(55,70,'Universidad Santo Tomás · Seccional Villavicencio',12.7,'Body',MUTED)
text(49,111,'MANTIS',153,'Display',WHITE,-3)
c.drawImage(ImageReader(str(ROOT/'public/mantis-precision-arm.png')),622,H-394,252,252,mask='auto')

# Full requested name: one continuous title, split into readable display lines.
text(55,251,'Plataforma Web Para El',37,'Display',WHITE)
text(55,300,'Mantenimiento De',40,'Display',WHITE)
text(55,351,'Laboratorios',51,'Display',LIME)
text(55,418,'Gabriel Santiago Calderón Ortiz · Ingeniería Mecánica',12.7,'Body',MUTED)

# Same result band; labels and annotations are enlarged along with the number.
poly([(0,452),(900,432),(900,650),(0,670)],LIME)
text(55,477,'SEGUNDA PRUEBA · 5 PARTICIPANTES',13,'Bold',BLACK)
num_w=text(47,515,'43,89',118,'Number',BLACK,-3)
text(47+num_w+6,518,'%',65,'Number',BLACK)
text(55,625,'Reducción frente a Office.',16,'Bold',BLACK)
text(515,477,'menos tiempo',36,'Display',BLACK)
text(515,522,'promedio',36,'Display',BLACK)
for y,name,seconds,fill in [(571,'Office',268.32,'#354A2B'),(608,'Mantis',150.55,'#087B71')]:
    text(515,y+6,name,14,'Bold',BLACK)
    rect(590,y,243*seconds/268.32,28,fill)
    text(598,y+7,f'{seconds:.2f}'.replace('.',',')+' s',17,'Bold',WHITE)

# Three steps retain the original visual rhythm with shorter, larger text.
text(55,690,'Una máquina. Toda su historia.',31,'Display',WHITE)
steps=[
    (55,'01','Encuentra',AQUA,'Identifica qué atender.','47 h de retraso'),
    (325,'02','Registra','#BCAEFF','Documenta el servicio.','Servicio: 2.500 h'),
    (595,'03','Comprueba',LIME,'Revisa el historial.','Próximo: 3.000 h'),
]
for x,n,title,color,description,metric in steps:
    text(x,742,n,35,'Number',color)
    text(x+55,746,title,26,'Display',WHITE)
    line(x,780,x+240,780,color,1.1)
    text(x,793,description,15,'Body',WHITE)
    text(x,824,metric,17,'Bold',color)
arrow(300,757)
arrow(570,757,'#BCAEFF')

# Compact evidence: larger body type replaces the former dense paragraphs.
rect(0,863,900,164,WHITE)
rect(0,863,14,164,AQUA)
text(55,882,'La prueba',27,'Display',INK)
text(462,882,'Lo que aprendimos',27,'Display',INK)
text(55,920,'5 personas · 3 tareas · 2 métodos',15,'Bold',INK)
text(462,920,'4 de 5 más rápidos con Mantis.',15,'Bold',INK)
text(55,949,'Datos simulados. Cada persona',15,'Body','#41586A')
text(55,970,'usó Office y después Mantis.',15,'Body','#41586A')
text(55,991,'Se midieron tiempos y errores.',15,'Body','#41586A')
text(462,949,'Errores: Office 2 · Mantis 1.',15,'Body','#41586A')
text(462,970,'Muestra pequeña y orden fijo:',15,'Body','#41586A')
text(462,991,'posible efecto de aprendizaje.',15,'Body','#41586A')
text(55,1009,'Bases del diseño: Kans (2008) · Labib (1998).',11.5,'Body','#41586A')

# Original TU TURNO call to action, enlarged and decluttered.
poly([(600,1027),(900,1027),(900,1200),(755,1200)],'#382592')
poly([(790,1027),(900,1027),(900,1200),(855,1200)],PURPLE)
text(55,1050,'TU TURNO.',62,'Display',LIME)
text(55,1112,'Escanea y prueba Mantis.',26,'Display',WHITE)
text(55,1144,'Sin cuenta · Demo con datos simulados',14,'Body',MUTED)
qx,qy,qs=710,1035,125
rect(qx,qy,qs,qs,'#FFFFFF')
qr=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,border=4)
qr.add_data(URL);qr.make(fit=True)
matrix=qr.get_matrix();unit=qs/len(matrix)
c.setFillColor(HexColor(NAVY))
for row,values in enumerate(matrix):
    for col,dark in enumerate(values):
        if dark:c.rect(qx+col*unit,H-qy-(row+1)*unit,unit+.012,unit+.012,fill=1,stroke=0)
c.linkURL(URL,(qx,H-qy-qs,qx+qs,H-qy),relative=1,thickness=0)

for x1,y1,x2,y2,value in bounds:
    assert 45<=x1 and x2<=855,(value,x1,x2)
    assert y1>=40 and y2<=1180,(value,y1,y2)
c.showPage();c.save()
r=PdfReader(str(PDF))
assert len(r.pages)==1
assert abs(float(r.pages[0].mediabox.width)/mm-900)<.01
assert abs(float(r.pages[0].mediabox.height)/mm-1200)<.01
content=' '.join(r.pages[0].extract_text().split())
assert TITLE.lower() in content.lower()
for value in ['43,89','268,32 s','150,55 s','5 participantes','posible efecto de aprendizaje']:
    assert value.lower() in content.lower(),value
(OUT/'Instrucciones_imprenta_v5.txt').write_text('''MANTIS - DISEÑO 2 CON TIPOGRAFÍA AMPLIADA Y NOMBRE COMPLETO

Archivo: Mantis_Banner_Nombre_Completo_90x120cm_v5.pdf
Nombre: Mantis Plataforma Web Para El Mantenimiento De Laboratorios
Tamaño final: 90 cm de ancho x 120 cm de alto, vertical.
Imprimir al 100 %, sin ajustar al formato A0 ISO.
Material: lona vinílica. Cuatro ojales, uno en cada esquina.
Reservar las esquinas: ubicar ojales dentro de los 4 cm exteriores.
Si se usa un dobladillo amplio, hacerlo sin invadir el contenido visible.
Una página, texto y QR vectoriales, fuentes incrustadas.
QR de 12,5 cm con margen blanco. Escanear una prueba física.
Sin sangrado adicional: extender únicamente el fondo si la imprenta lo requiere.
Imprimir el PDF, no la vista previa PNG.

Tamaños: marca 153 mm; nombre descriptivo 37-51 mm; cifra 118 mm;
encabezados 26-36 mm; pasos 15-17 mm; evidencia 15 mm (42,5 pt).
El cuerpo y los rótulos se condensaron para aumentar su tamaño.
La franja lima, gráfico y bloques conservan la estructura de la versión 2.
El resultado de 43,89 % es descriptivo: 5 participantes, datos simulados,
Office primero y posible efecto de aprendizaje. No predice fallas físicas.
La demo requiere internet: https://mantis.juancalderonx.chatgpt.site/feria

Referencias completas de los autores citados en el banner:
Kans, M. (2008). An approach for determining the requirements of computerised
maintenance management systems. Computers in Industry, 59(1), 32-40.
https://doi.org/10.1016/j.compind.2007.06.003
Labib, A. W. (1998). World-class maintenance using a computerised maintenance
management system. Journal of Quality in Maintenance Engineering, 4(1), 66-75.
https://doi.org/10.1108/13552519810207470
''',encoding='utf-8')
print(PDF)
print('Nombre completo, cifras y tamaño 900 x 1200 mm verificados.')
