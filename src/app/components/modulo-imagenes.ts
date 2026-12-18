import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Formularios } from '../core/formularios';
import { DIAGNOSTICO_POR_IMAGEN } from '../core/infosalud';
import { Registros } from '../core/registros';
import { ModuloEcografia } from './modulo-ecografia';
import { ModuloRadiologia } from './modulo-radiologia';

type Pestana = 'ecografia' | 'radiologia';

/**
 * Diagnóstico por imagen: Ecografía y Radiología juntas (Juan, 18-dic-2026).
 * Arriba, lo que va al Resumen mensual (fila Diagnóstico por imagen); abajo, cada formulario.
 */
@Component({
  selector: 'app-modulo-imagenes',
  imports: [ModuloEcografia, ModuloRadiologia],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <section class="no-print space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="titulo-imagenes">
      <div>
        <h2 id="titulo-imagenes" class="text-xl font-semibold text-slate-900">Diagnóstico por imagen</h2>
        <p class="mt-1 text-sm text-slate-600">
          Ecografía y radiología en un solo servicio. Las consultas de sus profesionales van en la fila
          "{{ nombre }}" del Resumen estadístico mensual; los estudios, en cada formulario.
        </p>
      </div>

      <dl class="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-lg border border-slate-200 p-3">
          <dt class="text-slate-600">Consultas en el Resumen</dt>
          <dd class="text-lg font-semibold text-slate-900 tabular-nums">{{ fila()?.valores?.['total'] ?? 0 }}</dd>
        </div>
        <div class="rounded-lg border border-slate-200 p-3">
          <dt class="text-slate-600">Horas asistenciales</dt>
          <dd class="text-lg font-semibold text-slate-900 tabular-nums">{{ fila()?.valores?.['has'] ?? 0 }}</dd>
        </div>
        <div class="rounded-lg border border-slate-200 p-3">
          <dt class="text-slate-600">Ecografías de HSI</dt>
          <dd class="text-lg font-semibold text-slate-900 tabular-nums">{{ ecografias() }}</dd>
        </div>
        <div class="rounded-lg border border-slate-200 p-3">
          <dt class="text-slate-600">Radiografías de HSI</dt>
          <dd class="text-lg font-semibold text-slate-900 tabular-nums">{{ radiografias() }}</dd>
        </div>
      </dl>
      @if (fila(); as f) {
        <p class="text-sm text-slate-600">Profesionales: {{ f.profesionales.join(', ') }}.</p>
      } @else {
        <p class="text-sm text-slate-600">
          En {{ registros.mesNombre() }} {{ registros.anio() }} no hay profesionales de imágenes en HSI.
          Los formularios se pueden completar a mano igual.
        </p>
      }

      <div class="flex gap-2" role="tablist" aria-label="Formulario de diagnóstico por imagen">
        @for (t of pestanas; track t.id) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="pestana() === t.id"
            (click)="pestana.set(t.id)"
            class="rounded-md px-4 py-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            [class]="pestana() === t.id ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'"
          >
            {{ t.nombre }}
          </button>
        }
      </div>
    </section>

    @if (pestana() === 'ecografia') {
      <app-modulo-ecografia />
    } @else {
      <app-modulo-radiologia />
    }
  `,
})
export class ModuloImagenes {
  protected readonly registros = inject(Registros);
  private readonly formularios = inject(Formularios);

  protected readonly nombre = DIAGNOSTICO_POR_IMAGEN;
  protected readonly pestanas: { id: Pestana; nombre: string }[] = [
    { id: 'ecografia', nombre: 'Ecografía' },
    { id: 'radiologia', nombre: 'Radiología' },
  ];
  protected readonly pestana = signal<Pestana>('ecografia');

  /** Fila del Resumen mensual */
  protected readonly fila = computed(() => this.formularios.resumen().filas.find((f) => f.servicio === DIAGNOSTICO_POR_IMAGEN));

  private sumar(c: { porCodigo: Record<string, number>; otros: [string, number][] }): number {
    return Object.values(c.porCodigo).reduce((a, b) => a + b, 0) + c.otros.reduce((a, o) => a + o[1], 0);
  }

  protected readonly ecografias = computed(() => this.sumar(this.formularios.estudios().eco));
  protected readonly radiografias = computed(() => this.sumar(this.formularios.estudios().rx));
}
