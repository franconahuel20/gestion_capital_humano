-- =============================================================================
--  BASE DE DATOS: gestion_puestos_rnpn
--  04 - DATOS DE DEMOSTRACIÓN
--
--  Puebla las tablas de los bloques 9 a 11 y amplía los datos del modelo base
--  para que el ATS tenga vacantes, candidatos y postulaciones reales con las que
--  trabajar. Todos los nombres, documentos y correos son ficticios.
--
--  Usuarios de demostración (contraseña: Demo2026!):
--    rrhh.admin@gch.demo   Administrador de RRHH
--    reclutador@gch.demo   Reclutador
--    analista@gch.demo     Analista de puestos
--    consulta@gch.demo     Consulta
--    inactivo@gch.demo     Usuario desactivado (no puede ingresar)
--  El superusuario NO se crea aquí: lo crea scripts/setup/db-setup.mjs con las
--  variables SUPERADMIN_EMAIL y SUPERADMIN_PASSWORD del archivo .env.
--
--  Motor: PostgreSQL 17 / 18. Requiere 01, 02 y 03.
-- =============================================================================

SET client_encoding = 'UTF8';
SET client_min_messages = warning;

BEGIN;

SET search_path TO gestion_puestos_rnpn, public;

-- =============================================================================
--  MODELO BASE: más competencias, empleados y perfiles de puesto
-- =============================================================================

INSERT INTO competencia (id_competencia, nombre, tipo_competencia, categoria, descripcion) VALUES
(21,'Digitación rápida y precisa','ESPECIFICA','HABILIDAD','Ingreso de datos con velocidad y exactitud'),
(22,'Microsoft Office y hojas de cálculo','ESPECIFICA','CONOCIMIENTO','Word, Excel y herramientas de ofimática'),
(23,'Atención al detalle','GENERICA','ACTITUD','Revisión minuciosa y prevención de errores'),
(24,'Derecho de familia y registral','ESPECIFICA','CONOCIMIENTO','Normativa del Registro del Estado Familiar'),
(25,'Programación Java','ESPECIFICA','CONOCIMIENTO','Java SE/EE, Spring'),
(26,'Desarrollo web con JavaScript y TypeScript','ESPECIFICA','CONOCIMIENTO','Frontend y backend web'),
(27,'Lenguaje SQL','ESPECIFICA','CONOCIMIENTO','Consultas, vistas y procedimientos'),
(28,'Control de versiones con Git','ESPECIFICA','HABILIDAD','Ramas, revisiones y repositorios remotos'),
(29,'Soporte técnico a usuarios','ESPECIFICA','HABILIDAD','Mesa de ayuda y resolución de incidentes'),
(30,'Cableado estructurado','ESPECIFICA','CONOCIMIENTO','Normas de cableado y certificación de puntos de red'),
(31,'Escaneo y digitalización de documentos','ESPECIFICA','HABILIDAD','Operación de escáneres de producción'),
(32,'Control de calidad de datos','ESPECIFICA','HABILIDAD','Validación y depuración de información'),
(33,'Gestión de proyectos','GENERICA','HABILIDAD','Planificación y seguimiento de proyectos'),
(34,'Trabajo bajo presión','GENERICA','ACTITUD','Cumplimiento de metas en plazos exigentes'),
(35,'Manejo de vehículo (licencia liviana)','ESPECIFICA','HABILIDAD','Conducción de vehículo institucional');

-- En los perfiles cargados por el modelo base solo son indispensables las
-- competencias específicas; las genéricas suman puntaje pero no descartan.
UPDATE puesto_competencia pc SET es_indispensable = FALSE
FROM competencia c
WHERE c.id_competencia = pc.id_competencia AND c.tipo_competencia = 'GENERICA';
UPDATE puesto_competencia SET es_indispensable = FALSE
WHERE (id_puesto, id_competencia) IN ((1,12),(1,15),(1,16),(20,16));

-- Perfiles de los puestos con vacantes (4.2 / 4.3 competencias requeridas)
INSERT INTO puesto_competencia (id_puesto, id_competencia, nivel_requerido, es_indispensable) VALUES
-- Analista Programador
(19,25,4,TRUE),(19,27,4,TRUE),(19,9,4,FALSE),(19,26,3,FALSE),(19,28,3,FALSE),(19,14,3,FALSE),(19,2,3,FALSE),(19,16,3,FALSE),
-- Técnico en Soporte Informático
(3,18,4,TRUE),(3,19,4,FALSE),(3,29,4,TRUE),(3,30,3,FALSE),(3,17,3,FALSE),(3,1,3,FALSE),
-- Colaborador Jurídico
(10,24,4,TRUE),(10,32,3,FALSE),(10,23,4,FALSE),(10,3,3,FALSE),(10,22,3,FALSE),
-- Analista Informático
(8,27,4,TRUE),(8,32,4,FALSE),(8,9,3,FALSE),(8,4,4,FALSE),(8,22,3,FALSE),
-- Digitador
(12,21,4,TRUE),(12,23,4,FALSE),(12,22,2,FALSE),(12,34,3,FALSE),
-- Escaneador
(14,31,4,TRUE),(14,23,3,FALSE),
-- Recolector
(6,35,3,TRUE),(6,1,3,FALSE),(6,34,3,FALSE);

INSERT INTO requisito_educacion (id_puesto, id_nivel_educativo, descripcion, es_obligatorio) VALUES
(19,4,'Egresado o graduado de Ingeniería en Sistemas, Computación o afines.',TRUE),
(3, 2,'Técnico en Ingeniería de Hardware, Redes o afines.',TRUE),
(10,3,'Estudiante de cuarto año o egresado de Licenciatura en Ciencias Jurídicas.',TRUE),
(8, 3,'Estudiante universitario de Ingeniería en Sistemas o carreras afines.',TRUE),
(12,1,'Bachillerato en cualquier especialidad.',TRUE),
(14,1,'Bachillerato en cualquier especialidad.',TRUE),
(6, 1,'Bachillerato en cualquier especialidad.',TRUE);

INSERT INTO requisito_experiencia (id_puesto, anios_minimos, descripcion) VALUES
(19,2,'Dos años desarrollando aplicaciones con Java y bases de datos relacionales.'),
(3, 1,'Un año en soporte técnico o mantenimiento de equipos.'),
(10,1,'Un año en áreas jurídicas o registrales.'),
(8, 1,'Un año en análisis o control de calidad de datos.'),
(12,0,'No se requiere experiencia previa.'),
(14,0,'No se requiere experiencia previa.'),
(6, 1,'Un año en trabajo de campo.');

