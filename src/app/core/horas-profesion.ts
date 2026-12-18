import { normClave } from './columnas';
import { DIAGNOSTICO_POR_IMAGEN, esOdontologia, primeraEspecialidad } from './infosalud';

/**
 * Horas del mes agrupadas por profesión, para el recuadro del Resumen Estadístico Mensual.
 * La profesión sale del nombre del servicio (especialidad de HSI). Lo que no es de la lista
 * (clínica, pediatría, cirugía, tocoginecología, psiquiatría...) cuenta como Médicos.
 */

export const MEDICOS = 'Médicos';

/** Profesiones no médicas: palabras (normalizadas con normClave) que las identifican en el servicio */
const PROFESIONES: { nombre: string; claves: string[] }[] = [
  { nombre: 'Psicología', claves: ['psicolog'] },
  { nombre: 'Psicopedagogía', claves: ['psicopedagog'] },
  { nombre: 'Fonoaudiología', claves: ['fonoaudiolog'] },
  { nombre: 'Kinesiología', claves: ['kinesiolog', 'fisioterap', 'fisiatr'] },
  { nombre: 'Nutrición', claves: ['nutricion'] },
  { nombre: DIAGNOSTICO_POR_IMAGEN, claves: ['imagen', 'ecograf', 'radiolog', 'rayos', 'tomograf', 'mamograf'] },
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
  if (esOdontologia(s)) return 'Odontología';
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
