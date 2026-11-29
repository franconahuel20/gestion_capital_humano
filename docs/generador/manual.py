"""Genera docs/Manual_de_Usuario.pdf (python docs/generador/manual.py)."""
import tempfile
from pathlib import Path

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    Image,
    KeepTogether,
    ListFlowable,
    ListItem,
    PageBreak,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.platypus.tableofcontents import TableOfContents

from comun import CAPTURAS, DOCS, estilos, registrar_fuentes

registrar_fuentes()
E = estilos(titulos_centrados=False)
TMP = Path(tempfile.mkdtemp(prefix="manual_gch_"))
ANCHO = A4[0] - 5 * cm


class Documento(BaseDocTemplate):
    def __init__(self, ruta: str):
        super().__init__(ruta, pagesize=A4, leftMargin=2.5 * cm, rightMargin=2.5 * cm, topMargin=2.5 * cm, bottomMargin=2.5 * cm,
                         title="Manual de Usuario - GCH Talento", author="Grupo 7 - Gestión del Capital Humano",
                         subject="Sistema de gestión del capital humano y ponderación de candidatos")
        marco = Frame(self.leftMargin, self.bottomMargin, self.width, self.height, id="normal")
        self.addPageTemplates([
            PageTemplate(id="portada", frames=[marco]),
            PageTemplate(id="contenido", frames=[marco], onPage=self.pie),
        ])

    @staticmethod
    def pie(canvas, doc):
        canvas.saveState()
        canvas.setFont("TNR", 12)
        canvas.setFillColor(colors.HexColor("#475569"))
        canvas.drawString(2.5 * cm, 1.4 * cm, "Manual de Usuario - GCH Talento")
        canvas.drawRightString(A4[0] - 2.5 * cm, 1.4 * cm, f"Página {doc.page}")
        canvas.setStrokeColor(colors.HexColor("#cbd5e1"))
        canvas.line(2.5 * cm, 1.9 * cm, A4[0] - 2.5 * cm, 1.9 * cm)
        canvas.restoreState()

    def afterFlowable(self, flowable):
        if isinstance(flowable, Paragraph) and flowable.style.name in ("titulo", "subtitulo"):
            nivel = 0 if flowable.style.name == "titulo" else 1
            texto = flowable.getPlainText()
            clave = f"h{self.seq.nextf('h')}"
            self.canv.bookmarkPage(clave)
            self.canv.addOutlineEntry(texto, clave, level=nivel, closed=nivel > 0)
            self.notify("TOCEntry", (nivel, texto, self.page, clave))


historia: list = []


def T(texto: str):
    historia.append(Paragraph(texto, E["titulo"]))


def S(texto: str):
    historia.append(Paragraph(texto, E["subtitulo"]))


def P(*parrafos: str):
    for p in parrafos:
        historia.append(Paragraph(p, E["texto"]))


def L(*items: str, numerada: bool = False):
    historia.append(
        ListFlowable(
            [ListItem(Paragraph(i, E["vineta"]), leftIndent=18) for i in items],
            bulletType="1" if numerada else "bullet",
            start="1" if numerada else None,
            bulletFontName="TNR",
            bulletFontSize=12,
            leftIndent=18,
        )
    )
    historia.append(Spacer(1, 4))


def F(archivo: str, leyenda: str, recorte: tuple[int, int, int, int] | None = None, ancho: float = ANCHO):
    origen = CAPTURAS / f"{archivo}.png"
    imagen = PILImage.open(origen)
    if recorte:
        imagen = imagen.crop(recorte)
    destino = TMP / f"{archivo}.png"
    imagen.save(destino)
    alto = ancho * imagen.height / imagen.width
    if alto > 17 * cm:
        ancho, alto = ancho * 17 * cm / alto, 17 * cm
    figura = Image(str(destino), width=ancho, height=alto)
    figura.hAlign = "CENTER"
    marco = Table([[figura]], colWidths=[ancho + 4])
    marco.setStyle(TableStyle([("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#cbd5e1")), ("LEFTPADDING", (0, 0), (-1, -1), 2), ("RIGHTPADDING", (0, 0), (-1, -1), 2), ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))
    historia.append(KeepTogether([marco, Paragraph(leyenda, E["leyenda"])]))


