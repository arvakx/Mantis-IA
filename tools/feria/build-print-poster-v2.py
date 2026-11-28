"""Mantis: póster de feria con identidad de marca y lectura a distancia.

Página y coordenadas en mm. Tipografía, gráfica de resultados y QR vectoriales.
Las fuentes son las mismas familias que usa el producto, convertidas a TTF estático.
"""
from pathlib import Path
import sys
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont as ReportlabFont
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tmp/poster-font-tools'))
sys.path.insert(0, str(ROOT / 'outputs/feria-tools'))
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
import qrcode

OUT = ROOT / 'output/pdf/poster-stand'
OUT.mkdir(parents=True, exist_ok=True)
FONTS = ROOT / 'tmp/pdfs/poster-fonts'
FONTS.mkdir(parents=True, exist_ok=True)
PDF = OUT / 'Mantis_Poster_Stand_90x120cm_v2.pdf'
URL = 'https://mantis.juancalderonx.chatgpt.site/feria'
W, H = 900, 1200

def register(name, family, weight):
    target = FONTS / (name + '.ttf')
    if not target.exists():
        for candidate in (ROOT / '.vinext/fonts').glob(f'{family}*/*.woff2'):
            font = TTFont(candidate)
            if all(ord(char) in font.getBestCmap() for char in 'MANTISáéíóúñ'):
                font = instantiateVariableFont(font, {'wght': weight}, inplace=False)
                font.flavor = None
                font.save(target)
                break
        else:
            raise RuntimeError(f'No se encontró la fuente latina {family}')
    # Give each static weight a unique PostScript identity. Variable fonts
    # otherwise retain their source name and ReportLab can alias two weights.
    font = TTFont(target)
    identity = f'MantisPoster-{family}-{weight}'
    for record in font['name'].names:
        if record.nameID in (1, 3, 4, 6):
            record.string = identity.encode(record.getEncoding())
        elif record.nameID == 2:
            record.string = 'Regular'.encode(record.getEncoding())
    font.save(target)
    pdfmetrics.registerFont(ReportlabFont(name, str(target)))

register('Display', 'space-grotesk', 700)
register('Body', 'manrope', 500)
register('Bold', 'manrope', 800)
register('Number', 'urbanist', 850)

NAVY = '#071422'
LIME = '#C7FF4A'
AQUA = '#4CE4DC'
PURPLE = '#7051FF'
WHITE = '#F7FAF4'
INK = '#102537'
MUTED = '#BBCBD4'
BLACK = '#102218'

c = canvas.Canvas(str(PDF), pagesize=(W*mm, H*mm), pageCompression=1)
c.setTitle('Mantis | Póster de feria | 90 × 120 cm | Diseño 2')
c.setAuthor('Gabriel Santiago Calderón Ortiz')
c.setSubject('Mantenimiento preventivo en laboratorios universitarios. Feria USTA 2026.')
c.scale(mm, mm)
text_bounds = []

def rect(x, y, w, h, fill):
    c.setFillColor(HexColor(fill))
    c.rect(x, H-y-h, w, h, fill=1, stroke=0)

def poly(points, fill=None, stroke=None, width=1):
    p = c.beginPath()
    p.moveTo(points[0][0], H-points[0][1])
    for x, y in points[1:]:
        p.lineTo(x, H-y)
    if fill:
        p.close()
        c.setFillColor(HexColor(fill))
    if stroke:
        c.setStrokeColor(HexColor(stroke)); c.setLineWidth(width)
    c.drawPath(p, fill=bool(fill), stroke=bool(stroke))

def line(x1, y1, x2, y2, color, width=.7):
    c.setStrokeColor(HexColor(color)); c.setLineWidth(width)
    c.line(x1, H-y1, x2, H-y2)

def text(x, y, value, size=12, font='Body', color=WHITE, tracking=0):
    # y is the top of the font ascender; placement is stable across families.
    asc = pdfmetrics.getAscent(font)*size/1000
    desc = pdfmetrics.getDescent(font)*size/1000
    obj = c.beginText()
    obj.setTextOrigin(x, H-y-asc)
    obj.setFont(font, size)
    obj.setCharSpace(tracking)
    obj.setFillColor(HexColor(color))
    obj.textOut(value)
    c.drawText(obj)
    width = pdfmetrics.stringWidth(value, font, size) + max(0, len(value)-1)*tracking
    text_bounds.append((x, y, x+width, y+asc-desc, value))
    return width

def para(x, y, value, width, size=11, font='Body', color=INK, leading=None):
    leading = leading or size*1.38
    current, lines = '', []
    for word in value.split():
        trial = f'{current} {word}'.strip()
        if current and pdfmetrics.stringWidth(trial, font, size) > width:
            lines.append(current); current = word
        else:
            current = trial
    if current:
        lines.append(current)
    for i, value in enumerate(lines):
        text(x, y+i*leading, value, size, font, color)
    return y+len(lines)*leading

