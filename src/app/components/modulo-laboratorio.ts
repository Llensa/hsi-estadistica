import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Estado } from '../core/estado';
import { Formularios } from '../core/formularios';
import {
  ACTO_BIOQUIMICO,
  COLUMNAS_LAB,
  DESCARTABLE,
  LAB_LIBRES,
  PRESTACIONES_LAB,
  URGENCIA,
  atencionesLaboratorio,
  type PrestacionLab,
} from '../core/laboratorio';
import { Registros } from '../core/registros';
import { BarraFormulario } from './barra-formulario';
import { Campo } from './campo';
import { TablaAdministrativos, TablaRrhh } from './partes-formulario';

/** Renglones de prestaciones en la primera hoja (la segunda lleva el resto y los libres) */
const EN_PRIMERA = 52;

type Renglon = PrestacionLab & { libre?: boolean };

/** Resumen Mensual del Laboratorio - Departamento de Bioquímica (prestaciones + resumen) */
@Component({
  selector: 'app-modulo-laboratorio',
  imports: [BarraFormulario, Campo, TablaAdministrativos, TablaRrhh],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <app-barra-formulario
      titulo="Laboratorio: Resumen Mensual del Departamento de Bioquímica"
      descripcion="Cargá propios, recibidos y derivados de cada prestación. Las cuentas que repite la planilla se hacen solas (en verde): Descartable igual al Acto bioquímico, personas atendidas y muestras derivadas. Si escribís encima, manda lo tuyo."
      etiquetaImprimir="Imprimir laboratorio"
      [alcances]="[a()]"
    >
      @if (deHsi() > 0) {
        <p class="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
          HSI tiene {{ deHsi() }} {{ deHsi() === 1 ? 'atención' : 'atenciones' }} de laboratorio en el mes: se sugieren como
          Acto bioquímico propio. HSI no dice qué prácticas se hicieron, así que el resto se carga a mano.
        </p>
      }
    </app-barra-formulario>

    @let al = a();
    @let fj = fijo();
    <div class="hoja-hojas">
      @for (hoja of hojas; track $index; let primera = $first) {
        <div class="hoja hoja-v lab">
          @if (primera) {
            <div class="cab">
              <p><b>ESTABLECIMIENTO:</b> SERVICIO DE LABORATORIO {{ establecimiento() }}</p>
              <p><b>MES:</b> {{ registros.mesNombre().toUpperCase() }} {{ registros.anio() }}</p>
              <p class="dato"><b>AREA DEPARTAMENTAL:</b>
                <span class="renglon"><app-campo [alcance]="fj" campo="area" tipo="texto" [auto]="departamento() || null" etiqueta="Área departamental" /></span>
              </p>
              <p><b>DEPARTAMENTO:</b> {{ departamento() }}</p>
              <p class="dato"><b>TIPO DE LABORATORIO:</b>
                <span class="renglon"><app-campo [alcance]="fj" campo="tipo" tipo="texto" auto="LABORATORIO GENERAL" etiqueta="Tipo de laboratorio" /></span>
              </p>
              <p></p>
              <p><b>ESPECIALIDAD:</b> BIOQUÍMICA CLÍNICA</p>
            </div>
          }
          <table class="tabla-form prest">
            <colgroup><col style="width: 13%" /><col style="width: 51%" /><col style="width: 12%" /><col style="width: 12%" /><col style="width: 12%" /></colgroup>
            <tr>
              <th class="izq">CÓDIGO</th>
              <th class="izq">PRESTACIONES (ambulatorio)</th>
              @for (c of columnas; track c.id) {
                <th>{{ c.nombre }}</th>
              }
            </tr>
            @for (x of hoja; track x.id) {
              <tr>
                @if (x.libre) {
                  <td><app-campo [alcance]="al" [campo]="x.id + ':cod'" tipo="texto" etiqueta="Código otra prestación" /></td>
                  <td><app-campo [alcance]="al" [campo]="x.id + ':nombre'" tipo="texto" etiqueta="Nombre otra prestación" /></td>
                } @else {
                  <td class="izq">{{ x.codigo }}</td>
                  <td class="izq nombre">{{ x.nombre }}</td>
                }
                @for (c of columnas; track c.id) {
                  <td class="gris"><app-campo [alcance]="al" [campo]="x.id + ':' + c.id" [auto]="auto(x.id, c.id)" [etiqueta]="x.nombre + ' ' + c.nombre" /></td>
                }
              </tr>
            }
          </table>
        </div>
      }

      <div class="hoja hoja-v lab-res">
        <p class="titulo">RESUMEN MENSUAL DEL LABORATORIO</p>
        <p class="titulo sub">DEPARTAMENTO DE BIOQUÍMICA</p>
        <div class="datos">
          <p><b>ESTABLECIMIENTO:</b> SERVICIO DE LABORATORIO {{ establecimiento() }}</p>
          <p><b>MES:</b> {{ registros.mesNombre().toUpperCase() }} &nbsp; <b>AÑO:</b> {{ registros.anio() }}</p>
          <p><b>AREA DEPARTAMENTAL:</b> {{ area() }}</p>
          <p><b>DPTO:</b> {{ departamento() }}</p>
        </div>

        <div class="fila">
          <div>
            <p class="seccion">PERSONAS ATENDIDAS</p>
            <table class="tabla-form personas">
              <tr><th colspan="4">AMBULATORIOS</th></tr>
              <tr><th colspan="2">PROPIOS</th><th rowspan="2">RECIBIDOS</th><th rowspan="2">TOTAL</th></tr>
              <tr><th>CONS. EXT.</th><th>URGENCIA</th></tr>
              <tr class="valores">
                <td><app-campo [alcance]="al" campo="pers:ce" [auto]="personasAuto().ce" etiqueta="Personas propias consultorio externo" /></td>
                <td><app-campo [alcance]="al" campo="pers:urg" [auto]="personasAuto().urg" etiqueta="Personas propias urgencia" /></td>
                <td><app-campo [alcance]="al" campo="pers:rec" [auto]="personasAuto().rec" etiqueta="Personas recibidas" /></td>
                <td class="total">{{ personasTotal() || '' }}</td>
              </tr>
            </table>
          </div>
          <div>
            <p class="seccion">MUESTRAS DERIVADAS</p>
            <table class="tabla-form derivadas">
              <tr>
                <td class="izq"><app-campo [alcance]="fj" campo="derivaA" tipo="texto" etiqueta="Hospital al que se derivan las muestras" /></td>
                <td><app-campo [alcance]="al" campo="muestras" [auto]="valor(acto, 'd') || null" etiqueta="Muestras derivadas" /></td>
              </tr>
            </table>
          </div>
        </div>

        <p class="seccion">RECURSOS HUMANOS</p>
        <div class="rrhh-lab">
          <app-tabla-rrhh [alcance]="al" prefijo="prof" titulo="HORAS PROFESIONALES (Trabajadas en el mes)" invest="INV. Y DOC." />
          <app-tabla-rrhh [alcance]="al" prefijo="tec" titulo="HORAS TÉC. LABORATORIO (Trabajadas en el mes)" invest="INV. Y DOC." />
        </div>

        <div class="pie">
          <app-tabla-administrativos [alcance]="al" />
          <div class="obs">
            <p>OBSERVACIONES:</p>
            <div class="renglon"><app-campo [alcance]="al" campo="obs1" tipo="texto" etiqueta="Observaciones" /></div>
            <div class="renglon"><app-campo [alcance]="al" campo="obs2" tipo="texto" etiqueta="Observaciones (continuación)" /></div>
          </div>
          <div class="firma">
            <span class="linea"></span>
            <span><app-campo [alcance]="fj" campo="firma" tipo="texto" etiqueta="Bioquímico/a responsable" /></span>
            <span>BIOQUÍMICO/A</span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: `
    .lab { display: flex; flex-direction: column; gap: 3mm; }
    .cab { display: grid; grid-template-columns: 1.4fr 1fr; gap: 0.8mm 4mm; font-size: 8.5pt; }
    .cab .dato { display: flex; align-items: flex-end; gap: 1.5mm; }
    .renglon { display: block; flex: 1; min-height: 4.4mm; border-bottom: 0.3mm dotted #000; font-size: 8.5pt; }
    .prest th { font-size: 7.5pt; font-weight: 700; height: 5mm; }
    .prest td { height: 4.4mm; font-size: 7.5pt; }
    .prest .nombre { font-weight: 700; white-space: nowrap; text-overflow: ellipsis; }
    .lab-res { display: flex; flex-direction: column; gap: 4mm; }
    .titulo { text-align: center; font-size: 12pt; font-weight: 700; text-decoration: underline; }
    .titulo.sub { font-size: 10pt; }
    .datos { display: grid; grid-template-columns: 1.5fr 1fr; gap: 1.5mm 6mm; font-size: 9pt; padding-top: 2mm; }
    .fila { display: grid; grid-template-columns: 1.5fr 1fr; gap: 6mm; align-items: start; }
    .seccion { text-align: center; font-size: 9.5pt; font-weight: 700; text-decoration: underline; padding-bottom: 1mm; }
    .personas th { font-size: 7.5pt; height: 5mm; }
    .personas .valores td { height: 10mm; font-size: 11pt; }
    .personas .total { font-weight: 700; }
    .derivadas td { height: 10mm; font-size: 11pt; }
    .derivadas td:last-child { width: 25%; font-weight: 700; }
    .rrhh-lab { display: flex; flex-direction: column; gap: 5mm; }
    .pie { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; align-items: start; padding-top: 2mm; }
    .obs { font-size: 8pt; font-weight: 700; display: flex; flex-direction: column; gap: 1mm; }
    .obs .renglon { font-weight: 400; }
    .firma { grid-column: 2; display: flex; flex-direction: column; align-items: center; gap: 1mm; padding-top: 14mm; font-size: 8.5pt; font-weight: 700; }
    .firma .linea { width: 100%; border-bottom: 0.3mm dotted #000; }
    .firma span:nth-child(2) { width: 100%; font-weight: 400; }
  `,
})
export class ModuloLaboratorio {
  protected readonly registros = inject(Registros);
  private readonly estado = inject(Estado);
  private readonly formularios = inject(Formularios);