def TABLA(filas: list[list[str]], anchos: list[float]):
    datos = [[Paragraph(c, E["celda_negrita"] if i == 0 else E["celda"]) for c in fila] for i, fila in enumerate(filas)]
    t = Table(datos, colWidths=[a * cm for a in anchos], repeatRows=1)
    t.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#94a3b8")),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]))
    historia.append(t)
    historia.append(Spacer(1, 10))


# ---------------------------------------------------------------- Portada
historia += [
    Spacer(1, 4 * cm),
    Paragraph("MANUAL DE USUARIO", E["portada_titulo"]),
    Paragraph("GCH Talento", E["portada_titulo"]),
    Paragraph("Sistema de Gestión del Capital Humano y Ponderación de Candidatos", E["portada"]),
    Spacer(1, 1.2 * cm),
    Paragraph("Registro Nacional de las Personas Naturales - Dirección de Informática", E["portada"]),
    Paragraph("Base de datos: gestion_puestos_rnpn (PostgreSQL 17 / 18)", E["portada"]),
    Spacer(1, 1.2 * cm),
    Paragraph("Gestión del Capital Humano 2026 - Grupo 7", E["portada"]),
    Paragraph("Versión 1.0.0 - Noviembre de 2026", E["portada"]),
    PageBreak(),
]

# ---------------------------------------------------------------- Índice
indice = TableOfContents()
indice.levelStyles = [E["indice1"], E["indice2"]]
indice.dotsMinLevel = 0
historia += [Paragraph("Índice", E["titulo"]), indice, PageBreak()]
# Los títulos del índice no deben entrar al propio índice
historia[-3] = Paragraph("Índice", E["portada_titulo"])

# ---------------------------------------------------------------- 1
T("1. Introducción")
S("1.1 Objetivo del sistema")
P("GCH Talento es una aplicación web que lleva a la práctica el análisis, la descripción y la especificación de puestos del Manual de Organización de la Dirección de Informática del RNPN. Sobre los perfiles de puesto del manual, el sistema administra el proceso de reclutamiento y selección: publica vacantes, recibe postulaciones por formulario o por CV, pondera a cada candidato con un motor ATS (Applicant Tracking System) y explica por qué obtuvo su puntaje o por qué fue descartado.",
  "Además gestiona el personal de la institución, sus competencias y brechas, y controla el acceso de los usuarios con un esquema de roles y permisos que alcanza a los módulos, a los botones de cada pantalla y a cada tabla de la base de datos.")
S("1.2 Módulos")
TABLA([
    ["Módulo", "Uso principal"],
    ["Portal de empleo", "Página pública donde los candidatos consultan las vacantes y se postulan."],
    ["Tablero", "Indicadores del personal y del proceso de selección."],
    ["Vacantes y ranking", "Alta de vacantes, cuestionarios de filtro y ranking ATS de los postulantes."],
    ["Candidatos", "Base de talento, perfiles, evaluación de competencias y documentos."],
    ["Búsqueda de talento", "Ponderación de toda la base de candidatos contra cualquier puesto."],
    ["Repositorio de CV", "Carga masiva de currículums y búsqueda dentro de su contenido."],
    ["Puestos y perfil ATS", "Perfiles del manual y configuración de lo que evalúa el ATS."],
    ["Empleados", "Personal, ocupación de puestos, evaluaciones y brechas de competencias."],
    ["Explorador de datos", "Lectura y edición de las tablas según los permisos del usuario."],
    ["Usuarios y permisos", "Usuarios, roles y permisos por módulo, botón y tabla."],
    ["Auditoría", "Registro de las acciones relevantes de los usuarios."],
], [4.5, 11.5])
S("1.3 Perfiles de usuario")
P("El <b>superusuario</b> tiene todos los permisos y es quien crea a los demás usuarios. El correo del superusuario se define en la variable SUPERADMIN_EMAIL del archivo .env (en esta instalación, franconahuel20@gmail.com) y su contraseña en SUPERADMIN_PASSWORD. La instalación incluye además roles y usuarios de demostración, cuya contraseña es Demo2026!:")
TABLA([
    ["Usuario", "Rol", "Acceso"],
    ["rrhh.admin@gch.demo", "Administrador de RRHH", "Todos los módulos salvo Usuarios y permisos; lectura de todas las tablas y escritura de las que no son de seguridad."],
    ["reclutador@gch.demo", "Reclutador", "Tablero, vacantes, candidatos, talento, repositorio de CV y lectura de las tablas del proceso de selección."],
    ["analista@gch.demo", "Analista de puestos", "Tablero, puestos, empleados y explorador; puede configurar el ATS y escribir en las tablas de perfiles."],
    ["consulta@gch.demo", "Consulta", "Solo lectura de tablero, vacantes y candidatos; tiene concedida la búsqueda de talento y denegado el módulo Empleados."],
    ["inactivo@gch.demo", "Consulta", "Usuario desactivado: no puede ingresar."],
], [4.6, 3.6, 7.8])