def ring(x, y, r, color, width=.7):
    c.setStrokeColor(HexColor(color)); c.setLineWidth(width)
    c.circle(x, H-y, r, stroke=1, fill=0)

def arrow(x, y, length=22, color=AQUA):
    line(x, y, x+length, y, color, 1)
    poly([(x+length-6,y-5), (x+length,y), (x+length-6,y+5)], stroke=color, width=1)

# Full-bleed brand field. Angular shapes echo the folded mantis emblem.
rect(0, 0, W, H, NAVY)
poly([(507,0),(900,0),(900,494),(726,414),(622,183)], '#10223A')
poly([(760,0),(900,0),(900,480),(850,385),(789,176)], '#172A52')
poly([(900,38),(900,360),(790,254)], '#203875')
for offset in [0, 28, 56]:
    poly([(643+offset,83),(836+offset,210),(765+offset,381)], stroke='#30477A', width=.8)
line(20, 116, 20, 367, PURPLE, 3)
line(20, 116, 20, 210, AQUA, 3)

# Event and institution information remain above the main hierarchy.
text(55, 45, 'XIV FERIA DE CIENCIA, TECNOLOGÍA E INNOVACIÓN', 9.3, 'Bold', AQUA, .45)
text(55, 63, 'Universidad Santo Tomás · Seccional Villavicencio', 10, 'Body', MUTED)
text(772, 45, '2026', 18, 'Display', WHITE)

text(49, 91, 'MANTIS', 143, 'Display', WHITE, -3)
text(55, 246, 'Menos búsqueda.', 42, 'Display', WHITE)
text(55, 294, 'Más control.', 48, 'Display', LIME)

# Existing high-resolution brand asset; no changes to the original symbol.
c.drawImage(ImageReader(str(ROOT/'public/mantis-precision-arm.png')),
            595, H-389, 278, 278, mask='auto')
text(627, 388, 'PRECISIÓN EN CADA REGISTRO', 7.6, 'Bold', AQUA, .4)
text(55, 367, 'Gestión del mantenimiento preventivo', 14, 'Bold', WHITE)
text(55, 388, 'en laboratorios universitarios.', 14, 'Body', MUTED)
text(55, 417, 'Gabriel Santiago Calderón Ortiz · Ingeniería Mecánica', 9.3, 'Body', MUTED)

# A tilted, solid color field gives the key finding visual dominance.
poly([(0,452),(900,432),(900,650),(0,670)], LIME)
text(55, 472, 'SEGUNDA PRUEBA · 5 PARTICIPANTES', 10.2, 'Bold', BLACK, .65)
number_w = text(47, 495, '43,89', 113, 'Number', BLACK, -3)
text(47+number_w+7, 515, '%', 63, 'Number', BLACK)
text(55, 622, 'Reducción descriptiva frente a Office.', 11, 'Bold', BLACK)

text(515, 473, 'menos tiempo', 32, 'Display', BLACK)
text(515, 512, 'promedio', 32, 'Display', BLACK)
bar_x, bar_width = 580, 253
for y, name, seconds, fill in [(574, 'Office', 268.32, '#354A2B'), (606, 'Mantis', 150.55, '#087B71')]:
    text(515, y+2, name, 10.6, 'Bold', BLACK)
    rect(bar_x, y, bar_width*seconds/268.32, 23, fill)
    text(bar_x+9, y+3, f'{seconds:.2f}'.replace('.', ',')+' s', 12, 'Bold', WHITE)
text(515, 638, 'Tiempo total de consulta, registro y confirmación.', 7.6, 'Body', BLACK)

# Three large reading stops, tied together by a consistent signal line.
text(55, 695, 'Una máquina. Toda su historia.', 26, 'Display', WHITE)
text(675, 706, 'ASÍ FUNCIONA', 9, 'Bold', AQUA, 1)
steps = [
    (55, '01', 'Prioriza', AQUA, 'Identifica el equipo que necesita atención.', 'COMP-01: 47 h de retraso.'),
    (325, '02', 'Registra', '#BCAEFF', 'Documenta el servicio y su responsable.', 'Servicio a las 2.500 h.'),
    (595, '03', 'Comprueba', LIME, 'Consulta el historial y el próximo servicio.', 'Próximo servicio: 3.000 h.'),
]
for x, n, title, color, description, metric in steps:
    text(x, 742, n, 30, 'Number', color)
    text(x+54, 747, title, 21, 'Display', WHITE)
    line(x, 782, x+240, 782, color, 1.1)
    para(x, 792, description, 235, 11.2, color=WHITE, leading=15)
    text(x, 832, metric, 9.5, 'Bold', color)
arrow(300, 761, 14)
arrow(570, 761, 14, '#BCAEFF')

