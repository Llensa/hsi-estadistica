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

/** Cirujanos: cuentan como Médicos, sin renglón propio en el recuadro (pedido de Juan, dic. 2026) */
export const esCirugia = (servicio: string): boolean => normClave(servicio).includes('cirug');

/** 'Psicología Infantil' -> 'Psicología'; 'Cirugía general' -> 'Médicos' */
export function profesionDe(servicio: string): string {
  const s = normClave(servicio);
  // 'Tocoginecología y obstetricia' es de médicos
  if (s.includes('tocoginecolog') || s.includes('ginecolog')) return MEDICOS;
  return PROFESIONES.find((p) => p.claves.some((c) => s.includes(c)))?.nombre ?? MEDICOS;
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
  /** Renglones del recuadro (los de cirugía no van: suman solo en el total de Médicos) */
  servicios: HorasServicio[];
  /** Horas de cirujanos incluidas en el total de Médicos */
  cirugia: number;
}

/**
 * @param filas una por servicio, con 'has' (asistenciales) y 'hot' (otras) del Resumen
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
      cirugia: 0,
    };
    porProfesion.set(profesion, p);
    const asistenciales = f.valores['has'] ?? 0;
    const otras = f.valores['hot'] ?? 0;
    if (esCirugia(f.servicio)) p.cirugia += asistenciales;
    else p.servicios.push({ servicio: f.servicio, asistenciales, otras });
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