# ---------------------------------------------------------------- 2
T("2. Puesta en marcha")
S("2.1 Requisitos")
L("Docker Desktop (opción con contenedores) o Node.js 22.9 o superior con PostgreSQL 17 o 18 (opción con Next.js).",
  "Un navegador actualizado: Microsoft Edge, Google Chrome o Mozilla Firefox.",
  "Copiar el archivo .env.example como .env y completar las claves: AUTH_SECRET, SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD, POSTGRES_PASSWORD y PGADMIN_DEFAULT_PASSWORD.")
S("2.2 Con Docker")
P("Desde la carpeta del proyecto se ejecuta <b>docker compose up -d --build</b>. Se levantan tres servicios: la base de datos PostgreSQL 18, la aplicación y pgAdmin 4. La primera vez, la aplicación crea las 60 tablas, las 10 vistas, los triggers, los datos de demostración y el superusuario. Luego queda disponible en http://localhost:3000. Para detenerla se usa <b>docker compose down</b>; los datos se conservan en el volumen de la base.")
S("2.3 Con Next.js")
P("Con la base de datos en Docker (<b>docker compose up -d db</b>) o con un PostgreSQL propio indicado en DATABASE_URL, se ejecutan <b>npm install</b>, <b>npm run db:setup</b> para crear el esquema y el superusuario, y <b>npm run dev</b> para iniciar el servidor en http://localhost:3000. Para una ejecución de producción se usan <b>npm run build</b> y <b>npm start</b>. El comando <b>npm run db:reset</b> borra el esquema y lo vuelve a crear con los datos de demostración.")
S("2.4 Ver las tablas en pgAdmin")
P("pgAdmin queda en http://localhost:5050 y se ingresa con PGADMIN_DEFAULT_EMAIL y PGADMIN_DEFAULT_PASSWORD. El servidor <b>GCH Talento (Docker)</b> ya está registrado: al abrirlo se solicita la contraseña POSTGRES_PASSWORD. Las tablas se encuentran en Databases, gestion_capital_humano, Schemas, gestion_puestos_rnpn, Tables. Desde un pgAdmin instalado en la PC se puede registrar el servidor localhost, puerto 5440, usuario gch.")

