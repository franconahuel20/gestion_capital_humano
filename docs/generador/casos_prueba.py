"""Genera docs/Casos_de_Prueba.docx y docs/Casos_de_Prueba.pdf con la plantilla UTI_TUC_GIS.

Los resultados obtenidos salen de las ejecuciones guardadas en resultados/*.json
(pruebas de punta a punta contra la imagen Docker de producción).
"""
import json
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.platypus import KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from comun import DOCS, estilos, registrar_fuentes

AQUI = Path(__file__).resolve().parent
EJECUCION = {}
for archivo in sorted((AQUI / "resultados").glob("*.json")):
    for r in json.loads(archivo.read_text(encoding="utf-8")):
        EJECUCION[r["id"]] = r

COMUN = {
    "fecha": "29/11/2026",
    "entorno": "Docker local (producción)",
    "sistema": "GCH Talento",
    "base": "gestion_capital_humano (PostgreSQL 18.7)",
    "version": "1.0.0",
    "ciclo": "1",
    "revision": "9cf2802",
}
SUPER = "El superusuario debe estar registrado e ingresado en el sistema"


def caso(id_, modulo, tipo, objetivo, prerequisitos, procedimiento, esperados, obtenido, pruebas, observaciones="", **extra):
    return {"id": id_, "modulo": modulo, "tipo": tipo, "objetivo": objetivo, "pre": prerequisitos, "proc": procedimiento,
            "esp": esperados, "obt": obtenido, "pruebas": pruebas, "obs": observaciones, **extra}


def d(id_):
    return EJECUCION[id_]["detalle"]


