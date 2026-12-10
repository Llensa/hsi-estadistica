/**
 * Carga horaria semanal de un profesional: horas por día de la semana.
 * Con eso se completa sola la columna de horas del Volcado (se puede corregir día por día).
 */

/** En el orden de la semana argentina; 'n' es el número de Date.getDay() (0 = domingo) */
export const DIAS_SEMANA = [
  { n: 1, corto: 'L', nombre: 'Lunes' },
  { n: 2, corto: 'M', nombre: 'Martes' },
  { n: 3, corto: 'X', nombre: 'Miércoles' },
  { n: 4, corto: 'J', nombre: 'Jueves' },
  { n: 5, corto: 'V', nombre: 'Viernes' },
  { n: 6, corto: 'S', nombre: 'Sábado' },
  { n: 0, corto: 'D', nombre: 'Domingo' },
] as const;

/**
 * Horas de cada día del mes (31 posiciones; los días que el mes no tiene quedan en 0).
 * @param porDia horas por día de la semana, indexado por Date.getDay()
 * @param periodo 'AAAA-MM'
 */
export function horasDelMes(porDia: number[], periodo: string): number[] {
  const [anio, mes] = periodo.split('-').map(Number);
  const diasDelMes = new Date(anio, mes, 0).getDate();
  return Array.from({ length: 31 }, (_, i) =>
    i < diasDelMes ? (porDia[new Date(anio, mes - 1, i + 1).getDay()] ?? 0) : 0
  );
}
