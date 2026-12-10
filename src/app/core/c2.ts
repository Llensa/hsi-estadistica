import { calcularEdad, formatearFecha, normalizarDni, normalizarGenero, parseFecha, type YMD } from './calculos';
import { prepararTexto, parecidoA } from './c2-texto';
import { esVacio, indexarFila, normClave, texto, valor } from './columnas';
import type { ReporteProfesional } from './types';

/**
 * Informe Epidemiológico Semanal C-2 (Ley Nacional 15.465), Mendoza.
 * Dorso: notificación semanal por grupo de edad. Frente: listado de casos a notificar.
 * La clasificación se hace por palabras clave sobre 'Problemas de salud', después de expandir
 * abreviaturas y códigos CIE-10 (c2-texto.ts). Lo que no se puede clasificar con seguridad
 * queda 'A revisar' y nunca se descarta. El diccionario propio (texto -> evento) manda.
 */

const DIA = 86_400_000;

// ---------- Semana epidemiológica (domingo a sábado) ----------

export interface SemanaEpi {
  anio: number;
  numero: number;
  desde: YMD;
  hasta: YMD;
}

const aUtc = (f: YMD) => Date.UTC(f.y, f.m - 1, f.d);
const deUtc = (ms: number): YMD => {
  const d = new Date(ms);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
};

/** La semana 1 es la que contiene el 4 de enero (tiene al menos 4 días del año nuevo) */
function inicioSemana1(anio: number): number {
  const enero4 = Date.UTC(anio, 0, 4);
  return enero4 - new Date(enero4).getUTCDay() * DIA;
}

export function semanaEpidemiologica(f: YMD): SemanaEpi {
  const t = aUtc(f);
  let anio = f.y;
  if (t >= inicioSemana1(anio + 1)) anio++;
  else if (t < inicioSemana1(anio)) anio--;
  const numero = Math.floor((t - inicioSemana1(anio)) / (7 * DIA)) + 1;
  const desde = inicioSemana1(anio) + (numero - 1) * 7 * DIA;
  return { anio, numero, desde: deUtc(desde), hasta: deUtc(desde + 6 * DIA) };
}

export const claveSemana = (s: SemanaEpi) => `${s.anio}-${String(s.numero).padStart(2, '0')}`;

export const etiquetaSemana = (s: SemanaEpi) =>
  `SE ${s.numero} de ${s.anio} (${formatearFecha(s.desde)} al ${formatearFecha(s.hasta)})`;

// ---------- Grupos de edad del dorso ----------

export const GRUPOS_C2 = [
  '<1', '1', '2 a 4', '5 a 9', '10 a 14', '15 a 24', '25 a 34', '35 a 44', '45 a 64', '65 y +', 's/esp.',
] as const;

/** Índice de columna. Sin edad válida = s/esp. */
export function grupoC2(edad: number | null): number {
  if (edad === null) return 10;
  if (edad < 1) return 0;
  if (edad === 1) return 1;
  if (edad <= 4) return 2;
  if (edad <= 9) return 3;
  if (edad <= 14) return 4;
  if (edad <= 24) return 5;
  if (edad <= 34) return 6;
  if (edad <= 44) return 7;
  if (edad <= 64) return 8;
  return 9;
}

// ---------- Clasificación (se compara sin tildes, en minúsculas) ----------

interface Regla {
  nombre: string;
  incluye: RegExp;
  excluye?: RegExp;
  /** Solo para un sexo: M = varón, F = mujer */
  sexo?: 'M' | 'F';
  /** Edad máxima en años cumplidos (sin edad informada no se cuenta: va a revisar) */
  edadMax?: number;
}

const PURULENTA = /\b(uretritis|gonorrea|gonococ\w*|blenorragia)\b|secrecion \w* ?purulenta/;
/** Pensar en el suicidio no es un intento: no se notifica */
const IDEACION = /\bideacion\b/;

const PONZONOSO = /\b(vibora|serpiente|ofidi\w*|arana|aracn\w*|alacran|escorpi\w*|latrodect\w*|loxoscel\w*)\b/;