HISTORIAS = [
    ("Autenticación y sesiones", [
        caso("TC-GCH-US1-E1", "Ingreso al sistema - Login", "Funcional", "Ingreso correcto del superusuario.",
             ["El superusuario debe estar creado con SUPERADMIN_EMAIL y SUPERADMIN_PASSWORD"],
             ["El usuario abre la pantalla /login", "El usuario ingresa el correo y la contraseña del superusuario", "El usuario presiona el botón “Ingresar”"],
             ["El sistema muestra la pantalla de ingreso", "El sistema valida las credenciales y crea la sesión", "El sistema muestra el Tablero con los 10 módulos en el menú"],
             f"El sistema redirigió a /app y el menú mostró: {d('T01b')}.", ["T01", "T01b"]),
        caso("TC-GCH-US1-E2", "Ingreso al sistema - Contraseña incorrecta", "Funcional", "Rechazo de una contraseña incorrecta.",
             ["El usuario debe estar registrado y activo"],
             ["El usuario abre la pantalla /login", "El usuario ingresa su correo y una contraseña incorrecta", "El usuario presiona “Ingresar”"],
             ["El sistema muestra la pantalla de ingreso", "El sistema rechaza el ingreso", "El sistema informa el error y los intentos restantes sin revelar qué dato falló"],
             f"Mensaje mostrado: “{d('T02')}”", ["T02"]),
        caso("TC-GCH-US1-E3", "Ingreso al sistema - Usuario desactivado", "Funcional", "Un usuario desactivado no puede ingresar.",
             ["El usuario inactivo@gch.demo debe existir con estado inactivo"],
             ["El usuario abre /login", "El usuario ingresa inactivo@gch.demo y su contraseña correcta", "El usuario presiona “Ingresar”"],
             ["El sistema muestra la pantalla de ingreso", "El sistema valida la contraseña y detecta que el usuario está inactivo", "El sistema impide el ingreso e informa el motivo"],
             f"Mensaje mostrado: “{d('T03')}”", ["T03"]),
        caso("TC-GCH-US1-E4", "Ingreso al sistema - Bloqueo", "Funcional", "Bloqueo del usuario tras cinco intentos fallidos.",
             ["El usuario debe estar registrado y activo"],
             ["El usuario ingresa cinco veces una contraseña incorrecta", "El usuario ingresa la contraseña correcta"],
             ["El sistema descuenta un intento por cada error y al quinto bloquea al usuario por 15 minutos", "El sistema rechaza el ingreso mientras dure el bloqueo"],
             f"Tras el quinto error y al reintentar con la clave correcta el sistema mostró: “{d('T24')}”", ["T24"]),
        caso("TC-GCH-US1-E5", "Usuarios y permisos - Desbloquear", "Funcional", "El superusuario desbloquea a un usuario bloqueado.",
             [SUPER, "El usuario consulta@gch.demo debe estar bloqueado por intentos fallidos"],
             ["El superusuario abre la ficha del usuario en Usuarios y permisos", "El superusuario presiona “Desbloquear”", "El usuario ingresa con su contraseña correcta"],
             ["El sistema muestra la insignia “Bloqueado por intentos fallidos”", "El sistema anula el bloqueo", "El sistema permite el ingreso y muestra el Tablero"],
             f"La insignia de bloqueo desapareció y el usuario ingresó a {d('T56')}.", ["T56"]),
        caso("TC-GCH-US1-E6", "Seguridad - Ruta privada sin sesión", "Funcional", "Las pantallas internas exigen una sesión.",
             ["No debe haber una sesión iniciada en el navegador"],
             ["El usuario escribe en el navegador la dirección /app/candidatos"],
             ["El sistema redirige al login conservando la página pedida para volver luego del ingreso"],
             f"Redirección a {d('T27')}.", ["T27"]),
        caso("TC-GCH-US1-E7", "Ingreso al sistema - Cerrar sesión", "Funcional", "Cerrar sesión invalida el acceso.",
             [SUPER],
             ["El superusuario presiona “Cerrar sesión” en el menú lateral", "El usuario intenta abrir /app/vacantes"],
             ["El sistema revoca la sesión y muestra el login", "El sistema exige ingresar nuevamente"],
             f"Al pedir /app/vacantes el sistema redirigió a {d('T26')}.", ["T26"]),
    ]),
    ("Portal de empleo", [
        caso("TC-GCH-US2-E1", "Portal de empleo - Vacantes", "Funcional", "Consulta pública de vacantes abiertas.",
             ["Deben existir vacantes abiertas, en selección y cerradas"],
             ["El candidato abre la página principal", "El candidato abre una vacante cancelada y su formulario"],
             ["El sistema lista solo las vacantes abiertas o en selección", "El sistema indica que la vacante cerrada no recibe postulaciones"],
             f"Se listaron {d('T28')}; la vacante cancelada #7 mostró el aviso de que ya no recibe postulaciones.", ["T28"]),
        caso("TC-GCH-US2-E2", "Portal de empleo - Postulación por formulario", "Funcional", "Postulación completando el formulario.",
             ["La vacante #8 (Recolector) debe estar abierta"],
             ["El candidato presiona “Postularme” en la vacante", "El candidato completa datos personales, nivel educativo, años, disponibilidad, resumen, formación y competencias", "El candidato responde el cuestionario y acepta el tratamiento de datos", "El candidato presiona “Enviar postulación”"],
             ["El sistema muestra el formulario con la modalidad “Completar formulario”", "El sistema valida los datos", "El sistema registra candidato, postulación y respuestas y calcula el puntaje", "El sistema muestra el número de postulación"],
             f"Postulación registrada con el número {d('T12')}.", ["T12"]),
        caso("TC-GCH-US2-E3", "Portal de empleo - Postulación con CV", "Funcional", "Postulación subiendo solo el CV.",
             ["La vacante #3 debe estar abierta", "El candidato debe tener su CV en PDF"],
             ["El candidato elige “Solo subir mi CV”", "El candidato ingresa nombres, apellidos y correo y arrastra su CV", "El candidato responde el cuestionario, acepta el tratamiento de datos y presiona “Enviar postulación”"],
             ["El sistema muestra los campos mínimos y la zona de carga", "El sistema valida el archivo y extrae su texto", "El sistema registra la postulación, detecta el perfil y muestra el número de postulación"],
             f"Postulación registrada con el número {d('T13')}; el perfil se completó con nivel educativo, años y competencias detectados en el CV.", ["T13"]),
        caso("TC-GCH-US2-E4", "Portal de empleo - Validaciones", "Funcional", "Campos obligatorios y consentimiento.",
             ["La vacante debe estar abierta"],
             ["El candidato abre el formulario de postulación", "El candidato intenta enviar el formulario vacío"],
             ["El sistema marca los campos obligatorios", "El sistema no envía la postulación sin nombres, correo, nivel, años y consentimiento"],
             f"El formulario no se envió ({d('T14')}).", ["T14"]),
        caso("TC-GCH-US2-E5", "Portal de empleo - Postulación duplicada", "Funcional", "Un mismo correo no se postula dos veces a la vacante.",
             ["El correo andrea.morales@correo.sv debe estar postulado a la vacante #2"],
             ["El candidato completa la postulación a la vacante #2 con ese correo", "El candidato presiona “Enviar postulación”"],
             ["El sistema valida los datos", "El sistema rechaza la postulación e informa el motivo"],
             f"Mensaje mostrado: “{d('T29')}”", ["T29"]),
        caso("TC-GCH-US2-E6", "Portal de empleo - Formato de archivo", "Funcional", "La zona de carga rechaza formatos no admitidos.",
             ["El candidato debe estar en el formulario de postulación"],
             ["El candidato intenta adjuntar un archivo .exe"],
             ["El sistema no agrega el archivo e informa que el formato no es admitido"],
             f"Mensaje mostrado: “{d('T30')}”", ["T30"], "El servidor valida además el tipo real por su contenido (firma del archivo)."),
    ]),
    ("Vacantes y ranking ATS", [
        caso("TC-GCH-US3-E1", "Vacantes - Alta", "Funcional", "Alta de una vacante con cuestionario de filtro.",
             ["El usuario rrhh.admin@gch.demo debe estar ingresado (permiso vacantes.crear)"],
             ["El usuario presiona “Nueva vacante”", "El usuario elige el puesto, las plazas y agrega dos preguntas (una Sí/No excluyente y una numérica con mínimo 3)", "El usuario presiona “Publicar vacante”"],
             ["El sistema muestra el formulario de vacante", "El sistema valida las preguntas", "El sistema registra la vacante y muestra su ranking"],
             f"Se creó la {d('T31')} con 2 preguntas de filtro.", ["T31"]),
        caso("TC-GCH-US3-E2", "Vacantes - Modificación", "Funcional", "Edición de la vacante y orden de las preguntas.",
             ["La vacante debe existir", "El usuario debe tener el permiso vacantes.editar"],
             ["El usuario presiona “Editar”", "El usuario sube la segunda pregunta y cambia las plazas a 2", "El usuario presiona “Guardar cambios”"],
             ["El sistema muestra la vacante con sus preguntas", "El sistema reordena y valida", "El sistema guarda los cambios y recalcula el ranking"],
             f"La vacante se guardó y muestra {d('T32')}.", ["T32"]),
        caso("TC-GCH-US3-E3", "Vacantes - Ranking ATS", "Funcional", "Ranking explicable de los postulantes.",
             ["La vacante #3 debe tener postulaciones"],
             ["El usuario abre la vacante desde el listado"],
             ["El sistema muestra los pesos, las palabras clave y el ranking con el detalle de cada criterio, los aptos primero y los descartados con su motivo"],
             "El ranking mostró posición, puntaje total, detalle de los cinco criterios y, para los descartados, motivos como “Nivel educativo menor al obligatorio” o “Respuesta excluyente”.", ["T17"]),
        caso("TC-GCH-US3-E4", "Vacantes - Filtros ATS", "Funcional", "Filtrado del ranking.",
             ["La vacante #2 debe tener postulaciones"],
             ["El usuario marca “Solo aptos” y busca un término en el CV", "El usuario presiona “Filtrar”"],
             ["El sistema aplica los filtros", "El sistema muestra solo los aptos que contienen el término"],
             f"El ranking quedó con {d('T18')} de 8 postulantes.", ["T18"]),
        caso("TC-GCH-US3-E5", "Vacantes - Filtro sin resultados", "Funcional", "Aviso cuando ningún postulante cumple los filtros.",
             ["La vacante #2 debe tener postulaciones"],
             ["El usuario filtra con puntaje mínimo 100 y solo aptos"],
             ["El sistema muestra el aviso “Sin resultados”"],
             f"Se mostró “Sin resultados” ({d('T59')}).", ["T59"]),
        caso("TC-GCH-US3-E6", "Vacantes - Cambio de estado", "Funcional", "Preselección de un postulante con comentario.",
             ["El usuario reclutador@gch.demo debe estar ingresado (permiso candidatos.cambiar_estado)"],
             ["El usuario elige “Preseleccionar” en una postulación en proceso", "El usuario escribe un comentario y presiona “Aplicar”"],
             ["El sistema actualiza el estado", "El sistema registra el cambio en el historial con usuario, fecha y comentario"],
             f"Mensaje “{d('T17')}”; el historial guardó el usuario y el comentario.", ["T17"]),
        caso("TC-GCH-US3-E7", "Vacantes - Recalcular", "Funcional", "Recálculo del ranking.",
             ["El usuario debe tener el permiso vacantes.recalcular"],
             ["El usuario presiona “Recalcular ranking”"],
             ["El sistema vuelve a ponderar todas las postulaciones e informa cuántas procesó"],
             f"Mensaje: “{d('T34')}”", ["T34"], "La vacante recién creada todavía no tenía postulaciones."),
        caso("TC-GCH-US3-E8", "Vacantes - Exportar", "Funcional", "Exportación del ranking a CSV.",
             ["El usuario debe tener el permiso candidatos.exportar"],
             ["El usuario presiona “Exportar CSV” en la vacante #2"],
             ["El sistema descarga un CSV con el ranking y los filtros aplicados"],
             f"Respuesta {d('T19')}.", ["T19"]),
        caso("TC-GCH-US3-E9", "Vacantes - Cierre", "Funcional", "Cierre de una vacante.",
             ["El usuario debe tener el permiso vacantes.cerrar"],
             ["El usuario elige “Cubierta (cerrar)”", "El usuario presiona “Cambiar estado”"],
             ["El sistema cierra la vacante con fecha de cierre", "La vacante deja de recibir postulaciones"],
             f"{d('T33')}.", ["T33"]),
    ]),
    ("Candidatos", [
        caso("TC-GCH-US4-E1", "Candidatos - Alta", "Funcional", "Alta manual de un candidato.",
             ["El usuario debe tener el permiso candidatos.crear"],
             ["El usuario presiona “Nuevo candidato”", "El usuario completa los datos y el consentimiento", "El usuario presiona “Crear candidato”"],
             ["El sistema muestra el formulario", "El sistema valida correo y documento únicos", "El sistema registra al candidato y muestra su perfil"],
             f"Se creó el {d('T35')}.", ["T35"]),
        caso("TC-GCH-US4-E2", "Candidatos - Modificación", "Funcional", "Edición de los datos del candidato.",
             ["El candidato debe existir", "El usuario debe tener el permiso candidatos.editar"],
             ["El usuario presiona “Editar”", "El usuario cambia la ciudad", "El usuario presiona “Guardar cambios”"],
             ["El sistema muestra los datos actuales", "El sistema valida", "El sistema guarda y recalcula sus puntajes"],
             f"El perfil ({d('T36')}) muestra la nueva ciudad.", ["T36"]),
        caso("TC-GCH-US4-E3", "Candidatos - Evaluar competencia", "Funcional", "Evaluación de una competencia por RRHH.",
             ["El candidato debe existir", "El usuario debe tener el permiso candidatos.editar"],
             ["El usuario elige una competencia y un nivel en el perfil", "El usuario presiona “Evaluar”"],
             ["El sistema guarda la competencia con origen “Evaluada por RRHH” y recalcula los puntajes"],
             f"Se registró {d('T37')}.", ["T37"]),
        caso("TC-GCH-US4-E4", "Candidatos - Postular", "Funcional", "Postulación de un candidato desde su perfil.",
             ["Debe existir una vacante abierta a la que no esté postulado"],
             ["El usuario elige la vacante #2 en el perfil", "El usuario presiona “Postular”"],
             ["El sistema registra la postulación, calcula e informa el puntaje"],
             f"Mensaje: “{d('T38')}”", ["T38"]),
        caso("TC-GCH-US4-E5", "Candidatos - Baja", "Funcional", "Eliminación de un candidato.",
             ["El usuario debe tener el permiso candidatos.eliminar"],
             ["El usuario presiona “Eliminar definitivamente” en el perfil", "El usuario confirma"],
             ["El sistema pide confirmación", "El sistema borra perfil, documentos y postulaciones y vuelve al listado"],
             f"El candidato se eliminó y el sistema mostró {d('T39')}.", ["T39"]),
    ]),
    ("Búsqueda de talento", [
        caso("TC-GCH-US5-E1", "Búsqueda de talento", "Funcional", "Ranking de toda la base para un puesto y postulación.",
             ["El usuario debe tener el módulo Búsqueda de talento y el permiso candidatos.editar"],
             ["El usuario abre Búsqueda de talento", "El usuario elige el puesto Analista Programador", "El usuario presiona “Postular” en un candidato no postulado"],
             ["El sistema muestra los tres mejores de cada puesto", "El sistema rankea a toda la base contra el puesto", "El sistema registra la postulación y marca al candidato como postulado"],
             f"{d('T40')}.", ["T40"]),
    ]),
    ("Repositorio de CV", [
        caso("TC-GCH-US6-E1", "Repositorio de CV - Carga", "Funcional", "Carga múltiple de CV con postulación automática.",
             ["El usuario reclutador@gch.demo debe estar ingresado (permiso documentos.subir)"],
             ["El usuario arrastra un CV en TXT sin correo y un CV en DOCX", "El usuario elige la vacante #1 y presiona “Subir 2 archivos”"],
             ["El sistema muestra el avance de cada archivo", "El sistema crea o asocia los candidatos, los postula y avisa los datos no detectados"],
             f"Resultado: {d('T15')}.", ["T15"]),
        caso("TC-GCH-US6-E2", "Repositorio de CV - Duplicado", "Funcional", "Un mismo archivo no se carga dos veces.",
             ["El CV ya debe estar cargado para el candidato"],
             ["El usuario vuelve a subir el mismo archivo"],
             ["El sistema rechaza la carga e informa el motivo"],
             f"Mensaje: “{d('T15b')}”", ["T15b"]),
        caso("TC-GCH-US6-E3", "Repositorio de CV - Búsqueda", "Funcional", "Búsqueda de texto completo en los CV.",
             ["Deben existir CV con texto extraído"],
             ["El usuario busca la frase “control de calidad” entre comillas"],
             ["El sistema muestra los documentos que la contienen con las coincidencias resaltadas"],
             f"Se mostraron {d('T16')}.", ["T16"]),
        caso("TC-GCH-US6-E4", "Repositorio de CV - Ver y descargar", "Funcional", "Visualización y descarga de un CV.",
             ["El usuario debe tener el permiso documentos.descargar"],
             ["El usuario presiona “Ver” y luego “Descargar” en un CV"],
             ["El sistema abre el PDF en el navegador y luego lo descarga como archivo"],
             f"Respuestas: {d('T41')}.", ["T41"]),
        caso("TC-GCH-US6-E5", "Repositorio de CV - Baja", "Funcional", "Eliminación de un documento.",
             ["El usuario debe tener el permiso documentos.eliminar"],
             ["El usuario busca “Carta”", "El usuario presiona “Eliminar” y confirma"],
             ["El sistema pide confirmación", "El sistema elimina el documento y recalcula el puntaje del candidato"],
             f"{d('T42')}.", ["T42"]),
    ]),
    ("Puestos y perfil ATS", [
        caso("TC-GCH-US7-E1", "Puestos - Palabra clave", "Funcional", "Alta de una palabra clave del ATS.",
             ["El usuario analista@gch.demo debe estar ingresado (permiso puestos.configurar_ats)"],
             ["El usuario abre el puesto Analista Programador", "El usuario ingresa “Docker” con sinónimos y presiona “Agregar palabra clave”"],
             ["El sistema muestra la configuración ATS", "El sistema guarda el término y recalcula las vacantes del puesto"],
             f"Mensaje: “{d('T20')}” con la cantidad de postulaciones recalculadas.", ["T20"]),
        caso("TC-GCH-US7-E2", "Puestos - Pesos inválidos", "Funcional", "Los pesos deben sumar 100%.",
             ["El usuario debe tener el permiso puestos.configurar_ats"],
             ["El usuario cambia el peso de Educación a 50%"],
             ["El sistema muestra la suma en rojo y deshabilita “Guardar pesos”"],
             f"Se mostró “{d('T43')}” y el botón quedó deshabilitado.", ["T43"], "La base también lo impide con el trigger trg_criterio_ponderacion_biu."),
        caso("TC-GCH-US7-E3", "Puestos - Pesos válidos", "Funcional", "Guardado de pesos personalizados.",
             ["El usuario debe tener el permiso puestos.configurar_ats"],
             ["El usuario ingresa 15, 20, 35, 20 y 10%", "El usuario presiona “Guardar pesos”"],
             ["El sistema guarda los pesos y recalcula las vacantes del puesto"],
             f"Mensaje: “{d('T44')}”", ["T44"]),
        caso("TC-GCH-US7-E4", "Puestos - Competencia requerida", "Funcional", "Alta de una competencia requerida.",
             ["El usuario debe tener el permiso puestos.configurar_ats"],
             ["El usuario elige una competencia y el nivel requerido", "El usuario presiona “Agregar o actualizar”"],
             ["El sistema agrega la competencia al perfil y recalcula"],
             f"Se agregó {d('T45')}.", ["T45"]),
        caso("TC-GCH-US7-E5", "Puestos - Requisitos", "Funcional", "Modificación de los años mínimos de experiencia.",
             ["El usuario debe tener el permiso puestos.configurar_ats"],
             ["El usuario cambia los años mínimos a 2", "El usuario presiona “Guardar requisitos”"],
             ["El sistema guarda el requisito excluyente y recalcula"],
             f"Mensaje: “{d('T46')}”", ["T46"]),
    ]),
    ("Empleados", [
        caso("TC-GCH-US8-E1", "Empleados", "Funcional", "Consulta de empleados, brechas y exportación.",
             ["El usuario debe tener el módulo Empleados y el permiso empleados.exportar"],
             ["El usuario abre Empleados", "El usuario abre la ficha de un empleado", "El usuario presiona “Exportar CSV”"],
             ["El sistema lista al personal con su puesto", "El sistema muestra historial, competencias, capacitaciones y brechas", "El sistema descarga el CSV"],
             f"Resultado: {d('T47')}.", ["T47"]),
    ]),
    ("Explorador de datos", [
        caso("TC-GCH-US9-E1", "Explorador - Consulta", "Funcional", "Filtrado y orden de una tabla.",
             ["El usuario analista@gch.demo debe estar ingresado"],
             ["El usuario abre la tabla competencia", "El usuario filtra la columna nombre por “SQL” y ordena por id descendente"],
             ["El sistema muestra las filas que cumplen el filtro en el orden pedido"],
             f"Se mostró {d('T48')}.", ["T48"]),
        caso("TC-GCH-US9-E2", "Explorador - Alta de fila", "Funcional", "Inserción de una fila.",
             ["El usuario debe tener tabla.competencia.escribir"],
             ["El usuario presiona “Nueva fila”", "El usuario completa nombre, tipo y categoría", "El usuario presiona “Insertar fila”"],
             ["El sistema muestra un formulario según los tipos de cada columna", "El sistema valida en la base", "El sistema inserta la fila y la muestra"],
             f"La fila se creó: {d('T49')}.", ["T49"]),
        caso("TC-GCH-US9-E3", "Explorador - Baja de fila", "Funcional", "Eliminación de una fila.",
             ["La fila debe existir y no tener filas dependientes"],
             ["El usuario presiona “Eliminar fila” y confirma"],
             ["El sistema elimina la fila y vuelve a la tabla"],
             f"El sistema volvió a {d('T50')}.", ["T50"]),
        caso("TC-GCH-US9-E4", "Explorador - Reglas de la base", "Integridad", "La base rechaza datos que violan una regla de negocio.",
             ["El usuario debe tener tabla.condicion_trabajo.escribir"],
             ["El usuario edita una condición de trabajo y pone 150% de tiempo", "El usuario presiona “Guardar cambios”"],
             ["El sistema envía el cambio a la base", "La base lo rechaza y el sistema muestra el mensaje del trigger"],
             d("T21"), ["T21"]),
        caso("TC-GCH-US9-E5", "Explorador - Sin permiso", "Funcional", "Acceso a una tabla sin permiso de lectura.",
             ["El usuario analista@gch.demo no tiene tabla.usuario.leer"],
             ["El usuario abre /app/datos/usuario"],
             ["El sistema muestra la pantalla de acceso denegado con el permiso faltante"],
             f"Redirección a {d('T22')}.", ["T22"]),
        caso("TC-GCH-US9-E6", "Explorador - Tablas de seguridad", "Integridad", "Las tablas de seguridad son de solo lectura y ocultan el hash.",
             [SUPER],
             ["El superusuario abre la tabla usuario en el explorador"],
             ["El sistema la muestra en “Solo lectura” y sin la columna hash_contrasena"],
             f"Se mostró {d('T22b')} en solo lectura y sin la columna de contraseñas.", ["T22b"]),
    ]),
    ("Usuarios y permisos", [
        caso("TC-GCH-US10-E1", "Usuarios - Alta", "Funcional", "Alta de un usuario con rol.",
             [SUPER],
             ["El superusuario presiona “Nuevo usuario”", "El superusuario ingresa nombre, correo, contraseña inicial y marca el rol Consulta", "El superusuario presiona “Crear usuario”"],
             ["El sistema muestra el formulario", "El sistema valida la contraseña y el correo", "El sistema crea el usuario y abre su ficha"],
             f"Se creó el usuario y se abrió {d('T06')}.", ["T06"]),
        caso("TC-GCH-US10-E2", "Usuarios - Conceder permiso", "Funcional", "Conceder un botón a un usuario.",
             [SUPER, "El usuario de prueba debe tener solo el rol Consulta"],
             ["El superusuario elige “Conceder” en candidatos.exportar", "El superusuario presiona “Guardar permisos individuales”", "El usuario ingresa y abre Candidatos"],
             ["El sistema guarda la excepción", "El sistema recalcula sus permisos efectivos", "El usuario ve el botón “Exportar CSV” y no ve “Nuevo candidato”"],
             f"{d('T07')}; el usuario vio Exportar CSV y no Nuevo candidato ({d('T08')}).", ["T07", "T08"]),
        caso("TC-GCH-US10-E3", "Usuarios - Denegar permiso", "Funcional", "Denegar un módulo que el rol otorga.",
             [SUPER],
             ["El superusuario elige “Denegar” en modulo.talento para el reclutador y guarda", "El reclutador ingresa al sistema"],
             ["El sistema guarda la excepción", "El menú del reclutador no muestra Búsqueda de talento"],
             f"Menú del reclutador: {d('T53')}.", ["T53", "T10"], "El usuario consulta@gch.demo de los datos de demostración también verificó un permiso concedido (Talento) y uno denegado (Empleados)."),
        caso("TC-GCH-US10-E4", "Seguridad - Módulo no autorizado", "Funcional", "Acceso denegado a un módulo sin permiso.",
             ["El usuario con rol Consulta debe estar ingresado"],
             ["El usuario abre /app/seguridad"],
             ["El sistema muestra la pantalla de acceso denegado"],
             f"Redirección a {d('T09')}.", ["T09"]),
        caso("TC-GCH-US10-E5", "Seguridad - API protegida", "Funcional", "Las rutas de exportación y descarga validan permisos.",
             ["El usuario consulta@gch.demo debe estar ingresado (sin candidatos.exportar ni documentos.descargar)"],
             ["El usuario pide /api/exportar/ranking?vacante=2", "El usuario pide /api/documentos/1"],
             ["El sistema responde 403 a ambas solicitudes"],
             f"Respuestas: {d('T11')}.", ["T11"]),
        caso("TC-GCH-US10-E6", "Roles - Alta", "Funcional", "Alta de un rol con permisos.",
             [SUPER],
             ["El superusuario presiona “Nuevo rol”", "El superusuario ingresa nombre y descripción y marca módulos", "El superusuario presiona “Crear rol”"],
             ["El sistema muestra la matriz de permisos", "El sistema valida el nombre único", "El sistema crea el rol"],
             f"Se creó el {d('T51')}.", ["T51"]),
        caso("TC-GCH-US10-E7", "Roles - Baja", "Funcional", "Protección de roles del sistema y baja de un rol libre.",
             [SUPER],
             ["El superusuario abre un rol del sistema", "El superusuario abre el rol nuevo y presiona “Eliminar rol”"],
             ["El sistema no ofrece eliminar roles del sistema", "El sistema elimina el rol sin usuarios"],
             f"{d('T52')}.", ["T52"]),
        caso("TC-GCH-US10-E8", "Usuarios - Protección del superusuario", "Funcional", "El superusuario no puede desactivarse.",
             [SUPER],
             ["El superusuario abre su propia ficha", "El superusuario desmarca “Usuario activo” y guarda"],
             ["El sistema rechaza el cambio e informa el motivo"],
             f"Mensaje: “{d('T54')}”", ["T54"], "La base además impide desactivar al último superusuario activo (trg_usuario_proteger_bud)."),
        caso("TC-GCH-US10-E9", "Usuarios - Revocar sesiones", "Funcional", "Cierre remoto de las sesiones de un usuario.",
             [SUPER, "El reclutador debe tener una sesión abierta"],
             ["El superusuario presiona “Cerrar todas sus sesiones” en la ficha del reclutador", "El reclutador intenta navegar"],
             ["El sistema revoca las sesiones", "El sistema obliga al reclutador a ingresar de nuevo"],
             f"El reclutador fue enviado a {d('T55')}.", ["T55"]),
    ]),
    ("Auditoría y perfil", [
        caso("TC-GCH-US11-E1", "Auditoría", "Funcional", "Registro y filtrado de la auditoría.",
             [SUPER, "Deben haberse producido ingresos y un bloqueo"],
             ["El superusuario abre Auditoría", "El superusuario filtra por la acción INICIO_SESION y luego por BLOQUEO_USUARIO"],
             ["El sistema muestra los eventos con usuario, fecha, entidad, detalle e IP"],
             f"Se listaron {d('T57')} y {d('T25')} de bloqueo.", ["T57", "T25"]),
        caso("TC-GCH-US12-E1", "Mi perfil - Contraseña", "Funcional", "Cambio de la contraseña propia.",
             ["El usuario debe estar ingresado"],
             ["El usuario abre Mi perfil", "El usuario ingresa la contraseña actual y dos veces la nueva", "El usuario presiona “Actualizar contraseña”"],
             ["El sistema muestra el formulario", "El sistema valida la contraseña actual y la fortaleza de la nueva", "El sistema la actualiza y cierra sus otras sesiones"],
             "Mensaje: “Contraseña actualizada.”", ["T23"]),
        caso("TC-GCH-US12-E2", "Mi perfil - Contraseña incorrecta", "Funcional", "Rechazo con la contraseña actual incorrecta.",
             ["El usuario debe estar ingresado"],
             ["El usuario ingresa una contraseña actual incorrecta y presiona “Actualizar contraseña”"],
             ["El sistema no cambia la contraseña e informa el error"],
             f"Mensaje: “{d('T58')}”", ["T58"]),
    ]),
    ("Despliegue y base de datos", [
        caso("TC-GCH-US13-E1", "Despliegue - Docker", "Aceptación", "La plataforma se levanta con Docker.",
             ["Docker Desktop instalado", "Archivo .env completo"],
             ["El usuario ejecuta docker compose up -d --build", "El usuario abre http://localhost:3000 y http://localhost:5050"],
             ["Se construye la imagen y se inician db, app y pgadmin", "La aplicación crea el esquema y el superusuario y responde; pgAdmin muestra su login"],
             "Imagen gestion-capital-humano:1.0.0 (378 MB). Servicios db y app en estado healthy; la app ejecutó los 4 scripts, creó el superusuario y convirtió 26 CV a PDF; /login respondió 200 y pgAdmin respondió 200. Las 60 pruebas de punta a punta se aprobaron contra esta instalación.",
             [], "El puerto de la base se cambió a 5440 porque el 5434 estaba ocupado por otro proyecto; es configurable con DB_PORT."),
        caso("TC-GCH-US13-E2", "Despliegue - Next.js", "Aceptación", "La plataforma se levanta con Next.js.",
             ["Node.js 22.9 o superior", "PostgreSQL 17 o 18 accesible"],
             ["El usuario ejecuta npm install y npm run db:setup", "El usuario ejecuta npm run dev (o npm run build y npm start)"],
             ["El script crea el esquema, los datos y el superusuario", "La aplicación queda disponible y operativa"],
             "db:setup ejecutó los 4 scripts y creó el superusuario; npm run dev respondió en el puerto indicado y npm run build compiló las 39 rutas sin errores. Las mismas baterías de prueba se aprobaron también en modo desarrollo.",
             [], "", entorno="Next.js local (desarrollo)", base="gestion_capital_humano (PostgreSQL 18.1 local)"),
        caso("TC-GCH-US13-E3", "Base de datos - Compatibilidad", "Integridad", "Los scripts funcionan en PostgreSQL 17 y 18 y pueblan todas las tablas.",
             ["Servidores PostgreSQL 17 y 18 disponibles"],
             ["El usuario ejecuta los scripts 01 a 04 en cada versión", "El usuario cuenta las filas de cada tabla"],
             ["Los scripts terminan sin errores", "Las 60 tablas tienen datos; hay 10 vistas y 13 triggers"],
             "PostgreSQL 17.5 y 18.1: sin errores; 60 tablas con filas, 10 vistas, 13 triggers y 148 permisos. En Docker (PostgreSQL 18.7): 60 de 60 tablas con filas.",
             [], "", entorno="PostgreSQL 17.5 y 18.1 locales"),
        caso("TC-GCH-US13-E4", "Base de datos - pgAdmin", "Aceptación", "Las tablas se ven desde pgAdmin.",
             ["Servicios db y pgadmin iniciados"],
             ["El usuario ingresa a pgAdmin con PGADMIN_DEFAULT_EMAIL", "El usuario abre el servidor GCH Talento (Docker) con POSTGRES_PASSWORD", "El usuario despliega Schemas, gestion_puestos_rnpn, Tables"],
             ["pgAdmin muestra el servidor registrado", "pgAdmin se conecta a la base", "pgAdmin lista las 60 tablas del esquema"],
             "El servidor “GCH Talento (Docker)” quedó registrado automáticamente (host db, base gestion_capital_humano, usuario gch), verificado con setup.py dump-servers.",
             [], "La conexión desde la interfaz de pgAdmin requiere ingresar la contraseña de la base; ese paso no se automatizó."),
        caso("TC-GCH-US13-E5", "Base de datos - Historial", "Integridad", "El trigger de historial registra quién cambió cada estado.",
             ["Deben existir cambios de estado hechos desde la aplicación"],
             ["El usuario consulta historial_postulacion en pgAdmin"],
             ["Cada cambio tiene estado anterior, nuevo, comentario, usuario y fecha"],
             "45 de 48 registros del historial tienen usuario asignado; los 3 restantes corresponden a la postulación cargada por el modelo base y a postulaciones del portal público.",
             [], ""),
    ]),
]

