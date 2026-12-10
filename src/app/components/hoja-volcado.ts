import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CELDAS_EDAD, COLUMNAS_VOLCADO, PROGRAMAS, type Volcado } from '../core/formularios';
import { RANGOS } from '../core/types';
import { Campo } from './campo';

/** Formulario "Resumen/Volcado de Consultas Ambulatorias" (un servicio/profesional, 31 días) */
@Component({
  selector: 'app-hoja-volcado',
  imports: [Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'hoja hoja-h' },
  template: `
    @let v = volcado();
    <p class="pie-org">Gobierno de Mendoza. Ministerio de Salud. Departamento de Bioestadística - Consultas Ambulatorias</p>
    <table class="tabla-form cabecera">
      <colgroup>
        <col style="width: 24%" /><col style="width: 22%" /><col style="width: 16%" /><col style="width: 38%" />
      </colgroup>
      <tr>
        <td class="izq"><span class="etq">Establecimiento</span><span class="dato">{{ establecimiento() }}</span></td>
        <td class="izq"><span class="etq">Días de atención</span>
          <span class="dato"><app-campo [alcance]="v.alcance" campo="dias" [auto]="v.diasConAtencion || null" etiqueta="Días de atención" /></span>
        </td>
        <td class="izq"><span class="etq">Mes</span><span class="dato">{{ mes() }}</span></td>
        <td rowspan="2" class="titulo">RESUMEN/VOLCADO DE CONSULTAS AMBULATORIAS</td>
      </tr>
      <tr>
        <td class="izq"><span class="etq">Departamento</span><span class="dato">{{ departamento() }}</span></td>
        <td class="izq"><span class="etq">Servicio</span><span class="dato">{{ v.servicio }}</span></td>
        <td class="izq"><span class="etq">Año</span><span class="dato">{{ anio() }}</span></td>
      </tr>
    </table>

    <table class="tabla-form grilla">
      <colgroup>
        <col style="width: 2.6%" />
        @for (c of columnas; track $index) {
          <col [style.width.%]="anchoColumna" />
        }
      </colgroup>
      <thead>
        <tr class="fa">
          <th rowspan="3">Día</th>
          <th colspan="2">Horas</th>
          <th colspan="2">Tipo de Consulta</th>
          <th colspan="19">Grupos de Edad y Sexo</th>
          <th colspan="2">Tipo Atención</th>
          <th colspan="3">Consultas nuevas de niños</th>
          <th colspan="3">Control Desarrollo y Crecimiento</th>
          <th colspan="2">Desnutridos</th>
          <th colspan="2">Lactancia</th>
          <th colspan="6">Control de Embarazadas</th>
          <th colspan="3">Control Puérpera</th>
          <th colspan="2">Anti- concepción</th>
        </tr>
        <tr class="fb">
          <th rowspan="2"><span class="vertical">Asistencial</span></th>
          <th rowspan="2"><span class="vertical">Otras</span></th>
          <th rowspan="2"><span class="vertical">Nueva</span></th>
          <th rowspan="2"><span class="vertical">Repetida</span></th>
          @for (r of rangos; track r) {
            <th colspan="2">{{ r === '15 a 19' ? '15-19' : r }}</th>
          }
          <th rowspan="2" title="Sexo sin especificar en HSI"><span class="vertical">Sin especificar</span></th>
          <th rowspan="2"><span class="vertical">1ra vez</span></th>
          <th rowspan="2"><span class="vertical">Ulterior</span></th>
          @for (p of programas.slice(0, 10); track p.id) {
            <th rowspan="2"><span class="vertical">{{ p.titulo }}</span></th>
          }
          <th colspan="3">1ra Vez</th>
          <th colspan="3">Ulterior</th>
          <th colspan="2">1ra Vez</th>
          <th rowspan="2"><span class="vertical">Ulterior</span></th>
          <th rowspan="2"><span class="vertical">Ingreso al Programa</span></th>
          <th rowspan="2"><span class="vertical">Bajo Programa</span></th>
        </tr>
        <tr class="fc">
          @for (c of edades; track c.id) {
            <th>{{ c.sexo }}</th>
          }
          @for (p of programas.slice(10, 18); track p.id) {
            <th><span class="vertical">{{ p.titulo }}</span></th>
          }
        </tr>
      </thead>
      <tbody>
        @for (d of v.dias; track $index; let i = $index) {
          <tr>
            <td>{{ i + 1 }}</td>
            @for (c of columnas; track c) {
              <td>
                <app-campo [alcance]="v.alcance" [campo]="i + 1 + ':' + c" [auto]="d[c] || null" [etiqueta]="'Día ' + (i + 1) + ' ' + c" />
              </td>
            }
          </tr>
        }
        <tr class="total">
          <td>T</td>
          @for (c of columnas; track c) {
            <td [class.cifra4]="largo(v.total[c])">{{ v.total[c] || '' }}</td>
          }
        </tr>
      </tbody>
    </table>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 1.5mm; }
    .pie-org { font-size: 6.5pt; font-style: italic; }
    .cabecera td { height: 7.5mm; font-size: 7pt; vertical-align: top; padding-top: 0.6mm; }
    .etq { display: block; font-size: 6.5pt; }
    .dato { display: block; font-size: 9pt; height: 4mm; line-height: 4mm; }
    .titulo { background: #bdbdbd; font-weight: 700; font-size: 12.5pt; text-align: center !important; vertical-align: middle !important; }
    .grilla th { font-size: 5.8pt; }
    .fa th { height: 4.6mm; }
    .fb th { height: 19mm; }
    .fc th { height: 9mm; }
    .fc th .vertical, .fb th .vertical { max-height: 18mm; }
    .grilla td { height: 4.25mm; font-size: 7pt; }
    .total td { font-weight: 700; border-top: 0.5mm solid #000; }
    .grilla td.cifra4 { font-size: 5.4pt; letter-spacing: -0.1pt; }
  `,
})
export class HojaVolcado {
  readonly volcado = input.required<Volcado>();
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
  protected readonly programas = PROGRAMAS;

  /** Columnas de datos en el orden del formulario (sin 'Día') */
  protected readonly columnas = COLUMNAS_VOLCADO;
  protected readonly anchoColumna = (100 - 2.6) / COLUMNAS_VOLCADO.length;
}