# ---------------------------------------------------------------- 3
T("3. Portal de empleo")
S("3.1 Vacantes publicadas")
P("La página principal muestra las vacantes abiertas o en selección, con el puesto, la unidad, la fecha de publicación, la cantidad de plazas y el rango salarial. El botón <b>Ver detalle</b> abre el propósito del puesto, sus funciones, los requisitos de formación y experiencia y las competencias buscadas; el botón <b>Postularme</b> abre el formulario de postulación.")
F("01_portal", "Figura 1. Portal de empleo con las vacantes abiertas.")
F("02_vacante_publica", "Figura 2. Detalle público de una vacante con el perfil del puesto.")
S("3.2 Postularse completando el formulario")
P("La modalidad <b>Completar formulario</b> solicita los datos personales, el máximo nivel educativo, los años de experiencia, la expectativa salarial, la disponibilidad y un resumen profesional. Se pueden agregar varias formaciones y experiencias y autoevaluar cada competencia en una escala de 1 (básico) a 5 (experto); primero se listan las competencias que requiere el puesto. Adjuntar el CV es opcional.")
F("03_postular_formulario", "Figura 3. Formulario de postulación: elección de la modalidad y datos personales.")
F("03b_postular_competencias", "Figura 4. Autoevaluación de competencias requeridas por el puesto.")
S("3.3 Postularse subiendo el CV")
P("La modalidad <b>Solo subir mi CV</b> requiere únicamente nombres, apellidos, correo y el archivo, que se arrastra a la zona de carga o se elige con el explorador. Se aceptan archivos PDF, DOCX o TXT de hasta 5 MB. El sistema lee el contenido y detecta formación, años de experiencia y competencias. En ambas modalidades se responde el cuestionario de la vacante y se acepta el tratamiento de los datos personales.")
F("04_postular_cv", "Figura 5. Cuestionario de la vacante y carga del CV por arrastrar y soltar.")
P("Al enviar, el sistema registra la postulación, calcula el puntaje y muestra el número de postulación (por ejemplo, P-000028). Si el mismo correo ya está postulado a la vacante, o si la vacante cerró, se informa el motivo y no se registra.")
F("05_postulacion_recibida", "Figura 6. Confirmación con el número de postulación.")

# ---------------------------------------------------------------- 4
T("4. Ingreso al sistema")
S("4.1 Iniciar sesión")
P("El enlace <b>Acceso RRHH</b> del portal, o la dirección /login, abre la pantalla de ingreso. Se ingresa con el correo y la contraseña del usuario. El menú lateral muestra solo los módulos que el usuario tiene permitidos.")
F("06_login_error", "Figura 7. Pantalla de ingreso con el aviso de contraseña incorrecta.")
S("4.2 Bloqueo por intentos fallidos")
P("Cada contraseña incorrecta descuenta un intento. Al quinto intento fallido el usuario queda bloqueado durante 15 minutos; el superusuario puede desbloquearlo antes desde Usuarios y permisos. Un usuario desactivado no puede ingresar aunque su contraseña sea correcta.")
S("4.3 Cerrar sesión")
P("El botón <b>Cerrar sesión</b>, al pie del menú lateral, invalida la sesión en el servidor. Las sesiones duran 8 horas y también se cierran cuando el usuario cambia su contraseña o cuando el superusuario las revoca.")

# ---------------------------------------------------------------- 5
T("5. Tablero")
P("El tablero resume los empleados activos y las plazas ocupadas, las vacantes abiertas, las postulaciones y cuántas cumplen los requisitos excluyentes, y el puntaje ATS promedio. Incluye el detalle de las vacantes en curso con su mejor puntaje, el embudo de selección, la distribución de puntajes, el primer lugar de cada vacante, el origen de los candidatos y la actividad reciente del proceso.")
F("07_tablero", "Figura 8. Tablero del superusuario.")

