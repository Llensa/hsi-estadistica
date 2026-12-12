import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Confirmacion } from '../core/confirmacion';
import { Estado } from '../core/estado';
import { Registros } from '../core/registros';
import { BotonImprimir } from './boton-imprimir';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

/** Encabezado común de los formularios mensuales: mes, establecimiento, respaldo e impresión */
@Component({
  selector: 'app-barra-formulario',
  imports: [BotonImprimir],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'no-print block space-y-4' },
  template: `
    <header class="flex flex-wrap items-start justify-between gap-4">
      <div class="max-w-3xl">
        <h2 class="text-2xl font-semibold text-slate-900">{{ titulo() }}</h2>
        <p class="mt-1 text-sm text-slate-600">{{ descripcion() }}</p>
      </div>
      <app-boton-imprimir [etiqueta]="etiquetaImprimir()" />
    </header>

    <section class="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
      <label class="flex flex-col gap-1">
        <span class="font-medium text-slate-700">Mes</span>
        <div class="flex gap-2">
          <select
            [value]="mes()"
            (change)="cambiarMes($any($event.target).value)"
            class="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            @for (m of meses; track $index) {
              <option [value]="$index + 1" [selected]="$index + 1 === +mes()">{{ m }}</option>
            }
          </select>
          <input
            [value]="registros.anio()"
            (change)="cambiarAnio($any($event.target).value)"
            inputmode="numeric"
            aria-label="Año"
            class="w-20 rounded-md border border-slate-300 px-2 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          />
        </div>
      </label>
      <label class="flex flex-col gap-1">
        <span class="font-medium text-slate-700">Establecimiento</span>
        <input
          [value]="establecimiento()"
          (input)="registros.set(registros.general(), 'establecimiento', $any($event.target).value)"
          class="rounded-md border border-slate-300 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        />
      </label>
      <label class="flex flex-col gap-1">
        <span class="font-medium text-slate-700">Departamento</span>
        <input
          [value]="departamento()"
          (input)="registros.set(registros.general(), 'departamento', $any($event.target).value)"
          class="rounded-md border border-slate-300 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        />
      </label>
      <div class="flex flex-col gap-1">
        <span class="font-medium text-slate-700" title="Lo que escribís se guarda solo en esta PC. El respaldo sirve para pasarlo a otra PC o por las dudas.">
          Respaldo de lo cargado a mano
        </span>
        <div class="flex flex-wrap gap-2">
          <button type="button" (click)="registros.exportar()" [class]="boton">Guardar</button>
          <button type="button" (click)="archivo.click()" [class]="boton">Cargar</button>
          @if (alcances().length) {
            <button type="button" (click)="borrarMes()" [class]="boton + ' hover:bg-red-50 hover:text-red-700'">
              Borrar mes
            </button>
          }
          <input #archivo type="file" accept=".json,application/json" hidden (change)="importar($event)" />
        </div>
      </div>
    </section>

    @if (mensaje()) {
      <p class="rounded-lg bg-teal-50 p-3 text-sm text-teal-900" role="status">{{ mensaje() }}</p>
    }
    @if (registros.sinGuardar()) {
      <p class="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
        No se pudo guardar lo que escribiste en esta PC. Usá "Guardar" para bajar un respaldo antes de cerrar.
      </p>
    }
    <ng-content />
  `,
})
export class BarraFormulario {
  protected readonly registros = inject(Registros);
  private readonly estado = inject(Estado);
  private readonly confirmacion = inject(Confirmacion);

  readonly titulo = input.required<string>();
  readonly descripcion = input('');
  readonly etiquetaImprimir = input('Imprimir');
  /** Alcances que borra "Borrar mes" */
  readonly alcances = input<string[]>([]);

  protected readonly meses = MESES;
  protected readonly mensaje = signal('');
  protected readonly boton =
    'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';

  protected readonly mes = computed(() => String(Number(this.registros.periodo().slice(5, 7))));
  protected readonly establecimiento = computed(
    () => this.registros.get(this.registros.general(), 'establecimiento') || this.estado.establecimiento() || ''
  );

  /** Lo escrito a mano o, si no, el municipio que trae HSI */
  protected readonly departamento = computed(
    () => this.registros.get(this.registros.general(), 'departamento') || this.estado.departamentos()[0] || ''
  );

  protected cambiarMes(m: string): void {
    this.registros.periodoElegido.set(`${this.registros.anio()}-${m.padStart(2, '0')}`);
  }

  protected cambiarAnio(a: string): void {
    const anio = a.replace(/\D/g, '');
    if (anio.length !== 4) return;
    this.registros.periodoElegido.set(`${anio}-${this.registros.periodo().slice(5, 7)}`);
  }

  protected async importar(ev: Event): Promise<void> {
    const el = ev.target as HTMLInputElement;
    const f = el.files?.[0];
    el.value = '';
    if (!f) return;
    try {
      const n = await this.registros.importar(f);
      this.mensaje.set(`Respaldo cargado: ${n} datos.`);
    } catch (e) {
      this.mensaje.set(`No se pudo cargar: ${(e as Error).message}`);
    }
  }

  protected async borrarMes(): Promise<void> {
    const r = await this.confirmacion.pedir({
      titulo: `¿Borrar lo cargado a mano en ${this.registros.mesNombre()} ${this.registros.anio()}?`,
      mensaje: `Se borra lo que escribiste en "${this.titulo()}" para este mes. Lo que sale de HSI no cambia. Si no guardaste un respaldo, no se puede recuperar.`,
      opciones: [{ id: 'si', etiqueta: 'Borrar', peligro: true }],
    });
    if (r === 'si') this.alcances().forEach((a) => this.registros.borrar(a));
  }
}
