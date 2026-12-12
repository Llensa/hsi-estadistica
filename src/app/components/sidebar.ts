import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { avisosDeReporte } from '../core/avisos';
import { filtrarProfesionales } from '../core/busqueda';
import { Estado } from '../core/estado';
import type { ReporteProfesional, Vista } from '../core/types';

type FormularioTipo = Vista['tipo'];
import { Dropzone } from './dropzone';

const BASE =
  'w-full rounded-md px-3 py-2 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';
const ACTIVO = 'bg-teal-700 text-white';
const INACTIVO = 'text-slate-700 hover:bg-slate-100';

@Component({
  selector: 'app-sidebar',
  imports: [Dropzone],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'no-print sticky top-0 block h-screen shrink-0 self-start' },
  template: `
    <aside
      class="flex h-full w-64 flex-col gap-4 overflow-y-auto border-r border-slate-200 bg-white p-4"
    >
      <h1 class="px-3 text-lg font-semibold text-slate-900">Estadísticas médicas</h1>

      @if (estado.establecimientos().length > 1) {
        <div class="px-3">
          <label for="caps" class="mb-1 block text-sm font-medium text-slate-500">Establecimiento</label>
          <select
            id="caps"
            [value]="estado.establecimiento()"
            (change)="elegirCaps($any($event.target).value)"
            class="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            @for (e of estado.establecimientos(); track e) {
              <option [value]="e" [selected]="e === estado.establecimiento()">{{ e }}</option>
            }
          </select>
        </div>
      }

      <nav aria-label="Vistas" class="flex-1 space-y-4">
        <div>
          <p class="mb-1 px-3 text-sm font-medium text-slate-500">Reportes mensuales</p>
          <div class="space-y-1">
            @for (f of formularios; track f.tipo) {
              <button
                type="button"
                (click)="ver(f.tipo)"
                [attr.aria-current]="es(f.tipo) ? 'page' : null"
                [class]="clase(es(f.tipo))"
              >
                {{ f.nombre }}
              </button>
            }
          </div>
        </div>

        @if (estado.reportes().length > 0) {
          <div>
            <p class="mb-1 px-3 text-sm font-medium text-slate-500">
              Profesionales ({{ estado.reportes().length }})
            </p>
            <div class="relative mb-2">
              <input
                type="search"
                aria-label="Buscar profesional o especialidad"
                placeholder="Buscar profesional..."
                autocomplete="off"
                [value]="busqueda()"
                (input)="buscar($any($event.target).value)"
                (keydown.enter)="abrirPrimero()"
                (keydown.escape)="buscar('')"
                class="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              />
            </div>
            <p class="sr-only" aria-live="polite">
              @if (busqueda()) {
                {{ visibles().length }} resultados
              }
            </p>
            @if (visibles().length === 0) {
              <p class="px-3 py-2 text-sm text-slate-500">No hay resultados.</p>
            }
            <ul class="space-y-1">
              @for (r of visibles(); track r.id) {
                <li>
                  <button
                    type="button"
                    (click)="verProfesional(r.id)"
                    [attr.aria-current]="esProfesional(r.id) ? 'page' : null"
                    [class]="clase(esProfesional(r.id))"
                  >
                    <span class="flex items-center gap-2">
                      <span class="block truncate">{{ r.profesional || r.nombreArchivo }}</span>
                      @if (tieneAvisos(r)) {
                        <span
                          class="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                          title="Este archivo tiene avisos"
                        ></span>
                        <span class="sr-only">(tiene avisos)</span>
                      }
                    </span>
                    @if (r.especialidad) {
                      <span
                        [class]="
                          'block truncate text-xs ' +
                          (esProfesional(r.id) ? 'text-teal-100' : 'text-slate-500')
                        "
                      >
                        {{ r.especialidad }}
                      </span>
                    }
                  </button>
                </li>
              }
            </ul>
          </div>
        }
      </nav>

      @if (estado.reportesProfesionales().length > 0) {
        <app-dropzone [compact]="true" />
      }
    </aside>
  `,
})
export class Sidebar {
  protected readonly estado = inject(Estado);

  protected readonly formularios: { tipo: FormularioTipo; nombre: string }[] = [
    { tipo: 'resumen', nombre: 'Resumen estadístico mensual' },
    { tipo: 'volcado', nombre: 'Volcado de consultas' },
    { tipo: 'obras', nombre: 'Obras sociales' },
    { tipo: 'ecografia', nombre: 'Ecografía' },
    { tipo: 'radiologia', nombre: 'Radiología' },
    { tipo: 'laboratorio', nombre: 'Laboratorio' },
    { tipo: 'rrhh', nombre: 'Recursos humanos' },
    { tipo: 'c2', nombre: 'C-2 Epidemiológico (semanal)' },
  ];

  protected es(tipo: FormularioTipo): boolean {
    const v = this.estado.vista();
    // Con un profesional elegido desde la lista, se marca el profesional y no el formulario
    return v.tipo === tipo && !(v.tipo === 'volcado' && v.id);
  }

  protected ver(tipo: FormularioTipo): void {
    this.estado.setVista({ tipo } as Vista);
  }

  protected readonly busqueda = signal('');
  protected readonly visibles = computed(() =>
    filtrarProfesionales(this.estado.reportes(), this.busqueda())
  );

  /** Cambiar de CAPS cierra el profesional abierto (es de otro CAPS) */
  protected elegirCaps(e: string): void {
    this.estado.establecimientoElegido.set(e);
    const v = this.estado.vista();
    if (v.tipo === 'volcado' && v.id) this.estado.setVista({ tipo: 'volcado' });
  }

  protected buscar(texto: string): void {
    this.busqueda.set(texto);
  }

  /** Enter abre el primer resultado */
  protected abrirPrimero(): void {
    const primero = this.visibles()[0];
    if (primero) this.verProfesional(primero.id);
  }

  protected esProfesional(id: string): boolean {
    const v = this.estado.vista();
    return v.tipo === 'volcado' && v.id === id;
  }

  protected tieneAvisos(r: ReporteProfesional): boolean {
    return avisosDeReporte(r).length > 0 || this.estado.duplicados().has(r.id);
  }

  protected clase(activo: boolean, extra = ''): string {
    return `${BASE} ${extra} ${activo ? ACTIVO : INACTIVO}`;
  }

  protected verProfesional(id: string): void {
    this.estado.setVista({ tipo: 'volcado', id });
  }
}
