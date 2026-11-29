/**
 * Análisis heurístico de un CV en texto plano: datos de contacto, años de
 * experiencia, nivel educativo y competencias del diccionario. Lo usa el
 * portal (postulación "solo CV") y la carga masiva del repositorio.
 */

export interface CompetenciaCatalogo {
  id_competencia: number;
  nombre: string;
}

export interface DatosCv {
  correo: string | null;
  telefono: string | null;
  nombres: string | null;
  apellidos: string | null;
  linkedin: string | null;
  aniosExperiencia: number | null;
  ordenEducativo: number | null; // 1 Bachillerato ... 6 Posgrado (nivel_educativo.orden)
  competencias: { idCompetencia: number; nivel: number }[];
}

export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function contieneTermino(corpus: string, termino: string): boolean {
  const patron = new RegExp(`(^|[^a-z0-9])${escaparRegex(normalizar(termino))}($|[^a-z0-9])`);
  return patron.test(corpus);
}

/** Términos alternativos con los que suele aparecer cada competencia en un CV. */
const ALIAS_COMPETENCIAS: Record<string, string[]> = {
  "programacion java": ["java", "spring boot", "spring"],
  "lenguaje sql": ["sql", "postgresql", "mysql", "oracle", "sql server"],
  "bases de datos relacionales": ["bases de datos", "base de datos", "postgresql", "mysql", "oracle"],
  "desarrollo web con javascript y typescript": ["javascript", "typescript", "react", "node", "next.js"],
  "control de versiones con git": ["git", "github", "gitlab"],
  "soporte tecnico a usuarios": ["soporte tecnico", "mesa de ayuda", "help desk", "soporte a usuarios"],
  "administracion de redes": ["redes", "tcp/ip", "switches", "cisco", "lan"],
  "cableado estructurado": ["cableado"],
  "digitacion rapida y precisa": ["digitacion", "digitador", "digitadora", "captura de datos", "mecanografia", "ingreso de datos"],
  "microsoft office y hojas de calculo": ["excel", "word", "microsoft office", "hojas de calculo"],
  "escaneo y digitalizacion de documentos": ["escaneo", "escaner", "digitalizacion", "scanner"],
  "derecho de familia y registral": ["derecho de familia", "registro del estado familiar", "registro civil", "ciencias juridicas"],
  "control de calidad de datos": ["control de calidad", "calidad de datos", "depuracion de datos"],
  "manejo de vehiculo (licencia liviana)": ["licencia de conducir", "licencia liviana", "licencia de manejo"],
  "ingles tecnico": ["ingles"],
  "diagnostico de fallas de hardware": ["diagnostico de hardware", "reparacion de equipos", "hardware"],
  "instalacion de sistemas operativos y antivirus": ["windows", "linux", "sistemas operativos", "antivirus"],
  "gestion de proyectos": ["gestion de proyectos", "scrum", "project management"],
  "analisis de sistemas": ["analisis de sistemas", "uml", "analisis y diseno"],
  "diseno de bases de datos": ["modelado de datos", "diseno de bases de datos"],
  "seguridad en sistemas informaticos": ["seguridad informatica", "ciberseguridad"],
  "plataformas de alta disponibilidad": ["alta disponibilidad", "cluster"],
  "atencion al detalle": ["atencion al detalle", "detallista"],
  "trabajo bajo presion": ["trabajo bajo presion", "metas exigentes"],
};

function detectarCompetencias(corpus: string, catalogo: CompetenciaCatalogo[]) {
  const encontradas: { idCompetencia: number; nivel: number }[] = [];
  for (const competencia of catalogo) {
    const nombre = normalizar(competencia.nombre);
    const terminos = [nombre, ...(ALIAS_COMPETENCIAS[nombre] ?? [])];
    if (!terminos.some((t) => contieneTermino(corpus, t))) continue;

    // "Lenguaje SQL (nivel 4 de 5)" -> nivel 4; si no se indica, nivel 3 (intermedio)
    const nivelExplicito = new RegExp(`${escaparRegex(nombre)}\\s*\\(nivel\\s*([1-5])`).exec(corpus);
    encontradas.push({ idCompetencia: competencia.id_competencia, nivel: nivelExplicito ? Number(nivelExplicito[1]) : 3 });
  }
  return encontradas;
}