-- Más personal para el tablero, la ocupación de puestos y las brechas
INSERT INTO empleado (id_empleado, legajo, documento_identidad, nombres, apellidos, correo, telefono, fecha_nacimiento, fecha_ingreso) VALUES
( 5,'E0005','05123456-7','Roberto Carlos','Alvarado Peña','ralvarado@rnpn.gob.sv','7012-3456','1996-04-18','2022-03-01'),
( 6,'E0006','06234567-8','Laura Beatriz','Mejía Orellana','lmejia@rnpn.gob.sv','7123-4567','1985-09-03','2010-02-01'),
( 7,'E0007','07345678-9','Diego Armando','Rivas Portillo','drivas@rnpn.gob.sv','7234-5678','1991-12-11','2016-08-16'),
( 8,'E0008','08456789-0','Claudia Ivette','Serrano Díaz','cserrano@rnpn.gob.sv','7345-6789','1979-06-27','2008-05-05'),
( 9,'E0009','09567890-1','Marvin Josué','Hernández Guzmán','mhernandez@rnpn.gob.sv','7456-7890','1983-02-14','2011-01-10'),
(10,'E0010','10678901-2','Lorena Michelle','Paz Escobar','lpaz@rnpn.gob.sv','7567-8901','1994-10-08','2019-04-01'),
(11,'E0011','11789012-3','Julio César','Velásquez Arias','jvelasquez@rnpn.gob.sv','7678-9012','1990-07-21','2015-09-14'),
(12,'E0012','12890123-4','Brenda Lisseth','Cañas Molina','bcanas@rnpn.gob.sv','7789-0123','1997-03-30','2021-06-01'),
(13,'E0013','13901234-5','Fátima Alejandra','Orellana Ruiz','forellana@rnpn.gob.sv','7890-1234','1999-11-19','2023-01-09'),
(14,'E0014','14012345-6','Nelson Ulises','Barrera Montes','nbarrera@rnpn.gob.sv','7901-2345','1988-05-02','2014-03-03');

INSERT INTO ocupacion_puesto (id_ocupacion, id_empleado, id_puesto, fecha_inicio, motivo_movimiento, salario_asignado) VALUES
( 4, 5,12,'2022-03-01','INGRESO',520),
( 5, 8,15,'2008-05-05','INGRESO',2100),
( 6, 9,18,'2011-01-10','INGRESO',2000),
( 7,10,19,'2019-04-01','INGRESO',950),
( 8,11, 3,'2015-09-14','INGRESO',780),
( 9,12,10,'2021-06-01','INGRESO',820),
(10,13,12,'2023-01-09','INGRESO',480),
(11,14, 6,'2014-03-03','INGRESO',450);

INSERT INTO empleado_competencia (id_empleado, id_competencia, nivel_actual, fecha_evaluacion) VALUES
(10,25,4,'2026-06-30'),(10,27,3,'2026-06-30'),(10,9,4,'2026-06-30'),(10,28,4,'2026-06-30'),
(11,18,4,'2026-06-30'),(11,29,3,'2026-06-30'),(11,30,2,'2026-06-30'),
(12,24,3,'2026-06-30'),(12,23,4,'2026-06-30'),
(5,21,4,'2026-06-30'),(5,27,3,'2026-06-30'),(13,21,3,'2026-06-30');

INSERT INTO capacitacion (id_capacitacion, nombre, modalidad, horas, fecha_inicio, fecha_fin, proveedor) VALUES
(2,'SQL para análisis de datos','VIRTUAL',24,'2026-08-03','2026-08-28','Academia de Datos SV'),
(3,'Derecho registral y familiar actualizado','PRESENCIAL',16,'2026-09-07','2026-09-18','Escuela de Capacitación Judicial');
INSERT INTO capacitacion_competencia (id_capacitacion, id_competencia) VALUES (2,27),(2,32),(3,24);
INSERT INTO participacion_capacitacion (id_capacitacion, id_empleado, asistencia_pct, calificacion, aprobado) VALUES
(2,5,100,9.20,TRUE),(2,10,90,8.10,TRUE),(3,12,85,7.40,TRUE);

INSERT INTO bitacora_actualizacion (id_manual, id_puesto, id_responsable, fecha_cambio, descripcion_cambio, aprobado_por) VALUES
(1,NULL,6,'2026-11-01 09:00:00','Incorporación del sistema de gestión del talento y ponderación ATS.','Presidente Registrador Nacional'),
(1,19,4,'2026-11-03 15:30:00','Actualización del perfil del Analista Programador: competencias y palabras clave.','Jefe de la Unidad de Desarrollo de Aplicaciones');

-- =============================================================================
--  CONFIGURACIÓN ATS DE LOS PUESTOS
-- =============================================================================

INSERT INTO palabra_clave_puesto (id_puesto, termino, sinonimos, peso, es_excluyente) VALUES
-- Analista Programador
(19,'Java','Spring, Spring Boot, Jakarta EE, Java EE',8,FALSE),
(19,'SQL','PostgreSQL, MySQL, Oracle, SQL Server',8,TRUE),
(19,'JavaScript','TypeScript, React, Node',6,FALSE),
(19,'Git','GitHub, GitLab, control de versiones',4,FALSE),
(19,'API REST','REST, RESTful, microservicios',5,FALSE),
(19,'Scrum','metodologías ágiles, Kanban',3,FALSE),
(19,'UML','modelado de sistemas',2,FALSE),
-- Técnico en Soporte Informático
(3,'Soporte técnico','mesa de ayuda, help desk, soporte a usuarios',8,TRUE),
(3,'Redes','TCP/IP, LAN, switches, cableado estructurado',6,FALSE),
(3,'Windows','Windows 10, Windows 11, Active Directory',5,FALSE),
(3,'Mantenimiento preventivo','mantenimiento correctivo, mantenimiento de equipos',5,FALSE),
(3,'Impresoras','periféricos',2,FALSE),
-- Colaborador Jurídico
(10,'Ciencias Jurídicas','derecho, abogado, abogada',8,TRUE),
(10,'Registro del Estado Familiar','estado familiar, partidas de nacimiento, registro civil',6,FALSE),
(10,'Control de calidad','revisión de asientos, calidad de datos',4,FALSE),
(10,'Redacción','resoluciones, escritos',3,FALSE),
-- Analista Informático
(8,'SQL','consultas SQL, PostgreSQL, MySQL',8,TRUE),
(8,'Control de calidad de datos','calidad de datos, depuración de datos',6,FALSE),
(8,'Excel','hojas de cálculo, Microsoft Office',4,FALSE),
(8,'Reportes','informes, Power BI',3,FALSE),
(8,'Bases de datos','base de datos',6,FALSE),
-- Digitador
(12,'Digitación','digitador, digitadora, captura de datos, ingreso de datos, mecanografía',8,FALSE),
(12,'Palabras por minuto','ppm',3,FALSE),
(12,'Microsoft Office','Word, Excel',3,FALSE),
-- Escaneador
(14,'Escaneo','escáner, digitalización, scanner',8,TRUE),
(14,'Gestión documental','archivo',3,FALSE),
-- Recolector
(6,'Licencia de conducir','licencia liviana, licencia de manejo',8,TRUE),
(6,'Trabajo de campo','recolección, encuestas',5,FALSE),
-- Técnico de Soporte en Sitio Central
(20,'Centro de cómputo','data center, sala de servidores',6,FALSE),
(20,'Hardware','diagnóstico de hardware, servidores',6,FALSE),
(20,'UPS','energía regulada',3,FALSE);

INSERT INTO criterio_ponderacion (id_puesto, criterio, peso) VALUES
(19,'EDUCACION',15),(19,'EXPERIENCIA',20),(19,'COMPETENCIAS',30),(19,'PALABRAS_CLAVE',25),(19,'CUESTIONARIO',10),
(10,'EDUCACION',25),(10,'EXPERIENCIA',15),(10,'COMPETENCIAS',25),(10,'PALABRAS_CLAVE',20),(10,'CUESTIONARIO',15),
(12,'EDUCACION',10),(12,'EXPERIENCIA',10),(12,'COMPETENCIAS',40),(12,'PALABRAS_CLAVE',20),(12,'CUESTIONARIO',20);

