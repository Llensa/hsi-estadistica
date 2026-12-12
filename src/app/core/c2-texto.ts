import { normClave } from './columnas';

/**
 * Preparación del texto de 'Problemas de salud' antes de buscar patologías del C-2:
 * abreviaturas de la jerga médica, códigos CIE-10 escritos en el texto y errores de tipeo.
 * Todo funciona sin internet.
 */

/** Abreviaturas frecuentes -> texto completo (se comparan ya normalizadas, como palabra entera) */
export const ABREVIATURAS: Record<string, string> = {
  nac: 'neumonia adquirida en la comunidad',
  bqn: 'bronconeumonia',
  oma: 'otitis media aguda',
  ome: 'otitis media con efusion',
  fad: 'faringoamigdalitis',
  gea: 'gastroenteritis aguda',
  sda: 'sindrome diarreico agudo',
  irab: 'infeccion respiratoria aguda baja',
  iras: 'infeccion respiratoria aguda superior',
  iva: 'infeccion de vias aereas superiores',
  ivas: 'infeccion de vias aereas superiores',
  ivs: 'infeccion de vias aereas superiores',
  ivrs: 'infeccion de vias aereas superiores',
  irs: 'infeccion de vias aereas superiores',
  cvas: 'catarro de vias aereas superiores',
  rfa: 'rinofaringitis aguda',
  sbor: 'sindrome bronquial obstructivo recurrente',
  bql: 'bronquiolitis',
  bqlt: 'bronquiolitis',
  bqt: 'bronquitis',
  bqtis: 'bronquitis',
  its: 'infeccion de transmision sexual',
  ets: 'infeccion de transmision sexual',
  tbc: 'tuberculosis',
  vvz: 'varicela',
  hsv: 'herpes simple',
  sfa: 'sindrome febril agudo',
};

/** Rangos de códigos CIE-10 -> término que entienden las reglas. El más específico va primero. */
const CIE10: [desde: string, hasta: string, termino: string][] = [
  ['A050', 'A059', 'toxiinfeccion alimentaria'],
  ['A051', 'A051', 'botulismo'],
  ['A920', 'A920', 'chikungunya'],
  ['A923', 'A923', 'fiebre del nilo occidental'],
  ['A925', 'A925', 'zika'],
  ['A960', 'A960', 'fiebre hemorragica argentina'],
  ['A985', 'A985', 'hantavirus'],
  ['A630', 'A630', 'condiloma acuminado'],
  ['T630', 'T630', 'ofidismo'],
  ['T632', 'T632', 'escorpionismo'],
  ['T633', 'T633', 'aracnoidismo'],
  ['U071', 'U072', 'covid'],
  ['D593', 'D593', 'sindrome uremico hemolitico'],
  ['A00', 'A00', 'colera'],
  ['A01', 'A01', 'fiebre tifoidea'],
  ['A06', 'A07', 'parasitosis intestinal'],
  ['A02', 'A09', 'diarrea'],
  ['A15', 'A19', 'tuberculosis'],
  ['A20', 'A20', 'peste'],
  ['A22', 'A22', 'carbunco'],
  ['A23', 'A23', 'brucelosis'],
  ['A27', 'A27', 'leptospirosis'],
  ['A30', 'A30', 'lepra'],
  ['A33', 'A35', 'tetanos'],
  ['A36', 'A36', 'difteria'],
  ['A37', 'A37', 'coqueluche'],
  ['A38', 'A38', 'escarlatina'],
  ['A39', 'A39', 'meningitis'],
  ['A50', 'A53', 'sifilis'],
  ['A54', 'A54', 'gonorrea secrecion genital'],
  ['A56', 'A56', 'secrecion genital'],
  ['A60', 'A60', 'herpes genital'],
  ['A68', 'A68', 'fiebre recurrente'],
  ['A70', 'A70', 'psitacosis'],
  ['A75', 'A75', 'tifus'],
  ['A80', 'A80', 'paralisis flacida'],
  ['A81', 'A81', 'creutzfeldt'],
  ['A82', 'A82', 'rabia'],
  ['A83', 'A86', 'encefalitis'],
  ['A87', 'A87', 'meningitis'],
  ['A90', 'A91', 'dengue'],
  ['A95', 'A95', 'fiebre amarilla'],
  ['B01', 'B01', 'varicela'],
  ['B03', 'B04', 'viruela'],
  ['B05', 'B05', 'sarampion'],
  ['B06', 'B06', 'rubeola'],
  ['B15', 'B19', 'hepatitis'],
  ['B20', 'B24', 'vih'],
  ['B26', 'B26', 'parotiditis'],
  ['B50', 'B54', 'paludismo'],
  ['B55', 'B55', 'leishmaniasis'],
  ['B57', 'B57', 'chagas'],
  ['B65', 'B65', 'esquistosomiasis'],
  ['B67', 'B67', 'hidatidosis'],
  ['B75', 'B75', 'triquinosis'],
  ['B68', 'B83', 'parasitosis intestinal'],
  ['G00', 'G03', 'meningitis'],
  ['G04', 'G04', 'encefalitis'],
  ['H65', 'H67', 'otitis media'],
  ['I00', 'I02', 'fiebre reumatica'],
  ['J00', 'J06', 'infeccion de vias aereas superiores'],
  ['J09', 'J11', 'influenza'],
  ['J12', 'J18', 'neumonia'],
  ['J20', 'J20', 'bronquitis aguda'],
  ['J21', 'J21', 'bronquiolitis'],
  ['J40', 'J40', 'bronquitis'],
  ['J45', 'J46', 'asma'],
  ['R50', 'R50', 'sindrome febril'],
  ['T36', 'T50', 'intoxicacion medicamentosa'],
  ['T58', 'T58', 'monoxido de carbono'],
  ['T60', 'T60', 'plaguicidas'],
  ['W53', 'W55', 'mordedura'],
  ['X60', 'X84', 'intento de suicidio'],
  ['V01', 'V89', 'accidente de transito'],
];