# Los casos se reparten en orden y en partes iguales (la diferencia es como mucho de uno)
TESTERS = [
    "HINOJOSA, Héctor Germán",
    "LIQUÍN, Arnaldo Fabricio L.",
    "PALMA, Emilce Rocío",
    "CARRIZO, Ramón Ángel Gabriel",
]
TODOS = [c for _, casos in HISTORIAS for c in casos]
_base, _resto = divmod(len(TODOS), len(TESTERS))
DISTRIBUCION = []
_inicio = 0
for _n, _tester in enumerate(TESTERS):
    _cantidad = _base + (1 if _n < _resto else 0)
    for _c in TODOS[_inicio:_inicio + _cantidad]:
        _c["tester"] = _tester
    DISTRIBUCION.append((_tester, _cantidad, TODOS[_inicio]["id"], TODOS[_inicio + _cantidad - 1]["id"]))
    _inicio += _cantidad

# Columnas de la planilla (17 cm): la cuarta entra el nombre de tester más largo en una línea
ANCHOS_CM = (3.3, 3.9, 3.6, 6.2)

# ------------------------------------------------------------------ PDF
registrar_fuentes()
E = estilos(titulos_centrados=True)
CAJA_SI = '<font name="Simbolos">☑</font>'
CAJA_NO = '<font name="Simbolos">☐</font>'