-- =============================================================================
--  SEGURIDAD: ROLES, USUARIOS DE DEMOSTRACIÓN Y PERMISOS
-- =============================================================================

INSERT INTO rol (id_rol, nombre, descripcion, es_sistema) VALUES
(1,'Administrador de RRHH','Gestiona todo el proceso de talento y los datos, salvo usuarios y permisos',TRUE),
(2,'Reclutador','Publica vacantes, revisa CV y mueve candidatos en el proceso de selección',TRUE),
(3,'Analista de puestos','Mantiene los perfiles de puesto y la configuración del ATS',TRUE),
(4,'Consulta','Solo lectura de tablero, vacantes, candidatos y empleados',TRUE);

INSERT INTO usuario (id_usuario, correo, nombre_completo, hash_contrasena, id_empleado, activo, ultimo_acceso, fecha_creacion) VALUES
(1,'rrhh.admin@gch.demo','Laura Beatriz Mejía Orellana', crypt('Demo2026!', gen_salt('bf', 10)), 6,  TRUE,  '2026-11-28 08:15:00','2026-11-01 08:00:00'),
(2,'reclutador@gch.demo','Diego Armando Rivas Portillo', crypt('Demo2026!', gen_salt('bf', 10)), 7,  TRUE,  '2026-11-28 09:02:00','2026-11-01 08:05:00'),
(3,'analista@gch.demo',  'Sofía Castillo Mena',          crypt('Demo2026!', gen_salt('bf', 10)), 4,  TRUE,  '2026-11-27 14:40:00','2026-11-01 08:10:00'),
(4,'consulta@gch.demo',  'Carlos Alberto Martínez López',crypt('Demo2026!', gen_salt('bf', 10)), 1,  TRUE,  '2026-11-26 10:20:00','2026-11-01 08:15:00'),
(5,'inactivo@gch.demo',  'Usuario de prueba desactivado',crypt('Demo2026!', gen_salt('bf', 10)), NULL,FALSE, NULL,                 '2026-11-01 08:20:00');

INSERT INTO usuario_rol (id_usuario, id_rol, fecha_asignacion) VALUES
(1,1,'2026-11-01 08:00:00'),(2,2,'2026-11-01 08:05:00'),(3,3,'2026-11-01 08:10:00'),
(4,4,'2026-11-01 08:15:00'),(5,4,'2026-11-01 08:20:00');

-- Administrador de RRHH: todo menos seguridad
INSERT INTO rol_permiso (id_rol, id_permiso)
SELECT 1, id_permiso FROM permiso
WHERE codigo NOT IN ('modulo.seguridad','usuarios.gestionar','roles.gestionar');

-- Reclutador
INSERT INTO rol_permiso (id_rol, id_permiso)
SELECT 2, id_permiso FROM permiso
WHERE codigo IN ('modulo.tablero','modulo.vacantes','modulo.candidatos','modulo.talento','modulo.documentos','modulo.datos',
                 'vacantes.crear','vacantes.editar','vacantes.recalcular',
                 'candidatos.crear','candidatos.editar','candidatos.cambiar_estado','candidatos.exportar',
                 'talento.exportar','documentos.subir','documentos.descargar')
   OR (tipo = 'TABLA_LECTURA' AND nombre_tabla IN (
        'vacante','postulacion','candidato','candidato_formacion','candidato_experiencia','candidato_competencia',
        'pregunta_vacante','respuesta_postulacion','ponderacion_postulacion','historial_postulacion',
        'vw_ranking_postulacion','vw_puntaje_candidato_puesto','vw_mejores_candidatos_puesto',
        'vw_resumen_vacante','vw_documento_candidato'));

-- Analista de puestos
INSERT INTO rol_permiso (id_rol, id_permiso)
SELECT 3, id_permiso FROM permiso
WHERE codigo IN ('modulo.tablero','modulo.puestos','modulo.empleados','modulo.datos',
                 'puestos.configurar_ats','empleados.exportar')
   OR (tipo = 'TABLA_LECTURA' AND nombre_tabla NOT IN ('usuario','rol','usuario_rol','modulo','permiso','rol_permiso',
                                                       'usuario_permiso','sesion_usuario','auditoria',
                                                       'vw_permiso_efectivo','vw_usuario_resumen'))
   OR (tipo = 'TABLA_ESCRITURA' AND nombre_tabla IN (
        'puesto','competencia','unidad_competencia','elemento_competencia','autoridad_puesto','responsabilidad_puesto',
        'puesto_equipo','condicion_trabajo','riesgo_puesto','relacion_interna','relacion_externa','estandar_desempeno',
        'requisito_educacion','requisito_experiencia','puesto_competencia','palabra_clave_puesto',
        'criterio_ponderacion','analisis_puesto','fuente_analisis'));

-- Consulta
INSERT INTO rol_permiso (id_rol, id_permiso)
SELECT 4, id_permiso FROM permiso
WHERE codigo IN ('modulo.tablero','modulo.vacantes','modulo.candidatos','modulo.empleados');

-- Excepciones por usuario: al reclutador se le concede eliminar CV; al usuario
-- de consulta se le concede la búsqueda de talento y se le quita Empleados.
INSERT INTO usuario_permiso (id_usuario, id_permiso, concedido, fecha_asignacion)
SELECT 2, id_permiso, TRUE,  TIMESTAMP '2026-11-10 11:00:00' FROM permiso WHERE codigo = 'documentos.eliminar'
UNION ALL
SELECT 4, id_permiso, TRUE,  TIMESTAMP '2026-11-12 16:30:00' FROM permiso WHERE codigo = 'modulo.talento'
UNION ALL
SELECT 4, id_permiso, FALSE, TIMESTAMP '2026-11-12 16:31:00' FROM permiso WHERE codigo = 'modulo.empleados';

INSERT INTO sesion_usuario (id_sesion, id_usuario, fecha_inicio, fecha_expiracion, direccion_ip, agente_usuario, revocada) VALUES
('7f8c2a10-1b2c-4d3e-8f90-0a1b2c3d4e01',1,'2026-11-27 08:01:00','2026-11-27 16:01:00','192.168.10.21','Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/142.0',FALSE),
('7f8c2a10-1b2c-4d3e-8f90-0a1b2c3d4e02',2,'2026-11-28 09:02:00','2026-11-28 17:02:00','192.168.10.34','Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edge/142.0',FALSE),
('7f8c2a10-1b2c-4d3e-8f90-0a1b2c3d4e03',3,'2026-11-27 14:40:00','2026-11-27 22:40:00','192.168.10.40','Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Safari/605.1',TRUE),
('7f8c2a10-1b2c-4d3e-8f90-0a1b2c3d4e04',4,'2026-11-26 10:20:00','2026-11-26 18:20:00','192.168.10.55','Mozilla/5.0 (X11; Linux x86_64) Firefox/145.0',FALSE);

