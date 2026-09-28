from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "feria" / "Informe_Mantis_borrador_USTA.docx"
OUTPUT = ROOT / "docs" / "feria" / "Informe_Mantis_final_USTA.docx"
CHART = ROOT / "output" / "feria" / "resultados_beta_comparacion.png"


TITLE = "Mantis plataforma digital para la trazabilidad del mantenimiento preventivo en laboratorios universitarios"

ABSTRACT = (
    "Mantis es un prototipo digital diseñado para centralizar el inventario, la programación y la trazabilidad "
    "del mantenimiento preventivo de equipos en laboratorios universitarios. El estudio evaluó si una interfaz "
    "unificada permite localizar una máquina vencida, registrar una intervención y confirmar la información en "
    "menos tiempo que un procedimiento basado en hojas de cálculo. Se realizó una prueba piloto comparativa e "
    "intrasujeto con tres estudiantes, quienes ejecutaron las mismas tareas con Office y con Mantis mediante datos "
    "simulados y condiciones controladas. El tiempo promedio fue de 116,66 segundos con Office y 68,43 segundos "
    "con Mantis, lo que representa una reducción descriptiva del 41,3 %. Los tres participantes completaron el "
    "flujo más rápido con el prototipo; además, se observaron errores en Office y ninguno en Mantis. Los resultados "
    "respaldan preliminarmente que la centralización puede agilizar el proceso y facilitar su trazabilidad. Debido "
    "al tamaño reducido de la muestra y al uso de un único computador, los hallazgos se consideran exploratorios "
    "y no constituyen una validación general para todos los laboratorios."
)


def set_text(paragraph, text, bold_lead=None):
    paragraph.clear()
    if bold_lead and text.startswith(bold_lead):
        run = paragraph.add_run(bold_lead)
        run.bold = True
        paragraph.add_run(text[len(bold_lead):])
    else:
        paragraph.add_run(text)


def set_style(paragraph, name):
    paragraph.style = name
    paragraph.paragraph_format.keep_with_next = name.startswith("Heading")


def insert_before(anchor, text="", style="Body Text"):
    paragraph = anchor.insert_paragraph_before(text)
    set_style(paragraph, style)
    return paragraph