def aprobado(c) -> bool:
    return all(EJECUCION[p]["ok"] for p in c["pruebas"])


def lista(items):
    return "<br/>".join(f"&nbsp;&nbsp;{i}. {t}" for i, t in enumerate(items, 1))


def tabla_pdf(c):
    P = lambda t, s="celda": Paragraph(t, E[s])  # noqa: E731
    B = lambda t: Paragraph(t, E["celda_negrita"])  # noqa: E731
    V = lambda t: Paragraph(t, E["celda_izq"])  # noqa: E731
    tipos = " &nbsp; ".join(f"{CAJA_SI if c['tipo'] == t else CAJA_NO} {t}" for t in ("Unidad", "Integridad", "Funcional", "Aceptación"))
    ok = aprobado(c)
    filas = [
        # Los datos cortos de la cabecera van alineados a la izquierda (justificados dejan huecos al cortar la línea)
        [B("Id Caso de Prueba:"), V(c["id"]), B("Tester:"), V(c["tester"])],
        [B("Fecha:"), V(COMUN["fecha"]), B("Entorno:"), V(c.get("entorno", COMUN["entorno"]))],
        [B("Sistema:"), V(COMUN["sistema"]), B("Base de datos:"), V(c.get("base", COMUN["base"]))],
        [B("Versión:"), V(COMUN["version"]), B("Ciclo:"), V(COMUN["ciclo"])],
        [B("Revisión:"), V(COMUN["revision"]), B("Pantalla/Módulo/C.Uso:"), V(c["modulo"])],
        [B("Tipo de Prueba:"), P(tipos), "", ""],
        [B("Objetivo de la prueba:"), P(c["objetivo"]), "", ""],
        [P(f"<b>Prerrequisitos de la prueba:</b><br/>{lista(c['pre'])}"), "", "", ""],
        [P(f"<b>Procedimiento:</b><br/>{lista(c['proc'])}"), "", "", ""],
        [P(f"<b>Resultados esperados:</b><br/>{lista(c['esp'])}"), "", "", ""],
        [P(f"<b>Resultados obtenidos:</b> {c['obt']}"), "", "", ""],
        [P(f"<b>Observaciones:</b> {c['obs']}"), "", "", ""],
        [B("Resultado de la prueba:"), P(f"{CAJA_SI if ok else CAJA_NO} Aprobado &nbsp;&nbsp; {CAJA_NO if ok else CAJA_SI} No Aprobado"), "", ""],
    ]
    t = Table(filas, colWidths=[c * cm for c in ANCHOS_CM])
    estilo = [
        ("GRID", (0, 0), (-1, -1), 0.6, colors.black),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("SPAN", (1, 5), (3, 5)),
        ("SPAN", (1, 6), (3, 6)),
        ("SPAN", (1, 12), (3, 12)),
    ]
    estilo += [("SPAN", (0, i), (3, i)) for i in range(7, 12)]
    t.setStyle(TableStyle(estilo))
    return t