INSERT INTO auditoria (id_usuario, accion, entidad, id_entidad, detalle, direccion_ip, fecha) VALUES
(NULL,'CREAR_USUARIO','usuario','1','{"correo":"rrhh.admin@gch.demo","roles":["Administrador de RRHH"]}','127.0.0.1','2026-11-01 08:00:00'),
(NULL,'CREAR_USUARIO','usuario','2','{"correo":"reclutador@gch.demo","roles":["Reclutador"]}','127.0.0.1','2026-11-01 08:05:00'),
(NULL,'CREAR_USUARIO','usuario','3','{"correo":"analista@gch.demo","roles":["Analista de puestos"]}','127.0.0.1','2026-11-01 08:10:00'),
(NULL,'CREAR_USUARIO','usuario','4','{"correo":"consulta@gch.demo","roles":["Consulta"]}','127.0.0.1','2026-11-01 08:15:00'),
(NULL,'CREAR_USUARIO','usuario','5','{"correo":"inactivo@gch.demo","roles":["Consulta"]}','127.0.0.1','2026-11-01 08:20:00'),
(NULL,'CAMBIAR_PERMISOS','usuario','2','{"concedidos":["documentos.eliminar"]}','127.0.0.1','2026-11-10 11:00:00'),
(NULL,'CAMBIAR_PERMISOS','usuario','4','{"concedidos":["modulo.talento"],"denegados":["modulo.empleados"]}','127.0.0.1','2026-11-12 16:31:00'),
(1,'INICIO_SESION','usuario','1',NULL,'192.168.10.21','2026-11-27 08:01:00'),
(3,'CONFIGURAR_ATS','puesto','19','{"palabras_clave":7,"pesos":{"EDUCACION":15,"EXPERIENCIA":20,"COMPETENCIAS":30,"PALABRAS_CLAVE":25,"CUESTIONARIO":10}}','192.168.10.40','2026-11-27 15:05:00'),
(2,'INICIO_SESION','usuario','2',NULL,'192.168.10.34','2026-11-28 09:02:00'),
(2,'CAMBIAR_ESTADO_POSTULACION','postulacion','5','{"de":"EN_PROCESO","a":"PRESELECCIONADO"}','192.168.10.34','2026-11-28 09:30:00');

-- =============================================================================
--  VACANTES Y CUESTIONARIOS DE FILTRO
-- =============================================================================

INSERT INTO vacante (id_vacante, id_puesto, fecha_apertura, fecha_cierre, cantidad, tipo_reclutamiento, estado) VALUES
(2,19,'2026-10-01',NULL,2,'EXTERNO','ABIERTA'),
(3, 3,'2026-10-15',NULL,1,'MIXTO','ABIERTA'),
(4,10,'2026-09-20',NULL,3,'EXTERNO','EN_SELECCION'),
(5, 8,'2026-11-02',NULL,1,'INTERNO','ABIERTA'),
(6,14,'2026-06-01','2026-07-15',2,'EXTERNO','ABIERTA'),
(7,20,'2026-08-01','2026-08-30',1,'INTERNO','ABIERTA'),
(8, 6,'2026-11-10',NULL,4,'EXTERNO','ABIERTA');

INSERT INTO pregunta_vacante (id_pregunta, id_vacante, orden, texto, tipo, respuesta_esperada, es_excluyente, peso) VALUES
( 1,1,1,'¿Cuántas palabras por minuto digita?','NUMERO','40',FALSE,3),
( 2,1,2,'¿Tiene disponibilidad para trabajar por turnos?','SI_NO','SI',TRUE,2),
( 3,2,1,'¿Cuántos años de experiencia tiene programando en Java?','NUMERO','2',FALSE,3),
( 4,2,2,'¿Ha trabajado con bases de datos PostgreSQL u Oracle?','SI_NO','SI',FALSE,2),
( 5,2,3,'¿Es egresado o graduado universitario de una carrera de sistemas?','SI_NO','SI',TRUE,3),
( 6,2,4,'Describa brevemente un proyecto del que se sienta orgulloso.','TEXTO',NULL,FALSE,0),
( 7,3,1,'¿Tiene disponibilidad para movilizarse a otras sedes?','SI_NO','SI',TRUE,3),
( 8,3,2,'¿Cuántos equipos reparaba o configuraba por semana en su último empleo?','NUMERO','10',FALSE,2),
( 9,4,1,'¿Es estudiante o egresado de Ciencias Jurídicas?','SI_NO','SI',TRUE,3),
(10,4,2,'¿Cuántas materias de la carrera tiene aprobadas?','NUMERO','25',FALSE,2),
(11,5,1,'¿Es empleado actual del RNPN?','SI_NO','SI',TRUE,2),
(12,5,2,'¿Cómo califica su dominio de SQL del 1 al 5?','NUMERO','3',FALSE,3),
(13,6,1,'¿Ha operado escáneres de alto volumen?','SI_NO','SI',FALSE,2),
(14,7,1,'¿Puede cubrir guardias de fin de semana?','SI_NO','SI',TRUE,2),
(15,8,1,'¿Posee licencia de conducir vigente?','SI_NO','SI',TRUE,3),
(16,8,2,'¿Tiene disponibilidad para viajar al interior del país?','SI_NO','SI',FALSE,2);

-- =============================================================================
--  CANDIDATOS
-- =============================================================================

UPDATE candidato SET telefono = '7555-1201', ciudad = 'Santa Ana', expectativa_salarial = 450,
       disponibilidad = 'INMEDIATA', origen = 'FORMULARIO', acepta_tratamiento_datos = TRUE,
       fecha_registro = '2009-11-05 10:00:00',
       resumen_profesional = 'Bachiller con experiencia en digitación y captura de datos contables a 50 palabras por minuto.'
WHERE id_candidato = 1;

INSERT INTO candidato (id_candidato, documento_identidad, nombres, apellidos, correo, telefono, ciudad, id_nivel_educativo,
  anios_experiencia, expectativa_salarial, disponibilidad, origen, acepta_tratamiento_datos, fecha_registro, linkedin_url, resumen_profesional) VALUES
( 2,'02468135-1','Andrea Sofía','Morales Pineda','andrea.morales@correo.sv','7601-1122','San Salvador',5,4,1100,'TREINTA_DIAS','FORMULARIO',TRUE,'2026-10-03 09:14:00','https://www.linkedin.com/in/andrea-morales',
  'Ingeniera en sistemas con cuatro años desarrollando microservicios en Java y Spring Boot, API REST, PostgreSQL y Git en equipos Scrum.'),
( 3,'03579246-2','Kevin Alexander','Portillo Ramos','kevin.portillo@correo.sv','7602-2233','Antiguo Cuscatlán',4,2,850,'INMEDIATA','FORMULARIO',TRUE,'2026-10-05 18:40:00',NULL,
  'Egresado de ciencias de la computación; desarrollador Java junior con experiencia en API REST, MySQL y GitHub.'),
( 4,'04680357-3','Gabriela Beatriz','Ayala Cruz','gabriela.ayala@correo.sv','7603-3344','Soyapango',3,1,600,'INMEDIATA','FORMULARIO',TRUE,'2026-10-07 21:05:00',NULL,
  'Estudiante de desarrollo de software enfocada en frontend con JavaScript y React.'),
( 5,'05791468-4','Ricardo Enrique','Flores Menjívar','ricardo.flores@correo.sv','7604-4455','Santa Tecla',6,13,1900,'A_CONVENIR','FORMULARIO',TRUE,'2026-10-08 08:30:00','https://www.linkedin.com/in/ricardo-flores',
  'Arquitecto de software con maestría; trece años en Java EE y Spring, Oracle, SQL Server, microservicios, UML y liderazgo Scrum.'),
( 6,'06802579-5','Daniela Patricia','Hernández Mejía','daniela.hernandez@correo.sv','7605-5566','San Salvador',5,3,1000,'QUINCE_DIAS','FORMULARIO',TRUE,'2026-10-10 12:12:00',NULL,
  'Licenciada en ciencias de la computación; desarrolladora Python y Django con PostgreSQL y Git.'),