/** Dorso: patologías que se cuentan por grupo de edad, en el orden del formulario */
export const SECCIONES_C2: { seccion: string; patologias: Regla[] }[] = [
  {
    seccion: 'Enfermedades de transmisión sexual',
    patologias: [
      { nombre: 'Condiloma acuminado (viral)', incluye: /\b(condiloma\w*|verrugas? genital\w*)/ },
      { nombre: 'Herpes genital', incluye: /\bherpes (simple )?genital/ },
      {
        nombre: 'Secreción genital en mujeres',
        incluye: /\b(flujo|secrecion (genital|vaginal)|leucorrea|vaginitis|vaginosis|vulvovaginitis|cervicitis|candidiasis vaginal)/,
        sexo: 'F',
      },
      { nombre: 'Secreción genital purulenta en varones', incluye: PURULENTA, sexo: 'M' },
      {
        nombre: 'Secreción genital sin especificar en varones',
        incluye: /\bsecrecion (genital|uretral|peneana)/,
        excluye: PURULENTA,
        sexo: 'M',
      },
    ],
  },
  {
    seccion: 'Gastroentéricas',
    patologias: [
      { nombre: 'Diarreas', incluye: /\b(diarre\w*|gastroenteritis|gastroenterocolitis|enterocolitis|sindrome diarreico)\b/ },
      {
        nombre: 'Parasitosis intestinal',
        incluye: /\b(parasitosis|enteroparasitosis|oxiur\w*|giardi\w*|ascari\w*|helmint\w*|teniasis|amebiasis)\b/,
      },
    ],
  },
  {
    seccion: 'Inmunoprevenibles',
    patologias: [{ nombre: 'Varicela', incluye: /\bvaricela\b/ }],
  },
  {
    seccion: 'Lesiones por causa externas',
    patologias: [
      { nombre: 'Accidentes del hogar', incluye: /\baccidente\w* (domestic\w*|del hogar|en el hogar|en domicilio)/ },
      {
        nombre: 'Accidentes viales',
        incluye: /\b(accidente\w* (de transito|vial\w*|de transporte|en via publica)|siniestro vial)/,
      },
      { nombre: 'Mordidos por animales domésticos', incluye: /\b(mordedura|mordido|mordida)\b/, excluye: PONZONOSO },
    ],
  },
  {
    seccion: 'Otros eventos',
    patologias: [
      { nombre: 'Intento de suicidio', incluye: /\b(suicid\w*|autoelimin\w*|autolesi\w*|autoagresi\w*)/, excluye: IDEACION },
      {
        nombre: 'Síndrome febril agudo inespecífico *',
        incluye: /\b(sindrome febril|fiebre (sin foco|inespecifica|de origen desconocido)|^fiebre$)/,
      },
    ],
  },
  {
    seccion: 'Respiratorias',
    patologias: [
      {
        nombre: 'Enfermedad tipo influenza (ETI)',
        incluye: /\b(enfermedad tipo influenza|eti|influenza|gripe|gripal)\b/,
      },
      {
        nombre: 'I.R.A. alta',
        incluye:
          /\b(faring\w*|amigdal\w*|rinofaring\w*|nasofaring\w*|resfri\w*|catarro|laringitis|sinusitis|angina|infeccion (respiratoria )?(aguda )?(de (las )?vias (respiratorias )?)?(aerea\w* )?superior\w*|ira alta|ivas|vias? aereas? superior\w*|infeccion (de las )?vias (aereas|respiratorias) altas?|rinitis (aguda|viral|infecciosa)|coriza|laringotraque\w*|crup|epiglotitis)/,
        excluye: /\b(gripe|gripal|influenza|enfermedad tipo influenza)\b/,
      },
      { nombre: 'I.R.A. media', incluye: /\b(otitis|ira media)\b/, excluye: /\botitis externa/ },
      { nombre: 'I.R.A. internada (IRAG)', incluye: /\b(irag|ira grave|infeccion respiratoria aguda grave)\b/ },
      {
        nombre: 'Síndrome bronquial obstructivo recurrente (BOR)',
        incluye:
          /\b(bronquial obstructiv\w*|obstruccion bronquial|broncoobstruc\w*|bronco obstruc\w*|broncoespasm\w*|sbo|bor|bronquitis (aguda )?(obstructiva|espastica|asmatiforme|sibilante)|bronquitis (aguda )?con (obstruccion|broncoespasmo|sibilancias|broncoobstruccion)|sibilancias|lactante sibilante|hiperreactividad bronquial|asma\w*|crisis asmatica)\b/,
      },
    ],
  },
];

/**
 * Frente: casos que se informan con nombre (casos especiales y eventos de notificación obligatoria).
 * Incluye mordeduras e intento de suicidio aunque también se cuenten en el dorso.
 */
