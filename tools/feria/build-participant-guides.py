from pathlib import Path

from pypdf import PdfReader
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "output" / "pdf"
OUT.mkdir(parents=True, exist_ok=True)
pdfmetrics.registerFont(TTFont("Arial", "C:/Windows/Fonts/arial.ttf"))
pdfmetrics.registerFont(TTFont("Arial-Bold", "C:/Windows/Fonts/arialbd.ttf"))
pdfmetrics.registerFontFamily("Arial", normal="Arial", bold="Arial-Bold")

W, H = A4
NAVY = HexColor("#10223F")
PURPLE = HexColor("#6546E8")
TEAL = HexColor("#087D78")
MINT = HexColor("#D9F6EF")
BG = HexColor("#F3F6FB")
INK = HexColor("#14243E")
MUTED = HexColor("#586780")


def paragraph(c, value, x, top, width, size=15, leading=None, color=INK):
    p = Paragraph(value, ParagraphStyle(
        "body", fontName="Arial", fontSize=size, leading=leading or size * 1.35,
        textColor=color, spaceAfter=0,
    ))
    _, height = p.wrap(width, 2000)
    p.drawOn(c, x, H - top - height)
    return top + height


def header(c, scenario, page, title, subtitle):
    c.setFillColor(BG)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setFillColor(NAVY)
    c.rect(0, H - 150, W, 150, fill=1, stroke=0)
    paragraph(c, "<b>MANTIS</b> / PRUEBA CON PARTICIPANTES", 36, 28, W - 72, 10, color=HexColor("#62E0C5"))
    title_size = 21 if len(title) > 18 else 25
    paragraph(c, f"<b>{title}</b>", 36, 55, W - 72, title_size, color=HexColor("#FFFFFF"))
    paragraph(c, subtitle, 36, 100, W - 72, 11, color=HexColor("#DCE5F7"))
    c.setFillColor(PURPLE)
    c.roundRect(W - 120, H - 45, 84, 25, 12, fill=1, stroke=0)
    paragraph(c, f"<b>ESCENARIO {scenario}</b>", W - 109, 25, 70, 8.5, color=HexColor("#FFFFFF"))
    paragraph(c, f"Página {page} de 4", 36, 813, 150, 8.5, color=MUTED)


def card(c, y, title, body, color=MINT):
    p = Paragraph(body, ParagraphStyle("card", fontName="Arial", fontSize=15, leading=21, textColor=INK))
    _, bh = p.wrap(W - 104, 1000)
    height = bh + 58
    c.setFillColor(color)
    c.roundRect(28, H - y - height, W - 56, height, 14, fill=1, stroke=0)
    paragraph(c, f"<b>{title}</b>", 48, y + 18, W - 96, 12, color=TEAL)
    p.drawOn(c, 48, H - y - height + 22)
    return y + height + 18