( 7,'07913680-6','José Manuel','Rivera Castro','jose.rivera@correo.sv','7606-6677','Mejicanos',2,4,700,'INMEDIATA','FORMULARIO',TRUE,'2026-10-16 10:45:00',NULL,
  'Técnico en hardware con cuatro años de soporte técnico en mesa de ayuda, mantenimiento preventivo y correctivo, Windows 11, Active Directory y redes LAN.'),
( 8,'08024791-7','Carla Marisol','Guevara Alas','carla.guevara@correo.sv','7607-7788','Apopa',1,2,520,'INMEDIATA','FORMULARIO',TRUE,'2026-10-17 15:20:00',NULL,
  'Bachiller técnico en informática con experiencia como agente de help desk.'),
( 9,'09135802-8','Óscar Eduardo','Martínez Rauda','oscar.martinez@correo.sv','7608-8899','San Salvador',3,1,650,'QUINCE_DIAS','CARGA_CV',TRUE,'2026-10-18 09:00:00',NULL,
  'Estudiante de telecomunicaciones con experiencia en cableado estructurado, switches Cisco, redes TCP/IP y soporte a usuarios.'),
(10,'10246913-9','Wendy Carolina','López Serrano','wendy.lopez@correo.sv','7609-9900','Ilopango',2,0,500,'INMEDIATA','FORMULARIO',TRUE,'2026-10-20 11:11:00',NULL,
  'Técnica en mantenimiento de computadoras recién graduada.'),
(11,'11357024-0','María José','Fuentes Arévalo','maria.fuentes@correo.sv','7610-1011','San Salvador',4,3,800,'INMEDIATA','FORMULARIO',TRUE,'2026-09-22 08:50:00',NULL,
  'Egresada de Ciencias Jurídicas con tres años en el Registro del Estado Familiar: partidas de nacimiento, resoluciones y control de calidad.'),
(12,'12468135-1','Luis Fernando','Quintanilla Durán','luis.quintanilla@correo.sv','7611-1213','Santa Tecla',3,1,600,'QUINCE_DIAS','FORMULARIO',TRUE,'2026-09-24 19:30:00',NULL,
  'Estudiante de derecho con experiencia en redacción de escritos de derecho de familia.'),
(13,'13579246-2','Patricia Elena','Recinos Molina','patricia.recinos@correo.sv','7612-1314','San Salvador',5,6,1200,'TREINTA_DIAS','FORMULARIO',TRUE,'2026-09-25 07:45:00','https://www.linkedin.com/in/patricia-recinos',
  'Abogada con seis años en derecho de familia, registro civil y rectificación de partidas.'),
(14,'14680357-3','Javier Antonio','Campos Orellana','javier.campos@correo.sv','7613-1415','San Miguel',1,4,550,'INMEDIATA','FORMULARIO',TRUE,'2026-09-28 16:00:00',NULL,
  'Bachiller en comercio con experiencia en atención al cliente y caja.'),
(15,'05123456-7','Roberto Carlos','Alvarado Peña','ralvarado@rnpn.gob.sv','7012-3456','San Salvador',4,4,700,'INMEDIATA','EMPLEADO_INTERNO',TRUE,'2026-11-03 08:20:00',NULL,
  'Digitador del RNPN e ingeniero en sistemas egresado; consultas SQL para control de calidad de datos y reportes en Excel y Power BI.'),
(16,'16802579-5','Silvia Margarita','Castaneda Bonilla','silvia.castaneda@correo.sv','7616-1617','Santa Ana',3,1,600,'INMEDIATA','FORMULARIO',TRUE,'2026-11-04 13:13:00',NULL,
  'Estudiante de administración con experiencia en reportes de ventas en Excel.'),
(17,'17913680-6','Ana Gabriela','Sorto Mendoza','ana.sorto@correo.sv','7617-1718','Soyapango',1,1,450,'INMEDIATA','CARGA_CV',TRUE,'2009-11-03 10:00:00',NULL,
  'Digitadora con un año en captura de datos a 55 palabras por minuto y manejo de Microsoft Office.'),
(18,'18024791-7','Edwin Mauricio','Ventura Lemus','edwin.ventura@correo.sv','7618-1819','San Marcos',1,0,420,'INMEDIATA','FORMULARIO',TRUE,'2009-11-06 09:30:00',NULL,
  'Bachiller con curso de mecanografía (35 palabras por minuto).'),
(19,'19135802-8','Karla Vanessa','Pérez Guardado','karla.perez@correo.sv','7619-1920','San Salvador',2,4,500,'QUINCE_DIAS','FORMULARIO',TRUE,'2009-11-08 14:00:00',NULL,
  'Técnica en administración de oficinas con cuatro años como digitadora: ingreso de datos, verificación y control de calidad.'),
(20,'20246913-9','Mario Ernesto','Lozano Chávez','mario.lozano@correo.sv','7620-2021','Santa Tecla',1,2,480,'INMEDIATA','CARGA_CV',TRUE,'2026-06-03 10:10:00',NULL,
  'Técnico de digitalización con dos años en escaneo de documentos con escáner de alto volumen y gestión documental.'),
(21,'21357024-0','Rosa Elvira','Martínez Funes','rosa.martinez@correo.sv','7621-2122','Usulután',1,1,450,'INMEDIATA','FORMULARIO',TRUE,'2026-06-05 17:45:00',NULL,
  'Auxiliar de archivo con experiencia en organización documental.'),
(22,'22468135-1','Fernando José','Aguilar Mena','fernando.aguilar@correo.sv','7622-2223','San Salvador',2,5,900,'TREINTA_DIAS','CARGA_INTERNA',TRUE,'2026-08-04 09:00:00',NULL,
  'Técnico eléctrico con cinco años en monitoreo de data center, diagnóstico de hardware de servidores y mantenimiento de UPS.'),
(23,'23579246-2','Henry Alexis','Mejía Romero','henry.mejia@correo.sv','7623-2324','Chalatenango',1,4,480,'INMEDIATA','FORMULARIO',TRUE,'2026-11-12 08:00:00',NULL,
  'Encuestador con cuatro años de trabajo de campo y recolección de información en todo el país; licencia liviana vigente.'),
(24,'24680357-3','Yesenia Abigail','Torres Cárcamo','yesenia.torres@correo.sv','7624-2425','San Vicente',2,1,450,'QUINCE_DIAS','FORMULARIO',TRUE,'2026-11-13 12:30:00',NULL,
  'Técnica en estadística con experiencia en levantamiento de encuestas.'),
(25,'25791468-4','Diego Alejandro','Navarrete Solís','diego.navarrete@correo.sv','7625-2526','Antiguo Cuscatlán',5,7,1500,'TREINTA_DIAS','CARGA_INTERNA',TRUE,'2026-10-12 10:00:00','https://www.linkedin.com/in/diego-navarrete',
  'Ingeniero en sistemas; líder técnico con siete años en Java, SQL Server, soporte técnico de segundo nivel y administración de redes.'),
(26,'26802579-5','Natalia Isabel','Romero Galdámez','natalia.romero@correo.sv','7626-2627','San Salvador',4,2,950,'QUINCE_DIAS','CARGA_CV',TRUE,'2026-10-14 22:10:00',NULL,
  'Desarrolladora full stack con TypeScript, Node y React sobre PostgreSQL; Git y Scrum.');

