"""Póster del stand. Coordenadas de diseño en milímetros, texto y gráficos vectoriales."""
from pathlib import Path
import sys
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from reportlab.lib.units import mm
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'outputs/feria-tools'))
import qrcode
import zxingcpp
from PIL import Image

OUT = ROOT / 'output/pdf/poster-stand'
OUT.mkdir(parents=True, exist_ok=True)
PDF = OUT / 'Mantis_Poster_Stand_90x120cm.pdf'
URL = 'https://mantis.juancalderonx.chatgpt.site/feria'
W, H = 900, 1200
NAVY, LIME, TEAL = '#07172E', '#C7FF4A', '#35DEC7'
INK, MUTED, PAPER, LINE = '#142A3F', '#4E6472', '#F5F7F3', '#D6DFDA'
for name, filename in [('Body', 'arial.ttf'), ('Bold', 'arialbd.ttf')]:
    pdfmetrics.registerFont(TTFont(name, 'C:/Windows/Fonts/' + filename))
c = canvas.Canvas(str(PDF), pagesize=(W*mm, H*mm), pageCompression=1)
c.setTitle('Mantis | Póster para stand | 90 × 120 cm')
c.setAuthor('Gabriel Santiago Calderón Ortiz')
c.setSubject('XIV Feria de Ciencia, Tecnología e Innovación 2026. Banner vertical.')
c.scale(mm, mm)

def box(x, y, w, h, fill, radius=0, stroke=None):
    c.setFillColor(HexColor(fill))
    c.setStrokeColor(HexColor(stroke or fill))
    c.setLineWidth(.5)
    c.roundRect(x, H-y-h, w, h, radius, fill=1, stroke=bool(stroke))

def text(x, y, value, size=11, color=INK, bold=False):
    c.setFont('Bold' if bold else 'Body', size)
    c.setFillColor(HexColor(color))
    c.drawString(x, H-y-size*.83, value)

def paragraph(x, y, value, width, size=11, color=INK, bold=False, leading=None):
    font = 'Bold' if bold else 'Body'
    leading = leading or size*1.38
    line, lines = '', []
    for word in value.split():
        candidate = (line+' '+word).strip()
        if pdfmetrics.stringWidth(candidate, font, size) > width and line:
            lines.append(line)
            line = word
        else:
            line = candidate
    if line:
        lines.append(line)
    for i, content in enumerate(lines):
        text(x, y+i*leading, content, size, color, bold)
    return y+len(lines)*leading

def rule(x, y, w, color=LINE):
    c.setStrokeColor(HexColor(color)); c.setLineWidth(.55)
    c.line(x, H-y, x+w, H-y)

def label(x, y, number, title):
    text(x, y, number, 9, '#147D72', True)
    text(x+25, y-1, title, 15, INK, True)

def arrow(x, y):
    c.setStrokeColor(HexColor(TEAL)); c.setLineWidth(1.2)
    c.line(x, H-y, x+12, H-y)
    c.line(x+8, H-y+4, x+12, H-y)
    c.line(x+8, H-y-4, x+12, H-y)

box(0, 0, W, H, PAPER)
box(0, 0, W, 286, NAVY)
# Discreet engineering grid; all essential content is at least 50 mm from edges.
for x in range(540, 901, 40):
    c.setStrokeColor(HexColor('#122C42')); c.setLineWidth(.25)
    c.line(x, H-42, x, H-238)
for y in range(42, 239, 40):
    rule(540, y, 360, '#122C42')
text(55, 48, 'XIV FERIA DE CIENCIA, TECNOLOGÍA E INNOVACIÓN · 2026', 9, TEAL, True)
text(55, 65, 'Universidad Santo Tomás · Seccional Villavicencio', 9, '#C0CEDB')
c.drawImage(ImageReader(str(ROOT/'public/mantis-precision-arm.png')), 48, H-173, 93, 93, mask='auto')
text(153, 105, 'MANTIS', 63, LIME, True)
text(157, 174, 'INVENTARIO  /  PREVENCIÓN  /  TRAZABILIDAD', 10, TEAL, True)
text(55, 205, 'Gestión del mantenimiento preventivo', 25, '#FFFFFF', True)
text(55, 235, 'en laboratorios universitarios', 25, '#FFFFFF', True)
text(55, 270, 'Gabriel Santiago Calderón Ortiz · Ingeniería Mecánica', 10, '#C0CEDB')

