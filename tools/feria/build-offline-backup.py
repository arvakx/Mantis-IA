from pathlib import Path

from reportlab.lib.colors import HexColor, white
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "output" / "pdf" / "Mantis_respaldo_offline_8_campos.pdf"
LOGO = ROOT / "public" / "mantis-logo-96.png"

W, H = 960, 540
NAVY = HexColor("#071A35")
NAVY_2 = HexColor("#102E55")
PURPLE = HexColor("#6848F6")
MINT = HexColor("#5BE1C2")
LIME = HexColor("#BAFF66")
INK = HexColor("#10203B")
MUTED = HexColor("#66758D")
SOFT = HexColor("#F4F7FB")
RED = HexColor("#F55474")
AMBER = HexColor("#E5A82E")


def paragraph(c, text, x, y_top, width, size=18, color=INK, bold=False, leading=None, align=TA_LEFT):
    style = ParagraphStyle(
        "p",
        fontName="Helvetica-Bold" if bold else "Helvetica",
        fontSize=size,
        leading=leading or size * 1.28,
        textColor=color,
        alignment=align,
        spaceAfter=0,
    )
    p = Paragraph(text, style)
    _, height = p.wrap(width, H)
    p.drawOn(c, x, y_top - height)
    return height


def rounded(c, x, y, width, height, fill, stroke=None, radius=18, line=1):
    c.setFillColor(fill)
    c.setStrokeColor(stroke or fill)
    c.setLineWidth(line)
    c.roundRect(x, y, width, height, radius, fill=1, stroke=1 if stroke else 0)


def header(c, step, title, subtitle=None):
    c.setFillColor(NAVY)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setFillColor(NAVY_2)
    c.circle(W - 80, H + 10, 230, fill=1, stroke=0)
    c.setFillColor(PURPLE)
    c.circle(W - 40, H + 15, 145, fill=1, stroke=0)
    if LOGO.exists():
        c.drawImage(str(LOGO), 46, H - 91, width=54, height=54, mask="auto")
    c.setFillColor(LIME)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(112, H - 57, "MANTIS")
    c.setFillColor(MINT)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(46, H - 122, step.upper())
    paragraph(c, title, 46, H - 142, 720, 34, white, True, 39)
    if subtitle:
        paragraph(c, subtitle, 48, H - 228, 755, 16, HexColor("#C8D6E8"), False, 22)


def footer(c, page):
    c.setStrokeColor(HexColor("#FFFFFF24"))
    c.line(46, 35, W - 46, 35)
    c.setFillColor(HexColor("#AABBD0"))
    c.setFont("Helvetica", 9)
    c.drawString(46, 19, "RESPALDO SIN INTERNET - DATOS SIMULADOS - NO REGISTRA MANTENIMIENTO REAL")
    c.drawRightString(W - 46, 19, f"{page}/7")


def card(c, x, y, width, height, label, title, body, accent=MINT, badge=None):
    rounded(c, x, y, width, height, HexColor("#FFFFFF"), HexColor("#DDE6F1"), 16)
    c.setFillColor(accent)
    c.roundRect(x, y, 7, height, 4, fill=1, stroke=0)
    c.setFillColor(HexColor("#55708B"))
    c.setFont("Helvetica-Bold", 9)
    c.drawString(x + 22, y + height - 25, label.upper())
    paragraph(c, title, x + 22, y + height - 39, width - 44, 20, INK, True, 23)
    paragraph(c, body, x + 22, y + height - 76, width - 44, 12, MUTED, False, 16)
    if badge:
        rounded(c, x + width - 112, y + height - 34, 92, 22, accent, None, 11)
        c.setFillColor(NAVY)
        c.setFont("Helvetica-Bold", 9)
        c.drawCentredString(x + width - 66, y + height - 27, badge)