function detectarAnios(corpus: string): number | null {
  const explicitos = [...corpus.matchAll(/(\d{1,2})\s*\+?\s*anos?\s+(?:de\s+)?(?:experiencia|trabajo)/g)].map((m) => Number(m[1]));
  if (explicitos.length > 0) return Math.min(40, Math.max(...explicitos));

  // Rangos "03/2019 - 05/2023" o "03/2019 - actualidad"
  const hoy = new Date();
  let meses = 0;
  for (const m of corpus.matchAll(/(\d{1,2})\/(\d{4})\s*[-–a]+\s*(?:(\d{1,2})\/(\d{4})|actualidad|presente|actual)/g)) {
    const inicio = Number(m[2]) * 12 + Number(m[1]);
    const fin = m[3] ? Number(m[4]) * 12 + Number(m[3]) : hoy.getFullYear() * 12 + hoy.getMonth() + 1;
    if (fin > inicio) meses += fin - inicio;
  }
  if (meses === 0) {
    // Rangos de años "2018 - 2022"
    for (const m of corpus.matchAll(/\b((?:19|20)\d{2})\s*[-–]\s*((?:19|20)\d{2}|actualidad|presente)\b/g)) {
      const fin = /^\d+$/.test(m[2]) ? Number(m[2]) : hoy.getFullYear();
      if (fin >= Number(m[1])) meses += (fin - Number(m[1])) * 12;
    }
  }
  return meses > 0 ? Math.min(40, Math.floor(meses / 12)) : null;
}

function detectarNivelEducativo(texto: string): number | null {
  let maximo = 0;
  for (const linea of normalizar(texto).split("\n")) {
    const enCurso = /(en curso|estudiante|cursando|\(\s*\d+\s*(?:o|er|ro|to|vo)?\s*ano\s*\))/.test(linea);
    let nivel = 0;
    if (/(maestria|doctorado|posgrado|postgrado|\bmba\b|magister)/.test(linea)) nivel = enCurso ? 5 : 6;
    else if (/(egresad[oa])/.test(linea)) nivel = 4;
    // "Técnico en Ingeniería de ..." es un título técnico: se evalúa antes que "ingenier"
    else if (/(^|[^a-z])(tecnico|tecnica|tecnologo)( superior)? en /.test(linea)) nivel = enCurso ? 1 : 2;
    else if (/(ingenier|licenciad|licenciatura|graduad[oa]|abogad[oa]|arquitect[oa])/.test(linea)) nivel = enCurso ? 3 : 5;
    else if (/bachiller/.test(linea)) nivel = 1;
    maximo = Math.max(maximo, nivel);
  }
  return maximo || null;
}

function detectarNombre(texto: string): { nombres: string | null; apellidos: string | null } {
  const lineas = texto.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 8);
  for (const linea of lineas) {
    const n = normalizar(linea);
    if (/(curriculum|hoja de vida|^cv$|perfil|correo|telefono|@|\d)/.test(n)) continue;
    const palabras = linea.split(/\s+/).filter(Boolean);
    if (palabras.length < 2 || palabras.length > 6) continue;
    if (!palabras.every((p) => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'.-]+$/.test(p))) continue;
    const titulo = palabras.map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
    const corte = titulo.length >= 4 ? 2 : 1;
    return { nombres: titulo.slice(0, corte).join(" "), apellidos: titulo.slice(corte).join(" ") };
  }
  return { nombres: null, apellidos: null };
}

export function analizarCv(texto: string, catalogo: CompetenciaCatalogo[]): DatosCv {
  const corpus = normalizar(texto);
  const correo = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.exec(texto)?.[0]?.toLowerCase() ?? null;
  const telefono = /(\+?\d{3}[\s-]?)?\b\d{4}[\s-]?\d{4}\b/.exec(texto)?.[0]?.trim() ?? null;
  const linkedin = /https?:\/\/(?:www\.)?linkedin\.com\/[^\s)]+/i.exec(texto)?.[0] ?? null;
  const { nombres, apellidos } = detectarNombre(texto);

  return {
    correo,
    telefono,
    nombres,
    apellidos,
    linkedin,
    aniosExperiencia: detectarAnios(corpus),
    ordenEducativo: detectarNivelEducativo(texto),
    competencias: detectarCompetencias(corpus, catalogo),
  };
}