def encabezado(canvas, doc):
    canvas.saveState()
    canvas.setFont("TNR", 12)
    canvas.drawCentredString(A4[0] / 2, A4[1] - 1.3 * cm, "Gestión del Capital Humano - 2026 · GCH Talento")
    canvas.drawRightString(A4[0] - 2 * cm, 1.2 * cm, f"Página {doc.page}")
    canvas.restoreState()


doc = SimpleDocTemplate(str(DOCS / "Casos_de_Prueba.pdf"), pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=2.2 * cm, bottomMargin=2 * cm,
                        title="Casos de Prueba - GCH Talento", author="Grupo 7")
historia = [
    Spacer(1, 3 * cm),
    Paragraph("CASOS DE PRUEBA", E["portada_titulo"]),
    Paragraph("GCH Talento - Sistema de Gestión del Capital Humano y Ponderación de Candidatos", E["portada_titulo"]),
    Spacer(1, 0.8 * cm),
    Paragraph(f"Versión {COMUN['version']} · Ciclo {COMUN['ciclo']} · Revisión {COMUN['revision']} · {COMUN['fecha']}", E["portada"]),
    Spacer(1, 1.2 * cm),
    Paragraph("Introducción", E["titulo"]),
    Paragraph("Este documento registra el testing manual de cada funcionalidad de la plataforma con la plantilla de casos de prueba de la cátedra. Cada caso indica su objetivo, los prerrequisitos, el procedimiento, los resultados esperados y los obtenidos. Los casos funcionales se ejecutaron el 29/11/2026 sobre la imagen Docker de producción con los datos de demostración, siguiendo los mismos pasos que describe el procedimiento con un navegador Microsoft Edge automatizado; los resultados obtenidos transcriben lo que mostró el sistema.", E["texto"]),
    Paragraph("El superusuario es el definido en las variables SUPERADMIN_EMAIL y SUPERADMIN_PASSWORD del archivo .env; los usuarios de demostración usan la contraseña Demo2026!.", E["texto"]),
]
resumen = [["Historia de usuario", "Casos", "Aprobados"]]
for nombre, casos in HISTORIAS:
    resumen.append([nombre, str(len(casos)), str(sum(aprobado(c) for c in casos))])
