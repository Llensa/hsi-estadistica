import { Injectable, computed, inject, type Signal } from '@angular/core';
import { procesarPacientes } from './calculos';
import { Estado } from './estado';
import { horasDelMes } from './horario';
import {
  divisionRrhh,
  filaInfoSalud,
  noEsConsultorio,
  tieneVespertino,
  type DivisionRrhh,
  type FilaInfoSalud,
  type Turno,
} from './infosalud';
import { contarEstudios } from './imagenes';
import { filasDelMes, servicioDe } from './periodo';
import { Registros } from './registros';
import { RANGOS, type MatrizMensual, type ReporteProfesional } from './types';

/**
 * Columnas de programas, iguales en el Volcado y en el Resumen Estadístico Mensual.
 * Las consultas nuevas de niños salen de N/R; el resto, de los textos de HSI (programas.ts)
 * cuando se pueden reconocer. Todas se pueden corregir a mano.
 */
export const PROGRAMAS: { id: string; titulo: string }[] = [
  { id: 'nn1', titulo: 'Menores de 1 año' },
  { id: 'nn2', titulo: '1 a 4' },
  { id: 'nn3', titulo: '5 a 14' },
  { id: 'cc1', titulo: 'Menores de 1 año' },
  { id: 'cc2', titulo: '1 a 4' },
  { id: 'cc3', titulo: '5 a 14' },
  { id: 'de1', titulo: '1ra vez' },
  { id: 'de2', titulo: 'Ulterior' },
  { id: 'la1', titulo: 'Materna' },
  { id: 'la2', titulo: 'Otros líquidos, leches o alimentos' },
  { id: 'e1', titulo: '1º Trim' },
  { id: 'e2', titulo: '2º Trim' },
  { id: 'e3', titulo: '3º Trim' },
  { id: 'e4', titulo: '1º Trim' },
  { id: 'e5', titulo: '2º Trim' },
  { id: 'e6', titulo: '3º Trim' },
  { id: 'p1', titulo: '-10 días' },
  { id: 'p2', titulo: '10 días y +' },
  { id: 'p3', titulo: 'Ulterior' },
  { id: 'a1', titulo: 'Ingreso al Programa' },
  { id: 'a2', titulo: 'Bajo Programa' },
];

/** Celdas de edad y sexo en el orden del formulario: -1 M, -1 F, 1 M, 1 F... */
export const CELDAS_EDAD = RANGOS.flatMap((r, i) => [
  { id: `M${i}`, rango: r, sexo: 'M' as const },
  { id: `F${i}`, rango: r, sexo: 'F' as const },
]);

/** Todas las columnas de datos del Volcado, en el orden del formulario (sin 'Día') */
export const COLUMNAS_VOLCADO = [
  'has', 'hot', 'N', 'R',
  ...CELDAS_EDAD.map((c) => c.id),
  'se',
  'ta1', 'ta2',
  ...PROGRAMAS.map((p) => p.id),
];

export type Valores = Record<string, number>;

export interface Volcado {
  reporte: ReporteProfesional;
  servicio: string;
  /** Alcance en Registros donde se guardan los datos manuales de esta planilla */
  alcance: string;
  dias: Valores[];
  total: Valores;
  diasConAtencion: number;
  /** Atenciones del mes con sexo sin especificar (columna S/E) */
  sinSexo: number;
  /** Controles de embarazo sin trimestre en HSI (no tienen casillero: se cargan a mano) */
  embarazoSinTrimestre: number;
  /** Alcance fijo (no cambia con el mes) donde se guarda la carga horaria semanal */
  alcanceHorario: string;
}

export { servicioDe };

/** Lo que sale de HSI para un profesional en el mes (sin lo escrito a mano) */
interface DesdeHsi {
  reporte: ReporteProfesional;
  periodo: string;
  auto: Valores[];
  diasConAtencion: number;
  sinSexo: number;
  embarazoSinTrimestre: number;
}

function sumar(destino: Valores, origen: Valores): void {
  for (const [k, v] of Object.entries(origen)) destino[k] = (destino[k] ?? 0) + v;
}

/** Valores automáticos (de HSI) de cada día del mes */
function automaticos(m: MatrizMensual): Valores[] {
  return m.map((d) => {
    const v: Valores = { N: d.N, R: d.R };
    RANGOS.forEach((r, i) => {
      v[`M${i}`] = d.M[r];
      v[`F${i}`] = d.F[r];
    });
    v['se'] = RANGOS.reduce((a, r) => a + d['Sin Especificar'][r], 0);
    [v['nn1'], v['nn2'], v['nn3']] = d.nuevosNinos;
    for (const p of PROGRAMAS) if (d.programas[p.id]) v[p.id] = d.programas[p.id];
    return v;
  });
}

