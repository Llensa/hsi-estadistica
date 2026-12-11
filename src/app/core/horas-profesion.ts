import { normClave } from './columnas';

/**
 * Horas del mes agrupadas por profesión, para el recuadro del Resumen Estadístico Mensual.
 * La profesión sale del nombre del servicio (especialidad de HSI). Lo que no es de la lista
 * (clínica, pediatría, cirugía, tocoginecología, psiquiatría...) cuenta como Médicos.
 */

export const MEDICOS = 'Médicos';

/** Profesiones no médicas: palabras (normalizadas con normClave) que las identifican en el servicio */
const PROFESIONES: { nombre: string; claves: string[] }[] = [
  { nombre: 'Psicopedagogía', claves: ['psicopedagog'] },
  { nombre: 'Psicología', claves: ['psicolog'] },
  { nombre: 'Fonoaudiología', claves: ['fonoaudiolog'] },
  { nombre: 'Kinesiología', claves: ['kinesiolog', 'fisioterap', 'fisiatr'] },
  { nombre: 'Nutrición', claves: ['nutricion'] },
  { nombre: 'Odontología', claves: ['odontolog', 'odontopediatr', 'ortodonc'] },
  { nombre: 'Obstetricia', claves: ['obstetricia', 'obstetra', 'obstetrica'] },
  { nombre: 'Enfermería', claves: ['enfermeri'] },
  { nombre: 'Trabajo social', claves: ['trabajo social', 'servicio social'] },
  { nombre: 'Terapia ocupacional', claves: ['terapia ocupacional'] },
];

/** 'Psicología Infantil' -> 'Psicología'; 'Cirugía general' -> 'Médicos' */
export function profesionDe(servicio: string): string {
  const s = normClave(primeraEspecialidad(servicio));
  // 'Tocoginecología y obstetricia' es de médicos
  if (s.includes('tocoginecolog') || s.includes('ginecolog')) return MEDICOS;
  return PROFESIONES.find((p) => p.claves.some((c) => s.includes(c)))?.nombre ?? MEDICOS;
}

/** HSI junta las especialidades de un profesional con coma: se usa la primera */
const primeraEspecialidad = (servicio: string): string => servicio.split(',')[0];

export type Turno = 'matutino' | 'vespertino';

/** Fila del Resumen para los médicos que no son de familia, pediatras ni clínicos */
export const MEDICO = 'Médico';

/** Especialidades médicas que tienen fila propia en el Resumen (pedido de Juan, dic. 2026) */
const FILAS_PROPIAS: { fila: string; claves: string[] }[] = [
  // Solo familia: medicina general va en 'Médico' (Juan, dic. 2026). 'General y familiar' es de familia.
  { fila: 'Medicina de familia', claves: ['familia', 'familiar'] },
  { fila: 'Pediatría', claves: ['pediatr'] },
  { fila: 'Clínica médica', claves: ['clinica medica', 'medico clinico', 'medicina clinica'] },
];

/** ¿El servicio va a la fila 'Médico' (y por eso se separa por turno)? */
export function esMedicoGeneral(servicio: string): boolean {
  if (profesionDe(servicio) !== MEDICOS) return false;
  const s = normClave(primeraEspecialidad(servicio));
  return !FILAS_PROPIAS.some((f) => f.claves.some((c) => s.includes(c)));
}

/**
 * Fila del Resumen Estadístico Mensual para un servicio de HSI.
 * - Otras profesiones (psicología, fonoaudiología...): la especialidad tal cual.
 * - Medicina de familia, pediatría y clínica médica: fila propia.
 * - El resto de los médicos (medicina general, cirugía, traumatología...): 'Médico', separado
 *   en matutino y vespertino según el turno marcado en el Volcado.
 */
export function filaResumenDe(servicio: string, turno: Turno | '' = ''): string {
  if (profesionDe(servicio) !== MEDICOS) return servicio;
  const s = normClave(primeraEspecialidad(servicio));
  const propia = FILAS_PROPIAS.find((f) => f.claves.some((c) => s.includes(c)));
  if (propia) return propia.fila;
  return turno ? `${MEDICO} ${turno}` : MEDICO;
}

export interface HorasServicio {
  servicio: string;
  /** Horas asistenciales (consultorio externo) */
  asistenciales: number;
  /** Otras horas */
  otras: number;
}

export interface HorasProfesion extends HorasServicio {
  profesion: string;
  /** Renglones del recuadro: las filas del Resumen de esa profesión */
  servicios: HorasServicio[];
}

/**
 * @param filas las del Resumen (una por fila), con 'has' (asistenciales) y 'hot' (otras)
 * @returns Médicos primero, después el resto por nombre
 */
export function horasPorProfesion(
  filas: { servicio: string; valores: Record<string, number> }[]
): { profesiones: HorasProfesion[]; asistenciales: number; otras: number } {
  const porProfesion = new Map<string, HorasProfesion>();
  for (const f of filas) {
    const profesion = profesionDe(f.servicio);
    const p = porProfesion.get(profesion) ?? {
      profesion,
      servicio: profesion,
      asistenciales: 0,
      otras: 0,
      servicios: [],
    };
    porProfesion.set(profesion, p);
    const asistenciales = f.valores['has'] ?? 0;
    const otras = f.valores['hot'] ?? 0;
    p.servicios.push({ servicio: f.servicio, asistenciales, otras });
    p.asistenciales += asistenciales;
    p.otras += otras;
  }
  const profesiones = [...porProfesion.values()].sort((a, b) =>
    a.profesion === MEDICOS ? -1 : b.profesion === MEDICOS ? 1 : a.profesion.localeCompare(b.profesion, 'es')
  );
  return {
    profesiones,
    asistenciales: profesiones.reduce((a, p) => a + p.asistenciales, 0),
    otras: profesiones.reduce((a, p) => a + p.otras, 0),
  };
}
