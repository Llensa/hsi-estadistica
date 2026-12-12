import { normClave } from './columnas';
import { filasDelMes } from './periodo';
import type { ReporteProfesional } from './types';

/**
 * Laboratorio: prestaciones del formulario del Departamento de Bioquímica (copiado de la planilla
 * del Servicio de Laboratorio del CS N° 76, mayo 2026). Cada una tiene propios, recibidos y
 * derivados (ambulatorio).
 * `id` es único: la planilla repite el código 660015 en Albúmina y Microalbuminuria.
 */
export interface PrestacionLab {
  id: string;
  codigo: string;
  nombre: string;
}

const p = (codigo: string, nombre: string, id = codigo): PrestacionLab => ({ id, codigo, nombre });

export const ACTO_BIOQUIMICO = '660001';
export const DESCARTABLE = '660264';
export const URGENCIA = '661200';

export const PRESTACIONES_LAB: PrestacionLab[] = [
  p(ACTO_BIOQUIMICO, 'ACTO BIOQUÍMICO'),
  p('660015', 'ALBUMINA'),
  p('660022', 'AMILASA SÉRICA'),
  p('660051', 'ANTIESTREPTOLISINAS O (ASO / ASTO / AELO), cuantitativa'),
  p('660063', 'ANTIC. ANTI HIV (ELISA)'),
  p('660110', 'BILIRRUBINA TOTAL, DIRECTA E INDIRECTA'),
  p('660133', 'CALCEMIA TOTAL'),
  p('660169', 'COAGULACIÓN, TIEMPO'),
  p('660174', 'COLESTEROL'),
  p('660191', 'CREATININA EN ORINA'),
  p('660192', 'CREATININA EN SANGRE'),
  p('660193', 'CREATININA, CLEARENCE'),
  p('660241', 'CHAGAS AD'),
  p('660242', 'CHAGAS HAI'),
  p('660243', 'CHAGAS AC. TOTAL (ELISA, IFI, QL)'),
  p('660244', 'CHAGAS PARASITEMIA'),
  p(DESCARTABLE, 'DESCARTABLE, MATERIAL COMPLEMENTARIO'),
  p('660272', 'DOMICILIO EN RADIO URBANO HASTA 2 KM'),
  p('660273', 'DOMICILIO A MÁS 2KM'),
  p('660297', 'ERITROSEDIMENTACIÓN'),
  p('660343', 'FERREMIA'),
  p('660345', 'FIBRINÓGENO'),
  p('660354', 'FÓRMULA LEUCOCITARIA'),
  p('660357', 'FOSFATASA ALCALINA'),
  p('660408', 'GLÓBULOS BLANCOS, RECUENTO Y FÓRMULA'),
  p('660409', 'GLÓBULOS BLANCOS'),
  p('660410', 'GLÓBULOS ROJOS'),
  p('660412', 'GLUCEMIA'),
  p('660413', 'GLUCEMIA, PBA DE SOBRECARGA X 2'),
  p('660430', 'GRAHAM, TEST DE'),
  p('660433', 'GRUPO Y FACTOR'),
  p('660466', 'HEMATOCRITO'),
  p('660470', 'HEMOGLOBINA DOSAJE'),
  p('660475', 'HEMOGRAMA'),
  p('660494', 'HUDDLESON'),
  p('660546', 'IONOGRAMA SÉRICO'),
  p('660594', 'LDH'),
  p('660598', 'FACTOR REUMATOIDEO'),
  p('660669', 'MONONUCLEOSIS MONOTEST'),
  p('660710', 'MONONUCLEOSIS PAUL BUNNEL'),
  p('660711', 'ORINA'),
  p('660736', 'PSMF'),
  p('660746', 'PLAQUETAS, RECUENTO'),
  p('660761', 'PCR'),
  p('660763', 'PROTEINAS TOTALES'),
  p('660767', 'PROTEINEMIA'),
  p('660771', 'PROTROMBINA, TP'),
  p('660818', 'RETICULOCITOS'),
  p('660833', 'SOMF'),
  p('660865', 'TSH'),
  p('660867', 'T4 LIBRE'),
  p('660870', 'TOXOPLASMOSIS HAI'),
  p('660873', 'GOT'),
  p('660874', 'GPT'),
  p('660876', 'TRIGLICÉRIDOS'),
  p('660887', 'TTPK'),
  p('660902', 'UREA SÉRICA'),
  p('660904', 'URICO, ÁCIDO'),
  p('660933', 'VDRL'),
  p('660953', 'WIDAL'),
  p('661000', 'APS TOTAL'),
  p('661035', 'COLESTEROL HDL'),
  p('661040', 'COLESTEROL LDL'),
  p('661070', 'HB GLICOSILADA'),
  p('661086', 'HBS Ag'),
  p('661170', 'SUB BETA CUALITATIVA'),
  p(URGENCIA, 'URGENCIA'),
  p('663976', 'COVID 19 SARS TEST RÁPIDO'),
  p('661095', 'HEPATITIS C'),
  p('660190', 'CPK'),
  p('660362', 'FOSFATEMIA'),
  p('660543', 'INSULINA'),
  p('660654', 'MAGNESIO'),
  p('660871', 'TOXOPLASMOSIS IFI'),
  p('660938', 'VITAMINA B12'),
  p('661938', 'SUB BETA CUANTITATIVA'),
  p('668315', 'ANTI - TIROPEROXIDASA'),
  p('660420', 'GLUTAMIL TRANSPEPTIDASA, Gamma-'),
  p('665230', 'FERRITINA'),
  p('660875', 'TRANSFERRINA'),
  p('6610850', 'DROGAS DE ABUSO'),
  p('660015', 'MICROALBUMINURIA', '660015-micro'),
];

/** Renglones libres para prestaciones que no están en la lista */
export const LAB_LIBRES = 6;

/** Columnas de cada prestación (ambulatorio) */
export const COLUMNAS_LAB = [
  { id: 'p', nombre: 'PROPIOS' },
  { id: 'r', nombre: 'RECIBIDOS' },
  { id: 'd', nombre: 'DERIVADOS' },
] as const;

/** ¿La planilla es del laboratorio? (bioquímica o unidad de laboratorio en HSI) */
export function esLaboratorio(especialidad: string, unidad = ''): boolean {
  const e = normClave(especialidad);
  return /bioquim|laboratori/.test(e) || /laboratori/.test(normClave(unidad));
}

/**
 * Atenciones del laboratorio en el mes según HSI. HSI no trae qué prácticas se hicieron
 * (el motivo dice solo "prueba de laboratorio"): sirve de sugerencia para el Acto bioquímico propio.
 */
export function atencionesLaboratorio(
  reportes: ReporteProfesional[],
  periodo: string,
  unidadDe: (r: ReporteProfesional) => string = (r) => r.unidad ?? ''
): number {
  return reportes
    .filter((r) => esLaboratorio(r.especialidad, unidadDe(r)))
    .reduce((a, r) => a + filasDelMes(r, periodo).length, 0);
}
