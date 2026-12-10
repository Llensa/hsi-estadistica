import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Estado } from '../core/estado';
import { Formularios } from '../core/formularios';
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
      descripcion="Una fila por servicio. Suma los volcados de todos los profesionales del servicio, incluidas las horas, los programas y las correcciones cargadas a mano en cada volcado. El código de servicio se escribe una vez y queda guardado."
      etiquetaImprimir="Imprimir resumen"
    >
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
    () => this.registros.get('general', 'establecimiento') || this.estado.establecimientos()[0] || ''
  );

  /** Lo escrito a mano o, si no, el municipio que trae HSI */
  protected readonly departamento = computed(
    () => this.registros.get('general', 'departamento') || this.estado.departamentos()[0] || ''
  );

  /** Si hay más servicios de los que entran, sigue en otra hoja */
  protected readonly hojas = computed(() => {
    const filas = this.formularios.resumen().filas;
    const hojas = [];
    for (let i = 0; i < filas.length; i += FILAS_POR_HOJA) hojas.push(filas.slice(i, i + FILAS_POR_HOJA));
    return hojas.length ? hojas : [[]];
  });

  protected readonly sinSexo = computed(() => this.formularios.resumen().filas.reduce((a, f) => a + f.sinSexo, 0));
}