def build():
    doc = Document(SOURCE)
    p = doc.paragraphs

    set_text(p[4], TITLE)
    set_style(p[4], "Heading 1")
    set_text(
        p[5],
        "Gabriel Santiago Calderón Ortiz · Estudiante de Ingeniería Mecánica, segundo semestre · Universidad Santo Tomás, Seccional Villavicencio",
    )
    set_text(p[6], "Correo: gabrielcalderon@ustavillavo0.edu.co")

    set_text(p[9], ABSTRACT)
    set_text(p[11], "Palabras clave: gestión de activos; mantenimiento preventivo; sistemas de información; trazabilidad.")

    set_text(
        p[13],
        "Los laboratorios universitarios necesitan conservar información suficiente para saber qué activos existen, "
        "cuándo requieren mantenimiento y qué intervención se realizó. Cuando el inventario, los horómetros, las "
        "órdenes y las evidencias quedan distribuidos entre hojas de cálculo y documentos independientes, aumenta el "
        "esfuerzo necesario para localizar una prioridad y reconstruir la historia de una máquina. La gestión de "
        "activos plantea una administración sistemática orientada a obtener valor durante su ciclo de vida "
        "(International Organization for Standardization [ISO], 2024). Por ello se evaluó en qué medida Mantis reduce "
        "el tiempo de consulta, registro y confirmación frente a Office. El objetivo fue diseñar y probar un prototipo "
        "centralizado sin sustituir la validación técnica humana; su funcionalidad debe responder a los procesos y "
        "necesidades reales de los usuarios (Kans, 2008).",
    )
    set_text(p[14], "")
    set_style(p[14], "Normal")

    # Paragraph 15 carries the template's section break and must remain empty.
    set_text(p[15], "")
    set_style(p[15], "Normal")
    set_text(p[16], "Desarrollo temático")
    set_style(p[16], "Heading 2")
    methodology_heading = p[17].insert_paragraph_before("Metodología")
    set_style(methodology_heading, "Heading 2")
    set_text(
        p[17],
        "Se aplicó una prueba piloto comparativa e intrasujeto con tres estudiantes. Cada participante ejecutó dos "
        "escenarios equivalentes: uno mediante archivos de Office y otro mediante Mantis. En cada condición debía "
        "identificar una máquina con mantenimiento vencido, registrar una intervención preventiva y confirmar la "
        "información guardada. Se emplearon datos simulados, instrucciones estandarizadas y medición cronometrada. Para "
        "proteger la identidad, los participantes se codificaron como P01, P02 y P03. La variable principal fue el tiempo "
        "total de las tres tareas; adicionalmente se registraron errores observados. Los indicadores se interpretaron de "
        "forma conjunta y vinculados al proceso evaluado, como recomiendan Muchiri et al. (2011).",
    )

    set_text(p[18], "Implementación")
    set_style(p[18], "Heading 2")

    anchor = p[19]
    insert_before(
        anchor,
        "El prototipo integra inventario de activos, horómetros, cálculo del próximo servicio, alertas de prioridad, "
        "registro y corrección trazable de intervenciones, historial, documentación técnica y casos RCM. El indicador de "
        "salud del activo permanece identificado como demostrativo y no determina la prioridad. Esta se calcula a partir "
        "de las horas actuales, el último servicio y el intervalo preventivo registrado. La versión evaluada conserva los "
        "datos localmente y funciona como prototipo, no como despliegue institucional.",
    )
    insert_before(anchor, "Resultados y análisis", "Heading 2")
    insert_before(
        anchor,
        "El tiempo promedio fue de 116,66 segundos con Office y 68,43 segundos con Mantis. La diferencia promedio fue "
        "de 48,23 segundos, equivalente a una reducción descriptiva del 41,3 %. P01 redujo su tiempo en 41,1 %, P02 en "
        "50,6 % y P03 en 31,4 %. Por tanto, los tres participantes completaron el flujo más rápido con Mantis. También se "
        "observaron errores en Office y ninguno en Mantis durante las sesiones registradas.",
    )

    caption = insert_before(anchor, "Figura 1. Tiempo total por participante en Office y Mantis.", "Body Text")
    caption.alignment = WD_ALIGN_PARAGRAPH.CENTER
    caption.runs[0].italic = True
    picture_para = insert_before(anchor, "", "Body Text")
    picture_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    picture_para.add_run().add_picture(str(CHART), width=Inches(6.15))
    # Place the figure before its caption.
    anchor._p.addprevious(picture_para._p)
    anchor._p.addprevious(caption._p)

    insert_before(
        anchor,
        "La reducción fue consistente en los tres casos y sugiere que presentar la prioridad, el formulario y el "
        "historial dentro de un mismo sistema disminuye pasos de búsqueda y verificación. Sin embargo, el resultado es "
        "descriptivo: con tres participantes no corresponde realizar una generalización estadística ni afirmar una "
        "eficiencia universal del 41,3 %. La evidencia respalda una señal inicial favorable que debe confirmarse en una "
        "muestra mayor y en condiciones reales de laboratorio.",
    )
    insert_before(anchor, "Limitaciones", "Heading 2")
    insert_before(
        anchor,
        "La muestra estuvo compuesta por tres participantes sin experiencia profesional en mantenimiento; se utilizaron "
        "máquinas y datos simulados; y todas las sesiones se ejecutaron en un solo computador porque el enlace local no "
        "fue accesible desde los demás equipos. Estas condiciones permiten valorar la comprensión y el tiempo del flujo, "
        "pero no demuestran desempeño institucional, confiabilidad técnica ni impacto sostenido. Tampoco se evaluó "
        "inteligencia artificial, predicción de fallas ni una medición real de salud del activo.",
    )

    set_text(
        p[20],
        "La prueba piloto mostró que Mantis redujo el tiempo promedio de las tres tareas en 41,3 % frente al procedimiento "
        "con Office y que los tres participantes obtuvieron tiempos menores con el prototipo. Este comportamiento respalda "
        "preliminarmente la hipótesis de que una interfaz centralizada puede agilizar la consulta, el registro y la "
        "confirmación de información de mantenimiento. La conclusión se limita a la muestra y al escenario simulado; no "
        "constituye validación general ni prueba de funcionamiento institucional. El principal aporte alcanzado es un flujo "
        "funcional y trazable cuya ventaja inicial puede medirse y reproducirse en futuras evaluaciones.",
    )
    set_text(
        p[22],
        "Se recomienda repetir el estudio con una muestra más amplia y perfiles vinculados a laboratorios; desplegar Mantis "
        "en una dirección accesible desde varios equipos; utilizar inventarios e historiales previamente anonimizados y "
        "validados por personal responsable; y medir, además del tiempo, la tasa de éxito, la necesidad de ayuda y la "
        "percepción de claridad. Antes de un uso operativo deben definirse usuarios, permisos, respaldo, seguridad y "
        "persistencia institucional. Las funciones predictivas o de inteligencia artificial solo deberían incorporarse "
        "después de contar con datos suficientes y criterios técnicos verificables.",
    )

    set_text(
        p[24],
        "International Organization for Standardization. (2024). ISO 55000:2024 Asset management - Vocabulary, overview and principles (2nd ed.). https://www.iso.org/standard/83053.html",
    )
    set_text(
        p[25],
        "Kans, M. (2008). An approach for determining the requirements of computerised maintenance management systems. Computers in Industry, 59(1), 32-40. https://doi.org/10.1016/j.compind.2007.06.003",
    )
    set_text(
        p[26],
        "Muchiri, P., Pintelon, L., Gelders, L., & Martin, H. (2011). Development of maintenance function performance measurement framework and indicators. International Journal of Production Economics, 131(1), 295-302. https://doi.org/10.1016/j.ijpe.2010.04.039",
    )

    core = doc.core_properties
    core.title = TITLE
    core.subject = "Informe para la XIV Feria de la Ciencia, Tecnología e Innovación"
    core.author = "Gabriel Santiago Calderón Ortiz"
    core.keywords = "Mantis, mantenimiento preventivo, trazabilidad, gestión de activos"

    doc.save(OUTPUT)
    print(f"Informe creado: {OUTPUT}")
    print(f"Palabras del resumen: {len(ABSTRACT.split())}")


if __name__ == "__main__":
    build()
