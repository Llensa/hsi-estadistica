import { Injectable, computed, signal } from '@angular/core';
import { SIN_PROFESIONAL } from './parse-reporte';
import { DATOS_C2_VACIOS, type CorreccionesFrente, type DatosC2 } from './c2';
import type { ReporteProfesional, Vista } from './types';

export interface ResultadoAgregar {
  /** Planillas agregadas */
  agregados: ReporteProfesional[];
  /** Planillas que ya estaban cargadas y no se agregaron */
  repetidos: ReporteProfesional[];
}

export interface AvisosCarga {
  mensajes: string[];
  advertencias: string[];
  errores: string[];
}

const SIN_AVISOS: AvisosCarga = { mensajes: [], advertencias: [], errores: [] };

/**
 * Clave de una planilla: mismo archivo, profesional y contenido = misma planilla.
 * Incluye períodos y atenciones porque HSI puede exportar cada mes con el mismo nombre.
 */
const claveCarga = (r: ReporteProfesional) =>
  [r.nombreArchivo, r.claveProfesional, r.periodos.join(','), r.totalAtenciones].join('|');

/** Estado global de la app (signals). Todo vive en el navegador: no se sube nada. */
@Injectable({ providedIn: 'root' })
export class Estado {
  readonly reportesProfesionales = signal<ReporteProfesional[]>([]);
  readonly vista = signal<Vista>({ tipo: 'resumen' });

  /** Resultado de la última carga. Vive acá porque la dropzone cambia al cargar el primer archivo. */
  readonly avisosCarga = signal<AvisosCarga>(SIN_AVISOS);

  /** Encabezado del C-2 que no viene en HSI y semana elegida ('AAAA-SS'). Solo en memoria. */
  readonly datosC2 = signal<DatosC2>(DATOS_C2_VACIOS);
  readonly semanaC2 = signal('');
  /** Correcciones a mano del frente del C-2 (tienen datos de pacientes: no se guardan) */
  readonly correccionesFrente = signal<CorreccionesFrente>({});

  /** Meses presentes en todos los archivos ('AAAA-MM') */
  readonly periodos = computed(() =>
    [...new Set(this.reportesProfesionales().flatMap((r) => r.periodos))].sort()
  );

  /** Establecimientos distintos de los archivos cargados */
  readonly establecimientos = computed(() => [
    ...new Set(
      this.reportesProfesionales()
        .map((r) => r.establecimiento)
        .filter(Boolean)
    ),
  ]);

  /** CAPS elegido a mano ('' = el primero). Con un solo CAPS no se usa. */
  readonly establecimientoElegido = signal('');

  /** CAPS con el que trabajan los formularios, el C-2 y la lista de profesionales */
  readonly establecimiento = computed(() => {
    const lista = this.establecimientos();
    const e = this.establecimientoElegido();
    return lista.includes(e) ? e : (lista[0] ?? '');
  });

  /** Planillas del CAPS elegido (las que no dicen establecimiento van en todos) */
  readonly reportes = computed(() => {
    const todas = this.reportesProfesionales();
    if (this.establecimientos().length < 2) return todas;
    const e = this.establecimiento();
    return todas.filter((r) => !r.establecimiento || r.establecimiento === e);
  });

  /** Departamentos (municipios) distintos de los archivos cargados */
  readonly departamentos = computed(() => [
    ...new Set(
      this.reportes()
        .map((r) => r.departamento ?? '')
        .filter(Boolean)
    ),
  ]);

  /**
   * Profesionales cargados desde más de un archivo con algún mes en común.
   * Sus atenciones podrían estar sumándose dos veces en los formularios.
   * Clave: id de la planilla. Valor: los otros archivos donde aparece.
   */
  readonly duplicados = computed(() => {
    const porProfesional = new Map<string, ReporteProfesional[]>();
    for (const r of this.reportesProfesionales()) {
      // Las filas sin profesional de dos archivos no son la misma persona
      if (r.profesional === SIN_PROFESIONAL) continue;
      // El mismo profesional en dos CAPS no es un duplicado: son planillas distintas
      const clave = `${r.claveProfesional}|${r.establecimiento}`;
      const lista = porProfesional.get(clave) ?? [];
      lista.push(r);
      porProfesional.set(clave, lista);
    }
    const resultado = new Map<string, string[]>();
    for (const lista of porProfesional.values()) {
      for (const r of lista) {
        const otros = lista
          .filter(
            (o) =>
              o.archivoId !== r.archivoId && o.periodos.some((p) => r.periodos.includes(p))
          )
          .map((o) => o.nombreArchivo);
        if (otros.length) resultado.set(r.id, [...new Set(otros)]);
      }
    }
    return resultado;
  });

  /** Agrega planillas nuevas. No vuelve a agregar la misma planilla del mismo archivo. */
  agregarReportes(nuevos: ReporteProfesional[]): ResultadoAgregar {
    const existentes = new Set(this.reportesProfesionales().map(claveCarga));
    const agregados: ReporteProfesional[] = [];
    const repetidos: ReporteProfesional[] = [];
    for (const n of nuevos) {
      const clave = claveCarga(n);
      if (existentes.has(clave)) {
        repetidos.push(n);
      } else {
        existentes.add(clave);
        agregados.push(n);
      }
    }
    if (agregados.length) this.reportesProfesionales.update((a) => [...a, ...agregados]);
    return { agregados, repetidos };
  }

  /** Planillas que salieron del mismo archivo */
  delMismoArchivo(archivoId: string): ReporteProfesional[] {
    return this.reportesProfesionales().filter((r) => r.archivoId === archivoId);
  }

  quitarReporte(id: string): void {
    this.quitarDonde((r) => r.id === id);
  }

  quitarArchivo(archivoId: string): void {
    this.quitarDonde((r) => r.archivoId === archivoId);
  }

  limpiar(): void {
    this.reportesProfesionales.set([]);
    this.avisosCarga.set(SIN_AVISOS);
    // Las correcciones del frente del C-2 tienen datos de pacientes: se van con los archivos
    this.correccionesFrente.set({});
    this.semanaC2.set('');
    this.vista.set({ tipo: 'resumen' });
  }

  setVista(vista: Vista): void {
    this.vista.set(vista);
  }

  private quitarDonde(condicion: (r: ReporteProfesional) => boolean): void {
    this.reportesProfesionales.update((lista) => lista.filter((r) => !condicion(r)));
    this.avisosCarga.set(SIN_AVISOS);
    const v = this.vista();
    if (v.tipo === 'volcado' && v.id && !this.reportesProfesionales().some((r) => r.id === v.id)) {
      this.vista.set({ tipo: 'volcado' });
    }
  }
}
