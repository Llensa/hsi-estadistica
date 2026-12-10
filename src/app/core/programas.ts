import { normClave } from './columnas';

/**
 * Programas del Volcado y del Resumen estadístico que se pueden reconocer en HSI
 * ('Motivo de consulta', 'Problemas de salud', 'Procedimientos', 'Prácticas').
 * Son sugerencias: en la hoja se ven en verde y se pueden corregir.
 *
 * Ids (los mismos de PROGRAMAS en formularios.ts):
 *  cc1-cc3 control de crecimiento (<1, 1 a 4, 5 a 14) · de1/de2 desnutrición 1ra vez/ulterior
 *  la1/la2 lactancia materna/otros · e1-e3 embarazo 1ra vez por trimestre, e4-e6 ulterior
 *  p3 puérpera ulterior · a1/a2 anticoncepción ingreso/en programa
 *  'emb?' = control de embarazo sin trimestre (no tiene casillero: se avisa)
 */

const CRECIMIENTO = /nino sano|control de salud|control de crecimiento|crecimiento y desarrollo|control del nino|control pediatric|examen de salud|control de nino/;
const DESNUTRICION = /desnutric/;
const LACTANCIA_MATERNA = /lactancia materna|amamantamiento|lactancia exclusiva/;
const LACTANCIA_OTROS = /leche de formula|formula lactea|leche maternizada|lactancia mixta|lactancia artificial/;
const EMBARAZO = /embarazada|embarazo|control prenatal|atencion del embarazo|gestacion|gestante/;
const NO_EMBARAZO = /no embarazada|posible embarazo|interrupcion|no deseado|test de embarazo|prueba de embarazo/;
const PUERPERIO = /puerper/;
const ANTICONCEPCION = /anticoncep|preservativo|implante subdermico|\bdiu\b|ligadura tubaria|vasectomia|inyectable mensual|inyectable trimestral/;
const NO_ANTICONCEPCION = /^no utiliza|^antecedente|^sin uso/;

function trimestre(s: string): 1 | 2 | 3 | null {
  if (/primer trimestre|1er trimestre|1 trimestre|1ro trimestre/.test(s)) return 1;
  if (/segundo trimestre|2do trimestre|2 trimestre/.test(s)) return 2;
  if (/tercer trimestre|3er trimestre|3 trimestre/.test(s)) return 3;
  const semanas = /(\d{1,2}) ?(semanas|sem)\b/.exec(s);
  if (semanas && /gestac|embaraz|eg\b/.test(s)) {
    const n = Number(semanas[1]);
    if (n >= 1 && n <= 13) return 1;
    if (n >= 14 && n <= 27) return 2;
    if (n >= 28 && n <= 42) return 3;
  }
  return null;
}

/**
 * Programas de una atención. Cada programa cuenta una vez por atención.
 * @param textos los textos de HSI de la atención (se separan por coma)
 * @param edad edad en años cumplidos
 * @param nueva si es la primera atención del paciente (N) o no (R)
 */
export function programasDeAtencion(textos: string[], edad: number, nueva: boolean): string[] {
  const partes = textos
    .flatMap((t) => t.split(/,(?![^(]*\))/))
    .map((p) => normClave(p))
    .filter(Boolean);
  const todo = partes.join(' , ');
  const ids = new Set<string>();

  if (edad < 15 && partes.some((p) => CRECIMIENTO.test(p))) ids.add(edad < 1 ? 'cc1' : edad <= 4 ? 'cc2' : 'cc3');
  if (partes.some((p) => DESNUTRICION.test(p))) ids.add(nueva ? 'de1' : 'de2');
  if (partes.some((p) => LACTANCIA_MATERNA.test(p))) ids.add('la1');
  else if (partes.some((p) => LACTANCIA_OTROS.test(p))) ids.add('la2');

  if (partes.some((p) => EMBARAZO.test(p) && !NO_EMBARAZO.test(p))) {
    const t = trimestre(todo);
    ids.add(t === null ? 'emb?' : `e${(nueva ? 0 : 3) + t}`);
  }
  if (!nueva && partes.some((p) => PUERPERIO.test(p))) ids.add('p3');
  if (partes.some((p) => ANTICONCEPCION.test(p) && !NO_ANTICONCEPCION.test(p))) ids.add(nueva ? 'a1' : 'a2');

  return [...ids];
}