export const EVENTOS_FRENTE: Regla[] = [
  { nombre: 'Sífilis', incluye: /\b(sifilis|lues|luetic\w*)\b/ },
  { nombre: 'VIH / Sida', incluye: /\b(vih|hiv|sida|inmunodeficiencia humana)\b/ },
  { nombre: 'Hepatitis', incluye: /\bhepatitis\b/ },
  { nombre: 'Neumonía', incluye: /\b(neumonia\w*|bronconeumonia\w*|pulmonia)\b/ },
  { nombre: 'Bronquiolitis', incluye: /\bbronquiolitis\b/, edadMax: 1 },
  { nombre: 'Mordedura de animal', incluye: /\b(mordedura|mordido|mordida)\b/, excluye: PONZONOSO },
  { nombre: 'Intento de suicidio / autoeliminación', incluye: /\b(suicid\w*|autoelimin\w*|autolesi\w*|autoagresi\w*)/, excluye: IDEACION },
  { nombre: 'Botulismo', incluye: /\bbotulismo\b/ },
  { nombre: 'Síndrome urémico hemolítico', incluye: /\b(sindrome uremico hemolitico|suh)\b/ },
  { nombre: 'Triquinosis', incluye: /\btriquin\w*/ },
  { nombre: 'Rubéola', incluye: /\brubeola\b/ },
  { nombre: 'Sarampión', incluye: /\bsarampion\b/ },
  { nombre: 'Cólera', incluye: /\bcolera\b/ },
  { nombre: 'Fiebre tifoidea y paratifoidea', incluye: /\b(fiebre )?(para)?tifoidea\b/ },
  { nombre: 'Intoxicación por moluscos (marea roja)', incluye: /\b(marea roja|intoxicacion por moluscos)\b/ },
  { nombre: 'Diarrea aguda sanguinolenta', incluye: /\b(diarrea \w* ?sanguinolenta|disenteria)\b/ },
  { nombre: 'Coqueluche', incluye: /\b(coqueluch\w*|tos convulsa|tos ferina|pertussis)\b/ },
  { nombre: 'Difteria', incluye: /\bdifteria\b/ },
  { nombre: 'Parálisis flácida aguda', incluye: /\bparalisis flacida\b/ },
  { nombre: 'Tétanos', incluye: /\btetanos\b/ },
  { nombre: 'Meningoencefalitis', incluye: /\b(meningitis|meningoencefalitis|encefalitis)\b/ },
  { nombre: 'Encefalopatía espongiforme', incluye: /\b(espongiforme|creutzfeldt)/ },
  { nombre: 'Viruela', incluye: /\b(viruela|mpox)\b/ },
  { nombre: 'Gripe por nuevo subtipo / SARS', incluye: /\b(nuevo subtipo|sars|sindrome respiratorio agudo severo)\b/, excluye: /\b(cov|covid)/ },
  { nombre: 'Chagas', incluye: /\bchagas\b/ },
  { nombre: 'Dengue', incluye: /\bdengue\b/ },
  { nombre: 'Fiebre Chikungunya', incluye: /\bchikungunya\b/ },
  { nombre: 'Enfermedad por virus Zika', incluye: /\bzika\b/ },
  { nombre: 'Fiebre amarilla', incluye: /\bfiebre amarilla\b/ },
  { nombre: 'Fiebre del Nilo Occidental', incluye: /\bnilo occidental\b/ },
  { nombre: 'Fiebre recurrente', incluye: /\bfiebre recurrente\b/ },
  { nombre: 'Leishmaniasis', incluye: /\bleishmaniasis\b/ },
  { nombre: 'Paludismo', incluye: /\b(paludismo|malaria)\b/ },
  { nombre: 'Peste', incluye: /\bpeste\b/ },
  { nombre: 'Tifus epidémico', incluye: /\btifus\b/ },
  { nombre: 'Carbunco (Ántrax)', incluye: /\b(carbunco|antrax)\b/ },
  { nombre: 'Fiebre hemorrágica argentina', incluye: /\bfiebre hemorragica\b/ },
  { nombre: 'Hantavirosis', incluye: /\bhanta\w*/ },
  { nombre: 'Leptospirosis', incluye: /\bleptospirosis\b/ },
  { nombre: 'Psitacosis', incluye: /\bpsitacosis\b/ },
  { nombre: 'Rabia humana', incluye: /\brabia\b/ },
  { nombre: 'Envenenamiento por animal ponzoñoso', incluye: PONZONOSO },
  { nombre: 'Toxiinfección alimentaria', incluye: /\b(toxiinfeccion|intoxicacion alimentaria)\b/ },
  { nombre: 'Parotiditis', incluye: /\b(parotiditis|paperas)\b/ },
  {
    nombre: 'Intoxicación aguda por agentes químicos',
    incluye: /\b(intoxicacion (medicamentosa|por (medicamentos|monoxido|plaguicidas?|organofosforados?))|monoxido de carbono|plaguicida\w*|organofosforad\w*)/,
  },
  { nombre: 'Escarlatina', incluye: /\bescarlatina\b/ },
  { nombre: 'Esquistosomiasis', incluye: /\besquistosomiasis\b/ },
  { nombre: 'Fiebre reumática aguda', incluye: /\bfiebre reumatica\b/ },
  { nombre: 'Lepra', incluye: /\blepra\b/ },
  { nombre: 'Tuberculosis', incluye: /\b(tuberculosis|tbc)\b/ },
  { nombre: 'Brucelosis', incluye: /\bbrucelosis\b/ },
  { nombre: 'Hidatidosis', incluye: /\b(hidatidosis|quiste hidatidico)\b/ },
];

/**
 * HSI junta varios problemas en una celda separados por coma ("bronquitis, gripe con faringitis").
 * Cada uno se clasifica por separado.
 */
export const separarProblemas = (texto: string) =>
  texto.split(/[,;\n]/).map((p) => p.trim()).filter(Boolean);

// ---------- Clasificación de cada diagnóstico ----------

/**
 * Diccionario propio: texto de HSI normalizado (normClave) -> destino.
 * Destino: 'D:<fila del dorso>', 'F:<evento del frente>' o '-' (no se notifica).
 */
export type Diccionario = Record<string, string>;
export const NO_NOTIFICA = '-';

/** Eventos que van juntos: el dorso y el frente los cuentan a la vez */
const PARES: [dorso: string, frente: string][] = [
  ['Mordidos por animales domésticos', 'Mordedura de animal'],
  ['Intento de suicidio', 'Intento de suicidio / autoeliminación'],
];

interface ReglaConDestino {
  regla: Regla;
  destino: string;
}
const REGLAS: ReglaConDestino[] = [
  ...SECCIONES_C2.flatMap((s) => s.patologias.map((regla) => ({ regla, destino: `D:${regla.nombre}` }))),
  ...EVENTOS_FRENTE.map((regla) => ({ regla, destino: `F:${regla.nombre}` })),
];

/** Opciones para asignar un diagnóstico a mano */
export const DESTINOS_C2: { id: string; etiqueta: string }[] = [
  ...SECCIONES_C2.flatMap((s) => s.patologias.map((p) => ({ id: `D:${p.nombre}`, etiqueta: `Dorso: ${p.nombre}` }))),
  ...EVENTOS_FRENTE.filter((e) => !PARES.some(([, f]) => f === e.nombre)).map((e) => ({
    id: `F:${e.nombre}`,
    etiqueta: `Frente: ${e.nombre}`,
  })),
];

