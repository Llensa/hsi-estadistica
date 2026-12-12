import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Estado } from '../core/estado';
import { Formularios } from '../core/formularios';
import { ECOGRAFIAS, ECOGRAFIAS_LIBRES } from '../core/prestaciones';
import { Registros } from '../core/registros';
import { BarraFormulario } from './barra-formulario';
import { Campo } from './campo';
import { Firmas, TablaAdministrativos, TablaRrhh } from './partes-formulario';

const AMBULATORIOS = ['ce', 'gu', 'cs', 'oe', 'ou'];
const INTERNADOS = ['sala', 'igu', 'iot'];

/** Resumen Mensual de Diagnóstico y Tratamiento - Servicio: Ecografía -18- */
@Component({
  selector: 'app-modulo-ecografia',
  imports: [BarraFormulario, Campo, Firmas, TablaAdministrativos, TablaRrhh],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <app-barra-formulario
      titulo="Ecografía: Resumen Mensual de Diagnóstico y Tratamiento"
      descripcion="Completá las cantidades de cada prestación directamente en la hoja. Los totales se calculan solos. Lo que escribís queda guardado en este navegador para el mes elegido."
      etiquetaImprimir="Imprimir ecografía"
      [alcances]="[a()]"
    >
      @let est = deHsi();
      @if (cantidad() > 0) {
        <p class="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
          Los números en verde salen de HSI ({{ cantidad() }} {{ cantidad() === 1 ? 'estudio' : 'estudios' }} en el mes).
          Escribí encima para corregirlos; si borrás lo escrito vuelve el de HSI.
        </p>
      }
      @if (est.sinDetalle.eco + est.sinDetalle.otras > 0) {
        <p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {{ est.sinDetalle.eco + est.sinDetalle.otras }} {{ est.sinDetalle.eco + est.sinDetalle.otras === 1 ? 'atención' : 'atenciones' }} de imágenes en HSI no {{ est.sinDetalle.eco + est.sinDetalle.otras === 1 ? 'dice' : 'dicen' }}
          qué estudio se hizo (motivo, procedimiento y prácticas vacíos). Cargalas a mano en el renglón que corresponda.
        </p>
      }
    </app-barra-formulario>

    <div class="hoja-hojas">
      <div class="hoja hoja-v eco">
        @let al = a();
        <div class="cab">
          <p class="org">MINISTERIO DE SALUD<br />PROGRAMA ESTADISTICAS DE SALUD<br />MENDOZA</p>
          <p class="titulo">RESUMEN MENSUAL DE DIAGNOSTICO Y TRATAMIENTO</p>
        </div>
        <p class="linea-datos">
          <span>ESTABLECIMIENTO:</span><span class="punteado ancho">{{ establecimiento() }}</span>
          <span>MES:</span><span class="punteado">{{ registros.mesNombre() }}</span>
          <span>AÑO:</span><span class="punteado corto">{{ registros.anio() }}</span>
        </p>
        <p class="servicio">SERVICIO: ECOGRAFIA -18-</p>

        <table class="tabla-form estudios">
          <colgroup>
            <col style="width: 13%" /><col style="width: 44%" /><col style="width: 11%" />
            <col style="width: 11%" /><col style="width: 11%" /><col style="width: 10%" />
          </colgroup>
          <tr>
            <th rowspan="2">CODIGO</th>
            <th rowspan="2">ESTUDIOS REALIZADOS</th>
            <th colspan="3">ESTUDIOS O PRESTACIONES REALIZADAS</th>
            <th rowspan="2">OTROS</th>
          </tr>
          <tr><th>CONS. EXT.</th><th>INTERNACION</th><th>TOTAL</th></tr>
          @for (e of estudios; track $index) {
            <tr>
              @if (e) {
                <td class="izq">{{ e.codigo }}</td>
                <td class="izq">{{ e.nombre }}</td>
                <td><app-campo [alcance]="al" [campo]="e.codigo + ':ce'" [auto]="est.eco.porCodigo[e.codigo] || null" [etiqueta]="e.nombre + ' consultorio externo'" /></td>
                <td><app-campo [alcance]="al" [campo]="e.codigo + ':int'" [etiqueta]="e.nombre + ' internación'" /></td>
                <td>{{ total(e.codigo) || '' }}</td>
                <td><app-campo [alcance]="al" [campo]="e.codigo + ':otros'" [etiqueta]="e.nombre + ' otros'" /></td>
              } @else {
                <td></td><td></td><td></td><td></td><td></td><td></td>
              }
            </tr>
          }
          @for (l of libres; track l; let i = $index) {
            <tr>
              <td><app-campo [alcance]="al" [campo]="l + ':cod'" tipo="texto" etiqueta="Código otro estudio" /></td>
              <td><app-campo [alcance]="al" [campo]="l + ':nombre'" tipo="texto" [auto]="est.eco.otros[i]?.[0] ?? null" etiqueta="Nombre otro estudio" /></td>
              <td><app-campo [alcance]="al" [campo]="l + ':ce'" [auto]="est.eco.otros[i]?.[1] ?? null" etiqueta="Otro estudio consultorio externo" /></td>
              <td><app-campo [alcance]="al" [campo]="l + ':int'" etiqueta="Otro estudio internación" /></td>
              <td>{{ total(l) || '' }}</td>
              <td><app-campo [alcance]="al" [campo]="l + ':otros'" etiqueta="Otro estudio otros" /></td>
            </tr>
          }
          <tr class="totales">
            <td colspan="2" class="der">TOTALES</td>
            <td>{{ suma('ce') || '' }}</td>
            <td>{{ suma('int') || '' }}</td>
            <td>{{ suma('ce') + suma('int') || '' }}</td>
            <td>{{ suma('otros') || '' }}</td>
          </tr>
        </table>

        <p class="seccion">PACIENTES ATENDIDOS (derivados por)</p>
        <table class="tabla-form pacientes">
          <tr>
            <th colspan="6">PACIENTES AMBULATORIOS</th>
            <th colspan="4">PACIENTES INTERNADOS</th>
            <th rowspan="3">TOTAL GENERAL</th>
          </tr>
          <tr>
            <th colspan="2">PROPIOS</th>
            <th rowspan="2">CENTROS DE SALUD</th>
            <th rowspan="2">OTROS ESTABL. ESTAT.</th>
            <th rowspan="2">OTROS USUAR.</th>
            <th rowspan="2">TOTAL</th>
            <th rowspan="2">SALA INT.</th>
            <th rowspan="2">GUARDIA</th>
            <th rowspan="2">OTROS</th>
            <th rowspan="2">TOTAL</th>
          </tr>
          <tr><th>CONS.EXT.</th><th>GUARDIA</th></tr>
          <tr class="valores">
            @for (k of ambulatorios; track k) {
              <td><app-campo [alcance]="al" [campo]="'pac:' + k" [auto]="k === 'ce' ? est.eco.pacientes || null : null" [etiqueta]="'Pacientes ' + k" /></td>
            }
            <td>{{ pacientes(ambulatorios) || '' }}</td>
            @for (k of internados; track k) {
              <td><app-campo [alcance]="al" [campo]="'pac:' + k" [etiqueta]="'Pacientes ' + k" /></td>
            }
            <td>{{ pacientes(internados) || '' }}</td>
            <td>{{ pacientes(ambulatorios) + pacientes(internados) || '' }}</td>
          </tr>
        </table>

        <p class="seccion">RECURSOS HUMANOS</p>
        <div class="dos">
          <app-tabla-rrhh [alcance]="al" prefijo="prof" titulo="HS. PROFESIONALES (Trab. en el mes)" />
          <app-tabla-rrhh [alcance]="al" prefijo="tec" titulo="HS. TECNICOS (Trab. en el mes)" />
        </div>

        <div class="pie">
          <app-tabla-administrativos [alcance]="al" />
          <div class="obs">
            <p>OBSERVACIONES:</p>
            <div class="renglon"><app-campo [alcance]="al" campo="obs1" tipo="texto" etiqueta="Observaciones" /></div>
            <div class="renglon"><app-campo [alcance]="al" campo="obs2" tipo="texto" etiqueta="Observaciones (continuación)" /></div>
            <p class="entregado">ENTREGADO FECHA:
              <span class="renglon corto"><app-campo [alcance]="al" campo="entregado" tipo="texto" etiqueta="Fecha de entrega" /></span>
            </p>
          </div>
        </div>

        <app-firmas [firmas]="['Vº Bº JEFE ESTADISTICA', 'Vº Bº DIRECTOR', 'Vº Bº JEFE DE SERVICIO']" />
      </div>
    </div>
  `,
  styles: `
    .eco { display: flex; flex-direction: column; gap: 1.6mm; }
    .cab { position: relative; text-align: center; }
    .org { position: absolute; left: 0; top: 0; font-size: 6.5pt; line-height: 1.15; text-align: center; }
    .titulo { padding-top: 6mm; font-size: 11pt; font-weight: 700; }
    .linea-datos { display: flex; align-items: flex-end; gap: 1.5mm; font-size: 8pt; }
    .punteado { flex: 1; min-height: 4mm; border-bottom: 0.3mm dotted #000; font-size: 9pt; padding-left: 2mm; }
    .punteado.ancho { flex: 2.4; }
    .punteado.corto { flex: 0.5; }
    .servicio { font-size: 9.5pt; font-weight: 700; }
    .estudios th { font-size: 7pt; height: 4.3mm; }
    .estudios td { height: 4.15mm; font-size: 7.3pt; }
    .estudios .der { text-align: right; padding-right: 2mm; font-weight: 700; }
    .totales td { font-weight: 700; }
    .seccion { text-align: center; font-size: 10pt; font-weight: 700; padding-top: 1mm; }
    .pacientes th { font-size: 6.8pt; height: 4.6mm; }
    .pacientes .valores td { height: 7mm; font-size: 9pt; }
    .dos { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
    .pie { display: grid; grid-template-columns: 0.95fr 1.05fr; gap: 5mm; align-items: start; padding-top: 1.5mm; }
    .obs { font-size: 8pt; font-weight: 700; display: flex; flex-direction: column; gap: 1mm; }
    .renglon { display: block; height: 4.6mm; border-bottom: 0.3mm dotted #000; font-weight: 400; font-size: 8.5pt; }
    .entregado { display: flex; align-items: flex-end; gap: 1.5mm; padding-top: 1mm; }
    .renglon.corto { flex: 1; }
  `,
})
export class ModuloEcografia {
  protected readonly registros = inject(Registros);
  private readonly estado = inject(Estado);
  private readonly formularios = inject(Formularios);

  protected readonly deHsi = computed(() => this.formularios.estudios());
  /** Estudios de HSI que entran en la hoja */
  protected readonly cantidad = computed(() => {
    const e = this.deHsi().eco;
    return Object.values(e.porCodigo).reduce((a, b) => a + b, 0) +
      e.otros.slice(0, ECOGRAFIAS_LIBRES).reduce((a, o) => a + o[1], 0);
  });

  /** Valor de la hoja: lo escrito a mano o lo que trae HSI */
  private valor(campo: string): number {
    const e = this.deHsi().eco;
    let auto: number | undefined;
    const [clave, col] = campo.split(':');
    if (col === 'ce') {
      const libre = /^libre(\d+)$/.exec(clave);
      auto = libre ? e.otros[Number(libre[1]) - 1]?.[1] : e.porCodigo[clave];
    }
    if (campo === 'pac:ce') auto = e.pacientes;
    return this.registros.numO(this.a(), campo, auto);
  }

  protected readonly estudios = ECOGRAFIAS;
  protected readonly libres = Array.from({ length: ECOGRAFIAS_LIBRES }, (_, i) => `libre${i + 1}`);
  protected readonly ambulatorios = AMBULATORIOS;
  protected readonly internados = INTERNADOS;

  protected readonly a = computed(() => this.registros.delMes('ecografia'));
  protected readonly establecimiento = computed(
    () => this.registros.get(this.registros.general(), 'establecimiento') || this.estado.establecimiento() || ''
  );

  private readonly claves = [
    ...ECOGRAFIAS.filter((e) => e !== null).map((e) => e!.codigo),
    ...Array.from({ length: ECOGRAFIAS_LIBRES }, (_, i) => `libre${i + 1}`),
  ];

  protected total(codigo: string): number {
    return this.valor(`${codigo}:ce`) + this.valor(`${codigo}:int`);
  }

  protected suma(col: string): number {
    return this.claves.reduce((s, c) => s + this.valor(`${c}:${col}`), 0);
  }

  protected pacientes(claves: string[]): number {
    return claves.reduce((s, k) => s + this.valor(`pac:${k}`), 0);
  }
}