def make_guide(scenario, asset, hours, order):
    path = OUT / f"Tarjetas_participante_{scenario}.pdf"
    c = Canvas(str(path), pagesize=A4)
    c.setTitle(f"Mantis - Tarjetas participante {scenario}")
    c.setAuthor("Mantis")

    header(c, scenario, 1, "Antes de comenzar", "Lee esta página antes del cronómetro. No necesitas conocimientos de mantenimiento.")
    y = 178
    y = card(c, y, "TU OBJETIVO", "Harás tres cosas en cada medio: <b>consultar</b> cuál máquina está vencida, <b>registrar</b> una orden ya realizada y <b>recuperar</b> el registro guardado. Los datos son ficticios. No vas a diagnosticar ni intervenir una máquina real.")
    y = card(c, y, "DÓNDE ESTÁ CADA COSA", "<b>En Office:</b> Inventario muestra horas y programación. Servicios guarda las intervenciones.<br/><b>En Mantis:</b> Máquinas muestra el estado. Servicio registra la intervención. Abrir ficha completa &gt; Mantenimientos permite consultar el historial.", HexColor("#FFFFFF"))
    y = card(c, y, "REGLAS", "El moderador te entregará una tarea por vez. Di <b>“terminé”</b> cuando acabes. Puedes pedir ayuda, pero se anotará como parte de la prueba. No cambies las horas actuales. Trabaja únicamente con el medio indicado por el moderador.")
    c.showPage()

    header(c, scenario, 2, "Tarea 1 · Consultar", "El moderador inicia el cronómetro al mostrar esta página.")
    y = 195
    y = card(c, y, "QUÉ DEBES HACER", "Usando el medio indicado, identifica la máquina que tiene el mantenimiento vencido. Luego explica <b>cuántas horas lleva de retraso</b>.", HexColor("#FFFFFF"))
    y = card(c, y, "RECUERDA", "En Office, un valor negativo en <b>Restantes (h)</b> indica retraso. En Mantis, revisa el estado y la explicación de prioridad. La salud del activo es demostrativa y no define qué máquina debe atenderse.")
    y = card(c, y, "AL TERMINAR", "Dile al moderador el código o nombre de la máquina y las horas de retraso. Después di <b>“terminé”</b>. No avances a la siguiente tarea hasta recibirla.", HexColor("#FFFFFF"))
    c.showPage()

    header(c, scenario, 3, "Tarea 2 · Registrar", "Copia los datos exactamente. Este servicio ya fue realizado.")
    y = 176
    values = (
        f"<b>Orden:</b> {order}<br/>"
        f"<b>Activo:</b> {asset}<br/>"
        "<b>Tipo de intervención:</b> Preventivo<br/>"
        f"<b>Fecha y hora de ejecución:</b> 22/09/2026, 09:00 a. m.<br/>"
        f"<b>Horas de ejecución:</b> {hours} h<br/>"
        "<b>Técnico:</b> Alex Prueba<br/>"
        "<b>Tarea:</b> Cambio de aceite y revisión de filtro<br/>"
        "<b>Trabajo realizado:</b> Aceite sustituido y filtro revisado.<br/>"
        "<b>Repuestos o insumos:</b> Aceite ISO VG 46 y filtro de prueba.<br/>"
        f"<b>Fuente o evidencia:</b> {order}<br/>"
        "<b>Hallazgos u observaciones:</b> Sin observaciones adicionales.<br/>"
        "<b>Estado de validación:</b> Demostrativo.<br/>"
        "<b>Reinicia ciclo preventivo:</b> Sí."
    )
    y = card(c, y, "ORDEN SINTÉTICA", values, HexColor("#FFFFFF"))
    y = card(c, y, "QUÉ DEBES HACER", "Registra la orden en <b>Servicios</b> si usas Office o mediante <b>Servicio</b> si usas Mantis. Reinicia el ciclo preventivo. Conserva las horas actuales de la máquina. Guarda y di <b>“terminé”</b>.")
    c.showPage()

    header(c, scenario, 4, "Tarea 3 · Recuperar", "El moderador retirará la orden antes de iniciar el cronómetro.")
    y = 205
    y = card(c, y, "QUÉ DEBES HACER", "Busca la intervención que acabas de registrar y comunícale al moderador estos tres datos:<br/><br/><b>1. Horas de ejecución.<br/>2. Técnico responsable.<br/>3. Fuente del registro.</b>", HexColor("#FFFFFF"))
    y = card(c, y, "DÓNDE CONSULTAR", "En Office, consulta la hoja <b>Servicios</b>. En Mantis, abre la ficha completa de la máquina y entra en <b>Mantenimientos</b>.")
    y = card(c, y, "AL TERMINAR", "Dile al moderador los tres datos encontrados y luego di <b>“terminé”</b>. Finalmente responde qué tan fácil fue usar este medio, de 1 a 5.", HexColor("#FFFFFF"))
    c.showPage()
    c.save()
    reader = PdfReader(str(path))
    assert len(reader.pages) == 4
    return path


paths = [
    make_guide("A", "COMP-01 · Compresor principal", "2.500", "OT-A-001"),
    make_guide("B", "COMP-02 · Compresor auxiliar", "1.800", "OT-B-001"),
]
print("\n".join(str(p) for p in paths))