/** Filas del dorso y eventos del frente de un destino del diccionario (con su par) */
export function expandirDestino(destino: string): { dorso: string[]; frente: string[] } {
  const nombre = destino.slice(2);
  if (destino.startsWith('D:') && SECCIONES_C2.some((s) => s.patologias.some((p) => p.nombre === nombre))) {
    const par = PARES.find(([d]) => d === nombre);
    return { dorso: [nombre], frente: par ? [par[1]] : [] };
  }
  if (destino.startsWith('F:') && EVENTOS_FRENTE.some((e) => e.nombre === nombre)) {
    const par = PARES.find(([, f]) => f === nombre);
    return { dorso: par ? [par[0]] : [], frente: [nombre] };
  }
  return { dorso: [], frente: [] };
}

/** Destino que se muestra en las opciones: los eventos con par se eligen por su fila del dorso */
function destinoVisible(destino: string): string {
  const par = PARES.find(([, f]) => destino === `F:${f}`);
  return par ? `D:${par[0]}` : destino;
}

/** contado = suma en el C-2; revisar = hay que mirarlo; sin-evento = no es del C-2; no-notifica = lo marcaste vos */
export type EstadoDx = 'contado' | 'revisar' | 'sin-evento' | 'no-notifica';

export interface ClasificacionDx {
  /** Texto tal como vino de HSI */
  texto: string;
  /** Clave del diccionario */
  clave: string;
  dorso: string[];
  frente: string[];
  estado: EstadoDx;
  /** Quién decidió: las reglas de la app o tu diccionario */
  origen: 'regla' | 'diccionario' | '';
  motivo: string;
  /** Destino sugerido para 'A revisar' ('' = ninguno) */
  sugerencia: string;
}

/** El diagnóstico existe pero el texto dice que no es un caso nuevo */
const DUDOSO =
  /\b(descart\w*|antecedente\w*|contacto|control|vacuna\w*|vacunacion|secuela\w*|negativ\w*|profilaxis|prevencion|historia de|riesgo de|pesquisa)\b/;

/** Diagnósticos conocidos que no tienen fila en el formulario */
const SIN_FILA: { patron: RegExp; estado: EstadoDx; motivo: string }[] = [
  {
    patron: /\bbronquitis\b/,
    estado: 'sin-evento',
    motivo: 'La bronquitis sin obstrucción no tiene fila en el C-2.',
  },
  {
    patron: /\b(covid\w*|sars cov\w*|coronavirus)/,
    estado: 'revisar',
    motivo: 'COVID-19 no tiene fila en el formulario C-2.',
  },
];

/** Palabras que hacen pensar en un evento de vigilancia aunque no coincida ninguna regla */
const PARECE_EPI =
  /\b(respirator\w*|tos|bronq\w*|pulmon\w*|neumo\w*|virosis|viral|febril|fiebre|diarre\w*|vomito\w*|exantem\w*|erupcion|ictericia|transmision sexual|mordid\w*|picadura|intoxicacion|envenenamiento)\b/;

const porTexto = (t: string) => (r: ReglaConDestino) => r.regla.incluye.test(t) && !r.regla.excluye?.test(t);

function motivoCondicion(r: Regla, edad: number | null): string {
  if (r.edadMax !== undefined) {
    const limite = `solo menores de ${r.edadMax + 1} años`;
    return edad === null ? `${r.nombre}: falta la edad (${limite}).` : `${r.nombre}: tiene ${edad} años (${limite}).`;
  }
  return `${r.nombre}: depende del sexo, y no coincide o no está informado.`;
}

export function clasificarProblema(
  texto: string,
  sexo: 'M' | 'F' | '',
  edad: number | null,
  dic: Diccionario = {}
): ClasificacionDx {
  const clave = normClave(texto);
  const base: Omit<ClasificacionDx, 'estado'> = { texto, clave, dorso: [], frente: [], origen: '', motivo: '', sugerencia: '' };

  const elegido = dic[clave];
  if (elegido === NO_NOTIFICA) {
    return { ...base, estado: 'no-notifica', origen: 'diccionario', motivo: 'Marcado por vos: no se notifica.' };
  }
  if (elegido) {
    const destinos = expandirDestino(elegido);
    if (destinos.dorso.length || destinos.frente.length) {
      return { ...base, ...destinos, estado: 'contado', origen: 'diccionario' };
    }
  }

  const t = prepararTexto(texto);
  const coinciden = REGLAS.filter(porTexto(t));
  if (coinciden.length) {
    const dudoso = t.match(DUDOSO);
    if (dudoso) {
      return {
        ...base,
        estado: 'revisar',
        motivo: `Dice "${dudoso[0]}": fijate si es un caso nuevo.`,
        sugerencia: destinoVisible(coinciden[0].destino),
      };
    }
    const cumple = ({ regla: r }: ReglaConDestino) =>
      (!r.sexo || r.sexo === sexo) && (r.edadMax === undefined || (edad !== null && edad <= r.edadMax));
    const validas = coinciden.filter(cumple);
    if (validas.length) {
      const nombres = (pre: string) =>
        validas.filter((r) => r.destino.startsWith(pre)).map((r) => r.regla.nombre);
      return { ...base, dorso: nombres('D:'), frente: nombres('F:'), estado: 'contado', origen: 'regla' };
    }
    const r = coinciden.find((x) => !cumple(x))!;
    return { ...base, estado: 'revisar', motivo: motivoCondicion(r.regla, edad), sugerencia: destinoVisible(r.destino) };
  }

  const sinFila = SIN_FILA.find((s) => s.patron.test(t));
  if (sinFila) return { ...base, estado: sinFila.estado, motivo: sinFila.motivo };

  const parecida = parecidoA(t);
  if (parecida) {
    return {
      ...base,
      estado: 'revisar',
      motivo: `¿Quisiste decir "${parecida}"?`,
      sugerencia: destinoVisible(REGLAS.find(porTexto(parecida))?.destino ?? ''),
    };
  }
  if (PARECE_EPI.test(t)) {
    return { ...base, estado: 'revisar', motivo: 'Parece de vigilancia, pero no coincide con ningún evento.' };
  }
  return { ...base, estado: 'sin-evento' };
}

