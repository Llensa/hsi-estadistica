import { normClave } from './columnas';

/**
 * Servicios de InfoSalud: código de servicio y especificación (turno o rama), tal como aparecen en
 * el selector donde se sube el Resumen Estadístico Mensual (lista pasada por Juan, 11-dic-2026).
 * La especificación 50 (o 53 en familia) es el turno vespertino.
 */

export type Turno = 'matutino' | 'vespertino';

interface Especificacion {
  codigo: number;
  nombre: string;
}

interface ServicioInfoSalud {
  codigo: number;
  /** Palabras (normalizadas con normClave) que lo identifican en la especialidad o la unidad de HSI */
  claves: string[];
  /** Fila cuando InfoSalud no tiene especificación confirmada */
  nombre: string;
  matutino?: Especificacion;
  vespertino?: Especificacion;
  /** Ramas que se reconocen por la especialidad, antes que la general (familia dentro de 99) */
  ramas?: { claves: string[]; matutino: Especificacion; vespertino?: Especificacion }[];
}

/**
 * En orden de búsqueda: lo más específico primero (tocoginecología antes que obstetricia,
 * 'Psicología clínica' en psicología). Clínica general va al final: 'clínica' aparece en otros nombres.
 */
const SERVICIOS: ServicioInfoSalud[] = [
  {
    codigo: 41,
    claves: ['tocoginecolog', 'ginecolog'],
    nombre: 'Tocoginecología',
    matutino: { codigo: 0, nombre: 'Tocoginecología' },
    vespertino: { codigo: 50, nombre: 'Tocoginecología vespertina' },
  },
  {
    codigo: 42,
    claves: ['obstetricia', 'obstetra', 'obstetrica', 'partera'],
    nombre: 'Obstetricia',
    matutino: { codigo: 42, nombre: 'Atención embarazo y parto (lic. en obstetricia)' },
  },
  {
    codigo: 199,
    claves: ['pediatr', 'neonatolog', 'infancia', 'lactante'],
    nombre: 'Pediatría',
    matutino: { codigo: 0, nombre: 'Pediatría' },
    vespertino: { codigo: 50, nombre: 'Pediatría vespertina' },
  },
  {
    codigo: 46,
    claves: ['traumatolog', 'ortoped', 'yeso'],
    nombre: 'Traumatología',
    matutino: { codigo: 0, nombre: 'Traumatología' },
    vespertino: { codigo: 50, nombre: 'Ortopedia y traumatología vespertina' },
  },
  {
    codigo: 44,
    claves: ['oftalmolog'],
    nombre: 'Oftalmología',
    matutino: { codigo: 0, nombre: 'Oftalmología' },
    vespertino: { codigo: 50, nombre: 'Oftalmología vespertina' },
  },
  { codigo: 7, claves: ['cardiolog'], nombre: 'Cardiología', matutino: { codigo: 0, nombre: 'Cardiología' } },
  {
    codigo: 40,
    claves: ['nutricion', 'dietolog', 'nutricionista'],
    nombre: 'Nutrición y dietología',
    matutino: { codigo: 0, nombre: 'Nutrición y dietología' },
  },
  {
    codigo: 57,
    claves: ['psicolog', 'psicopedagog', 'salud mental'],
    nombre: 'Psicología - Psicopedagogía',
    matutino: { codigo: 0, nombre: 'Psicología - Psicopedagogía' },
  },
  {
    codigo: 216,
    claves: ['fonoaudiolog', 'audiolog'],
    nombre: 'Fonoaudiología',
    matutino: { codigo: 0, nombre: 'Fonoaudiología' },
  },
  {
    codigo: 314,
    claves: ['trabajo social', 'servicio social', 'trabajador social'],
    nombre: 'Trabajo social',
    matutino: { codigo: 0, nombre: 'Trabajo social' },
  },
  { codigo: 35, claves: ['emergencia', 'guardia', 'urgencia'], nombre: 'Emergencia - Guardia' },
  { codigo: 45, claves: ['oncolog', 'cancerolog'], nombre: 'Oncología' },
  {
    codigo: 99,
    claves: ['clinica', 'clinico', 'medicina general', 'medico general', 'generalista', 'medicina interna', 'familia', 'familiar'],
    nombre: 'Clínica general',
    matutino: { codigo: 0, nombre: 'Clínica general' },
    vespertino: { codigo: 50, nombre: 'Clínica vespertina' },
    ramas: [
      {
        claves: ['familia', 'familiar'],
        matutino: { codigo: 3, nombre: 'Medicina de familia' },
        vespertino: { codigo: 53, nombre: 'Medicina de familia vespertino' },
      },
    ],
  },
];

