import { Injectable, computed, effect, inject, signal, untracked, type WritableSignal } from '@angular/core';
import { normClave } from './columnas';
import { Estado } from './estado';

/**
 * Datos que se cargan a mano en los formularios mensuales (horas, programas, ecografía,
 * radiología, recursos humanos...), los números corregidos del dorso del C-2 y el diccionario
 * de diagnósticos del C-2 (texto de HSI -> evento). Nunca incluye datos de pacientes de HSI.
 *
 * Se guardan solos en esta PC (en la app de escritorio, en un archivo de la carpeta de
 * datos del programa) y además se puede bajar o cargar un respaldo.
 *
 * Alcance: 'formulario|AAAA-MM|caps' para datos del mes, 'formulario|caps' para datos fijos de un
 * CAPS (horario, encabezado) o 'formulario' para datos de todos (por ejemplo el código de cada servicio).
 * Lo guardado antes de separar por CAPS (dic. 2026) no tiene '|caps'.
 */
export type Datos = Record<string, Record<string, string>>;

interface Guardado {
  version: 1;
  periodo: string;
  datos: Datos;
}

/** Puente que expone electron/preload.cjs. No existe en el navegador. */
interface PuenteFormularios {
  leerFormularios(): Promise<string | null>;
  guardarFormularios(texto: string): Promise<boolean>;
}
const puente = (): PuenteFormularios | undefined =>
  (window as { escritorio?: PuenteFormularios }).escritorio;

const CLAVE = 'registros-formularios-v1';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const esPeriodo = (p: unknown): p is string => typeof p === 'string' && /^\d{4}-\d{2}$/.test(p);

/** Solo texto: descarta todo lo que no sea alcance -> campo -> valor */
export function limpiarDatos(v: unknown): { datos: Datos; campos: number } {
  const datos: Datos = {};
  let campos = 0;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { datos, campos };
  for (const [alcance, valores] of Object.entries(v)) {
    if (!valores || typeof valores !== 'object' || Array.isArray(valores)) continue;
    const limpio: Record<string, string> = {};
    for (const [k, x] of Object.entries(valores)) {
      if (typeof x === 'string' || typeof x === 'number') {
        limpio[k] = String(x).slice(0, 500);
        campos++;
      }
    }
    datos[alcance] = limpio;
  }
  return { datos, campos };
}

/** Acepta el formato nuevo ({version, periodo, datos}) y el respaldo viejo (solo los datos) */
export function leerGuardado(texto: string | null): Guardado {
  const vacio: Guardado = { version: 1, periodo: '', datos: {} };
  if (!texto) return vacio;
  try {
    const v = JSON.parse(texto) as Partial<Guardado> & Record<string, unknown>;
    if (v && v.version === 1 && typeof v.datos === 'object') {
      return { version: 1, periodo: esPeriodo(v.periodo) ? v.periodo : '', datos: limpiarDatos(v.datos).datos };
    }
    return { ...vacio, datos: limpiarDatos(v).datos };
  } catch {
    return vacio;
  }
}

