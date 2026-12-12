import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CELDAS_EDAD, PROGRAMAS, type Valores } from '../core/formularios';
import { RANGOS } from '../core/types';
import { Campo } from './campo';

export interface FilaResumen {
  servicio: string;
  /** Código de InfoSalud ('99-3'); vacío si el servicio no está en la lista */
  codigo?: string;
  valores: Valores;
}

const FILAS_MINIMAS = 20;
/** Servicios que entran en una hoja A4 */
export const FILAS_POR_HOJA = 22;

/** Formulario "Resumen Estadístico Mensual de Consultas Ambulatorias" (una fila por servicio) */
@Component({
  selector: 'app-hoja-resumen',
  imports: [Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'hoja hoja-h' },
  template: `
    <div class="arriba">
      <p class="programa">PROGRAMA ESTADÍSTICAS<br />DE SALUD - MENDOZA</p>
      <p class="gobierno"><strong>MENDOZA</strong> GOBIERNO<br /><span>Ministerio de Salud, Desarrollo Social y Deportes</span></p>
    </div>

    <table class="tabla-form cabecera">
      <colgroup><col style="width: 22%" /><col style="width: 16%" /><col style="width: 62%" /></colgroup>
      <tr>
        <td class="izq"><span class="etq">Establecimiento</span><span class="dato">{{ establecimiento() }}</span></td>
        <td class="izq"><span class="etq">Mes</span><span class="dato">{{ mes() }}</span></td>
        <td rowspan="2" class="titulo">RESUMEN ESTADÍSTICO MENSUAL DE CONSULTAS AMBULATORIAS</td>
      </tr>
      <tr>
        <td class="izq"><span class="etq">Departamento</span><span class="dato">{{ departamento() }}</span></td>
        <td class="izq"><span class="etq">Año</span><span class="dato">{{ anio() }}</span></td>
      </tr>
    </table>

    <table class="tabla-form grilla">
      <colgroup>
        <col style="width: 2.4%" />
        <col style="width: 9%" />
        @for (c of columnas; track c) {
          <col [style.width.%]="anchoColumna" />
        }
      </colgroup>
      <thead>
        <tr class="fa">
          <th rowspan="3"><span class="vertical">Código Servicio</span></th>
          <th rowspan="3">Servicio</th>
          <th colspan="2">Horas Médicas</th>
          <th colspan="2">Consulta</th>
          @for (r of rangos; track r) {
            <th colspan="2">{{ r }}</th>
          }
          <th colspan="3">TOTALES</th>
          <th rowspan="3"><span class="vertical">TOTAL</span></th>
          <th colspan="3">Consultas nuevas de niños</th>
          <th colspan="3">Control de Crecim. y desarrollo</th>
          <th colspan="2">Desnu- tridos</th>
          <th colspan="2">Lactancia Materna</th>
          <th colspan="6">Control de Embarazadas</th>
          <th colspan="3">Control Puérpera</th>
          <th colspan="2">Anticoncep- ción</th>
        </tr>
        <tr class="fb">
          <th rowspan="2"><span class="vertical">Consultorio Externo</span></th>
          <th rowspan="2"><span class="vertical">Otras</span></th>
          <th rowspan="2"><span class="vertical">Nuevas</span></th>
          <th rowspan="2"><span class="vertical">Repetida</span></th>
          @for (c of edades; track c.id) {
            <th rowspan="2">{{ c.sexo }}</th>
          }
          <th rowspan="2"><span class="vertical">Masculino</span></th>
          <th rowspan="2"><span class="vertical">Femenino</span></th>
          <th rowspan="2" title="Sexo sin especificar en HSI"><span class="vertical">Sin especificar</span></th>
          @for (t of titulosSimples; track $index) {
            <th rowspan="2"><span class="vertical">{{ t }}</span></th>
          }
          <th colspan="3" class="chico">1º VEZ</th>
          <th colspan="3" class="chico">ULTERIOR</th>
          <th colspan="2" class="chico">1º VEZ</th>
          <th rowspan="2"><span class="vertical">Ulterior</span></th>
          <th rowspan="2"><span class="vertical">Ingreso al programa</span></th>
          <th rowspan="2"><span class="vertical">En programa</span></th>
        </tr>
        <tr class="fc">
          @for (t of titulosEmbarazo; track $index) {
            <th><span class="vertical">{{ t }}</span></th>
          }
        </tr>
      </thead>
      <tbody>
        @for (f of filasHoja(); track $index) {
          <tr>
            @if (f) {
              <td><app-campo alcance="servicios" [campo]="'cod:' + f.servicio" tipo="texto" [auto]="f.codigo || null" [etiqueta]="'Código de ' + f.servicio" /></td>
              <td class="izq servicio">{{ f.servicio }}</td>
              @for (c of columnas; track c) {
                <td [class.cifra4]="largo(f.valores[c])">{{ f.valores[c] || '' }}</td>
              }
            } @else {
              <td></td><td></td>
              @for (c of columnas; track c) {
                <td></td>
              }
            }
          </tr>
        }
        <tr class="total">
          <td colspan="2" class="izq">{{ total() ? 'TOTAL GENERAL' : 'Sigue en la hoja siguiente' }}</td>
          @for (c of columnas; track c) {
            <td [class.cifra4]="largo(total()?.[c])">{{ total()?.[c] || '' }}</td>
          }
        </tr>
      </tbody>
    </table>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 2mm; }
    .arriba { display: flex; justify-content: space-between; align-items: flex-end; }
    .programa { border: 0.4mm solid #000; border-radius: 2mm; padding: 0.6mm 3mm; font-size: 7pt; font-weight: 700; text-align: center; line-height: 1.15; }
    .gobierno { font-size: 11pt; text-align: left; line-height: 1.1; }
    .gobierno span { font-size: 6.5pt; }
    .cabecera td { height: 7.5mm; font-size: 7pt; vertical-align: top; padding-top: 0.6mm; }
    .etq { display: block; font-size: 6.5pt; }
    .dato { display: block; font-size: 9.5pt; padding-left: 4mm; }
    .titulo { background: #4d4d4d; color: #fff; font-weight: 700; font-size: 13pt; text-align: center !important; vertical-align: middle !important; }
    .grilla th { font-size: 5.6pt; }
    .grilla th.chico { font-size: 4.8pt; }
    .fa th { height: 6mm; }
    .fb th { height: 17mm; }
    .fc th { height: 11mm; }
    .grilla td { height: 5.9mm; font-size: 7pt; }
    .servicio { font-size: 6.5pt; line-height: 1; white-space: normal; }
    .grilla td.cifra4 { font-size: 5.4pt; letter-spacing: -0.1pt; }
    .total td { height: 7mm; font-weight: 700; font-size: 7.5pt; }
  `,
})
export class HojaResumen {
  readonly filas = input.required<FilaResumen[]>();
  /** Solo en la última hoja */
  readonly total = input<Valores | null>(null);
  readonly establecimiento = input('');
  readonly departamento = input('');
  readonly mes = input('');
  readonly anio = input('');

