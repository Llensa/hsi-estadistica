import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DESTINOS_C2, NO_NOTIFICA, type DiagnosticoRevision, type EstadoDx } from '../core/c2';
import { Registros } from '../core/registros';

/** Dónde se guarda el diccionario propio (texto de HSI -> evento). No tiene datos de pacientes. */
export const ALCANCE_DICCIONARIO_C2 = 'c2-diccionario';

type Pestana = 'revisar' | 'contado' | 'otros';

const ESTADOS: Record<Pestana, EstadoDx[]> = {
  revisar: ['revisar'],
  contado: ['contado'],
  otros: ['sin-evento', 'no-notifica'],
};

/**
 * Todos los diagnósticos de la semana: los que hay que revisar, los contados y los que no son
 * del C-2. Desde acá se asigna cada texto a un evento y la app lo recuerda para las próximas semanas.
 */
@Component({
  selector: 'app-revision-c2',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'no-print block rounded-xl border border-slate-200 bg-white p-4 text-sm' },
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h3 class="text-base font-semibold text-slate-900">Diagnósticos de la semana</h3>
      <div role="tablist" aria-label="Qué diagnósticos ver" class="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
        @for (p of pestanas(); track p.id) {
          <button
            type="button"
            role="tab"
            (click)="pestana.set(p.id)"
            [attr.aria-selected]="pestana() === p.id"
            [class]="
              'rounded px-3 py-1.5 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ' +
              (pestana() === p.id ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100')
            "
          >
            {{ p.etiqueta }} ({{ p.cantidad }})
          </button>
        }
      </div>
    </div>
    <p class="mt-2 text-slate-600">
      @switch (pestana()) {
        @case ('revisar') {
          No se contaron porque la app no está segura. Elegí el evento que corresponde, o "No se notifica".
        }
        @case ('contado') {
          Se contaron en el C-2. Si alguno está en la fila equivocada, cambialo.
        }
        @default {
          No son eventos del C-2. Si alguno lo es, asignale el evento.
        }
      }
      Lo que elijas se recuerda para las próximas semanas.
    </p>

    @if (visibles().length === 0) {
      <p class="mt-3 rounded-lg bg-slate-50 p-3 text-slate-600">No hay diagnósticos en esta lista.</p>
    } @else {
      <div class="mt-3 max-h-[32rem] overflow-y-auto">
        <table class="w-full border-collapse text-left">
          <thead class="sticky top-0 bg-white text-xs text-slate-500">
            <tr>
              <th scope="col" class="py-1 pr-2 font-medium">Texto en HSI</th>
              <th scope="col" class="py-1 pr-2 text-right font-medium">Pacientes</th>
              <th scope="col" class="py-1 pr-2 font-medium">Resultado</th>
              <th scope="col" class="py-1 font-medium">Evento</th>
            </tr>
          </thead>
          <tbody>
            @for (d of visibles(); track d.clave + d.motivo + d.destinos.join()) {
              <tr class="border-t border-slate-100 align-top">
                <td class="py-1.5 pr-2 text-slate-900">{{ d.texto }}</td>
                <td class="py-1.5 pr-2 text-right tabular-nums">{{ d.pacientes }}</td>
                <td class="py-1.5 pr-2 text-slate-600">
                  @if (d.destinos.length) {
                    {{ d.destinos.join(' · ') }}
                  }
                  @if (d.motivo) {
                    <span class="block" [class.text-amber-800]="d.estado === 'revisar'">{{ d.motivo }}</span>
                  }
                  @if (d.origen === 'diccionario') {
                    <span class="block text-xs text-teal-800">Elegido por vos</span>
                  }
                </td>
                <td class="py-1.5">
                  @let actual = elegido(d.clave);
                  <select
                    (change)="elegir(d.clave, $any($event.target).value)"
                    [attr.aria-label]="'Evento para ' + d.texto"
                    class="w-64 rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    <option value="" [selected]="actual === ''">Automático</option>
                    <option [value]="noNotifica" [selected]="actual === noNotifica">No se notifica</option>
                    @for (o of destinos; track o.id) {
                      <option [value]="o.id" [selected]="actual === o.id">{{ o.etiqueta }}</option>
                    }
                  </select>
                  @if (d.sugerencia && !actual) {
                    <button
                      type="button"
                      (click)="elegir(d.clave, d.sugerencia)"
                      class="mt-1 block text-left text-xs font-medium text-teal-800 underline hover:text-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                    >
                      Usar {{ etiqueta(d.sugerencia) }}
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class RevisionC2 {
  private readonly registros = inject(Registros);

  readonly diagnosticos = input.required<DiagnosticoRevision[]>();

  protected readonly destinos = DESTINOS_C2;
  protected readonly noNotifica = NO_NOTIFICA;
  protected readonly pestana = signal<Pestana>('revisar');

  protected readonly pestanas = computed(() => {
    const cuenta = (p: Pestana) => this.diagnosticos().filter((d) => ESTADOS[p].includes(d.estado)).length;
    return [
      { id: 'revisar' as const, etiqueta: 'A revisar', cantidad: cuenta('revisar') },
      { id: 'contado' as const, etiqueta: 'Contados', cantidad: cuenta('contado') },
      { id: 'otros' as const, etiqueta: 'Sin evento', cantidad: cuenta('otros') },
    ];
  });

  protected readonly visibles = computed(() =>
    this.diagnosticos().filter((d) => ESTADOS[this.pestana()].includes(d.estado))
  );

  protected elegido(clave: string): string {
    return this.registros.get(ALCANCE_DICCIONARIO_C2, clave);
  }

  /** '' vuelve a lo automático */
  protected elegir(clave: string, destino: string): void {
    this.registros.set(ALCANCE_DICCIONARIO_C2, clave, destino);
  }

  protected etiqueta(id: string): string {
    return DESTINOS_C2.find((o) => o.id === id)?.etiqueta ?? id;
  }
}
