from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/pdf/Guia_experimento_Mantis.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
pdfmetrics.registerFont(TTFont('Arial', 'C:/Windows/Fonts/arial.ttf'))
pdfmetrics.registerFont(TTFont('Arial-Bold', 'C:/Windows/Fonts/arialbd.ttf'))
pdfmetrics.registerFontFamily('Arial', normal='Arial', bold='Arial-Bold')
W, H = 595.276, 841.89
c = canvas.Canvas(str(OUT), pagesize=(W, H))
c.setTitle('Mantis | Guía del moderador del experimento')
c.setAuthor('Mantis IA')
navy, purple, teal = '#10223F', '#6546E8', '#087D78'
c.setFillColor(HexColor('#F3F6FB')); c.rect(0, 0, W, H, fill=1, stroke=0)
c.setFillColor(HexColor(navy)); c.rect(0, H-112, W, 112, fill=1, stroke=0)

def text(s, x, top, width, size=10, color=navy, leading=None):
    p = Paragraph(s, ParagraphStyle('p', fontName='Arial', fontSize=size,
        leading=leading or size*1.29, textColor=HexColor(color)))
    _, height = p.wrap(width, 1000)
    p.drawOn(c, x, H-top-height)
    return top+height

text('<b>MANTIS IA</b> / FERIA DE LA CIENCIA', 30, 22, 535, 10, '#62E0C5')
text('<b>Tu guía para dirigir la prueba</b>', 30, 42, 535, 23, '#FFFFFF')
text('Solo para el moderador • Office vs. Mantis • Datos sintéticos, personas reales',
     30, 78, 535, 10, '#DCE5F7')

def section(n, title, body, y, fill='#FFFFFF'):
    c.setFillColor(HexColor(fill)); c.roundRect(24, H-y-10, W-48, 10, 8, fill=1, stroke=0)
    # Calculate text first, then paint the full card before drawing content.
    p = Paragraph(body, ParagraphStyle('body', fontName='Arial', fontSize=10,
        leading=13, textColor=HexColor(navy)))
    _, bh = p.wrap(W-104, 1000)
    height = 39+bh
    c.setFillColor(HexColor(fill)); c.roundRect(24,H-y-height,W-48,height,10,fill=1,stroke=0)
    c.setFillColor(HexColor(purple)); c.roundRect(36,H-y-31,22,22,6,fill=1,stroke=0)
    text(f'<b>{n}</b>', 42, y+13, 15, 10, '#FFFFFF')
    text(f'<b>{title}</b>', 68, y+11, W-104, 12, teal)
    p.drawOn(c,68,H-y-31-bh)
    return y+height+8

y=124
y=section('1','Prepara y pregunta antes de empezar',
 '<b>Haz:</b> usa el navegador de pruebas, cronómetro y Mediciones_reales.xlsx. '
 'Prepara una copia limpia de Office y restaura Mantis_A/B.json según el orden; '
 'deben aparecer 3 máquinas y 0 servicios. No uses “Preparar prueba”.<br/>'
 '<b>Di:</b> “Probamos la herramienta, no tus conocimientos. Los datos son ficticios; '
 'no tocarás máquinas. Participar es voluntario y puedes retirarte. ¿Aceptas?”<br/>'
 '<b>Pregunta:</b> “¿Qué experiencia tienes con Excel y con mantenimiento?” '
 'Registra un código (P01...), el perfil y la fase: piloto o definitiva.',y)
y=section('2','Explica y deja practicar por igual',
 '<b>Di:</b> “El horómetro suma las horas de uso. El intervalo indica cada cuánto '
 'se hace el servicio. Próximo servicio = horas del último servicio + intervalo. '
 'Si son 100 + 200, vence a las 300 h; con 320 h lleva 20 h de retraso”.<br/>'
 '<b>Haz:</b> práctica breve en ambos medios con ese ejemplo, fuera del cronómetro '
 'y sin usar A/B. Reparte los órdenes en ciclo:<br/>'
 '<b>P01:</b> Office A → Mantis B · <b>P02:</b> Mantis B → Office A<br/>'
 '<b>P03:</b> Office B → Mantis A · <b>P04:</b> Mantis A → Office B. Repite.',y)
y=section('3','Lee una tarea, mide y después entrega la siguiente',
 '<b>Di antes:</b> “Avísame cuando termines cada tarea. Durante la medición no '
 'te daré pistas; si necesitas ayuda, la anotaré”.<br/>'
 '<b>Tarea 1:</b> “Identifica la máquina con mantenimiento vencido y explica '
 'cuántas horas lleva de retraso”. <b>No muestres todavía la orden de servicio.</b><br/>'
 '<b>Tarea 2:</b> entrega la orden A/B y di: “Registra este servicio ya realizado, '
 'reinicia su ciclo preventivo y conserva el horómetro actual”.<br/>'
 '<b>Tarea 3:</b> retira la orden y di: “Consulta el registro guardado y dime '
 'las horas de ejecución, el técnico y la fuente del servicio”.<br/>'
 '<b>Haz:</b> inicia al mostrar cada tarea; detén al decir “terminé”. Tope propuesto: '
 '5 min por tarea; confírmalo en el piloto y luego no lo cambies. '
 'Si agota el tiempo, registra 300 s y tarea no completada.',y)
y=section('4','Pregunta, registra y cambia de método',
 '<b>Pregunta al acabar cada medio:</b> “Del 1 al 5, ¿qué tan fácil fue? '
 '1 es muy difícil y 5 muy fácil. ¿Qué te confundió más?”<br/>'
 '<b>Haz:</b> anota tiempos, tareas completadas, criterios C1-C10, errores, '
 'omisiones, facilidad y ayudas. Una fila por medio: 2 por persona. '
 'Guarda el Excel usado y exporta el respaldo Mantis antes de restaurar. '
 'Repite con el otro medio; al final agradece. No borres resultados desfavorables.',y)

text('<b>CLAVE PRIVADA DEL MODERADOR</b> · No mostrar al participante', 32,y+2,531,9,teal)
y=text('<b>A:</b> COMP-01 · retraso 47 h · servicio 2.500 h · siguiente 3.000 h · horómetro 2.547 h.<br/>'
 '<b>B:</b> COMP-02 · retraso 40 h · servicio 1.800 h · siguiente 2.100 h · horómetro 1.840 h.<br/>'
 '<b>Ambos:</b> Alex Prueba; fuente OT-A-001 u OT-B-001, según escenario.',32,y+19,531,9,navy,12)
assert y < 800, f'Page overflow: {y}'
text('Primero: piloto con 3 personas. No mezclarlo con la prueba definitiva. '
 'Esto evalúa consulta y registro, no diagnóstico técnico ni IA.',32,807,531,8,'#53617A',10)
c.showPage(); c.save()
reader=PdfReader(str(OUT))
assert len(reader.pages)==1
print(f'Created {OUT}; pages=1; content bottom={y:.1f}')