// ---------- Atenciones ----------

export interface AtencionC2 {
  fecha: YMD;
  semana: string;
  /** DNI, o el nombre si no hay DNI: identifica al paciente para no contarlo dos veces */
  clave: string;
  dni: string;
  paciente: string;
  /** M = varón, F = mujer, '' = sin especificar */
  sexo: 'M' | 'F' | '';
  edad: number | null;
  edadTexto: string;
  domicilio: string;
  localidad: string;
  departamento: string;
  problema: string;
  establecimiento: string;
}

function edadEnMeses(nac: YMD, at: YMD): number {
  return (at.y - nac.y) * 12 + (at.m - nac.m) - (at.d < nac.d ? 1 : 0);
}

/** Atenciones con fecha de atención válida y problema de salud informado */
export function atencionesC2(reportes: ReporteProfesional[]): AtencionC2[] {
  const lista: AtencionC2[] = [];
  reportes.forEach((r, ri) =>
    r.filas.forEach((fila, fi) => {
      if (Object.values(fila).every(esVacio)) return;
      const c = indexarFila(fila);
      const fecha = parseFecha(valor(c, 'atencion'));
      const problema = texto(valor(c, 'problema'));
      if (!fecha || !problema) return;

      const nac = parseFecha(valor(c, 'nacimiento'));
      const anios = nac ? calcularEdad(nac, fecha) : null;
      const edad = anios !== null && anios >= 0 && anios <= 120 ? anios : null;
      const edadTexto =
        edad === null ? '' : edad === 0 && nac ? `${Math.max(0, edadEnMeses(nac, fecha))} m` : String(edad);

      let apellidos = texto(valor(c, 'apellidos'));
      const nombres = texto(valor(c, 'nombres'));
      if (!apellidos && !nombres) apellidos = texto(valor(c, 'apellidoYNombre'));
      const paciente = [apellidos, nombres].filter(Boolean).join(', ');
      const dni = normalizarDni(valor(c, 'documento'));
      const genero = normalizarGenero(valor(c, 'genero'), valor(c, 'sexo'));

      lista.push({
        fecha,
        semana: claveSemana(semanaEpidemiologica(fecha)),
        clave: dni || normClave(paciente) || `fila-${ri}-${fi}`,
        dni: texto(valor(c, 'documento')),
        paciente,
        sexo: genero === 'Sin Especificar' ? '' : genero,
        edad,
        edadTexto,
        domicilio: texto(valor(c, 'domicilio')),
        localidad: texto(valor(c, 'localidad')),
        departamento: texto(valor(c, 'departamento')),
        problema,
        establecimiento: texto(valor(c, 'establecimiento')) || r.establecimiento,
      });
    })
  );
  return lista;
}

/** Semanas con atenciones, de la más reciente a la más vieja */
export function semanasDisponibles(atenciones: AtencionC2[]): SemanaEpi[] {
  const porClave = new Map<string, SemanaEpi>();
  for (const a of atenciones) {
    const s = semanaEpidemiologica(a.fecha);
    porClave.set(claveSemana(s), s);
  }
  return [...porClave.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([, s]) => s);
}

// ---------- Dorso ----------

export interface FilaDorso {
  nombre: string;
  total: number;
  porGrupo: number[];
  /** Textos de 'Problemas de salud' que se contaron acá (sin datos de personas) */
  diagnosticos: string[];
}

export interface SeccionDorso {
  seccion: string;
  filas: FilaDorso[];
}

/** Cada diagnóstico de cada atención, ya clasificado */
export interface AtencionClasificada {
  atencion: AtencionC2;
  dx: ClasificacionDx[];
}

export function clasificarAtenciones(atenciones: AtencionC2[], dic: Diccionario = {}): AtencionClasificada[] {
  return atenciones.map((atencion) => ({
    atencion,
    dx: separarProblemas(atencion.problema).map((p) => clasificarProblema(p, atencion.sexo, atencion.edad, dic)),
  }));
}

