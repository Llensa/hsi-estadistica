import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Estado } from '../core/estado';
import { Formularios } from '../core/formularios';
import { horasPorProfesion } from '../core/horas-profesion';
import { Registros } from '../core/registros';
import { BarraFormulario } from './barra-formulario';
import { FILAS_POR_HOJA, HojaResumen } from './hoja-resumen';

@Component({
  selector: 'app-modulo-resumen',
  imports: [BarraFormulario, HojaResumen],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <app-barra-formulario
      titulo="Resumen Estadístico Mensual de Consultas Ambulatorias"
      descripcion="Una fila por servicio y especificación de InfoSalud, con su código (por ejemplo 99-3 Medicina de familia, 199-50 Pediatría vespertina). La mañana o la tarde sale del turno marcado en cada Volcado. Cada profesional va por su especialidad; si es general (Médico, Salud pública, Emergentología...), por el servicio donde atiende en HSI (Unidad jerárquica). Ecografía y radiología van juntas en Diagnóstico por imagen (su código de InfoSalud se escribe a mano). Enfermería, odontología y laboratorio no van. Suma los volcados de todos los profesionales del servicio, incluidas las horas, los programas y las correcciones cargadas a mano en cada volcado. El código se puede corregir y la corrección queda guardada."
      etiquetaImprimir="Imprimir resumen"
    >
      @if (horas().profesiones.length > 0) {
        <section class="rounded-xl border border-slate-200 bg-white p-4 text-sm" aria-labelledby="titulo-horas">
          <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="titulo-horas" class="font-semibold text-slate-900">Horas del mes por profesión</h3>
            <p class="text-slate-600">
              Total: <strong>{{ h(horas().asistenciales) }} h</strong> asistenciales
              @if (horas().otras > 0) {
                · {{ h(horas().otras) }} h otras
              }
            </p>
          </div>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            @for (p of horas().profesiones; track p.profesion) {
              <div class="rounded-lg border border-slate-200 p-3">
                <div class="flex items-center justify-between gap-3">
                  <span class="font-medium text-slate-900">{{ p.profesion }}</span>
                  <span class="rounded-md bg-teal-700 px-2 py-0.5 font-semibold text-white tabular-nums">{{ h(p.asistenciales) }} h</span>
                </div>
                <ul class="mt-2 space-y-1 text-slate-600">
                  @for (sv of p.servicios; track sv.servicio) {
                    <li class="flex items-center justify-between gap-3">
                      <span>{{ sv.servicio }}</span>
                      <span class="min-w-12 rounded border border-slate-300 px-1.5 text-right tabular-nums text-slate-800">{{ h(sv.asistenciales) }}</span>
                    </li>
                  }
                </ul>
                @if (p.otras > 0) {
                  <p class="mt-1 text-xs text-slate-500">Otras horas: {{ h(p.otras) }}</p>
                }
              </div>
            }
          </div>
          <p class="mt-3 text-xs text-slate-500">
            Suma las horas asistenciales del Volcado de cada profesional (carga horaria y correcciones
            día por día). Se actualiza a medida que cargás horas. No se imprime.
          </p>
        </section>
      }
      @if (formularios.sinTurno().length > 0) {
        <p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Sin turno marcado: {{ formularios.sinTurno().join(', ') }}. Por ahora van en el código de la
          mañana; si atienden a la tarde, marcá Vespertino en su Volcado.
        </p>
      }
      @if (formularios.resumen().afuera.length > 0) {
        <p class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          No van en el Resumen porque no son consultorios externos de InfoSalud:
          @for (x of formularios.resumen().afuera; track x.servicio; let ultimo = $last) {
            {{ x.servicio }} ({{ x.profesionales }} {{ x.profesionales === 1 ? 'profesional' : 'profesionales' }}){{ ultimo ? '.' : ',' }}
          }
          Sus volcados siguen disponibles.
        </p>
      }
      @if (formularios.resumen().sinServicio.length > 0) {
        <p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          No se sabe en qué servicio cargar a: {{ formularios.resumen().sinServicio.join(', ') }}.
          Su especialidad es general y HSI no dice la Unidad jerárquica, así que no está en el Resumen.
          Cargá la unidad en HSI o avisá a qué servicio va.
        </p>
      }
      @if (sinSexo() > 0) {
        <p class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          {{ sinSexo() }} {{ sinSexo() === 1 ? 'atención no tiene' : 'atenciones no tienen' }} sexo ni género cis
          en HSI: van en la columna "Sin especificar", así Masculino + Femenino + Sin especificar = TOTAL.
        </p>
      }
      @if (estado.duplicados().size > 0) {
        <p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Hay profesionales cargados desde más de un archivo con el mismo mes: sus atenciones se suman dos
          veces. Quitá el repetido desde su Volcado.
        </p>
      }
    </app-barra-formulario>

    @if (estado.reportesProfesionales().length === 0) {
      <p class="no-print rounded-lg bg-slate-100 p-4 text-sm text-slate-600">
        Primero cargá los archivos de HSI desde la barra lateral.
      </p>
    } @else {
      @if (formularios.resumen().filas.length === 0) {
        <p class="no-print rounded-lg bg-slate-100 p-4 text-sm text-slate-600">
          No hay atenciones en {{ registros.mesNombre() }} {{ registros.anio() }}. Elegí otro mes arriba.
        </p>
      }
      <div class="hoja-hojas">
        @for (filas of hojas(); track $index; let ultima = $last) {
        <app-hoja-resumen
          [filas]="filas"
          [total]="ultima ? formularios.resumen().total : null"
          [establecimiento]="establecimiento()"
          [departamento]="departamento()"
          [mes]="registros.mesNombre()"
          [anio]="registros.anio()"
        />
        }
      </div>
    }
  `,
})
export class ModuloResumen {
  protected readonly estado = inject(Estado);
  protected readonly registros = inject(Registros);
  protected readonly formularios = inject(Formularios);

  protected readonly establecimiento = computed(
    () => this.registros.get(this.registros.general(), 'establecimiento') || this.estado.establecimiento() || ''
  );

  /** Lo escrito a mano o, si no, el municipio que trae HSI */
  protected readonly departamento = computed(
    () => this.registros.get(this.registros.general(), 'departamento') || this.estado.departamentos()[0] || ''
  );

  /** Si hay más servicios de los que entran, sigue en otra hoja */
  protected readonly hojas = computed(() => {
    const filas = this.formularios.resumen().filas;
    const hojas = [];
    for (let i = 0; i < filas.length; i += FILAS_POR_HOJA) hojas.push(filas.slice(i, i + FILAS_POR_HOJA));
    return hojas.length ? hojas : [[]];
  });

  /** Horas cargadas en los volcados, por profesión y servicio */
  protected readonly horas = computed(() => horasPorProfesion(this.formularios.resumen().filas));

  /** 12 -> '12'; 7.5 -> '7,5' */
  protected h(n: number): string {
    return (Math.round(n * 10) / 10).toLocaleString('es-AR');
  }

  protected readonly sinSexo = computed(() => this.formularios.resumen().filas.reduce((a, f) => a + f.sinSexo, 0));
}