  /** 4 cifras o más no entran en la columna con la letra normal */
  protected largo(v: number | string | undefined): boolean {
    return String(v ?? '').length >= 4;
  }

  protected readonly rangos = RANGOS;
  protected readonly edades = CELDAS_EDAD;

  protected readonly columnas = [
    'has', 'hot', 'N', 'R',
    ...CELDAS_EDAD.map((c) => c.id),
    'masc', 'fem', 'se', 'total',
    ...PROGRAMAS.map((p) => p.id),
  ];
  protected readonly anchoColumna = (100 - 2.4 - 9) / this.columnas.length;

  /** Rótulos de las columnas de programas sin subgrupo (en orden) */
  protected readonly titulosSimples = [
    'Menores de 1 año', '1 a 4 años', '5 a 14 años',
    'Menores de 1 año', '1 a 4 años', '5 a 14 años',
    '1º vez', 'Ulterior', 'Materna', 'Otros líquidos leches o alimentos',
  ];
  protected readonly titulosEmbarazo = [
    '1º Trimestre', '2º Trimestre', '3º Trimestre', '1º Trimestre', '2º Trimestre', '3º Trimestre',
    'menos de 10 días', '10 días y más',
  ];

  protected readonly filasHoja = computed<(FilaResumen | null)[]>(() => {
    const f: (FilaResumen | null)[] = [...this.filas()];
    while (f.length < FILAS_MINIMAS) f.push(null);
    return f;
  });
}
