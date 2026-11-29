#!/usr/bin/env node
/**
 * Prepara la base de datos de GCH Talento.
 *
 *   node scripts/setup/db-setup.mjs           crea el esquema si no existe
 *   node scripts/setup/db-setup.mjs --reset   borra y vuelve a crear todo
 *
 * 1. Si el esquema gestion_puestos_rnpn no existe (o con --reset) ejecuta, en
 *    orden, los scripts de /database: modelo base, talento/ATS, seguridad y datos.
 * 2. Crea el superusuario con SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD (si ya
 *    existe, solo garantiza que siga activo y con rol de superusuario).
 * 3. Convierte a PDF los CV de demostración que los scripts cargan como texto.
 *
 * Lo usan "npm run db:setup" (modo Next.js) y el contenedor de la aplicación (Docker).
 */
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import bcrypt from "bcryptjs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const ESQUEMA = "gestion_puestos_rnpn";
const carpetaSql = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../database");
const reset = process.argv.includes("--reset");

const log = (mensaje) => console.log(`[db-setup] ${mensaje}`);

function salir(mensaje) {
  console.error(`[db-setup] ERROR: ${mensaje}`);
  process.exit(1);
}

async function conectar(url) {
  // En Docker la base puede tardar unos segundos en aceptar conexiones
  for (let intento = 1; intento <= 30; intento++) {
    const cliente = new pg.Client({ connectionString: url });
    try {
      await cliente.connect();
      return cliente;
    } catch (error) {
      await cliente.end().catch(() => {});
      if (intento === 30) throw error;
      log(`La base todavía no responde (${error.code ?? error.message}). Reintento ${intento}/30…`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function ejecutarScripts(cliente) {
  const archivos = (await readdir(carpetaSql)).filter((f) => /^\d{2}_.*\.sql$/.test(f)).sort();
  for (const archivo of archivos) {
    const inicio = Date.now();
    await cliente.query(await readFile(path.join(carpetaSql, archivo), "utf8"));
    log(`${archivo} ejecutado (${Date.now() - inicio} ms)`);
  }
}

async function asegurarSuperusuario(cliente) {
  const correo = (process.env.SUPERADMIN_EMAIL ?? "").trim().toLowerCase();
  const contrasena = process.env.SUPERADMIN_PASSWORD ?? "";
  const nombre = (process.env.SUPERADMIN_NOMBRE ?? "Superusuario").trim() || "Superusuario";
  if (!correo || !contrasena) {
    log("SUPERADMIN_EMAIL o SUPERADMIN_PASSWORD vacíos: no se crea el superusuario.");
    return;
  }
  if (contrasena.length < 8) salir("SUPERADMIN_PASSWORD debe tener al menos 8 caracteres.");

  const existente = await cliente.query(`SELECT id_usuario FROM ${ESQUEMA}.usuario WHERE correo = $1`, [correo]);
  if (existente.rowCount === 0) {
    const hash = await bcrypt.hash(contrasena, 12);
    const { rows } = await cliente.query(
      `INSERT INTO ${ESQUEMA}.usuario (correo, nombre_completo, hash_contrasena, es_superusuario, activo)
       VALUES ($1, $2, $3, TRUE, TRUE) RETURNING id_usuario`,
      [correo, nombre, hash],
    );
    await cliente.query(
      `INSERT INTO ${ESQUEMA}.auditoria (id_usuario, accion, entidad, id_entidad, detalle)
       VALUES (NULL, 'CREAR_SUPERUSUARIO', 'usuario', $1, $2)`,
      [String(rows[0].id_usuario), JSON.stringify({ correo, origen: "db-setup" })],
    );
    log(`Superusuario creado: ${correo}`);
  } else {
    await cliente.query(
      `UPDATE ${ESQUEMA}.usuario SET es_superusuario = TRUE, activo = TRUE WHERE correo = $1 AND (NOT es_superusuario OR NOT activo)`,
      [correo],
    );
    log(`Superusuario existente: ${correo} (la contraseña no se modifica)`);
  }
}

/** pdf-lib con fuentes estándar solo codifica WinAnsi: se reemplaza el resto. */
const aWinAnsi = (texto) => texto.replace(/[^\x20-\x7E\xA0-\xFF–—•“”‘’…€\n]/g, "?");

function partirLinea(texto, fuente, tamano, ancho) {
  const palabras = texto.split(/\s+/);
  const lineas = [];
  let actual = "";
  for (const palabra of palabras) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (fuente.widthOfTextAtSize(prueba, tamano) > ancho && actual) {
      lineas.push(actual);
      actual = palabra;
    } else {
      actual = prueba;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

async function textoAPdf(texto) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Currículum vitae");
  pdf.setProducer("GCH Talento");
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  const margen = 56;
  const anchoUtil = 595 - margen * 2;
  let pagina = pdf.addPage([595, 842]);
  let y = 842 - margen;

  const SECCIONES = new Set(["PERFIL PROFESIONAL", "FORMACIÓN ACADÉMICA", "EXPERIENCIA LABORAL", "COMPETENCIAS"]);
  const lineas = aWinAnsi(texto).split("\n");
  lineas.forEach((linea, i) => {
    let fuente = normal;
    let tamano = 10.5;
    let color = rgb(0.15, 0.17, 0.22);
    if (i === 0) {
      fuente = negrita; tamano = 9; color = rgb(0.31, 0.27, 0.9);
    } else if (i === 1) {
      fuente = negrita; tamano = 20; color = rgb(0.06, 0.09, 0.16);
    } else if (SECCIONES.has(linea.trim())) {
      fuente = negrita; tamano = 11.5; color = rgb(0.31, 0.27, 0.9); y -= 6;
    }
    const partes = linea.trim() === "" ? [""] : partirLinea(linea, fuente, tamano, anchoUtil);
    for (const parte of partes) {
      if (y < margen + tamano) {
        pagina = pdf.addPage([595, 842]);
        y = 842 - margen;
      }
      pagina.drawText(parte, { x: margen, y, size: tamano, font: fuente, color });
      y -= tamano * 1.45;
    }
  });
  return pdf.save();
}

async function convertirCvDemo(cliente) {
  const { rows } = await cliente.query(
    `SELECT id_documento, nombre_archivo, texto_extraido FROM ${ESQUEMA}.documento_candidato
      WHERE tipo_mime = 'text/plain' AND tipo_documento = 'CV' AND nombre_archivo LIKE 'CV\\_%.txt'`,
  );
  for (const doc of rows) {
    const bytes = Buffer.from(await textoAPdf(doc.texto_extraido ?? ""));
    await cliente.query(
      `UPDATE ${ESQUEMA}.documento_candidato
          SET contenido = $1, tipo_mime = 'application/pdf', tamano_bytes = $2, hash_sha256 = $3,
              nombre_archivo = regexp_replace(nombre_archivo, '\\.txt$', '.pdf')
        WHERE id_documento = $4`,
      [bytes, bytes.length, createHash("sha256").update(bytes).digest("hex"), doc.id_documento],
    );
  }
  if (rows.length > 0) log(`${rows.length} CV de demostración convertidos a PDF.`);
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) salir("Falta DATABASE_URL. Copiá .env.example a .env y completalo.");

  const cliente = await conectar(url);
  try {
    const { rows } = await cliente.query(
      `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = 'usuario') AS listo`,
      [ESQUEMA],
    );
    if (reset || !rows[0].listo) {
      log(reset ? "Reiniciando la base (--reset)…" : "Esquema no encontrado: creando estructura y datos…");
      await ejecutarScripts(cliente);
    } else {
      log("El esquema ya existe: no se modifican tablas ni datos (usá --reset para recrearlo).");
    }
    await asegurarSuperusuario(cliente);
    await convertirCvDemo(cliente);
    log("Base de datos lista.");
  } finally {
    await cliente.end();
  }
}

main().catch((error) => salir(error.message ?? String(error)));