def build():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(OUTPUT), pagesize=(W, H), pageCompression=1)
    c.setTitle("Mantis - respaldo offline del reto de feria")
    c.setAuthor("Mantis")

    header(c, "Recorrido actualizado", "El reto Mantis, listo incluso sin internet.", "Esta guía visual reproduce el flujo vigente del QR: tres equipos, una prioridad, ocho decisiones guiadas y comprobación del nuevo ciclo preventivo.")
    rounded(c, 48, 91, 864, 112, HexColor("#0D294A"), HexColor("#315A7B"), 20)
    c.setFillColor(LIME)
    c.setFont("Helvetica-Bold", 25)
    c.drawString(76, 156, "3 EQUIPOS")
    c.setFillColor(MINT)
    c.drawString(350, 156, "1 PRIORIDAD")
    c.setFillColor(white)
    c.drawString(652, 156, "8 CAMPOS")
    paragraph(c, "Ruta pública: mantis.juancalderonx.chatgpt.site/feria", 76, 132, 760, 13, HexColor("#D7E4F1"), False)
    footer(c, 1)
    c.showPage()

    header(c, "Paso 1 - Encuentra", "Compara el estado de los tres equipos.", "Mantis calcula la situación frente al plan a partir del horómetro, el último servicio y el intervalo preventivo.")
    c.setFillColor(SOFT)
    c.rect(0, 0, W, 285, fill=1, stroke=0)
    card(c, 48, 73, 270, 178, "Operativa", "Bomba centrífuga", "730 h actuales. Todavía conserva 270 h antes de su servicio.", MINT, "AL DÍA")
    card(c, 345, 73, 270, 178, "Vencida", "Compresor principal", "2.547 h actuales. El servicio estaba programado para 2.500 h.", RED, "47 h")
    card(c, 642, 73, 270, 178, "Próxima", "Taladro de banco", "Quedan 65 h. Está dentro de la ventana de atención próxima.", AMBER, "65 h")
    footer(c, 2)
    c.showPage()

    header(c, "Paso 2 - Tarjeta de misión", "Usa exactamente la información simulada.", "El reto no exige conocimientos profesionales: cada dato necesario aparece en pantalla y las opciones están guiadas.")
    c.setFillColor(SOFT)
    c.rect(0, 0, W, 292, fill=1, stroke=0)
    rounded(c, 70, 68, 820, 194, white, HexColor("#D7E0ED"), 18)
    paragraph(c, "SERVICIO PREVENTIVO DEL COMPRESOR", 98, 231, 560, 12, PURPLE, True)
    paragraph(c, "A las <b>2.500 h</b> se completó el cambio de aceite ISO VG 46 y la revisión del filtro.", 98, 208, 705, 21, INK, True, 27)
    paragraph(c, "Evidencia: OT-FERIA-024 y lista de chequeo. La tarea cumplió el plan, por lo que sí reinicia el ciclo preventivo.", 98, 132, 705, 14, MUTED, False, 19)
    rounded(c, 703, 210, 145, 30, LIME, None, 15)
    c.setFillColor(NAVY)
    c.setFont("Helvetica-Bold", 10)
    c.drawCentredString(775, 220, "DATOS SIMULADOS")
    footer(c, 3)
    c.showPage()

    header(c, "Paso 3 - Registra", "Completa las primeras cuatro decisiones.", "El formulario conserva el contexto del activo y evita que el participante tenga que memorizar procedimientos técnicos.")
    c.setFillColor(SOFT)
    c.rect(0, 0, W, 300, fill=1, stroke=0)
    fields = [
        ("1", "Horas del servicio", "2.500 h"),
        ("2", "Nombre o alias", "Visitante"),
        ("3", "Tipo de intervención", "Preventivo"),
        ("4", "Tarea ejecutada", "Cambio de aceite y revisión de filtro"),
    ]
    for i, (n, label, value) in enumerate(fields):
        x = 55 + (i % 2) * 445
        y = 169 - (i // 2) * 104
        rounded(c, x, y, 405, 82, white, HexColor("#D9E2EE"), 14)
        rounded(c, x + 16, y + 22, 38, 38, PURPLE, None, 12)
        c.setFillColor(white)
        c.setFont("Helvetica-Bold", 15)
        c.drawCentredString(x + 35, y + 35, n)
        c.setFillColor(MUTED)
        c.setFont("Helvetica-Bold", 10)
        c.drawString(x + 68, y + 51, label.upper())
        paragraph(c, value, x + 68, y + 42, 315, 14, INK, True, 16)
    footer(c, 4)
    c.showPage()

    header(c, "Paso 4 - Evidencia", "Completa las cuatro decisiones finales.", "Las opciones garantizan que el ejercicio mida comprensión y trazabilidad, no experiencia previa en mantenimiento.")
    c.setFillColor(SOFT)
    c.rect(0, 0, W, 300, fill=1, stroke=0)
    fields = [
        ("5", "Trabajo realizado", "Cambio de aceite y filtro completados"),
        ("6", "Repuestos o insumos", "Aceite ISO VG 46 y filtro"),
        ("7", "Fuente o evidencia", "OT-FERIA-024 y lista de chequeo"),
        ("8", "Reiniciar ciclo", "Sí"),
    ]
    for i, (n, label, value) in enumerate(fields):
        x = 55 + (i % 2) * 445
        y = 169 - (i // 2) * 104
        rounded(c, x, y, 405, 82, white, HexColor("#D9E2EE"), 14)
        rounded(c, x + 16, y + 22, 38, 38, MINT, None, 12)
        c.setFillColor(NAVY)
        c.setFont("Helvetica-Bold", 15)
        c.drawCentredString(x + 35, y + 35, n)
        c.setFillColor(MUTED)
        c.setFont("Helvetica-Bold", 10)
        c.drawString(x + 68, y + 51, label.upper())
        paragraph(c, value, x + 68, y + 42, 315, 13, INK, True, 15)
    footer(c, 5)
    c.showPage()

    header(c, "Paso 5 - Comprueba", "Mantis actualiza el ciclo sin alterar el horómetro.", "La intervención ocurrió a las 2.500 h, pero el contador actual permanece en 2.547 h. El siguiente servicio se programa desde las horas del servicio.")
    c.setFillColor(SOFT)
    c.rect(0, 0, W, 300, fill=1, stroke=0)
    card(c, 80, 81, 330, 174, "Antes", "47 h de retraso", "Próximo servicio: 2.500 h<br/>Horómetro actual: 2.547 h", RED, "VENCIDA")
    rounded(c, 442, 134, 76, 58, PURPLE, None, 18)
    c.setFillColor(white)
    c.setFont("Helvetica-Bold", 12)
    c.drawCentredString(480, 157, "SIGUE")
    card(c, 550, 81, 330, 174, "Después", "453 h restantes", "Próximo servicio: 3.000 h<br/>Horómetro actual: 2.547 h", MINT, "ACTUALIZADA")
    footer(c, 6)
    c.showPage()

    header(c, "Cierre del reto", "Repite, explica y continúa la conversación.", "El cronómetro se detiene al guardar. Consultar el registro permite revisar responsable, tarea, horas y evidencia. Repetir elimina la ronda y vuelve al inicio.")
    rounded(c, 55, 82, 850, 164, HexColor("#0E2B4F"), HexColor("#325E80"), 20)
    steps = [("1", "Localizar", "Identifica COMP-01"), ("2", "Registrar", "Completa los ocho campos"), ("3", "Comprobar", "Revisa el nuevo ciclo")]
    for i, (number, title, body) in enumerate(steps):
        x = 84 + i * 275
        rounded(c, x, 126, 42, 42, LIME if i == 2 else MINT, None, 13)
        c.setFillColor(NAVY)
        c.setFont("Helvetica-Bold", 16)
        c.drawCentredString(x + 21, 140, number)
        paragraph(c, title, x + 55, 172, 185, 16, white, True, 18)
        paragraph(c, body, x + 55, 147, 185, 11, HexColor("#C8D6E8"), False, 14)
    paragraph(c, "Si falla internet, presenta estas páginas desde el computador o celular. El QR seguirá siendo la experiencia principal cuando vuelva la conexión.", 80, 72, 800, 14, HexColor("#DCE8F4"), False, 19, TA_CENTER)
    footer(c, 7)
    c.save()
    print(OUTPUT)


if __name__ == "__main__":
    build()
