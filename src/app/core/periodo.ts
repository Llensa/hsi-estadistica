import { parseFecha, type YMD } from './calculos';
import { indexarFila, valor } from './columnas';
import type { Fila, ReporteProfesional } from './types';

/** Mes de una fecha como 'AAAA-MM' */
export const mesDe = (f: YMD): string => `${f.y}-${String(f.m).padStart(2, '0')}`;

/** Filas de la planilla atendidas en el mes ('AAAA-MM') */
export const filasDelMes = (r: ReporteProfesional, periodo: string): Fila[] =>
  r.filas.filter((f) => {
    const at = parseFecha(valor(indexarFila(f), 'atencion'));
    return at !== null && mesDe(at) === periodo;
  });

/** Servicio con el que se agrupan los formularios: la especialidad de HSI */
export const servicioDe = (r: ReporteProfesional): string => r.especialidad || 'Sin servicio informado';