# Main result. Bar lengths share a zero baseline and are proportional to seconds.
text(55, 312, 'RESULTADO PRINCIPAL · SEGUNDA PRUEBA, n = 5', 10, '#147D72', True)
text(50, 337, '43,89 %', 64, INK, True)
text(55, 408, 'menos tiempo promedio', 19, INK, True)
text(55, 435, '117,77 s de diferencia en el flujo completo.', 10, MUTED)
chart_x, chart_w, chart_max = 515, 230, 300
text(chart_x, 312, 'Tiempo promedio de las tres tareas (s)', 10, MUTED)
for y, name, value, color in [(347, 'Office', 268.32, '#8196A7'), (398, 'Mantis', 150.55, '#147D72')]:
    text(chart_x, y-16, name, 10, INK, True)
    bar = chart_w*value/chart_max
    box(chart_x, y, bar, 18, color, 2)
    text(chart_x+bar+9, y+2, f'{value:.2f}'.replace('.', ',')+' s', 12, INK, True)
text(chart_x, 440, '0', 8, MUTED)
text(chart_x+chart_w/2-8, 440, '150', 8, MUTED)
text(chart_x+chart_w-8, 440, '300', 8, MUTED)
rule(chart_x, 435, chart_w)
rule(55, 469, 790)

label(55, 493, '01', 'El reto')
paragraph(55, 521, 'Los registros dispersos en hojas de cálculo y carpetas dificultan consultar prioridades y reconstruir el historial de una máquina.', 360, 12)
paragraph(55, 583, 'Objetivo: evaluar el tiempo y los errores al consultar, registrar y confirmar un mantenimiento frente a Office.', 360, 10, MUTED)
label(460, 493, '02', 'La propuesta')
paragraph(460, 521, 'Mantis reúne inventario, horas de uso, próximos servicios e historial en una interfaz. El cálculo preventivo apoya la decisión del usuario.', 385, 12)
paragraph(460, 583, 'La centralización y el ajuste a las necesidades del usuario orientan el diseño (Labib, 1998; Kans, 2008).', 385, 10, MUTED)

# A vector workflow gives a legible demonstration at printing size.
steps = [
    (55, '1', 'Encuentra', 'COMP-01 · Compresor', '47 h de retraso', '2.547 h de uso; servicio a las 2.500 h.'),
    (325, '2', 'Registra', 'Servicio de ejemplo', '2.500 h', 'Documenta la intervención y su responsable.'),
    (595, '3', 'Comprueba', 'Próximo servicio', '3.000 h', 'Quedan 453 h para el siguiente servicio.'),
]
for x, n, title, kicker, value, description in steps:
    box(x, 641, 250, 119, '#E8EDE7', 5)
    text(x+15, 653, n, 13, '#147D72', True)
    text(x+37, 651, title, 18, INK, True)
    text(x+15, 683, kicker, 9, MUTED)
    text(x+15, 702, value, 22, INK, True)
    paragraph(x+15, 734, description, 224, 8.3)
arrow(309, 697); arrow(579, 697)
text(55, 770, 'Ejemplo simulado del modo feria. El horómetro se mantiene en 2.547 h; no acredita una intervención física.', 8, MUTED)

label(55, 802, '03', 'Cómo lo evaluamos')
paragraph(55, 831, 'Comparación pareada con cinco participantes: cada persona identificó una máquina vencida, registró un servicio y confirmó los datos con ambos métodos.', 360, 11)
paragraph(55, 899, 'Escenario controlado con datos simulados. Se midieron tiempos y errores. Todos usaron Office primero y Mantis después.', 360, 10, MUTED)

label(460, 802, '04', 'Qué encontramos')
text(460, 831, '4 de 5', 26, '#147D72', True)
text(564, 839, 'participantes más rápidos con Mantis.', 10, INK)
text(460, 868, 'Errores observados: 2 con Office y 1 con Mantis.', 10, INK, True)
paragraph(460, 893, 'Conclusión: la centralización mostró una mejora preliminar del tiempo. La muestra pequeña, los datos simulados y el orden fijo limitan la generalización.', 385, 10, MUTED)

