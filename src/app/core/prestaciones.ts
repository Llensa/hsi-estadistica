/** Prestaciones de los formularios de Diagnóstico y Tratamiento (tal como figuran impresas) */

export interface Prestacion {
  codigo: string;
  nombre: string;
}

/** null = renglón separador en blanco del formulario */
export const ECOGRAFIAS: (Prestacion | null)[] = [
  { codigo: '18.02.01.', nombre: 'ECOCARDIOGRAMA BIDIMENSIONAL' },
  { codigo: '18.02.02.', nombre: 'ECOCARDIOGRAMA DOPPLER COLOR' },
  { codigo: '18.02.03.', nombre: 'ECOCARDIOGRAMA TRANS ESOFAGICO' },
  { codigo: '18.02.04.', nombre: 'ECOGRAFIA TOCOGINECOLOGICA' },
  { codigo: '18.02.04.01', nombre: 'ECOGRAFIA TRANSVAGINAL' },
  { codigo: '18.02.04.02', nombre: 'ECOGRAFIA PARTES BLANDAS' },
  null,
  { codigo: '18.01.06.', nombre: 'ECOGRAFIA MAMARIA UNI - BILATERAL' },
  { codigo: '18.01.07.', nombre: 'ECOGRAFIA CEREBRAL - con modo (B y A)' },
  { codigo: '18.01.09.', nombre: 'ECOGRAFIA OFTALMOLOGICA UNI - BILATERAL' },
  { codigo: '18.01.10.', nombre: 'ECOGRAFIA TIROIDEA' },
  { codigo: '18.01.11.', nombre: 'ECOGRAFIA DE TESTICULOS' },
  { codigo: '18.01.12.', nombre: 'ECOGRAFIA COMPLETA DE ABDOMEN' },
  { codigo: '18.01.13.', nombre: 'ECOGRAFIA HEPATICA, BILIAR, ESPLENICA O TORAXICA' },
  { codigo: '18.01.14.', nombre: 'ECOGRAFIA DE VEJIGA O PROSTATA' },
  { codigo: '18.01.16.', nombre: 'ECOGRAFIA RENAL BILATERAL' },
  { codigo: '18.01.17.', nombre: 'ECOGRAFIA DE AORTA ABDOMINAL DINAMICA Y ESTATICA' },
  { codigo: '18.01.18.', nombre: 'ECOGRAFIA PANCREATICA O SUPRARENAL' },
  { codigo: '18.01.21.', nombre: 'ECOGRAFIA PARA LA AMNIOCENTESIS' },
  null,
  { codigo: '18.02.22.', nombre: 'ECOGRAFIA DE CADERA (RN)' },
  { codigo: '18.02.23.', nombre: 'ECOGRAFIA P. BLANDAS EXTREMIDADES' },
  { codigo: '18.02.24.', nombre: 'ECOGRAFIA P. BLANDAS (NALGA)' },
  { codigo: '18.02.25.', nombre: 'ECOGRAFIA TRANSRECTAL' },
  { codigo: '18.03.01.', nombre: 'ECO DOPPLER FETAL' },
  { codigo: '18.03.02.', nombre: 'ECO DOPPLER MIEMBRO SUP. e INFERIORES - VARIOS' },
  { codigo: '18.03.03.', nombre: 'ECO DOPPLER OBSTETRICO' },
  { codigo: '18.03.04.', nombre: 'ECO DOPPLER VASCULAR PERIFERICO' },
  { codigo: '18.03.05.', nombre: 'ECO DOPPLER DE OTROS ORGANOS' },
];

/** Renglones libres al final de la tabla (código y nombre se escriben a mano) */
export const ECOGRAFIAS_LIBRES = 4;

export const RADIOLOGIAS: Prestacion[] = [
  { codigo: '34. 02', nombre: 'APARATO ESQUELETICO' },
  { codigo: '34. 03', nombre: 'APARATO RESPIRATORIO' },
  { codigo: '34. 04', nombre: 'APARATO DIGESTIVO Y CAVIDAD ABDOMINAL' },
  { codigo: '34. 05', nombre: 'APARATO URINARIO Y GENITAL MASCULINO' },
  { codigo: '34. 06', nombre: 'APARATO GENITAL FEMENINO Y MAMA' },
  { codigo: '34. 07', nombre: 'SISTEMA NERVIOSO' },
  { codigo: '34. 08', nombre: 'ANGIO - CARDIOLOGIA' },
  { codigo: '34. 09', nombre: 'PROCEDIMIENTOS RADIOLOGICOS ESPEC.' },
  { codigo: '34. 10', nombre: 'TOMOGRAFIA AXIAL COMPUTADA' },
];

export const RADIOLOGIAS_LIBRES = 3;

/** Filas de las tablas de Recursos Humanos */
export const FILAS_RRHH = [
  { id: 'mbs', etiqueta: 'M.B.S.' },
  { id: 'otros', etiqueta: 'OTROS' },
  { id: 'nr', etiqueta: 'NO RENTADO' },
];
