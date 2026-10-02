from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "output" / "feria"
OUT.mkdir(parents=True, exist_ok=True)

PARTICIPANTS = ["P01", "P02", "P03"]
OFFICE = [150.97, 104.56, 94.45]
MANTIS = [88.91, 51.61, 64.77]
AVG_OFFICE = sum(OFFICE) / len(OFFICE)
AVG_MANTIS = sum(MANTIS) / len(MANTIS)
REDUCTION = (AVG_OFFICE - AVG_MANTIS) / AVG_OFFICE * 100

NAVY = "#07172E"
NAVY_2 = "#15345E"
PURPLE = "#6D4AFF"
TEAL = "#20CDB1"
LIME = "#C8FF4D"
MUTED = "#627089"
GRID = "#DCE3EE"
PAPER = "#F7F9FD"
WHITE = "#FFFFFF"
CORAL = "#F26473"


def font(size, bold=False):
    paths = [
        Path("C:/Windows/Fonts/seguisb.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf"),
        Path("C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf"),
    ]
    for path in paths:
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def rounded(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def logo(img, xy, size=72):
    path = ROOT / "public" / "mantis-precision-arm.png"
    if path.exists():
        mark = Image.open(path).convert("RGBA")
        mark.thumbnail((size, size))
        img.alpha_composite(mark, xy)


def header(img, title, subtitle):
    d = ImageDraw.Draw(img)
    logo(img, (70, 54), 74)
    d.text((160, 58), "MANTIS", font=font(24, True), fill=TEAL)
    d.text((160, 88), title, font=font(48, True), fill=NAVY)
    d.text((160, 148), subtitle, font=font(23), fill=MUTED)


def save_comparison():
    img = Image.new("RGBA", (1800, 1100), PAPER)
    d = ImageDraw.Draw(img)
    header(img, "Tiempo total por participante", "Prueba piloto · comparación pareada Office vs. Mantis · 3 participantes")
    left, top, right, bottom = 150, 275, 1690, 850
    max_v = 170
    for tick in range(0, 171, 20):
        y = bottom - (tick / max_v) * (bottom - top)
        d.line((left, y, right, y), fill=GRID, width=2)
        d.text((left - 82, y - 14), f"{tick} s", font=font(19), fill=MUTED)
    group_w = (right - left) / 3
    bar_w = 145
    for i, participant in enumerate(PARTICIPANTS):
        center = left + group_w * (i + .5)
        for x, value, color, label in [
            (center - bar_w - 14, OFFICE[i], NAVY_2, "Office"),
            (center + 14, MANTIS[i], TEAL, "Mantis"),
        ]:
            y = bottom - (value / max_v) * (bottom - top)
            rounded(d, (x, y, x + bar_w, bottom), 18, color)
            text = f"{value:.2f} s".replace(".", ",")
            tw = d.textbbox((0, 0), text, font=font(23, True))[2]
            d.text((x + (bar_w - tw) / 2, y - 39), text, font=font(23, True), fill=NAVY)
            lw = d.textbbox((0, 0), label, font=font(18, True))[2]
            d.text((x + (bar_w - lw) / 2, bottom + 22), label, font=font(18, True), fill=color)
        name_w = d.textbbox((0, 0), participant, font=font(25, True))[2]
        d.text((center - name_w / 2, bottom + 68), participant, font=font(25, True), fill=NAVY)
        reduction = (OFFICE[i] - MANTIS[i]) / OFFICE[i] * 100
        label = f"−{reduction:.1f} %".replace(".", ",")
        lw = d.textbbox((0, 0), label, font=font(21, True))[2]
        rounded(d, (center - lw / 2 - 16, bottom + 108, center + lw / 2 + 16, bottom + 147), 18, "#E5FAF6")
        d.text((center - lw / 2, bottom + 114), label, font=font(21, True), fill="#087F70")
    d.text((150, 1040), "Menor tiempo indica mejor desempeño. Las barras representan el tiempo total de las tres tareas.", font=font(19), fill=MUTED)
    img.convert("RGB").save(OUT / "resultados_beta_comparacion.png", quality=96)


def save_video_summary():
    img = Image.new("RGBA", (1920, 1080), NAVY)
    d = ImageDraw.Draw(img)
    logo(img, (86, 65), 88)
    d.text((190, 72), "MANTIS", font=font(28, True), fill=TEAL)
    d.text((190, 112), "Resultados de la prueba piloto", font=font(52, True), fill=WHITE)
    d.text((190, 178), "Tres participantes · mismas tareas · comparación con Office", font=font(25), fill="#B8C5D9")
    rounded(d, (85, 270, 780, 900), 34, WHITE)
    d.text((145, 330), "TIEMPO PROMEDIO", font=font(20, True), fill=PURPLE)
    d.text((145, 390), "116,66 s", font=font(58, True), fill=NAVY)
    d.text((485, 414), "Office", font=font(24, True), fill=MUTED)
    d.text((145, 505), "68,43 s", font=font(76, True), fill="#087F70")
    d.text((485, 545), "Mantis", font=font(24, True), fill=MUTED)
    d.line((145, 650, 720, 650), fill=GRID, width=3)
    d.text((145, 700), "48,23 segundos menos", font=font(31, True), fill=NAVY)
    d.text((145, 750), "en promedio por participante", font=font(23), fill=MUTED)
    rounded(d, (865, 270, 1835, 900), 34, "#0E2544")
    d.text((955, 330), "REDUCCIÓN DEL TIEMPO", font=font(22, True), fill=TEAL)
    d.text((955, 390), "41,3 %", font=font(112, True), fill=LIME)
    d.text((955, 525), "Los 3 participantes fueron", font=font(31, True), fill=WHITE)
    d.text((955, 570), "más rápidos con Mantis", font=font(31, True), fill=WHITE)
    rounded(d, (955, 670, 1740, 800), 24, "#17365D")
    d.text((1000, 700), "Errores observados", font=font(22), fill="#B8C5D9")
    d.text((1000, 742), "Errores en Office", font=font(30, True), fill=CORAL)
    d.text((1360, 742), "Sin errores en Mantis", font=font(30, True), fill=TEAL)
    d.text((88, 1000), "Resultado descriptivo de una prueba piloto con datos simulados; no representa validación general en laboratorios.", font=font(19), fill="#91A2BA")
    img.convert("RGB").save(OUT / "resultados_beta_resumen_video.png", quality=96)


def save_poster_chart():
    img = Image.new("RGBA", (1600, 1800), WHITE)
    d = ImageDraw.Draw(img)
    header(img, "Resultados preliminares", "Tiempo total para ubicar, registrar y confirmar · prueba piloto con 3 participantes")
    rounded(d, (90, 235, 1510, 540), 28, NAVY)
    d.text((145, 285), "41,3 %", font=font(100, True), fill=LIME)
    d.text((145, 405), "menos tiempo promedio con Mantis", font=font(35, True), fill=WHITE)
    d.text((1010, 310), "1,70×", font=font(70, True), fill=TEAL)
    d.text((1010, 400), "más velocidad descriptiva", font=font(25), fill="#B8C5D9")
    left, top, right, bottom = 170, 720, 1440, 1450
    max_v = 170
    for tick in range(0, 171, 20):
        y = bottom - (tick / max_v) * (bottom - top)
        d.line((left, y, right, y), fill=GRID, width=2)
        d.text((left - 75, y - 13), str(tick), font=font(18), fill=MUTED)
    group_w = (right - left) / 3
    for i, participant in enumerate(PARTICIPANTS):
        center = left + group_w * (i + .5)
        for x, value, color in [(center - 120, OFFICE[i], NAVY_2), (center + 10, MANTIS[i], TEAL)]:
            y = bottom - value / max_v * (bottom - top)
            rounded(d, (x, y, x + 110, bottom), 14, color)
            label = f"{value:.1f}".replace(".", ",")
            tw = d.textbbox((0, 0), label, font=font(20, True))[2]
            d.text((x + 55 - tw / 2, y - 34), label, font=font(20, True), fill=NAVY)
        tw = d.textbbox((0, 0), participant, font=font(24, True))[2]
        d.text((center - tw / 2, bottom + 35), participant, font=font(24, True), fill=NAVY)
    d.text((170, 625), "Tiempo total por participante (segundos)", font=font(30, True), fill=NAVY)
    rounded(d, (1020, 620, 1190, 665), 15, NAVY_2)
    d.text((1205, 626), "Office", font=font(20, True), fill=NAVY)
    rounded(d, (1320, 620, 1490, 665), 15, TEAL)
    d.text((1505, 626), "Mantis", font=font(20, True), fill=NAVY)
    d.text((100, 1605), "Conclusión", font=font(25, True), fill=PURPLE)
    d.text((100, 1650), "Los tres participantes completaron el flujo en menos tiempo con Mantis.", font=font(27, True), fill=NAVY)
    d.text((100, 1700), "Se observaron errores en Office y ninguno en Mantis.", font=font(23), fill=MUTED)
    img.convert("RGB").save(OUT / "resultados_beta_poster.png", quality=96)


if __name__ == "__main__":
    save_comparison()
    save_video_summary()
    save_poster_chart()
    print(f"Gráficas creadas en {OUT}")