/** Cuenta cada paciente una sola vez por patología en la semana */
export function calcularDorso(atenciones: AtencionC2[], dic: Diccionario = {}): SeccionDorso[] {
  const clasificadas = clasificarAtenciones(atenciones, dic);
  return SECCIONES_C2.map(({ seccion, patologias }) => ({
    seccion,
    filas: patologias.map((p) => {
      const vistos = new Set<string>();
      const diagnosticos = new Set<string>();
      const porGrupo = GRUPOS_C2.map(() => 0);
      for (const { atencion: a, dx } of clasificadas) {
        const encontrado = dx.find((d) => d.dorso.includes(p.nombre));
        if (!encontrado || vistos.has(a.clave)) continue;
        vistos.add(a.clave);
        diagnosticos.add(encontrado.texto);
        porGrupo[grupoC2(a.edad)]++;
      }
      return {
        nombre: p.nombre,
        total: porGrupo.reduce((x, y) => x + y, 0),
        porGrupo,
        diagnosticos: [...diagnosticos].sort(),
      };
    }),
  }));
}

/** Campo de una celda corregida a mano del dorso: 'fila|grupo' */
export const campoDorso = (fila: string, grupo: number) => `${fila}|${grupo}`;

/** El dorso con lo escrito a mano: lo escrito manda y el total se vuelve a sumar */
export function corregirDorso(dorso: SeccionDorso[], manual: Record<string, string>): SeccionDorso[] {
  return dorso.map((sec) => ({
    ...sec,
    filas: sec.filas.map((f) => {
      const porGrupo = f.porGrupo.map((v, i) => {
        const m = manual[campoDorso(f.nombre, i)];
        if (m === undefined || m === '') return v;
        const n = Number(m.replace(',', '.'));
        return Number.isFinite(n) ? n : v;
      });
      return { ...f, porGrupo, total: porGrupo.reduce((x, y) => x + y, 0) };
    }),
  }));
}

// ---------- Revisión de diagnósticos ----------

export interface DiagnosticoRevision {
  clave: string;
  /** Primer texto con que apareció en HSI */
  texto: string;
  estado: EstadoDx;
  origen: ClasificacionDx['origen'];
  /** Filas y eventos donde se contó */
  destinos: string[];
  motivo: string;
  sugerencia: string;
  /** Pacientes distintos con este diagnóstico en la semana */
  pacientes: number;
}

const ORDEN_ESTADO: Record<EstadoDx, number> = { revisar: 0, contado: 1, 'sin-evento': 2, 'no-notifica': 3 };

/**
 * Todos los diagnósticos de la semana, agrupados por texto y resultado: los contados, los que hay
 * que revisar y los que no son del C-2. Nada queda afuera. Sin datos de pacientes.
 */