UPDATE candidato SET id_empleado = 5 WHERE id_candidato = 15;

INSERT INTO candidato_formacion (id_candidato, id_nivel_educativo, titulo, institucion, anio_egreso, en_curso) VALUES
( 1,1,'Bachillerato General','Instituto Nacional de Santa Ana',2006,FALSE),
( 2,5,'Ingeniería en Sistemas Informáticos','Universidad de El Salvador',2021,FALSE),
( 3,4,'Ingeniería en Ciencias de la Computación','Universidad Centroamericana José Simeón Cañas',2024,FALSE),
( 4,3,'Técnico en Desarrollo de Software','Universidad Don Bosco',NULL,TRUE),
( 5,6,'Maestría en Ingeniería de Software','Universidad Tecnológica de El Salvador',2016,FALSE),
( 5,5,'Ingeniería en Sistemas Informáticos','Universidad de El Salvador',2012,FALSE),
( 6,5,'Licenciatura en Ciencias de la Computación','Universidad Francisco Gavidia',2022,FALSE),
( 7,2,'Técnico en Ingeniería de Hardware','ITCA-FEPADE',2020,FALSE),
( 8,1,'Bachillerato Técnico en Informática','Instituto Técnico Ricaldone',2021,FALSE),
( 9,3,'Ingeniería en Telecomunicaciones y Redes','Universidad Don Bosco',NULL,TRUE),
(10,2,'Técnico en Mantenimiento de Computadoras','ITCA-FEPADE',2025,FALSE),
(11,4,'Licenciatura en Ciencias Jurídicas','Universidad de El Salvador',2024,FALSE),
(12,3,'Licenciatura en Ciencias Jurídicas','Universidad Centroamericana José Simeón Cañas',NULL,TRUE),
(13,5,'Licenciatura en Ciencias Jurídicas','Universidad Dr. José Matías Delgado',2019,FALSE),
(14,1,'Bachillerato en Comercio y Administración','Instituto Nacional de San Miguel',2018,FALSE),
(15,4,'Ingeniería en Sistemas Informáticos','Universidad Tecnológica de El Salvador',2023,FALSE),
(16,3,'Licenciatura en Administración de Empresas','Universidad Francisco Gavidia',NULL,TRUE),
(17,1,'Bachillerato General','Instituto Nacional de Soyapango',2008,FALSE),
(18,1,'Bachillerato General','Centro Escolar INSA',2009,FALSE),
(19,2,'Técnico en Administración de Oficinas','ITCA-FEPADE',2004,FALSE),
(20,1,'Bachillerato Técnico en Gestión Documental','Instituto Nacional de Santa Tecla',2022,FALSE),
(21,1,'Bachillerato General','Instituto Nacional de Usulután',2024,FALSE),
(22,2,'Técnico en Ingeniería Eléctrica','ITCA-FEPADE',2018,FALSE),
(23,1,'Bachillerato General','Instituto Nacional de Chalatenango',2017,FALSE),
(24,2,'Técnico en Estadística','Universidad de El Salvador',2024,FALSE),
(25,5,'Ingeniería en Sistemas Informáticos','Universidad Centroamericana José Simeón Cañas',2018,FALSE),
(26,4,'Ingeniería en Desarrollo de Software','Universidad Don Bosco',2025,FALSE);

INSERT INTO candidato_experiencia (id_candidato, empresa, cargo, fecha_inicio, fecha_fin, descripcion) VALUES
( 1,'Distribuidora Santa Ana','Auxiliar de digitación','2007-01-10','2009-01-31','Ingreso de facturas y captura de datos en el sistema contable.'),
( 2,'Banco Agrícola','Desarrolladora Java','2022-03-01',NULL,'Microservicios con Java y Spring Boot, API REST, PostgreSQL y control de versiones con Git en equipos Scrum.'),
( 3,'Applaudo Studios','Desarrollador junior','2023-02-01','2025-03-31','Mantenimiento de API REST en Java y consultas SQL sobre MySQL; uso de Git y GitHub.'),
( 4,'Trabajo independiente','Desarrolladora frontend','2025-01-01',NULL,'Sitios web con JavaScript y React.'),
( 5,'Ministerio de Hacienda','Arquitecto de software','2017-01-01',NULL,'Arquitectura de microservicios en Java, bases de datos Oracle, modelado UML y liderazgo de equipos Scrum.'),
( 5,'Telus International','Desarrollador Java','2012-06-01','2016-12-31','Desarrollo Java EE con SQL Server.'),
( 6,'Grupo Roble','Desarrolladora Python','2023-04-01',NULL,'Aplicaciones web en Python y Django con PostgreSQL y Git.'),
( 7,'Super Repuestos','Técnico de soporte','2022-05-01',NULL,'Soporte técnico a usuarios en mesa de ayuda, mantenimiento preventivo y correctivo, Windows 11, Active Directory y redes LAN.'),
( 8,'Atento El Salvador','Agente de help desk','2022-01-01','2024-02-28','Atención telefónica de mesa de ayuda y restablecimiento de contraseñas.'),
( 9,'Cable Color','Asistente de redes','2025-06-01',NULL,'Cableado estructurado, configuración de switches Cisco, redes TCP/IP y soporte a usuarios.'),
(11,'Alcaldía Municipal de San Salvador','Auxiliar jurídico del Registro del Estado Familiar','2023-01-15',NULL,'Revisión de partidas de nacimiento y defunción, redacción de resoluciones y control de calidad de asientos.'),
(12,'Bufete Quintanilla y Asociados','Asistente legal','2025-01-01',NULL,'Redacción de escritos y apoyo en procesos de derecho de familia.'),
(13,'Procuraduría General de la República','Abogada de familia','2020-03-01',NULL,'Asesoría en derecho de familia, registro civil y rectificación de partidas.'),
(14,'Almacenes Simán','Cajero','2019-01-01','2023-06-30','Atención al cliente y manejo de caja.'),
(15,'Registro Nacional de las Personas Naturales','Digitador','2022-03-01',NULL,'Digitación de partidas, consultas SQL para control de calidad de datos y reportes en Excel y Power BI.'),
(16,'Tienda Mundo Celular','Asistente administrativa','2025-02-01',NULL,'Reportes de ventas en Excel e informes semanales.'),
(17,'Data Entry Services','Digitadora','2008-01-01','2009-01-31','Captura de datos e ingreso de formularios a 55 palabras por minuto con Microsoft Office.'),
(19,'Seguros del Pacífico','Digitadora','2005-08-01','2009-09-30','Digitación e ingreso de datos de pólizas, verificación de información y control de calidad.'),
(20,'Archivo General de la Nación','Técnico de digitalización','2024-01-10','2026-05-30','Escaneo de documentos históricos con escáner de alto volumen y gestión documental.'),
(21,'Despacho Contable Funes','Auxiliar de archivo','2025-03-01',NULL,'Organización del archivo físico.'),
(22,'Claro El Salvador','Técnico de centro de cómputo','2021-01-01',NULL,'Monitoreo de data center, diagnóstico de hardware de servidores y mantenimiento de UPS.'),
(23,'DIGESTYC','Encuestador de campo','2022-02-01',NULL,'Trabajo de campo y recolección de información en todo el país, conduciendo vehículo institucional con licencia liviana.'),
(24,'Universidad de El Salvador','Encuestadora','2025-04-01',NULL,'Levantamiento de encuestas en trabajo de campo.'),
(25,'Tigo El Salvador','Líder técnico de sistemas','2019-01-01',NULL,'Desarrollo Java, SQL Server, soporte técnico de segundo nivel y administración de redes.'),
(26,'Agenda SV','Desarrolladora full stack','2024-02-01',NULL,'Desarrollo con TypeScript, Node y React sobre PostgreSQL; Git y metodologías Scrum.');