/**
 * Lo que no es consultorio externo en InfoSalud: no va en el Resumen aunque atienda en una
 * unidad que sí va (Juan, 11-dic-2026). Se revisa antes que la lista ('bioquímica clínica').
 */
const NO_VAN = [
  'enfermer',
  'odontolog',
  'odontopediatr',
  'bioquim',
  'laboratorio',
  'radiolog',
  'imagen',
  'ecograf',
  'agente sanitario',
  'kinesiolog',
  'farmac',
  'vacuna',
];

/** HSI junta las especialidades de un profesional con coma: se usa la primera */
export const primeraEspecialidad = (servicio: string): string => servicio.split(',')[0].trim();

export interface FilaInfoSalud {
  /** Nombre de la fila del Resumen */
  fila: string;
  /** '99-3', o '35' si no hay especificación */
  codigo: string;
  /** Para ordenar las filas como en InfoSalud */
  orden: number;
}

const noVa = (texto: string): boolean => NO_VAN.some((c) => texto.includes(c));

function buscarEn(texto: string): ServicioInfoSalud | undefined {
  return SERVICIOS.find((x) => x.claves.some((c) => texto.includes(c)));
}

/**
 * Servicio de InfoSalud de un profesional.
 * 1. Manda la especialidad cuando es de la lista ('Medicina general y/o medicina de familia'
 *    va a Familia aunque atienda en Pediatría; 'Obstetricia' va a 42 aunque esté en Tocoginecología).
 * 2. Si la especialidad es genérica o no está ('Médico', 'Salud pública', 'Emergentología',
 *    'Cirugía general'), manda la unidad jerárquica ('Servicio de Clínica Médica' -> 99).
 * 3. Enfermería, odontología, laboratorio, imágenes... no van (null).
 */
function buscar(especialidad: string, unidad: string): { s: ServicioInfoSalud; texto: string } | null {
  const esp = normClave(primeraEspecialidad(especialidad));
  if (noVa(esp)) return null;
  const porEspecialidad = buscarEn(esp);
  if (porEspecialidad) return { s: porEspecialidad, texto: esp };
  const uni = normClave(unidad);
  if (!uni || noVa(uni)) return null;
  const porUnidad = buscarEn(uni);
  return porUnidad ? { s: porUnidad, texto: uni } : null;
}

const ramaDe = (s: ServicioInfoSalud, texto: string) => s.ramas?.find((r) => r.claves.some((c) => texto.includes(c)));

/**
 * Fila y código de InfoSalud para un profesional y el turno marcado en su Volcado.
 * Sin turno marcado va al código de la mañana. null: no va en el Resumen.
 */
export function filaInfoSalud(especialidad: string, turno: Turno | '' = '', unidad = ''): FilaInfoSalud | null {
  const hallado = buscar(especialidad, unidad);
  if (!hallado) return null;
  const { s, texto } = hallado;
  const rama = ramaDe(s, texto);
  const manana = rama?.matutino ?? s.matutino;
  const tarde = rama ? rama.vespertino : s.vespertino;
  const esp = turno === 'vespertino' && tarde ? tarde : manana;
  if (!esp) return { fila: s.nombre, codigo: String(s.codigo), orden: s.codigo * 100 };
  return { fila: esp.nombre, codigo: `${s.codigo}-${esp.codigo}`, orden: s.codigo * 100 + esp.codigo };
}

/** ¿Es de lo que no se carga en InfoSalud (enfermería, odontología, laboratorio, imágenes...)? */
export function noEsConsultorio(especialidad: string, unidad = ''): boolean {
  const esp = normClave(primeraEspecialidad(especialidad));
  return noVa(esp) || (!buscarEn(esp) && noVa(normClave(unidad)));
}

/** ¿InfoSalud separa este servicio en mañana y tarde? (entonces el Volcado pide el turno) */
export function tieneVespertino(especialidad: string, unidad = ''): boolean {
  const hallado = buscar(especialidad, unidad);
  if (!hallado) return false;
  const rama = ramaDe(hallado.s, hallado.texto);
  return !!(rama ? rama.vespertino : hallado.s.vespertino);
}