total = sum(len(c) for _, c in HISTORIAS)
resumen.append(["Total", str(total), str(sum(aprobado(c) for _, cs in HISTORIAS for c in cs))])
tabla_resumen = Table([[Paragraph(x, E["celda_negrita"] if i in (0, len(resumen) - 1) else E["celda"]) for x in f] for i, f in enumerate(resumen)], colWidths=[10 * cm, 3 * cm, 3 * cm])
tabla_resumen.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.6, colors.black), ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0"))]))
filas_dist = [["Tester", "Casos", "Desde", "Hasta"]] + [[t, str(n), a, b] for t, n, a, b in DISTRIBUCION]
tabla_dist = Table(
    [[Paragraph(x, E["celda_negrita"] if i == 0 else E["celda"]) for x in f] for i, f in enumerate(filas_dist)],
    colWidths=[6.4 * cm, 1.8 * cm, 3.9 * cm, 3.9 * cm],
)
tabla_dist.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.6, colors.black), ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0"))]))
historia += [
    Paragraph("Resumen de la ejecución", E["titulo"]),
    tabla_resumen,
    Paragraph("Distribución de casos por tester", E["titulo"]),
    tabla_dist,
    PageBreak(),
]

for nombre, casos in HISTORIAS:
    historia.append(Paragraph(f"US {nombre} - Casos de Pruebas:", E["titulo"]))
    for c in casos:
        historia.append(KeepTogether([tabla_pdf(c), Spacer(1, 14)]))