  protected readonly columnas = COLUMNAS_LAB;
  protected readonly acto = ACTO_BIOQUIMICO;

  private readonly renglones: Renglon[] = [
    ...PRESTACIONES_LAB,
    ...Array.from({ length: LAB_LIBRES }, (_, i) => ({ id: `libre${i + 1}`, codigo: '', nombre: 'Otra prestación', libre: true })),
  ];
  protected readonly hojas = [this.renglones.slice(0, EN_PRIMERA), this.renglones.slice(EN_PRIMERA)];

  /** Datos del mes (del CAPS elegido) */
  protected readonly a = computed(() => this.registros.delMes('laboratorio'));
  /** Datos que no cambian de un mes a otro: área, tipo, hospital de derivación, firma */
  protected readonly fijo = computed(() => this.registros.delCaps('laboratorio'));

  protected readonly establecimiento = computed(
    () => this.registros.get(this.registros.general(), 'establecimiento') || this.estado.establecimiento() || ''
  );
  protected readonly departamento = computed(
    () => this.registros.get(this.registros.general(), 'departamento') || this.estado.departamentos()[0] || ''
  );
  protected readonly area = computed(() => this.registros.get(this.fijo(), 'area') || this.departamento());

  /** Atenciones de laboratorio de HSI en el mes */
  protected readonly deHsi = computed(() =>
    atencionesLaboratorio(this.formularios.reportesDelMes(), this.registros.periodo(), (r) => this.formularios.unidadDe(r))
  );