INSERT INTO candidato_competencia (id_candidato, id_competencia, nivel, origen) VALUES
( 1,21,3,'DECLARADA'),( 1,22,2,'DECLARADA'),( 1,23,3,'DECLARADA'),
( 2,25,5,'DECLARADA'),( 2,27,4,'DECLARADA'),( 2,9,4,'DECLARADA'),( 2,26,4,'DECLARADA'),( 2,28,4,'DECLARADA'),( 2,2,4,'DECLARADA'),( 2,16,3,'DECLARADA'),( 2,14,3,'DECLARADA'),
( 3,25,3,'DECLARADA'),( 3,27,3,'DECLARADA'),( 3,9,3,'DECLARADA'),( 3,28,3,'DECLARADA'),( 3,2,3,'DECLARADA'),
( 4,26,3,'DECLARADA'),( 4,28,2,'DECLARADA'),( 4,7,3,'DECLARADA'),
( 5,25,5,'DECLARADA'),( 5,27,5,'DECLARADA'),( 5,9,5,'DECLARADA'),( 5,14,5,'DECLARADA'),( 5,10,5,'DECLARADA'),( 5,6,4,'DECLARADA'),( 5,16,4,'DECLARADA'),( 5,33,4,'DECLARADA'),( 5,28,4,'DECLARADA'),( 5,26,3,'DECLARADA'),
( 6,27,4,'DECLARADA'),( 6,9,4,'DECLARADA'),( 6,26,3,'DECLARADA'),( 6,28,4,'DECLARADA'),( 6,4,4,'DECLARADA'),( 6,16,3,'DECLARADA'),
( 7,18,4,'DECLARADA'),( 7,19,5,'DECLARADA'),( 7,29,5,'DECLARADA'),( 7,17,3,'DECLARADA'),( 7,30,3,'DECLARADA'),( 7,1,4,'DECLARADA'),
( 8,29,3,'DECLARADA'),( 8,1,4,'DECLARADA'),( 8,3,3,'DECLARADA'),
( 9,17,4,'EXTRAIDA_CV'),( 9,30,4,'EXTRAIDA_CV'),( 9,18,3,'EXTRAIDA_CV'),( 9,29,3,'EXTRAIDA_CV'),( 9,16,3,'EXTRAIDA_CV'),
(10,19,3,'DECLARADA'),(10,18,2,'DECLARADA'),
(11,24,4,'DECLARADA'),(11,32,4,'DECLARADA'),(11,23,5,'DECLARADA'),(11,3,4,'DECLARADA'),(11,22,3,'DECLARADA'),
(12,24,3,'DECLARADA'),(12,3,4,'DECLARADA'),(12,22,3,'DECLARADA'),(12,23,3,'DECLARADA'),
(13,24,5,'DECLARADA'),(13,3,5,'DECLARADA'),(13,23,4,'DECLARADA'),(13,32,3,'DECLARADA'),(13,5,5,'DECLARADA'),
(14,1,4,'DECLARADA'),(14,22,2,'DECLARADA'),
(15,27,4,'EVALUADA'),(15,32,4,'EVALUADA'),(15,9,3,'EVALUADA'),(15,22,4,'EVALUADA'),(15,4,4,'EVALUADA'),(15,21,4,'EVALUADA'),
(16,22,4,'DECLARADA'),(16,4,3,'DECLARADA'),(16,3,3,'DECLARADA'),
(17,21,4,'EXTRAIDA_CV'),(17,22,3,'EXTRAIDA_CV'),(17,23,4,'EXTRAIDA_CV'),(17,34,3,'EXTRAIDA_CV'),
(18,21,2,'DECLARADA'),(18,23,3,'DECLARADA'),
(19,21,5,'DECLARADA'),(19,23,5,'DECLARADA'),(19,22,3,'DECLARADA'),(19,34,4,'DECLARADA'),(19,32,3,'DECLARADA'),
(20,31,4,'EXTRAIDA_CV'),(20,23,4,'EXTRAIDA_CV'),(20,21,2,'EXTRAIDA_CV'),
(21,31,2,'DECLARADA'),(21,23,3,'DECLARADA'),
(22,18,5,'EVALUADA'),(22,13,3,'EVALUADA'),(22,19,4,'EVALUADA'),(22,17,3,'EVALUADA'),(22,34,4,'EVALUADA'),
(23,35,4,'DECLARADA'),(23,1,4,'DECLARADA'),(23,34,4,'DECLARADA'),
(24,1,3,'DECLARADA'),(24,3,3,'DECLARADA'),
(25,25,4,'EVALUADA'),(25,27,4,'EVALUADA'),(25,9,4,'EVALUADA'),(25,17,4,'EVALUADA'),(25,29,4,'EVALUADA'),(25,18,3,'EVALUADA'),(25,14,4,'EVALUADA'),(25,2,4,'EVALUADA'),
(26,26,5,'EXTRAIDA_CV'),(26,27,4,'EXTRAIDA_CV'),(26,9,3,'EXTRAIDA_CV'),(26,28,4,'EXTRAIDA_CV'),(26,2,4,'EXTRAIDA_CV'),(26,7,4,'EXTRAIDA_CV');

-- =============================================================================
--  POSTULACIONES (el trigger registra el historial de estados)
-- =============================================================================

-- Historial de la postulación del modelo base (cargada antes de existir el trigger)
INSERT INTO historial_postulacion (id_postulacion, resultado_anterior, resultado_nuevo, comentario, id_usuario, fecha) VALUES
(1,NULL,'EN_PROCESO','Postulación registrada.',NULL,'2009-11-05 10:00:00'),
(1,'EN_PROCESO','PRESELECCIONADO','Buen desempeño en la prueba de digitación.',NULL,'2009-11-12 15:00:00');

SET LOCAL app.id_usuario = '2';
SET LOCAL app.comentario = 'Postulación recibida desde el portal de empleo.';

INSERT INTO postulacion (id_postulacion, id_vacante, id_candidato, fecha_postulacion) VALUES
( 2,1,17,'2009-11-03'),( 3,1,18,'2009-11-06'),( 4,1,19,'2009-11-08'),
( 5,2, 2,'2026-10-03'),( 6,2, 3,'2026-10-05'),( 7,2, 4,'2026-10-07'),( 8,2, 5,'2026-10-08'),
( 9,2, 6,'2026-10-10'),(10,2,25,'2026-10-12'),(11,2,26,'2026-10-14'),
(12,3, 7,'2026-10-16'),(13,3, 8,'2026-10-17'),(14,3, 9,'2026-10-18'),(15,3,10,'2026-10-20'),(16,3,25,'2026-10-21'),
(17,4,11,'2026-09-22'),(18,4,12,'2026-09-24'),(19,4,13,'2026-09-25'),(20,4,14,'2026-09-28'),
(21,5,15,'2026-11-03'),(22,5,16,'2026-11-04'),
(23,6,20,'2026-06-03'),(24,6,21,'2026-06-05'),
(25,7,22,'2026-08-04'),
(26,8,23,'2026-11-12'),(27,8,24,'2026-11-13');