# ---------------------------------------------------------------- 6
T("6. Vacantes y ranking ATS")
S("6.1 Listado de vacantes")
P("El listado muestra cada vacante con su estado, fecha de apertura, plazas, postulantes, aptos, preseleccionados y puntaje máximo. Los botones superiores filtran por estado (Abierta, En selección, Cubierta, Cancelada).")
F("08_vacantes", "Figura 9. Listado de vacantes.")
S("6.2 Crear o editar una vacante")
P("El botón <b>Nueva vacante</b> (permiso vacantes.crear) solicita el puesto del manual, las fechas, la cantidad de plazas, el tipo de reclutamiento y el estado. La vacante hereda el perfil del puesto. En <b>Cuestionario de filtro</b> se agregan preguntas de tipo Sí/No, Número (con un valor mínimo) o Texto libre, cada una con su peso; las marcadas como <b>Excluyente</b> descartan a quien no responda lo esperado. Las flechas permiten reordenarlas. La edición (permiso vacantes.editar) usa el mismo formulario y recalcula el ranking al guardar.")
F("09_nueva_vacante", "Figura 10. Alta de una vacante con dos preguntas de filtro.")
S("6.3 Ranking ATS")
P("Al abrir una vacante se ve cómo pondera (pesos de cada criterio y palabras clave buscadas) y el ranking de postulantes. Cada fila muestra la posición, el puntaje total, el detalle de los cinco criterios, las palabras clave encontradas y si el candidato cumple todos los requisitos excluyentes. Los que no los cumplen aparecen al final, con el motivo del descarte.")
F("10_ranking", "Figura 11. Configuración de la vacante y comienzo del ranking.")
F("11b_ranking_descartados", "Figura 12. Candidatos descartados por filtro con el motivo de cada descarte.")
S("6.4 Filtros ATS")
P("La barra de filtros acota el ranking por texto (se busca en el perfil y dentro de los CV con búsqueda de texto completo en español), puntaje mínimo, estado, nivel educativo mínimo, años de experiencia mínimos y competencia. La casilla <b>Solo aptos</b> deja únicamente a quienes cumplen los excluyentes.")
F("11_ranking_filtros", "Figura 13. Ranking filtrado por aptos y por un término buscado en los CV.")
S("6.5 Cambiar el estado de una postulación")
P("Con el permiso candidatos.cambiar_estado, la columna <b>Acción</b> permite pasar una postulación a En proceso, Preseleccionado, Seleccionado o Rechazado, con un comentario opcional. Cada cambio queda en el historial de la postulación con el usuario, la fecha y el comentario.")
S("6.6 Recalcular, exportar y cerrar")
P("<b>Recalcular ranking</b> (vacantes.recalcular) vuelve a ponderar todas las postulaciones y guarda el resultado. <b>Exportar CSV</b> (candidatos.exportar) descarga el ranking con los filtros aplicados en un archivo que se abre en Excel. <b>Cambiar estado</b> (vacantes.cerrar) cierra la vacante como Cubierta o Cancelada; una vacante cerrada deja de recibir postulaciones.")

# ---------------------------------------------------------------- 7
T("7. Candidatos")
S("7.1 Buscar candidatos")
P("El listado permite buscar por nombre, correo, documento o texto del CV y filtrar por nivel educativo, origen (formulario web, carga de CV, carga interna o empleado interno) y ciudad. Muestra el mejor puntaje obtenido en sus postulaciones.")
F("12_candidatos", "Figura 14. Base de candidatos.")
S("7.2 Alta manual y edición")
P("<b>Nuevo candidato</b> (candidatos.crear) carga los datos básicos de una persona; <b>Editar</b> (candidatos.editar) los modifica. Al guardar se recalculan los puntajes de sus postulaciones.")
S("7.3 Perfil del candidato")
P("El perfil reúne los datos personales, el resumen, las postulaciones con su puntaje y la trazabilidad de cada cambio de estado, la formación, la experiencia, los puestos del manual donde mejor encaja, las competencias y los documentos.")
F("13_perfil_candidato", "Figura 15. Perfil del candidato y sus postulaciones.")
S("7.4 Competencias y documentos")
P("En <b>Competencias</b> se ve el origen de cada una (declarada, extraída del CV o evaluada por RRHH). Con el permiso candidatos.editar se elige una competencia y un nivel y se presiona <b>Evaluar</b>, o se usa <b>Quitar</b>. En <b>Documentos</b> se ven, descargan, suben o eliminan archivos según los permisos documentos.descargar, documentos.subir y documentos.eliminar.")
F("13b_perfil_competencias", "Figura 16. Competencias y documentos del candidato.")
S("7.5 Postular y eliminar")
P("Desde el perfil se postula al candidato a una vacante abierta; el puntaje se informa al instante. La tarjeta <b>Eliminar candidato</b> (candidatos.eliminar) borra el perfil, sus documentos y todas sus postulaciones, previa confirmación.")