@Injectable({ providedIn: 'root' })
export class Formularios {
  private readonly estado = inject(Estado);
  private readonly registros = inject(Registros);

  /**
   * Unidad jerárquica de cada planilla. Si en este CAPS ninguna fila la trae, se usa la del mismo
   * profesional en otro archivo o CAPS (el que atiende en Clínica Médica en un CAPS es clínico en el otro).
   */
  private readonly unidades = computed(() => {
    const todas = this.estado.reportesProfesionales();
    const porProfesional = new Map<string, string>();
    for (const r of todas) if (r.unidad && !porProfesional.has(r.claveProfesional)) porProfesional.set(r.claveProfesional, r.unidad);
    return new Map(todas.map((r) => [r.id, r.unidad || porProfesional.get(r.claveProfesional) || '']));
  });

  unidadDe(r: ReporteProfesional): string {
    return this.unidades().get(r.id) ?? r.unidad ?? '';
  }

  /** Planillas del CAPS elegido que tienen atenciones en el mes */
  readonly reportesDelMes = computed(() => {
    const p = this.registros.periodo();
    return this.estado.reportes().filter((r) => r.periodos.includes(p));
  });

  /**
   * Lo que sale de HSI para cada profesional del mes. Depende solo de los archivos y del mes:
   * escribir horas o corregir una celda no vuelve a leer las atenciones. Antes cada tecla
   * recalculaba las atenciones de todos los profesionales y la pantalla se trababa.
   */
  private readonly desdeHsi = computed<DesdeHsi[]>(() => {
    const periodo = this.registros.periodo();
    return this.reportesDelMes().map((r) => {
      const { matriz } = procesarPacientes(filasDelMes(r, periodo), r.filaEncabezado);
      return {
        reporte: r,
        periodo,
        auto: automaticos(matriz),
        diasConAtencion: matriz.filter((d) => d.N + d.R > 0).length,
        sinSexo: matriz.reduce(
          (a, d) => a + RANGOS.reduce((b, rg) => b + d['Sin Especificar'][rg], 0),
          0
        ),
        embarazoSinTrimestre: matriz.reduce((a, d) => a + (d.programas['emb?'] ?? 0), 0),
      };
    });
  });

  /**
   * Un cálculo por profesional: al escribir en el volcado de uno, los demás no se recalculan.
   * Se guarda por cada resultado de HSI, así al cambiar de mes o de archivos se arma de nuevo.
   */
  private readonly porProfesional = new WeakMap<DesdeHsi, Signal<Volcado>>();

  /** Volcado de cada profesional del mes (solo los días de ese mes): HSI + horario + lo escrito a mano */
  readonly volcados = computed<Volcado[]>(() =>
    this.desdeHsi().map((h) => {
      let c = this.porProfesional.get(h);
      if (!c) {
        c = computed(() => this.armarVolcado(h));
        this.porProfesional.set(h, c);
      }
      return c();
    })
  );

  private armarVolcado(h: DesdeHsi): Volcado {
    const { reporte: r, periodo, auto: autoDias, diasConAtencion, sinSexo, embarazoSinTrimestre } = h;
    const alcance = this.registros.delMes(`volcado:${r.claveProfesional}:${servicioDe(r)}`);
    const alcanceHorario = this.registros.delCaps(`horario:${r.claveProfesional}:${servicioDe(r)}`);
    const horas = horasDelMes(
      Array.from({ length: 7 }, (_, d) => this.registros.num(alcanceHorario, `d${d}`)),
      periodo
    );
    const dias = autoDias.map((base, i) => {
      const auto: Valores = horas[i] ? { ...base, has: horas[i] } : base;
      const v: Valores = {};
      // Lo calculado (HSI u horario) se puede corregir en la hoja: manda lo escrito
      for (const c of COLUMNAS_VOLCADO) v[c] = this.registros.numO(alcance, `${i + 1}:${c}`, auto[c]);
      return v;
    });
    const total: Valores = {};
    dias.forEach((d) => sumar(total, d));
    return {
      reporte: r,
      servicio: servicioDe(r),
      alcance,
      alcanceHorario,
      dias,
      total,
      diasConAtencion,
      sinSexo,
      embarazoSinTrimestre,
    };
  }

  /** Ecografías y radiografías del mes que trae HSI (solo conteos) */
  readonly estudios = computed(() => contarEstudios(this.reportesDelMes(), this.registros.periodo()));