# Stand call to action with vector QR and a printed fallback URL.
box(0, 964, 900, 147, NAVY)
text(55, 984, 'AHORA TÚ DIRIGES EL LABORATORIO', 9, TEAL, True)
text(55, 1006, 'Prueba Mantis en tu celular.', 27, '#FFFFFF', True)
text(55, 1045, 'Escanea, elige un equipo y registra un servicio.', 12, '#FFFFFF')
text(55, 1067, 'Sin cuenta · Requiere internet · Datos simulados', 10, '#C0CEDB')
text(55, 1089, 'mantis.juancalderonx.chatgpt.site/feria', 11, LIME, True)
qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=4)
qr.add_data(URL); qr.make(fit=True)
matrix = qr.get_matrix()
qx, qy, qs = 712, 979, 117
box(qx, qy, qs, qs, '#FFFFFF')
unit = qs/len(matrix)
c.setFillColor(HexColor(NAVY))
for row, values in enumerate(matrix):
    for col, dark in enumerate(values):
        if dark:
            c.rect(qx+col*unit, H-qy-(row+1)*unit, unit+.012, unit+.012, fill=1, stroke=0)
c.linkURL(URL, (qx,H-qy-qs,qx+qs,H-qy), relative=0, thickness=0)

text(55, 1126, 'REFERENCIAS', 7, '#147D72', True)
paragraph(55, 1140, 'Kans, M. (2008). An approach for determining the requirements of computerised maintenance management systems. Computers in Industry, 59(1), 32-40. doi:10.1016/j.compind.2007.06.003', 790, 6.5, MUTED, leading=8.5)
paragraph(55, 1161, 'Labib, A. W. (1998). World-class maintenance using a computerised maintenance management system. Journal of Quality in Maintenance Engineering, 4(1), 66-75. doi:10.1108/13552519810207470', 790, 6.5, MUTED, leading=8.5)
c.showPage(); c.save()

# Structural verification and reproducible print instructions.
r = PdfReader(str(PDF))
assert len(r.pages) == 1
assert abs(float(r.pages[0].mediabox.width)/mm-900) < .01
assert abs(float(r.pages[0].mediabox.height)/mm-1200) < .01
content = r.pages[0].extract_text()
for required in ['43,89 %','268,32 s','150,55 s','Gabriel Santiago','cinco participantes','datos simulados']:
    assert required in content, required
(OUT/'Instrucciones_para_imprenta.txt').write_text('''MANTIS - PÓSTER DEL STAND

Archivo de impresión: Mantis_Poster_Stand_90x120cm.pdf
Tamaño final: 90 cm de ancho x 120 cm de alto. Orientación vertical.
Imprimir al 100 % del tamaño, sin ajustar a una hoja A0 estándar.
La comunicación de la feria lo llama A0, pero especifica 90 x 120 cm;
el PDF respeta esas medidas expresas (A0 ISO mide 84,1 x 118,9 cm).
Material: banner en lona vinílica.
Acabado: cuatro (4) ojales, uno en cada esquina.
Mantener los ojales y el refuerzo dentro de los 4 cm exteriores.
Todo texto queda a más de 5 cm de los bordes laterales; zona inferior
de referencias libre de las esquinas reservadas a los ojales.
Los ojales se instalan físicamente: no hay círculos impresos en el diseño.
PDF con texto y gráficos vectoriales y fuentes incrustadas.
El QR vectorial tiene margen blanco y mide 11,7 cm de lado.
Una página. Sin marcas de corte ni sangrado adicional.
Si la imprenta necesita sangrado, extender solo el fondo al exterior,
sin escalar el contenido ni cambiar el tamaño final de 90 x 120 cm.
Solicitar prueba de color sobre lona y escanear el QR en una prueba
de impresión antes de producir el banner. El PNG es solo vista previa.

Contenido: segunda prueba con 5 participantes; no se mezcla con el piloto.
43,89 % es la reducción descriptiva del tiempo promedio, no de fallas.
El enlace QR abre la experiencia pública de feria con datos simulados.
''', encoding='utf-8')
print(PDF)
print('Verificado: 1 página, 900 x 1200 mm, cifras y texto completos.')