# ---------------------------------------------------------------- 8
T("8. Búsqueda de talento")
P("Este módulo pondera a toda la base de candidatos contra cualquier puesto, aunque no se hayan postulado. Sin elegir un puesto muestra los tres mejores candidatos de cada puesto con perfil ATS. Al elegir un puesto muestra el ranking completo con los mismos filtros ATS, indica quién ya está postulado y permite <b>Postular</b> a un candidato a una vacante abierta de ese puesto. El ranking se puede exportar a CSV con el permiso talento.exportar.")
F("14_talento", "Figura 17. Mejores candidatos de cada puesto.")
F("15_talento_puesto", "Figura 18. Ranking de la base de talento para un puesto.")

# ---------------------------------------------------------------- 9
T("9. Repositorio de CV")
S("9.1 Carga de CV")
P("Con el permiso documentos.subir se arrastran uno o varios CV a la zona de carga. Opcionalmente se elige una vacante para postularlos automáticamente. Cada archivo muestra su avance y el resultado: si el correo del CV ya existe se asocia a ese candidato; si no, se crea uno nuevo con los datos detectados. Si el CV no tiene correo se genera uno provisorio y se avisa. Un mismo archivo no se puede cargar dos veces para el mismo candidato.")
F("16_repositorio_carga", "Figura 19. Carga de dos CV con su resultado.")
S("9.2 Búsqueda dentro de los CV")
P("El buscador usa la búsqueda de texto completo de PostgreSQL en español: admite frases entre comillas y exclusiones con un guion (por ejemplo, \"control de calidad\" java -python). Los fragmentos coincidentes se resaltan. Los documentos se ven en grilla o en lista y se filtran por tipo y por vacante.")
F("17_repositorio_busqueda", "Figura 20. Resultados resaltados de la búsqueda de texto completo.")

# ---------------------------------------------------------------- 10
T("10. Puestos y perfil ATS")
S("10.1 Ficha del puesto")
P("El listado presenta los 20 puestos del manual con su unidad, nivel, plazas ocupadas y el estado de su perfil ATS. La ficha de cada puesto reproduce la estructura del manual: identificación y propósito, unidades y elementos de competencia, responsabilidades y autoridad, condiciones de trabajo, riesgos y estándares de desempeño.")
F("18_puestos", "Figura 21. Puestos del manual y estado de su perfil ATS.")
F("19_puesto_perfil", "Figura 22. Ficha del puesto con la configuración de pesos.")
S("10.2 Configuración del ATS")
P("Con el permiso puestos.configurar_ats se ajusta lo que evalúa el sistema: los <b>pesos</b> de cada criterio (deben sumar 100%; el botón Guardar se habilita recién entonces), los <b>requisitos</b> de nivel educativo (obligatorio o no) y años mínimos, las <b>competencias requeridas</b> con su nivel y si son indispensables, y las <b>palabras clave</b> con sus sinónimos, su peso y si son excluyentes. Cada cambio recalcula al instante las vacantes del puesto.")
F("19b_puesto_ats", "Figura 23. Competencias requeridas y palabras clave del puesto.", recorte=(900, 0, 1366, 860), ancho=8 * cm)

# ---------------------------------------------------------------- 11
T("11. Empleados")
P("El módulo lista al personal con su puesto actual y la cantidad de brechas de competencias. La ficha del empleado muestra el historial de puestos con sus evaluaciones de desempeño, las competencias evaluadas, las capacitaciones y la tabla de brechas entre lo que exige su puesto y su nivel actual, base del Plan de Nivelación del manual. El listado se exporta con el permiso empleados.exportar.")
F("20_empleados", "Figura 24. Listado de empleados.")
F("21_empleado", "Figura 25. Ficha del empleado con sus brechas de competencias.")