INSERT INTO respuesta_postulacion (id_postulacion, id_pregunta, respuesta) VALUES
( 1,1,'50'),( 1,2,'SI'),
( 2,1,'55'),( 2,2,'SI'),
( 3,1,'35'),( 3,2,'NO'),
( 4,1,'62'),( 4,2,'SI'),
( 5,3,'4'),( 5,4,'SI'),( 5,5,'SI'),( 5,6,'Sistema de expediente electrónico con Spring Boot y PostgreSQL.'),
( 6,3,'2'),( 6,4,'SI'),( 6,5,'SI'),( 6,6,'API REST para el inventario de equipos de la empresa.'),
( 7,3,'0'),( 7,4,'NO'),( 7,5,'NO'),( 7,6,'Sitio web de un emprendimiento hecho con React.'),
( 8,3,'13'),( 8,4,'SI'),( 8,5,'SI'),( 8,6,'Migración de un sistema tributario a microservicios.'),
( 9,3,'1'),( 9,4,'SI'),( 9,5,'SI'),( 9,6,'Portal de trámites ciudadanos en Django.'),
(10,3,'7'),(10,4,'SI'),(10,5,'SI'),(10,6,'Mesa de ayuda corporativa desarrollada en Java.'),
(11,3,'1'),(11,4,'SI'),(11,5,'SI'),(11,6,'Aplicación de reservas con Node y PostgreSQL.'),
(12,7,'SI'),(12,8,'15'),
(13,7,'SI'),(13,8,'12'),
(14,7,'SI'),(14,8,'8'),
(15,7,'NO'),(15,8,'3'),
(16,7,'SI'),(16,8,'20'),
(17,9,'SI'),(17,10,'32'),
(18,9,'SI'),(18,10,'26'),
(19,9,'SI'),(19,10,'40'),
(20,9,'NO'),(20,10,'0'),
(21,11,'SI'),(21,12,'4'),
(22,11,'NO'),(22,12,'2'),
(23,13,'SI'),
(24,13,'NO'),
(25,14,'SI'),
(26,15,'SI'),(26,16,'SI'),
(27,15,'NO'),(27,16,'SI');

-- Avance del proceso de selección
SET LOCAL app.comentario = 'Cumple el perfil; pasa a entrevista técnica.';
UPDATE postulacion SET resultado = 'PRESELECCIONADO' WHERE id_postulacion IN (2,4,5,8,12,17,18,19,23);

SET LOCAL app.comentario = 'No cumple requisitos excluyentes del cuestionario o del perfil.';
UPDATE postulacion SET resultado = 'RECHAZADO' WHERE id_postulacion IN (3,7,13,20,24);

SET LOCAL app.id_usuario = '1';
SET LOCAL app.comentario = 'Aprobó entrevista y pruebas; se emite oferta.';
UPDATE postulacion SET resultado = 'SELECCIONADO' WHERE id_postulacion IN (4,17,23);

SET LOCAL app.id_usuario = '';
SET LOCAL app.comentario = '';

-- Vacantes que ya cerraron (después de recibir sus postulaciones)
UPDATE vacante SET estado = 'CUBIERTA'  WHERE id_vacante = 6;
UPDATE vacante SET estado = 'CANCELADA' WHERE id_vacante = 7;

-- =============================================================================
--  REPOSITORIO DE CV: un CV de texto por candidato, armado con su perfil.
--  (scripts/setup/db-setup.mjs los convierte a PDF al preparar la aplicación)
-- =============================================================================

WITH cv AS (
  SELECT c.id_candidato, c.apellidos, c.fecha_registro, c.origen,
         concat_ws(E'\n',
           'CURRÍCULUM VITAE',
           c.nombres || ' ' || c.apellidos,
           'Correo: ' || c.correo || COALESCE(' | Teléfono: ' || c.telefono, '') || COALESCE(' | ' || c.ciudad, ''),
           '',
           'PERFIL PROFESIONAL',
           c.resumen_profesional,
           '',
           'FORMACIÓN ACADÉMICA',
           (SELECT string_agg('- ' || f.titulo || COALESCE(', ' || f.institucion, '')
                              || CASE WHEN f.en_curso THEN ' (en curso)' ELSE COALESCE(' (' || f.anio_egreso || ')', '') END,
                              E'\n' ORDER BY f.id_nivel_educativo DESC)
             FROM candidato_formacion f WHERE f.id_candidato = c.id_candidato),
           '',
           'EXPERIENCIA LABORAL',
           COALESCE((SELECT string_agg('- ' || x.cargo || ' en ' || x.empresa || ' ('
                              || to_char(x.fecha_inicio, 'MM/YYYY') || ' - '
                              || COALESCE(to_char(x.fecha_fin, 'MM/YYYY'), 'actualidad') || '): ' || COALESCE(x.descripcion, ''),
                              E'\n' ORDER BY x.fecha_inicio DESC)
             FROM candidato_experiencia x WHERE x.id_candidato = c.id_candidato), '- Sin experiencia laboral formal.'),
           '',
           'COMPETENCIAS',
           (SELECT string_agg('- ' || k.nombre || ' (nivel ' || cc.nivel || ' de 5)', E'\n' ORDER BY cc.nivel DESC, k.nombre)
             FROM candidato_competencia cc JOIN competencia k ON k.id_competencia = cc.id_competencia
            WHERE cc.id_candidato = c.id_candidato)
         ) AS texto
  FROM candidato c
)
INSERT INTO documento_candidato (id_candidato, id_postulacion, tipo_documento, nombre_archivo, tipo_mime,
  tamano_bytes, contenido, hash_sha256, texto_extraido, fecha_carga, id_usuario_carga)
SELECT cv.id_candidato,
       (SELECT MIN(id_postulacion) FROM postulacion p WHERE p.id_candidato = cv.id_candidato),
       'CV',
       'CV_' || replace(public.unaccent(cv.apellidos), ' ', '_') || '.txt',
       'text/plain',
       octet_length(convert_to(cv.texto, 'UTF8')),
       convert_to(cv.texto, 'UTF8'),
       encode(sha256(convert_to(cv.texto, 'UTF8')), 'hex'),
       cv.texto,
       cv.fecha_registro,
       CASE WHEN cv.origen IN ('CARGA_INTERNA','EMPLEADO_INTERNO') THEN 2 END
FROM cv;

-- Una carta de presentación adicional (documento que no es CV)
INSERT INTO documento_candidato (id_candidato, id_postulacion, tipo_documento, nombre_archivo, tipo_mime,
  tamano_bytes, contenido, hash_sha256, texto_extraido, fecha_carga)
SELECT 5, 8, 'CARTA_PRESENTACION', 'Carta_Flores_Menjivar.txt', 'text/plain',
       octet_length(convert_to(t, 'UTF8')), convert_to(t, 'UTF8'), encode(sha256(convert_to(t, 'UTF8')), 'hex'), t,
       '2026-10-08 08:35:00'
FROM (SELECT 'Me interesa aportar mi experiencia en arquitectura Java y liderazgo Scrum a la Unidad de Desarrollo de Aplicaciones del RNPN.'::TEXT AS t) x;

-- =============================================================================
--  PONDERACIÓN INICIAL Y SECUENCIAS
-- =============================================================================

DO $$
BEGIN
  PERFORM fn_recalcular_todas();
  PERFORM fn_ajustar_secuencias();
END;
$$;

COMMIT;