  /** Lo escrito a mano o, si no hay nada, la cuenta automática */
  protected valor(id: string, col: string): number {
    return this.registros.numO(this.a(), `${id}:${col}`, this.auto(id, col) ?? undefined);
  }

  /**
   * Cuentas que repite la planilla (en verde, se pueden corregir):
   * - Acto bioquímico propio: atenciones de laboratorio de HSI.
   * - Descartable: igual al Acto bioquímico (una extracción, un descartable).
   */
  protected auto(id: string, col: string): number | null {
    if (id === ACTO_BIOQUIMICO && col === 'p') return this.deHsi() || null;
    if (id === DESCARTABLE) return this.valor(ACTO_BIOQUIMICO, col) || null;
    return null;
  }

  /** Personas atendidas: propios = acto bioquímico (urgencias aparte); recibidos = acto recibidos */
  protected readonly personasAuto = computed(() => {
    const urg = this.valor(URGENCIA, 'p');
    return {
      ce: Math.max(this.valor(ACTO_BIOQUIMICO, 'p') - urg, 0) || null,
      urg: urg || null,
      rec: this.valor(ACTO_BIOQUIMICO, 'r') || null,
    };
  });

  protected readonly personasTotal = computed(() => {
    const auto = this.personasAuto();
    return (
      this.registros.numO(this.a(), 'pers:ce', auto.ce ?? undefined) +
      this.registros.numO(this.a(), 'pers:urg', auto.urg ?? undefined) +
      this.registros.numO(this.a(), 'pers:rec', auto.rec ?? undefined)
    );
  });
}