# Compact scientific evidence, separate from the simulated stand demonstration.
rect(0, 870, W, 151, WHITE)
rect(0, 870, 14, 151, AQUA)
text(55, 888, 'La prueba', 22, 'Display', INK)
text(462, 888, 'Lo que aprendimos', 22, 'Display', INK)
text(55, 919, '5 personas · 3 tareas · 2 métodos', 12, 'Bold', INK)
text(462, 919, '4 de 5 fueron más rápidos con Mantis.', 12, 'Bold', INK)
para(55, 941, 'Cada participante consultó, registró y confirmó un mantenimiento con Office y Mantis. Datos simulados; tiempos y errores medidos.', 360, 10.4, color='#41586A', leading=14)
para(462, 941, 'Errores: 2 con Office y 1 con Mantis. Mejora preliminar: muestra pequeña y Office siempre primero, con posible efecto de aprendizaje.', 383, 10.4, color='#41586A', leading=14)
line(55, 993, 845, 993, '#C9D6D8', .5)
text(55, 999, 'BASES DEL DISEÑO', 6.3, 'Bold', '#41586A', .3)
text(148, 999, 'Kans (2008), Computers in Industry, 59(1), 32-40. doi:10.1016/j.compind.2007.06.003', 6.2, 'Body', '#41586A')
text(148, 1010, 'Labib (1998), Journal of Quality in Maintenance Engineering, 4(1), 66-75. doi:10.1108/13552519810207470', 6.2, 'Body', '#41586A')

# Physical stand invitation: prominent CTA and real, vector, high-contrast QR.
poly([(600,1021),(900,1021),(900,1200),(755,1200)], '#382592')
poly([(790,1021),(900,1021),(900,1200),(855,1200)], PURPLE)
text(55, 1037, 'TU TURNO.', 53, 'Display', LIME)
text(55, 1104, 'Escanea y toma el control.', 22, 'Display', WHITE)
text(55, 1138, 'Sin cuenta · Requiere internet · Datos simulados', 9.5, 'Body', MUTED)
text(55, 1160, 'mantis.juancalderonx.chatgpt.site/feria', 10.4, 'Bold', AQUA)
qx, qy, qs = 712, 1046, 117
qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=4)
qr.add_data(URL); qr.make(fit=True)
matrix = qr.get_matrix()
rect(qx, qy, qs, qs, '#FFFFFF')
unit = qs/len(matrix)
c.setFillColor(HexColor(NAVY))
for row, values in enumerate(matrix):
    for col, dark in enumerate(values):
        if dark:
            c.rect(qx+col*unit, H-qy-(row+1)*unit, unit+.012, unit+.012, fill=1, stroke=0)
c.linkURL(URL, (qx,H-qy-qs,qx+qs,H-qy), relative=0, thickness=0)

# No text falls into the 40 mm finishing margin or corner grommet areas.
for x1, y1, x2, y2, value in text_bounds:
    assert x1 >= 45 and x2 <= 855, (value, x1, x2)
    assert y1 >= 40 and y2 <= 1180, (value, y1, y2)
c.showPage(); c.save()
r = PdfReader(str(PDF))
assert len(r.pages) == 1
assert abs(float(r.pages[0].mediabox.width)/mm-900) < .01
assert abs(float(r.pages[0].mediabox.height)/mm-1200) < .01
content = r.pages[0].extract_text()
for value in ['43,89', '268,32 s', '150,55 s', 'Gabriel Santiago', 'posible efecto de aprendizaje']:
    assert value in content, value
(OUT/'Instrucciones_imprenta_v2.txt').write_text('''MANTIS - PÓSTER DEL STAND, DISEÑO 2

Archivo: Mantis_Poster_Stand_90x120cm_v2.pdf
Tamaño final: 90 cm de ancho x 120 cm de alto, vertical.
Imprimir al 100 %, sin ajustar al tamaño A0 ISO.
Material solicitado por la feria: banner en lona vinílica.
Acabado: 4 ojales, uno en cada esquina; ubicarlos dentro de los 4 cm
exteriores. El diseño reserva las esquinas para el montaje.
No imprimir círculos que simulen ojales.
Una página. Texto, barras y QR vectoriales; fuentes incrustadas.
QR de 11,7 cm, con margen blanco. El PNG es solo una vista previa.
No se ha añadido sangrado ni marcas de corte. Si la imprenta requiere
sangrado, extender el fondo al exterior sin escalar la composición.
Comprobar color en el material y escanear la prueba física del QR.

Identidad: Space Grotesk, Manrope y Urbanist, las fuentes del producto.
Azul profundo, verde lima, turquesa y violeta.
El verde lima se reproducirá según el gamut de la tinta/material;
usar la conversión de color y el perfil de la impresora del proveedor.
Datos: comparación exploratoria de 5 participantes, escenario simulado.
No se mezclan los datos del piloto con esta segunda prueba.
''', encoding='utf-8')
print(PDF)
print('PDF verificado: 900 x 1200 mm, 1 página, contenido y márgenes correctos.')