doc.build(historia, onFirstPage=encabezado, onLaterPages=encabezado)

# ------------------------------------------------------------------ DOCX
documento = Document()
seccion = documento.sections[0]
seccion.page_height, seccion.page_width = Cm(29.7), Cm(21)
for lado in ("left_margin", "right_margin"):
    setattr(seccion, lado, Cm(2))
seccion.top_margin = seccion.bottom_margin = Cm(2)
normal = documento.styles["Normal"]
normal.font.name = "Times New Roman"
normal.font.size = Pt(12)
normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
seccion.header.paragraphs[0].text = "Gestión del Capital Humano - 2026 · GCH Talento"
seccion.header.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER


def parrafo(texto, negrita=False, tamano=12, centrado=False, justificado=True, contenedor=None):
    p = (contenedor or documento).add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER if centrado else (WD_ALIGN_PARAGRAPH.JUSTIFY if justificado else WD_ALIGN_PARAGRAPH.LEFT)
    r = p.add_run(texto)
    r.bold = negrita
    r.font.size = Pt(tamano)
    r.font.name = "Times New Roman"
    return p


def casilla(p, marcada, texto):
    r = p.add_run("☑ " if marcada else "☐ ")
    r.font.name = "Segoe UI Symbol"
    r.font.size = Pt(12)
    t = p.add_run(texto + "   ")
    t.font.name = "Times New Roman"
    t.font.size = Pt(12)