/** 'J20.9' llega normalizado como 'j20 9'; también se acepta 'J209' y 'A09X' */
const CODIGO = /\b([a-z])(\d{2})(?: ?(\d|x))?\d?\b/g;

function terminoCie10(letra: string, dos: string, sub: string | undefined): string {
  const corto = (letra + dos).toUpperCase();
  const largo = sub === undefined || sub === 'x' ? '' : corto + sub;
  for (const [desde, hasta, termino] of CIE10) {
    const c = desde.length === 4 ? largo : corto;
    if (c && c >= desde && c <= hasta) return termino;
  }
  return '';
}

/**
 * Texto listo para las reglas: sin tildes ni signos, con las abreviaturas expandidas
 * y con el término de cada código CIE-10 agregado al final.
 */
export function prepararTexto(problema: string): string {
  const base = normClave(problema);
  const palabras = base
    .split(' ')
    .map((p) => ABREVIATURAS[p] ?? p)
    .join(' ');
  const extra: string[] = [];
  for (const m of base.matchAll(CODIGO)) {
    const t = terminoCie10(m[1], m[2], m[3]);
    if (t) extra.push(t);
  }
  return [palabras, ...extra].join(' ').trim();
}

// ---------- Errores de tipeo ----------

/**
 * Distancia de edición con corte (devuelve max + 1 si se pasa). Cuenta como un solo error
 * cambiar, agregar o sacar una letra, y también dos letras dadas vuelta ("neumonai").
 */
export function distancia(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let anterior: number[] = [];
  let previa = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(previa[j] + 1, fila[j - 1] + 1, previa[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, anterior[j - 2] + 1);
      fila.push(v);
      menor = Math.min(menor, v);
    }
    if (menor > max) return max + 1;
    anterior = previa;
    previa = fila;
  }
  return previa[b.length];
}

/**
 * Palabras clave de los eventos del C-2. Una palabra parecida (1 o 2 letras de diferencia)
 * se sugiere en 'A revisar', pero nunca se cuenta sola.
 */
const CLAVES_TIPEO = [
  'bronquiolitis', 'neumonia', 'bronconeumonia', 'faringitis', 'amigdalitis', 'faringoamigdalitis',
  'laringitis', 'sinusitis', 'rinofaringitis', 'resfrio', 'influenza', 'otitis', 'diarrea',
  'gastroenteritis', 'parasitosis', 'varicela', 'mordedura', 'suicidio', 'autoeliminacion', 'sifilis',
  'tuberculosis', 'hepatitis', 'escarlatina', 'parotiditis', 'coqueluche', 'meningitis', 'dengue',
  'broncoespasmo', 'broncoobstruccion', 'leptospirosis', 'brucelosis', 'hidatidosis', 'triquinosis',
  'sarampion', 'rubeola', 'condiloma', 'gripe', 'oxiuriasis', 'giardiasis', 'bronquitis',
];
/** Palabras correctas que se parecen a una clave pero son otra cosa */
const PALABRAS_CORRECTAS = new Set([
  'bronquitis', 'neumonitis', 'faringea', 'faringeo', 'laringea', 'laringeo', 'otitis', 'osteitis',
  'diarreas', 'hepatica', 'hepatico', 'gripal', 'varices', 'dengue', 'sinusal', 'grupo', 'grupal',
]);

/** Palabra clave a la que se parece alguna palabra del texto (o '') */
export function parecidoA(texto: string): string {
  for (const p of texto.split(' ')) {
    if (p.length < 5 || PALABRAS_CORRECTAS.has(p) || CLAVES_TIPEO.includes(p)) continue;
    for (const clave of CLAVES_TIPEO) {
      const max = clave.length >= 9 ? 2 : 1;
      if (distancia(p, clave, max) <= max) return clave;
    }
  }
  return '';
}