# ---------------------------------------------------------------- 12
T("12. Explorador de datos")
P("El explorador da acceso directo a las tablas y vistas de PostgreSQL. Solo se listan las que el usuario puede leer (permiso tabla.<i>nombre</i>.leer) y solo se editan las que puede escribir (tabla.<i>nombre</i>.escribir). Las vistas son siempre de solo lectura, igual que las tablas de seguridad, que se administran desde su propio módulo; la columna de contraseñas nunca se muestra.")
F("22_explorador", "Figura 26. Tablas y vistas disponibles para el usuario.")
P("En cada tabla se filtra por una columna, se ordena haciendo clic en el encabezado y, con permiso de escritura, se usa <b>Nueva fila</b> o el lápiz de cada fila para editarla o eliminarla. Los formularios se adaptan al tipo de dato (listas para los enumerados, casillas para fechas). La base sigue validando tipos, restricciones CHECK, claves únicas y foráneas y triggers, y muestra su mensaje si rechaza el cambio.")
F("23_explorador_tabla", "Figura 27. Tabla puesto_competencia ordenada por nivel requerido.")
F("24_explorador_error", "Figura 28. La base rechaza un cambio que viola una regla de negocio.")

# ---------------------------------------------------------------- 13
T("13. Usuarios y permisos")
S("13.1 Usuarios")
P("El listado muestra a cada usuario con sus roles, su estado, la cantidad de permisos efectivos y el último acceso. <b>Nuevo usuario</b> (permiso usuarios.gestionar) solicita nombre, correo, contraseña inicial (mínimo 8 caracteres con letras y un número o símbolo), empleado asociado, si está activo y sus roles. Solo un superusuario puede crear o modificar a otro superusuario, y nadie puede desactivarse a sí mismo.")
F("25_usuarios", "Figura 29. Usuarios del sistema.")
F("26_usuario_nuevo", "Figura 30. Alta de un usuario con sus roles.")
S("13.2 Roles")
P("Un rol agrupa permisos de tres tipos: <b>módulos</b> (qué secciones del menú ve), <b>botones y acciones</b> (por ejemplo exportar, eliminar o configurar el ATS) y <b>tablas</b> (lectura y escritura en el explorador). Con el permiso roles.gestionar se crean roles nuevos, se editan sus permisos marcando las casillas y se eliminan los que no están asignados; los roles del sistema no se eliminan.")
F("29_roles", "Figura 31. Roles con la cantidad de permisos de cada tipo.")
F("30_rol_editar", "Figura 32. Matriz de permisos de un rol.")
S("13.3 Permisos individuales")
P("En la ficha de cada usuario, la sección <b>Permisos individuales</b> permite ajustar cualquier permiso sin cambiar sus roles: <b>Heredado</b> respeta lo que dan los roles, <b>Conceder</b> lo otorga y <b>Denegar</b> lo quita aunque un rol lo dé. El punto verde indica que el permiso está vigente para ese usuario.")
F("28_permisos_individuales", "Figura 33. Permisos individuales: heredado, conceder o denegar.")
P("Así, un usuario con permisos limitados ve solo sus módulos y botones. Si intenta abrir una sección no autorizada se muestra la pantalla de acceso denegado con el permiso que le falta.")
F("33_consulta_ranking", "Figura 34. Ranking visto por el usuario de consulta: sin exportar ni acciones.")
F("34_sin_acceso", "Figura 35. Pantalla de acceso denegado.")
S("13.4 Sesiones y desbloqueo")
P("La ficha del usuario muestra sus sesiones recientes. <b>Cerrar todas sus sesiones</b> lo obliga a ingresar de nuevo y <b>Desbloquear</b> anula el bloqueo por intentos fallidos. Al desactivar un usuario o cambiarle la contraseña sus sesiones se cierran automáticamente.")
F("27_usuario_editar", "Figura 36. Ficha de un usuario con sus roles y sesiones.")

