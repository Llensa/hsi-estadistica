import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Estado } from '../core/estado';
import { CELDAS_EDAD, Formularios, type Valores } from '../core/formularios';
import { Registros } from '../core/registros';
import { RANGOS } from '../core/types';
import { BarraFormulario } from './barra-formulario';
import { Campo } from './campo';

interface Dato {
  numero: string;
  etiqueta: string;
  valor: string;
}

interface Seccion {
  titulo: string;
  datos: Dato[];
}

const n = (v: Valores, k: string) => String(v[k] ?? 0);

/** Datos para cargar el "Resumen mensual de Consultorio Externo" en el sistema, campo por campo */
@Component({
  selector: 'app-modulo-carga',
  imports: [BarraFormulario, Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <app-barra-formulario
      titulo="Carga del Resumen mensual de Consultorio Externo"
      descripcion="Los datos de cada servicio en el mismo orden y numeración que el formulario de carga del sistema. Tocá un valor para copiarlo."
      etiquetaImprimir="Imprimir"
    />

    @if (formularios.resumen().filas.length === 0) {
      <p class="rounded-lg bg-slate-100 p-4 text-sm text-slate-600">
        No hay atenciones en {{ registros.mesNombre() }} {{ registros.anio() }}.
      </p>
    }

    @for (s of servicios(); track s.servicio) {
      <section class="rounded-xl border border-slate-200 bg-white p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="text-lg font-semibold text-slate-900">{{ s.servicio }}</h3>
          <button type="button" (click)="copiar(s.texto, s.servicio + '-todo')" [class]="botonSec">
            {{ copiado() === s.servicio + '-todo' ? 'Copiado' : 'Copiar todo' }}
          </button>
        </div>

        <label class="mt-3 flex max-w-md flex-col gap-1 text-sm">
          <span class="font-medium text-slate-700">4. Servicio especificación</span>
          <span class="h-9 rounded-md border border-slate-300">
            <app-campo alcance="servicios" [campo]="'esp:' + s.servicio" tipo="texto" etiqueta="Servicio especificación" />
          </span>
        </label>

        <div class="mt-4 grid gap-6 lg:grid-cols-2">
          @for (sec of s.secciones; track sec.titulo) {
            <div>
              <h4 class="mb-2 text-sm font-semibold text-slate-700">{{ sec.titulo }}</h4>
              <dl class="divide-y divide-slate-100 rounded-lg border border-slate-200">
                @for (d of sec.datos; track d.etiqueta) {
                  <div class="flex items-center justify-between gap-3 px-3 py-1.5 text-sm">
                    <dt class="text-slate-600">
                      @if (d.numero) {
                        <span class="text-slate-500">{{ d.numero }}.</span>
                      }
                      {{ d.etiqueta }}
                    </dt>
                    <dd>
                      <button
                        type="button"
                        (click)="copiar(d.valor, s.servicio + d.etiqueta)"
                        [attr.aria-label]="'Copiar ' + d.etiqueta"
                        class="min-w-12 rounded px-2 py-0.5 text-right font-semibold tabular-nums text-slate-900 hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                      >
                        {{ copiado() === s.servicio + d.etiqueta ? 'Copiado' : d.valor }}
                      </button>
                    </dd>
                  </div>
                }
              </dl>
            </div>
          }
        </div>
      </section>
    }
  `,
})
export class ModuloCarga {
  private readonly estado = inject(Estado);
  protected readonly registros = inject(Registros);
  protected readonly formularios = inject(Formularios);

  protected readonly copiado = signal('');
  protected readonly botonSec =
    'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';

  protected readonly servicios = computed(() => {
    const efector =
      this.registros.get('general', 'establecimiento') || this.estado.establecimientos()[0] || '';
    return this.formularios.resumen().filas.map((f) => {
      const v = f.valores;
      const secciones: Seccion[] = [
        {
          titulo: 'Resumen mensual de consultas',
          datos: [
            { numero: '1', etiqueta: 'Efector', valor: efector },
            { numero: '2', etiqueta: 'Año', valor: this.registros.anio() },
            { numero: '', etiqueta: 'Mes', valor: this.registros.mesNombre() },
            { numero: '3', etiqueta: 'Servicio', valor: f.servicio },
          ],
        },
        {
          titulo: 'Datos del servicio',
          datos: [
            { numero: '5', etiqueta: 'Horas consultorio externo', valor: n(v, 'has') },
            { numero: '6', etiqueta: 'Horas otras', valor: n(v, 'hot') },
            { numero: '7', etiqueta: 'Nuevas', valor: n(v, 'N') },
            { numero: '8', etiqueta: 'Repetidas', valor: n(v, 'R') },
            { numero: '', etiqueta: 'Total horas', valor: String((v['has'] ?? 0) + (v['hot'] ?? 0)) },
            { numero: '', etiqueta: 'Total consultas', valor: n(v, 'total') },
          ],
        },
        {
          titulo: '9. Grupos de edades',
          datos: [
            ...CELDAS_EDAD.map((c, i) => ({
              numero: '',
              etiqueta: `${RANGOS[Math.floor(i / 2)].replace(' a ', '-')} ${c.sexo}`,
              valor: n(v, c.id),
            })),
            { numero: '', etiqueta: 'Masculino', valor: n(v, 'masc') },
            { numero: '', etiqueta: 'Femenino', valor: n(v, 'fem') },
          ],
        },
        {
          titulo: 'Niños, crecimiento, desnutridos y lactancia',
          datos: [
            { numero: '10', etiqueta: 'Niños menores 1', valor: n(v, 'nn1') },
            { numero: '11', etiqueta: 'Niños 1-4', valor: n(v, 'nn2') },
            { numero: '12', etiqueta: 'Niños 5-14', valor: n(v, 'nn3') },
            { numero: '13', etiqueta: 'Ctrl. crecimiento menores 1', valor: n(v, 'cc1') },
            { numero: '14', etiqueta: 'Ctrl. crecimiento 1-4', valor: n(v, 'cc2') },
            { numero: '15', etiqueta: 'Ctrl. crecimiento 5-14', valor: n(v, 'cc3') },
            { numero: '16', etiqueta: 'Desnutrición 1° vez', valor: n(v, 'de1') },
            { numero: '17', etiqueta: 'Desnutrición ulterior', valor: n(v, 'de2') },
            { numero: '18', etiqueta: 'Lactancia materna', valor: n(v, 'la1') },
            { numero: '19', etiqueta: 'Lactancia otros', valor: n(v, 'la2') },
          ],
        },
        {
          titulo: 'Embarazadas, puérperas y anticoncepción',
          datos: [
            { numero: '20', etiqueta: 'Ctrl. emb. 1° vez 1° tri.', valor: n(v, 'e1') },
            { numero: '21', etiqueta: 'Ctrl. emb. 1° vez 2° tri.', valor: n(v, 'e2') },
            { numero: '22', etiqueta: 'Ctrl. emb. 1° vez 3° tri.', valor: n(v, 'e3') },
            { numero: '23', etiqueta: 'Ctrl. emb. ulterior 1° tri.', valor: n(v, 'e4') },
            { numero: '24', etiqueta: 'Ctrl. emb. ulterior 2° tri.', valor: n(v, 'e5') },
            { numero: '25', etiqueta: 'Ctrl. emb. ulterior 3° tri.', valor: n(v, 'e6') },
            { numero: '26', etiqueta: 'Ctrl. puérpera 1° vez - 10 días', valor: n(v, 'p1') },
            { numero: '27', etiqueta: 'Ctrl. puérpera 1° vez + 10 días', valor: n(v, 'p2') },
            { numero: '28', etiqueta: 'Ctrl. puérpera ulterior', valor: n(v, 'p3') },
            { numero: '29', etiqueta: 'Ingreso al programa de S.R.', valor: n(v, 'a1') },
            { numero: '30', etiqueta: 'Bajo programa de S.R.', valor: n(v, 'a2') },
          ],
        },
      ];
      const esp = this.registros.get('servicios', `esp:${f.servicio}`);
      const texto = secciones
        .flatMap((s) => s.datos)
        .map((d) => `${d.numero ? d.numero + '. ' : ''}${d.etiqueta}: ${d.valor}`)
        .join('\n')
        .replace('3. Servicio: ' + f.servicio, `3. Servicio: ${f.servicio}\n4. Servicio especificación: ${esp}`);
      return { servicio: f.servicio, secciones, texto };
    });
  });

  protected async copiar(texto: string, id: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
      this.copiado.set(id);
      setTimeout(() => this.copiado.update((c) => (c === id ? '' : c)), 1500);
    } catch {
      this.copiado.set('');
    }
  }
}