function mesActual(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

@Injectable({ providedIn: 'root' })
export class Registros {
  private readonly estado = inject(Estado);

  /**
   * Una señal por alcance (por formulario y mes). Así, escribir en una celda solo avisa a
   * quien usa ese mismo alcance, y no a todos los formularios y celdas de la app.
   */
  private readonly alcances = new Map<string, WritableSignal<Record<string, string>>>();
  /** Cambia cuando aparece un alcance nuevo (para guardar todo) */
  private readonly cantidadAlcances = signal(0);

  private slot(alcance: string): WritableSignal<Record<string, string>> {
    let s = this.alcances.get(alcance);
    if (!s) {
      s = signal<Record<string, string>>({});
      this.alcances.set(alcance, s);
      // Se avisa después: crear el lugar puede pasar mientras se dibuja la pantalla
      queueMicrotask(() => this.cantidadAlcances.set(this.alcances.size));
    }
    return s;
  }

  /** Todo lo cargado, para guardar. Lee cada alcance, así se vuelve a guardar si cambia. */
  private datos(): Datos {
    this.cantidadAlcances();
    const datos: Datos = {};
    for (const [alcance, s] of this.alcances) {
      const valores = s();
      if (Object.keys(valores).length) datos[alcance] = valores;
    }
    return datos;
  }

  private reemplazar(datos: Datos): void {
    for (const s of this.alcances.values()) s.set({});
    for (const [alcance, valores] of Object.entries(datos)) this.slot(alcance).set(valores);
  }

  /** Mes elegido a mano ('' = el último mes de los archivos cargados). Se recuerda al volver a abrir. */
  readonly periodoElegido = signal('');

  /** Mes con el que trabajan los formularios ('AAAA-MM') */
  readonly periodo = computed(
    () => this.periodoElegido() || this.estado.periodos().at(-1) || mesActual()
  );
  readonly anio = computed(() => this.periodo().slice(0, 4));
  readonly mesNombre = computed(() => MESES[Number(this.periodo().slice(5, 7)) - 1] ?? '');

  /** No se pudo guardar en la PC */
  readonly sinGuardar = signal(false);

  /** Hasta leer lo guardado no se escribe, para no pisarlo con datos vacíos */
  private cargado = false;
  private espera: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    void this.cargar();
    // Se recuerda el último CAPS para los formularios que se llenan sin archivos
    effect(() => {
      const e = this.estado.establecimiento();
      if (e && this.cargado) this.set('general', 'ultimoCaps', normClave(e).replace(/ /g, '-'));
    });
    // Al cargar archivos de otro mes, los formularios pasan al último mes de los archivos.
    // Antes quedaba el mes de la vez anterior y los formularios se veían vacíos.
    effect(() => {
      const meses = this.estado.periodos();
      untracked(() => {
        if (this.cargado && meses.length && !meses.includes(this.periodoElegido())) this.periodoElegido.set('');
      });
    });
    effect(() => {
      const periodo = this.periodoElegido();
      const datos = this.datos();
      if (!this.cargado) return;
      // Se espera un momento para no armar ni escribir el archivo en cada tecla
      clearTimeout(this.espera);
      this.espera = setTimeout(
        () => void this.guardar(JSON.stringify({ version: 1, periodo, datos })),
        400
      );
    });
  }

  private async cargar(): Promise<void> {
    let texto: string | null = null;
    try {
      const p = puente();
      texto = p ? await p.leerFormularios() : localStorage.getItem(CLAVE);
    } catch {
      texto = null;
    }
    const g = leerGuardado(texto);
    this.reemplazar(g.datos);
    this.periodoElegido.set(g.periodo);
    this.cargado = true;
  }

  private async guardar(texto: string): Promise<void> {
    try {
      const p = puente();
      const ok = p ? await p.guardarFormularios(texto) : (localStorage.setItem(CLAVE, texto), true);
      this.sinGuardar.set(!ok);
    } catch {
      this.sinGuardar.set(true);
    }
  }

  /**
   * CAPS de los formularios, para separar lo escrito a mano: el de los archivos cargados o, sin
   * archivos (Ecografía, Radiología y RRHH se pueden llenar igual), el último que se usó.
   */
  readonly caps = computed(() => {
    const e = this.estado.establecimiento();
    return e ? normClave(e).replace(/ /g, '-') : this.get('general', 'ultimoCaps');
  });

  /** Alcance de un CAPS */
  delCaps(alcance: string): string {
    const caps = this.caps();
    return caps ? `${alcance}|${caps}` : alcance;
  }

  /** Alcance del mes actual para un formulario (del CAPS elegido) */
  delMes(formulario: string): string {
    return this.delCaps(`${formulario}|${this.periodo()}`);
  }

  /** Datos generales del CAPS (nombre del establecimiento, departamento) */
  readonly general = computed(() => this.delCaps('general'));

  /** Todo lo cargado en un alcance (campo -> valor) */
  todo(alcance: string): Record<string, string> {
    return this.datos()[alcance] ?? {};
  }

  get(alcance: string, campo: string): string {
    return this.slot(alcance)()[campo] ?? '';
  }

  /** Valor numérico (vacío o texto = 0) */
  num(alcance: string, campo: string): number {
    const n = Number(this.get(alcance, campo).replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
  }

  /** Lo escrito a mano o, si no se escribió nada, el valor calculado desde HSI */
  numO(alcance: string, campo: string, auto: number | undefined): number {
    return this.get(alcance, campo) === '' ? (auto ?? 0) : this.num(alcance, campo);
  }

  set(alcance: string, campo: string, valor: string): void {
    const s = this.slot(alcance);
    if ((s()[campo] ?? '') === valor) return;
    s.update((d) => {
      const actual = { ...d };
      if (valor === '') delete actual[campo];
      else actual[campo] = valor;
      return actual;
    });
  }

  /** ¿Hay algo cargado en este alcance? */
  tieneDatos(alcance: string): boolean {
    return Object.keys(this.slot(alcance)()).length > 0;
  }

  borrar(alcance: string): void {
    this.alcances.get(alcance)?.set({});
  }

  /** Descarga un respaldo de todo lo cargado a mano */
  exportar(): void {
    const texto = JSON.stringify({ version: 1, periodo: this.periodoElegido(), datos: this.datos() }, null, 1);
    const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-formularios-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Carga un respaldo. Lo del respaldo reemplaza lo que haya en los mismos campos. */
  async importar(archivo: File): Promise<number> {
    if (archivo.size > 5_000_000) throw new Error('El archivo es demasiado grande para ser un respaldo.');
    let v: unknown;
    try {
      v = JSON.parse(await archivo.text());
    } catch {
      throw new Error('El archivo no es un respaldo válido.');
    }
    const g = leerGuardado(JSON.stringify(v));
    const campos = Object.values(g.datos).reduce((a, x) => a + Object.keys(x).length, 0);
    if (!campos) throw new Error('El archivo no tiene datos de formularios.');
    for (const [alcance, valores] of Object.entries(g.datos)) {
      this.slot(alcance).update((d) => ({ ...d, ...valores }));
    }
    return campos;
  }
}