  /** Profesionales de servicios que InfoSalud separa en mañana y tarde, sin turno marcado */
  readonly sinTurno = computed(() =>
    this.volcados()
      .filter((v) => tieneVespertino(v.servicio, this.unidadDe(v.reporte)) && !this.turnoDe(v))
      .map((v) => v.reporte.profesional)
  );

  /** Turno marcado en el Volcado (se guarda con la carga horaria, sin mes) */
  turnoDe(v: Volcado): Turno | '' {
    const t = this.registros.get(v.alcanceHorario, 'turno');
    return t === 'matutino' || t === 'vespertino' ? t : '';
  }

  /** Clave que une a un profesional del mes con su Volcado (y con su renglón de Recursos humanos) */
  claveVolcado(v: Volcado): string {
    return `${v.reporte.claveProfesional}:${v.servicio}`;
  }

  /** Volcados del mes por clave, para que Recursos humanos sugiera las horas de cada día */
  readonly volcadoPorClave = computed(() => new Map(this.volcados().map((v) => [this.claveVolcado(v), v])));

  /**
   * Recursos humanos: las mismas divisiones que el Resumen (servicio, especificación y turno),
   * más Odontología, Enfermería, Laboratorio... que no van en el Resumen. En orden de InfoSalud.
   */
  readonly divisionesRrhh = computed(() => {
    const porNombre = new Map<string, { division: DivisionRrhh; volcados: Volcado[] }>();
    for (const v of this.volcados()) {
      const division = divisionRrhh(v.servicio, this.turnoDe(v), this.unidadDe(v.reporte));
      const g = porNombre.get(division.nombre) ?? { division, volcados: [] };
      g.volcados.push(v);
      porNombre.set(division.nombre, g);
    }
    return [...porNombre.values()].sort(
      (a, b) => a.division.orden - b.division.orden || a.division.nombre.localeCompare(b.division.nombre, 'es')
    );
  });

  /** Resumen Estadístico Mensual: una fila por servicio y especificación de InfoSalud */
  readonly resumen = computed(() => {
    const porServicio = new Map<string, { info: FilaInfoSalud; lista: Volcado[] }>();
    /** Los que no son consultorio externo de InfoSalud (enfermería, odontología, laboratorio...) */
    const fuera: Volcado[] = [];
    for (const v of this.volcados()) {
      const info = filaInfoSalud(v.servicio, this.turnoDe(v), this.unidadDe(v.reporte));
      if (!info) {
        fuera.push(v);
        continue;
      }
      const grupo = porServicio.get(info.fila) ?? { info, lista: [] };
      grupo.lista.push(v);
      porServicio.set(info.fila, grupo);
    }
    const filas = [...porServicio.values()]
      .sort((a, b) => a.info.orden - b.info.orden || a.info.fila.localeCompare(b.info.fila, 'es'))
      .map(({ info, lista }) => {
        const t: Valores = {};
        lista.forEach((v) => sumar(t, v.total));
        t['masc'] = CELDAS_EDAD.filter((c) => c.sexo === 'M').reduce((a, c) => a + (t[c.id] ?? 0), 0);
        t['fem'] = CELDAS_EDAD.filter((c) => c.sexo === 'F').reduce((a, c) => a + (t[c.id] ?? 0), 0);
        t['total'] = (t['N'] ?? 0) + (t['R'] ?? 0);
        const sinSexo = lista.reduce((a, v) => a + v.sinSexo, 0);
        return {
          servicio: info.fila,
          codigo: info.codigo,
          profesionales: lista.map((v) => v.reporte.profesional),
          valores: t,
          sinSexo,
        };
      });
    const total: Valores = {};
    filas.forEach((f) => sumar(total, f.valores));
    // Para los avisos: especialidad -> profesionales que quedaron afuera
    const contar = (lista: Volcado[]) => {
      const m = new Map<string, number>();
      for (const v of lista) m.set(v.servicio, (m.get(v.servicio) ?? 0) + 1);
      return [...m].map(([servicio, profesionales]) => ({ servicio, profesionales }));
    };
    const noVan = fuera.filter((v) => noEsConsultorio(v.servicio, this.unidadDe(v.reporte)));
    return {
      filas,
      total,
      afuera: contar(noVan),
      /** Especialidad general ('Médico') sin unidad jerárquica en HSI: no se sabe a qué servicio va */
      sinServicio: fuera.filter((v) => !noVan.includes(v)).map((v) => `${v.reporte.profesional} (${v.servicio})`),
    };
  });
}