export function revisarDiagnosticos(atenciones: AtencionC2[], dic: Diccionario = {}): DiagnosticoRevision[] {
  const grupos = new Map<string, DiagnosticoRevision & { vistos: Set<string> }>();
  for (const { atencion, dx } of clasificarAtenciones(atenciones, dic)) {
    for (const d of dx) {
      const destinos = [...d.dorso.map((n) => `Dorso: ${n}`), ...d.frente.map((n) => `Frente: ${n}`)];
      const id = [d.clave, d.estado, d.motivo, destinos.join('|')].join('#');
      let g = grupos.get(id);
      if (!g) {
        g = {
          clave: d.clave,
          texto: d.texto,
          estado: d.estado,
          origen: d.origen,
          destinos,
          motivo: d.motivo,
          sugerencia: d.sugerencia,
          pacientes: 0,
          vistos: new Set(),
        };
        grupos.set(id, g);
      }
      if (!g.vistos.has(atencion.clave)) {
        g.vistos.add(atencion.clave);
        g.pacientes++;
      }
    }
  }
  return [...grupos.values()]
    .map(({ vistos: _, ...g }) => g)
    .sort((a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || b.pacientes - a.pacientes || a.clave.localeCompare(b.clave));
}

// ---------- Frente ----------

export interface CasoFrente {
  /** Evento y paciente: identifica el renglón para corregirlo a mano */
  id: string;
  evento: string;
  fecha: string;
  dni: string;
  paciente: string;
  sexo: string;
  edad: string;
  domicilio: string;
  distrito: string;
  departamento: string;
  diagnostico: string;
}

const aaaammdd = (f: YMD) => f.y * 10_000 + f.m * 100 + f.d;

/** Un caso por paciente y evento en la semana (casos de 1° vez), ordenados por fecha */
export function calcularFrente(atenciones: AtencionC2[], dic: Diccionario = {}): CasoFrente[] {
  const vistos = new Set<string>();
  const casos: { orden: number; caso: CasoFrente }[] = [];
  const ordenadas = [...atenciones].sort((x, y) => aaaammdd(x.fecha) - aaaammdd(y.fecha));
  for (const { atencion: a, dx } of clasificarAtenciones(ordenadas, dic)) {
    for (const e of EVENTOS_FRENTE) {
      const encontrado = dx.find((d) => d.frente.includes(e.nombre));
      if (!encontrado) continue;
      const clave = `${e.nombre}|${a.clave}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      casos.push({
        orden: aaaammdd(a.fecha),
        caso: {
          id: clave,
          evento: e.nombre,
          fecha: formatearFecha(a.fecha),
          dni: a.dni,
          paciente: a.paciente,
          sexo: a.sexo,
          edad: a.edadTexto,
          domicilio: a.domicilio,
          distrito: a.localidad,
          departamento: a.departamento,
          diagnostico: encontrado.texto,
        },
      });
    }
  }
  return casos.sort((x, y) => x.orden - y.orden).map((c) => c.caso);
}

/** Columnas del frente que se pueden corregir a mano (no se guardan: tienen datos de pacientes) */
export const CAMPOS_FRENTE = [
  'fecha', 'dni', 'paciente', 'sexo', 'edad', 'domicilio', 'distrito', 'departamento', 'evento', 'observaciones',
] as const;
export type CampoFrente = (typeof CAMPOS_FRENTE)[number];

/** Correcciones del frente: id del caso -> campo -> valor. Solo en memoria. */
export type CorreccionesFrente = Record<string, Partial<Record<CampoFrente, string>>>;

export interface CasoFrenteCorregido extends CasoFrente {
  observaciones?: string;
}

export function corregirFrente(casos: CasoFrente[], c: CorreccionesFrente): CasoFrenteCorregido[] {
  return casos.map((caso) => ({ ...caso, observaciones: '', ...(c[caso.id] ?? {}) }));
}

/** Separa el listado en hojas del formulario */
export function hojasFrente<T>(casos: T[], porHoja = 20): T[][] {
  if (casos.length === 0) return [[]];
  const hojas: T[][] = [];
  for (let i = 0; i < casos.length; i += porHoja) hojas.push(casos.slice(i, i + porHoja));
  return hojas;
}

/** Campos del encabezado que no vienen en HSI */
export interface DatosC2 {
  establecimiento: string;
  localidad: string;
  departamento: string;
}

export const DATOS_C2_VACIOS: DatosC2 = { establecimiento: '', localidad: '', departamento: '' };

// ---------- Excel ----------

type XLSXModulo = typeof import('xlsx');
type Celda = string | number;

const REFERENCIAS_DORSO = [
  'Dorso del C-2: casos de la semana por patología y grupo de edad. Cada paciente cuenta una vez por patología.',
  'La patología sale de las palabras de "Problemas de salud" de HSI (con abreviaturas y códigos CIE-10). Revisá en la app los diagnósticos "A revisar".',
  'Los números corregidos a mano reemplazan a los calculados.',
  'Edad: años cumplidos el día de la atención. s/esp. = sin fecha de nacimiento válida.',
  'Secreción genital: "en mujeres" solo cuenta Mujer cis y "en varones" solo Varón cis.',
  'I.R.A. internada (IRAG): HSI no informa internación; solo cuenta si el diagnóstico lo dice.',
];

const REFERENCIAS_FRENTE = [
  'Frente del C-2: casos de 1° vez de la semana que se notifican con nombre (eventos de notificación obligatoria y casos especiales).',
  'Incluye mordeduras de animales e intento de suicidio / autoeliminación, aunque también se cuenten en el dorso.',
  'Un caso por paciente y evento en la semana. Domicilio, distrito y departamento salen de HSI solo si el archivo trae esas columnas.',
  'Contiene datos personales y de salud: guardalo y compartilo según las reglas de tu institución.',
];

function encabezado(s: SemanaEpi, d: DatosC2, hoja: string): Celda[][] {
  return [
    ['Semana epidemiológica N°', s.numero, 'Hoja', hoja, 'Establecimiento', d.establecimiento],
    ['Desde el domingo', formatearFecha(s.desde), 'al sábado', formatearFecha(s.hasta), 'Localidad', d.localidad, 'Departamento', d.departamento],
    [],
  ];
}

export function filasDorso(s: SemanaEpi, d: DatosC2, dorso: SeccionDorso[]): Celda[][] {
  const filas: Celda[][] = [
    ['Notificación Semanal por grupo de edad'],
    ...encabezado(s, d, ''),
    ['Patologías', 'Total', ...GRUPOS_C2],
  ];
  for (const sec of dorso) {
    filas.push([sec.seccion]);
    for (const f of sec.filas) filas.push([f.nombre, f.total, ...f.porGrupo]);
  }
  return filas;
}

/** Encabezados del frente, con el texto del formulario impreso */
export const COLUMNAS_FRENTE = [
  'Fecha de Diagnóstico', 'Documento de Identidad', 'Apellido, Nombre o Clave (A-N-DD-MM-AA)', 'Sexo F/M', 'Edad',
  'Domicilio, Calle y N°, Barrio, Localidad', 'Distrito', 'Departamento', 'Diagnóstico (casos de 1° vez)', 'Observaciones',
];

/** Bloque de una lista del dorso: título (puede faltar) y eventos. '*' = requiere ficha especial */
export interface GrupoEno {
  titulo: string;
  eventos: string[];
}

/** Columna izquierda del dorso: Eventos de Notificación Obligatoria (Resolución 1715/07), en dos columnas */
export const ENO_INMEDIATA: GrupoEno[][] = [
  [
    {
      titulo: 'Gastroentéricas',
      eventos: [
        'Botulismo *', 'Botulismo del lactante *', 'Cólera *', 'Fiebre tifoidea y paratifoidea',
        'Intoxicación por moluscos (Marea Rosa) *', 'Síndrome urémico hemolítico *', 'Triquinosis *',
        'Diarrea aguda sanguinolenta',
      ],
    },
    { titulo: 'Hepatitis virales', eventos: ['Hepatitis A *', 'Hepatitis Sin Especificar'] },
    {
      titulo: 'Inmunoprevenibles',
      eventos: [
        'Coqueluche *', 'Difteria *', 'Poliomielitis: parálisis fláccida aguda en menores de 15 años *',
        'Rubéola *', 'Rubéola congénita *', 'Sarampión *', 'Tétanos neonatal *',
        'Tétanos no neonatal, otras edades *', 'Meningoencefalitis (todas las etiologías)',
      ],
    },
    { titulo: 'Otros eventos', eventos: ['Botulismo por herida *', 'Brote de cualquier etiología'] },
  ],
  [
    {
      titulo: '',
      eventos: ['Encefalopatía espongiforme *', 'Otros eventos con riesgo para la salud pública', 'Viruela'],
    },
    {
      titulo: 'Respiratorias',
      eventos: ['Gripe humana por un nuevo subtipo de virus*', 'Síndrome Respiratorio Agudo Severo (SARS)'],
    },
    {
      titulo: 'Vectoriales',
      eventos: [
        'Chagas agudo vectorial *', 'Dengue (clásico) *', 'Dengue Grave (hemorrágico) *', 'Fiebre Chikungunya *',
        'Enfermedad por virus Zika *', 'Encefalitis por arbovirus', 'Fiebre amarilla', 'Fiebre del Nilo Occidental',
        'Fiebre recurrente', 'Leishmaniasis visceral *', 'Paludismo *', 'Peste', 'Tifus epidémico',
      ],
    },
    {
      titulo: 'Zoonóticas',
      eventos: [
        'Carbunco cutáneo y extra cutáneo (Ántrax) *', 'Fiebre hemorrágica argentina *', 'Hantavirosis *',
        'Leptospirosis', 'Psitacosis *', 'Rabia humana',
      ],
    },
  ],
];

export const ENO_SEMANAL: GrupoEno[][] = [
  [
    {
      titulo: 'Envenenamiento por animal ponzoñoso',
      eventos: ['Aracnoidismo lactrodectus', 'Aracnoidismo loxosceles', 'Escorpionismo (o Alacranismo)', 'Ofidismo'],
    },
    {
      titulo: 'Enfermedades de transmisión sexual',
      eventos: [
        'Sida y VIH (notificar por programa de control) *', 'Sífilis congénita',
        'Sífilis temprana en mujeres y varones', 'Sífilis sin especificar en mujeres y varones',
        'Sífilis en embarazadas',
      ],
    },
    { titulo: 'Gastroentéricas', eventos: ['Toxiinfección alimentaria (especificar etiología)'] },
    { titulo: 'Hepatitis virales otras (especificar etiología)', eventos: [] },
    { titulo: 'Inmunoprevenibles', eventos: ['Hepatitis B', 'Parotiditis'] },
    {
      titulo: 'Intoxicación aguda por agentes químicos',
      eventos: ['Medicamentosa', 'Monóxido de carbono', 'Plaguicidas (Organoclorados y Organofosforados)'],
    },
  ],
  [
    {
      titulo: '',
      eventos: [
        'Otras Intoxicaciones agudas por plaguicidas (especifique cuál)',
        'Tóxicos de Uso Doméstico (especifique cuál)', 'Otros Tóxicos (especifique cuál)',
      ],
    },
    {
      titulo: 'Otros eventos',
      eventos: [
        'Escarlatina', 'Esquistosomiasis', 'Fiebre reumática aguda', 'Lepra',
        'Tuberculosis (notificar por programa de control)',
      ],
    },
    { titulo: 'Respiratorias', eventos: ['Bronquiolitis en menores de 2 años', 'Neumonía'] },
    {
      titulo: 'Vectoriales',
      eventos: [
        'Chagas agudo congénito *', 'Chagas crónico con patología demostrada',
        'Chagas crónico sin patología demostrada', 'Leishmaniasis cutánea y mucosa *',
      ],
    },
    { titulo: 'Zoonóticas', eventos: ['Brucelosis *', 'Hidatidosis *'] },
  ],
];

export function filasFrente(s: SemanaEpi, d: DatosC2, casos: CasoFrenteCorregido[]): Celda[][] {
  return [
    ['Informe Epidemiológico Semanal C-2 (Ley Nacional 15.465)'],
    ...encabezado(s, d, '1 de 1'),
    [...COLUMNAS_FRENTE, 'Diagnóstico en HSI'],
    ...casos.map((c) => [
      c.fecha, c.dni, c.paciente, c.sexo, c.edad, c.domicilio, c.distrito, c.departamento,
      c.evento, c.observaciones ?? '', c.diagnostico,
    ]),
  ];
}

export function armarLibroC2(
  XLSX: XLSXModulo,
  semana: SemanaEpi,
  datos: DatosC2,
  dorso: SeccionDorso[],
  frente: CasoFrenteCorregido[] | null
): import('xlsx').WorkBook {
  const wb = XLSX.utils.book_new();
  const agregar = (filas: Celda[][], refs: string[], nombre: string, anchos: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(filas);
    XLSX.utils.sheet_add_aoa(ws, [[], ['Referencias'], ...refs.map((r) => [r])], { origin: -1 });
    ws['!cols'] = anchos.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, nombre);
  };
  if (frente) agregar(filasFrente(semana, datos, frente), REFERENCIAS_FRENTE, 'C2 Frente', [12, 14, 30, 8, 6, 26, 14, 14, 30, 16, 40]);
  agregar(filasDorso(semana, datos, dorso), REFERENCIAS_DORSO, 'C2 Dorso', [44, 7, ...GRUPOS_C2.map(() => 7)]);
  return wb;
}

export const nombreArchivoC2 = (s: SemanaEpi, ext: 'xlsx' | 'pdf' = 'xlsx') =>
  `c2-se${String(s.numero).padStart(2, '0')}-${s.anio}.${ext}`;
