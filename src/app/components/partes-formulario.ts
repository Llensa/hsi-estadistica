import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FILAS_RRHH } from '../core/prestaciones';
import { Registros } from '../core/registros';
import { Campo } from './campo';

const ACT = ['asis', 'inv', 'otr'];

/** Tabla de Recursos Humanos (horas profesionales o técnicas) de los resúmenes de servicio */
@Component({
  selector: 'app-tabla-rrhh',
  imports: [Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let a = alcance();
    @let p = prefijo();
    <table class="tabla-form rrhh">
      <colgroup>
        <col style="width: 9%" /><col style="width: 15%" /><col style="width: 12%" />
        <col style="width: 16%" /><col style="width: 16%" /><col style="width: 16%" /><col style="width: 16%" />
      </colgroup>
      <tr>
        <th colspan="3" rowspan="2" class="fuerte">Nº DE CARGOS</th>
        <th colspan="4" class="fuerte">{{ titulo() }}</th>
      </tr>
      <tr>
        <th>ASISTEN.</th><th>{{ invest() }}</th><th>OTROS</th><th>TOTAL</th>
      </tr>
      @for (f of filas; track f.id; let i = $index) {
        <tr>
          @if (i === 0) {
            <td rowspan="2" class="rotulo">REN-<br />TAD</td>
          }
          @if (f.id === 'nr') {
            <td colspan="2" class="izq rotulo">NO RENTADO</td>
          } @else {
            <td class="izq rotulo">{{ f.etiqueta }}</td>
          }
          <td><app-campo [alcance]="a" [campo]="p + ':' + f.id + ':cargos'" [etiqueta]="'Cargos ' + f.etiqueta" /></td>
          @for (x of act; track x) {
            <td><app-campo [alcance]="a" [campo]="p + ':' + f.id + ':' + x" [etiqueta]="x + ' ' + f.etiqueta" /></td>
          }
          <td>{{ totalFila(f.id) || '' }}</td>
        </tr>
      }
      <tr class="totales">
        <td colspan="2" class="izq rotulo">TOTALES</td>
        <td>{{ totalColumna('cargos') || '' }}</td>
        @for (x of act; track x) {
          <td>{{ totalColumna(x) || '' }}</td>
        }
        <td>{{ totalGeneral() || '' }}</td>
      </tr>
    </table>
  `,
  styles: `
    .rrhh th { font-size: 7pt; height: 4.6mm; }
    .rrhh .fuerte { font-size: 8pt; }
    .rrhh td { height: 4.8mm; font-size: 8pt; }
    .rotulo { font-size: 7pt !important; }
    .totales td { font-weight: 700; }
  `,
})
export class TablaRrhh {
  private readonly registros = inject(Registros);

  readonly alcance = input.required<string>();
  readonly prefijo = input.required<string>();
  readonly titulo = input.required<string>();
  /** Rótulo de la columna de investigación (el laboratorio dice 'INV. Y DOC.') */
  readonly invest = input('INVEST.');

  protected readonly filas = FILAS_RRHH;
  protected readonly act = ACT;

  protected totalFila(fila: string): number {
    return ACT.reduce((s, x) => s + this.registros.num(this.alcance(), `${this.prefijo()}:${fila}:${x}`), 0);
  }

  protected totalColumna(col: string): number {
    return FILAS_RRHH.reduce(
      (s, f) => s + this.registros.num(this.alcance(), `${this.prefijo()}:${f.id}:${col}`),
      0
    );
  }

  protected totalGeneral(): number {
    return FILAS_RRHH.reduce((s, f) => s + this.totalFila(f.id), 0);
  }
}

/** Renglón de firmas al pie de los formularios */
@Component({
  selector: 'app-firmas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="firmas">
      @for (f of firmas(); track f) {
        <div class="firma"><span class="linea"></span><span>{{ f }}</span></div>
      }
    </div>
  `,
  styles: `
    .firmas { display: flex; justify-content: space-between; gap: 8mm; padding-top: 9mm; }
    .firma { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 1mm; font-size: 8pt; font-weight: 700; }
    .linea { width: 100%; border-bottom: 0.3mm dotted #000; }
  `,
})
export class Firmas {
  readonly firmas = input.required<string[]>();
}

/** Administrativos y servicios generales: cargos y horas trabajadas */
@Component({
  selector: 'app-tabla-administrativos',
  imports: [Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let a = alcance();
    <table class="tabla-form adm">
      <tr>
        <th colspan="2" class="fuerte">ADMINISTRATIVOS</th>
        <th colspan="2" class="fuerte">SERVICIOS GENERALES</th>
      </tr>
      <tr>
        <th>Nº DE CARGOS</th><th>TOT. HS. TRAB.</th><th>Nº DE CARGOS</th><th>TOT. HS. TRAB.</th>
      </tr>
      <tr>
        <td><app-campo [alcance]="a" campo="adm:cargos" etiqueta="Administrativos cargos" /></td>
        <td><app-campo [alcance]="a" campo="adm:horas" etiqueta="Administrativos horas" /></td>
        <td><app-campo [alcance]="a" campo="sg:cargos" etiqueta="Servicios generales cargos" /></td>
        <td><app-campo [alcance]="a" campo="sg:horas" etiqueta="Servicios generales horas" /></td>
      </tr>
    </table>
  `,
  styles: `
    .adm th { font-size: 6.5pt; height: 4.6mm; }
    .adm .fuerte { font-size: 8pt; }
    .adm td { height: 8mm; font-size: 8pt; }
  `,
})
export class TablaAdministrativos {
  readonly alcance = input.required<string>();
}