def celda(c, texto, negrita=False, izquierda=False):
    c.text = ""
    p = c.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT if izquierda else WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run(texto)
    r.bold = negrita
    r.font.name = "Times New Roman"
    r.font.size = Pt(12)
    return p


def bloque(c, titulo, items=None, texto=None):
    c.text = ""
    p = c.paragraphs[0]
    r = p.add_run(titulo)
    r.bold = True
    r.font.size = Pt(12)
    if texto is not None:
        r2 = p.add_run(" " + texto)
        r2.font.size = Pt(12)
    for i, item in enumerate(items or [], 1):
        q = c.add_paragraph()
        q.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        q.paragraph_format.left_indent = Cm(0.5)
        rr = q.add_run(f"{i}. {item}")
        rr.font.size = Pt(12)


def sombrear(c):
    tcPr = c._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), "E2E8F0")
    tcPr.append(shd)


parrafo("CASOS DE PRUEBA", negrita=True, tamano=14, centrado=True)
parrafo("GCH Talento - Sistema de Gestión del Capital Humano y Ponderación de Candidatos", negrita=True, tamano=14, centrado=True)
parrafo(f"Versión {COMUN['version']} · Ciclo {COMUN['ciclo']} · Revisión {COMUN['revision']} · {COMUN['fecha']}", centrado=True)
parrafo("Introducción", negrita=True, tamano=14, centrado=True)
parrafo("Este documento registra el testing manual de cada funcionalidad de la plataforma con la plantilla de casos de prueba de la cátedra. Los casos funcionales se ejecutaron el 29/11/2026 sobre la imagen Docker de producción con los datos de demostración, siguiendo los pasos del procedimiento con un navegador Microsoft Edge automatizado; los resultados obtenidos transcriben lo que mostró el sistema. El superusuario es el definido en SUPERADMIN_EMAIL y SUPERADMIN_PASSWORD; los usuarios de demostración usan la contraseña Demo2026!.")
parrafo("Resumen de la ejecución", negrita=True, tamano=14, centrado=True)
tr = documento.add_table(rows=len(resumen), cols=3)
tr.style = "Table Grid"
for i, fila in enumerate(resumen):
    for j, valor in enumerate(fila):
        celda(tr.cell(i, j), valor, negrita=i in (0, len(resumen) - 1))
        if i == 0:
            sombrear(tr.cell(i, j))

parrafo("Distribución de casos por tester", negrita=True, tamano=14, centrado=True)
td = documento.add_table(rows=len(filas_dist), cols=4)
td.style = "Table Grid"
for i, fila in enumerate(filas_dist):
    for j, valor in enumerate(fila):
        celda(td.cell(i, j), valor, negrita=i == 0)
        if i == 0:
            sombrear(td.cell(i, j))

for nombre, casos in HISTORIAS:
    documento.add_page_break()
    parrafo(f"US {nombre} - Casos de Pruebas:", negrita=True, tamano=14, centrado=True)
    for c in casos:
        t = documento.add_table(rows=13, cols=4)
        t.style = "Table Grid"
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        pares = [
            ("Id Caso de Prueba:", c["id"], "Tester:", c["tester"]),
            ("Fecha:", COMUN["fecha"], "Entorno:", c.get("entorno", COMUN["entorno"])),
            ("Sistema:", COMUN["sistema"], "Base de datos:", c.get("base", COMUN["base"])),
            ("Versión:", COMUN["version"], "Ciclo:", COMUN["ciclo"]),
            ("Revisión:", COMUN["revision"], "Pantalla/Módulo/C.Uso:", c["modulo"]),
        ]
        for i, (a, b, x, y) in enumerate(pares):
            celda(t.cell(i, 0), a, True)
            celda(t.cell(i, 1), b, izquierda=True)
            celda(t.cell(i, 2), x, True)
            celda(t.cell(i, 3), y, izquierda=True)
        celda(t.cell(5, 0), "Tipo de Prueba:", True)
        tipo = t.cell(5, 1).merge(t.cell(5, 3))
        tipo.text = ""
        for nombre_tipo in ("Unidad", "Integridad", "Funcional", "Aceptación"):
            casilla(tipo.paragraphs[0], c["tipo"] == nombre_tipo, nombre_tipo)
        celda(t.cell(6, 0), "Objetivo de la prueba:", True)
        celda(t.cell(6, 1).merge(t.cell(6, 3)), c["objetivo"])
        bloque(t.cell(7, 0).merge(t.cell(7, 3)), "Prerrequisitos de la prueba:", c["pre"])
        bloque(t.cell(8, 0).merge(t.cell(8, 3)), "Procedimiento:", c["proc"])
        bloque(t.cell(9, 0).merge(t.cell(9, 3)), "Resultados esperados:", c["esp"])
        bloque(t.cell(10, 0).merge(t.cell(10, 3)), "Resultados obtenidos:", texto=c["obt"])
        bloque(t.cell(11, 0).merge(t.cell(11, 3)), "Observaciones:", texto=c["obs"])
        celda(t.cell(12, 0), "Resultado de la prueba:", True)
        res = t.cell(12, 1).merge(t.cell(12, 3))
        res.text = ""
        ok = aprobado(c)
        casilla(res.paragraphs[0], ok, "Aprobado")
        casilla(res.paragraphs[0], not ok, "No Aprobado")
        for fila in t.rows:
            for k, ancho in enumerate(ANCHOS_CM):
                fila.cells[k].width = Cm(ancho)
        documento.add_paragraph()

documento.save(DOCS / "Casos_de_Prueba.docx")
print(f"Generados Casos_de_Prueba.pdf y .docx: {total} casos")