# ---------------------------------------------------------------- 14
T("14. Auditoría")
P("La auditoría lista los ingresos y sus fallos, los bloqueos, las altas y cambios de usuarios, roles y permisos, los cambios de estado de las postulaciones, las cargas y descargas de documentos, las exportaciones y las modificaciones hechas desde el explorador, con el usuario, la fecha, la entidad, el detalle y la dirección IP. Se filtra por usuario y por acción.")
F("31_auditoria", "Figura 37. Registro de auditoría.")

# ---------------------------------------------------------------- 15
T("15. Mi perfil")
P("Al hacer clic sobre el nombre del usuario, al pie del menú, se abre <b>Mi perfil</b>, que muestra los datos de la cuenta, los roles y los módulos habilitados. Para cambiar la contraseña se ingresa la actual y dos veces la nueva; al hacerlo se cierran las demás sesiones abiertas del usuario.")
F("32_perfil", "Figura 38. Mi perfil y cambio de contraseña.")

# ---------------------------------------------------------------- 16
T("16. Cómo se calcula el puntaje")
P("Para cada postulación el sistema calcula cinco criterios en una escala de 0 a 100:")
TABLA([
    ["Criterio", "Cálculo"],
    ["Educación", "Nivel educativo del candidato dividido el nivel requerido por el puesto (máximo 100)."],
    ["Experiencia", "Años de experiencia del candidato divididos los años mínimos (máximo 100)."],
    ["Competencias", "Promedio ponderado del nivel del candidato sobre el nivel requerido; las competencias indispensables pesan el doble."],
    ["Palabras clave", "Peso de los términos encontrados (o de sus sinónimos) en el perfil y el CV, sobre el peso total de los términos del puesto."],
    ["Cuestionario", "Peso de las respuestas correctas sobre el peso total de las preguntas Sí/No y numéricas de la vacante."],
], [3.5, 12.5])
P("El puntaje total es el promedio ponderado de los criterios que el puesto define, con los pesos configurados en el puesto (por defecto 20, 25, 30, 15 y 10%). La búsqueda de talento no usa el cuestionario, porque es propio de cada vacante.",
  "Los <b>requisitos excluyentes</b> no restan puntos: un nivel educativo menor al obligatorio, menos años que los mínimos, una competencia indispensable ausente, una palabra clave excluyente no encontrada o una respuesta excluyente incorrecta marcan al candidato como descartado por filtro, con el motivo, y lo ubican después de quienes cumplen todo. El cálculo se hace en la base de datos, en las vistas vw_ranking_postulacion y vw_puntaje_candidato_puesto, que pueden consultarse desde pgAdmin.")

# ---------------------------------------------------------------- 17
T("17. Preguntas frecuentes")
S("No veo un módulo o un botón")
P("El usuario no tiene el permiso correspondiente. El superusuario puede asignarle un rol que lo incluya o concederle el permiso en Permisos individuales.")
S("El sistema indica que el usuario está bloqueado")
P("Se superaron cinco intentos fallidos. Se debe esperar 15 minutos o pedir al superusuario que lo desbloquee.")
S("Un CV no se pudo cargar")
P("Se aceptan PDF, DOCX y TXT de hasta 5 MB que no estén dañados ni protegidos con contraseña. Un PDF escaneado como imagen no contiene texto para analizar.")
S("Un candidato aparece descartado")
P("La columna Filtros ATS del ranking indica el motivo. Los requisitos excluyentes se configuran en Puestos y perfil ATS y en el cuestionario de la vacante.")
S("Cómo vuelvo a los datos de demostración")
P("Con <b>npm run db:reset</b> en el modo Next.js, o con <b>docker compose exec app node scripts/setup/db-setup.mjs --reset</b> en Docker. Esta operación borra todos los datos cargados.")

doc = Documento(str(DOCS / "Manual_de_Usuario.pdf"))
from reportlab.platypus.doctemplate import NextPageTemplate  # noqa: E402

historia.insert(0, NextPageTemplate("portada"))
historia.insert(historia.index(next(f for f in historia if isinstance(f, PageBreak))) + 1, NextPageTemplate("contenido"))
doc.multiBuild(historia)
print("Generado:", DOCS / "Manual_de_Usuario.pdf")
