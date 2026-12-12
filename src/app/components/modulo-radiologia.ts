import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Estado } from '../core/estado';
import { Formularios } from '../core/formularios';
import { RADIOLOGIAS, RADIOLOGIAS_LIBRES } from '../core/prestaciones';
import { Registros } from '../core/registros';
import { BarraFormulario } from './barra-formulario';
import { Campo } from './campo';
import { Firmas, TablaAdministrativos, TablaRrhh } from './partes-formulario';

const AMBULATORIOS = ['ce', 'gu', 'cs', 'oe', 'ou'];
const INTERNADOS = ['sala', 'igu', 'qui'];
const PLACAS = Array.from({ length: 6 }, (_, i) => `placa${i + 1}`);
const PLACAS_COL = ['up', 'unp', 'np', 'nnp'];
const EQUIPOS = Array.from({ length: 6 }, (_, i) => i + 1);
const EQUIPOS_COL = ['disp', 'prog', 'ext', 'caidas'];

/** Resumen Mensual de Radiología */
@Component({
  selector: 'app-modulo-radiologia',
  imports: [BarraFormulario, Campo, Firmas, TablaAdministrativos, TablaRrhh],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <app-barra-formulario
      titulo="Radiología: Resumen Mensual de Radiología"
      descripcion="Completá estudios, pacientes, placas, rendimiento de equipos y recursos humanos en la hoja. Los totales se calculan solos y lo cargado queda guardado para el mes elegido."
      etiquetaImprimir="Imprimir radiología"
      [alcances]="[a()]"
    >
      @let est = deHsi();
      @if (cantidad() > 0) {
        <p class="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
          Los números en verde salen de HSI ({{ cantidad() }} {{ cantidad() === 1 ? 'estudio' : 'estudios' }} en el mes).
          Escribí encima para corregirlos; si borrás lo escrito vuelve el de HSI.
        </p>
      }
      @if (est.sinDetalle.rx > 0) {
        <p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {{ est.sinDetalle.rx }} {{ est.sinDetalle.rx === 1 ? 'atención' : 'atenciones' }} de radiología en HSI no {{ est.sinDetalle.rx === 1 ? 'dice' : 'dicen' }}
          qué estudio se hizo (motivo, procedimiento y prácticas vacíos). Cargalas a mano en el renglón que corresponda.
        </p>
      }
    </app-barra-formulario>

    <div class="hoja-hojas">
      <div class="hoja hoja-v rx">
        @let al = a();
        <div class="cab">
          <p class="org">MINISTERIO DE DESARROLLO SOCIAL Y SALUD<br />PROGRAMA ESTADISTICAS DE SALUD<br />MENDOZA</p>
          <p class="titulo">RESUMEN MENSUAL DE RADIOLOGIA</p>
        </div>
        <p class="linea-datos">
          <span>1- ESTABLECIMIENTO:</span><span class="punteado ancho">{{ establecimiento() }}</span>
          <span>2- MES:</span><span class="punteado">{{ registros.mesNombre() }}</span>
          <span>AÑO:</span><span class="punteado corto">{{ registros.anio() }}</span>
        </p>

        <table class="tabla-form estudios">
          <colgroup>
            <col style="width: 12%" /><col style="width: 43%" /><col style="width: 11%" />
            <col style="width: 11%" /><col style="width: 11%" /><col style="width: 12%" />
          </colgroup>
          <tr>
            <th rowspan="2"><span class="num">3-</span><br />CODIGO</th>
            <th rowspan="2"><span class="num">4-</span><br />ESTUDIOS REALIZADOS</th>
            <th colspan="3"><span class="num">5-</span> ESTUDIOS REALIZADAS</th>
            <th rowspan="2"><span class="num">6-</span> INCIDENC.<br /><span class="chico">exposición</span></th>
          </tr>
          <tr><th>CONS. EXT.</th><th>INTERNACION</th><th>TOTAL</th></tr>
          @for (e of estudios; track e.codigo) {
            <tr>
              <td class="izq">{{ e.codigo }}</td>
              <td class="izq">{{ e.nombre }}</td>
              <td><app-campo [alcance]="al" [campo]="e.codigo + ':ce'" [auto]="est.rx.porCodigo[e.codigo] || null" [etiqueta]="e.nombre + ' consultorio externo'" /></td>
              <td><app-campo [alcance]="al" [campo]="e.codigo + ':int'" [etiqueta]="e.nombre + ' internación'" /></td>
              <td>{{ total(e.codigo) || '' }}</td>
              <td><app-campo [alcance]="al" [campo]="e.codigo + ':inc'" [etiqueta]="e.nombre + ' incidencias'" /></td>
            </tr>
          }
          @for (l of libres; track l; let i = $index) {
            <tr>
              <td><app-campo [alcance]="al" [campo]="l + ':cod'" tipo="texto" etiqueta="Código otro estudio" /></td>
              <td><app-campo [alcance]="al" [campo]="l + ':nombre'" tipo="texto" [auto]="est.rx.otros[i]?.[0] ?? null" etiqueta="Nombre otro estudio" /></td>
              <td><app-campo [alcance]="al" [campo]="l + ':ce'" [auto]="est.rx.otros[i]?.[1] ?? null" etiqueta="Otro estudio consultorio externo" /></td>
              <td><app-campo [alcance]="al" [campo]="l + ':int'" etiqueta="Otro estudio internación" /></td>
              <td>{{ total(l) || '' }}</td>
              <td><app-campo [alcance]="al" [campo]="l + ':inc'" etiqueta="Otro estudio incidencias" /></td>
            </tr>
          }
          <tr class="totales">
            <td><span class="num">7-</span></td>
            <td class="centro">T O T A L</td>
            <td>{{ suma('ce') || '' }}</td>
            <td>{{ suma('int') || '' }}</td>
            <td>{{ suma('ce') + suma('int') || '' }}</td>
            <td>{{ suma('inc') || '' }}</td>
          </tr>
          <tr>
            <td class="izq"><span class="num">8-</span> 34. 01</td>
            <td class="izq">RADIOSCOPIAS</td>
            <td><app-campo [alcance]="al" campo="34.01:ce" [auto]="est.rx.porCodigo['34.01'] || null" etiqueta="Radioscopias consultorio externo" /></td>
            <td><app-campo [alcance]="al" campo="34.01:int" etiqueta="Radioscopias internación" /></td>
            <td>{{ total('34.01') || '' }}</td>
            <td><app-campo [alcance]="al" campo="34.01:inc" etiqueta="Radioscopias incidencias" /></td>
          </tr>
        </table>

        <p class="seccion"><span class="num">8-</span> PACIENTES ATENDIDOS (derivados por)</p>
        <table class="tabla-form pacientes">
          <tr>
            <th colspan="6">A- AMBULATORIOS</th>
            <th colspan="4">B- INTERNADOS</th>
            <th rowspan="3">TOTAL GENERAL</th>
          </tr>
          <tr>
            <th colspan="2">PROPIOS</th>
            <th rowspan="2">Centro de Salud</th>
            <th rowspan="2">Otro Estab. Asist. Públ.</th>
            <th rowspan="2">Otros Usuarios</th>
            <th rowspan="2">TOTAL</th>
            <th rowspan="2">Sala Internac.</th>
            <th rowspan="2">Guardia</th>
            <th rowspan="2">Quirófano</th>
            <th rowspan="2">TOTAL</th>
          </tr>
          <tr><th>Cons.Ext.</th><th>Guardia</th></tr>
          <tr class="valores">
            @for (k of ambulatorios; track k) {
              <td><app-campo [alcance]="al" [campo]="'pac:' + k" [auto]="k === 'ce' ? est.rx.pacientes || null : null" [etiqueta]="'Pacientes ' + k" /></td>
            }
            <td>{{ pacientes(ambulatorios) || '' }}</td>
            @for (k of internados; track k) {
              <td><app-campo [alcance]="al" [campo]="'pac:' + k" [etiqueta]="'Pacientes ' + k" /></td>
            }
            <td>{{ pacientes(internados) || '' }}</td>
            <td>{{ pacientes(ambulatorios) + pacientes(internados) || '' }}</td>
          </tr>
        </table>

        <div class="dos">
          <div>
            <p class="seccion"><span class="num">10-</span> CONSUMO DE PLACAS (en el mes)</p>
            <table class="tabla-form chica">
              <colgroup>
                <col style="width: 24%" /><col style="width: 15%" /><col style="width: 15%" />
                <col style="width: 15%" /><col style="width: 15%" /><col style="width: 16%" />
              </colgroup>
              <tr>
                <th rowspan="2">MEDIDAS</th>
                <th colspan="2">UTILES</th>
                <th colspan="2">NULAS</th>
                <th rowspan="2">TOTAL</th>
              </tr>
              <tr><th>PROVIST.</th><th>NO PROVIST.</th><th>PROVIST.</th><th>NO PROVIST.</th></tr>
              @for (p of placas; track p) {
                <tr>
                  <td><app-campo [alcance]="al" [campo]="p + ':medida'" tipo="texto" etiqueta="Medida de placa" /></td>
                  @for (c of placasCol; track c) {
                    <td><app-campo [alcance]="al" [campo]="p + ':' + c" [etiqueta]="'Placas ' + c" /></td>
                  }
                  <td>{{ totalPlaca(p) || '' }}</td>
                </tr>
              }
              <tr class="totales">
                <td>TOTAL</td>
                @for (c of placasCol; track c) {
                  <td>{{ sumaPlacas(c) || '' }}</td>
                }
                <td>{{ totalPlacas() || '' }}</td>
              </tr>
            </table>
          </div>
          <div>
            <p class="seccion"><span class="num">11-</span> RENDIMIENTO (por equipo de Rx en el mes)</p>
            <table class="tabla-form chica">
              <colgroup>
                <col style="width: 10%" /><col style="width: 22%" /><col style="width: 17%" />
                <col style="width: 17%" /><col style="width: 17%" /><col style="width: 17%" />
              </colgroup>
              <tr>
                <th colspan="2">EQUIPOS</th>
                <th colspan="3">HORAS RADIOLOGICAS</th>
                <th rowspan="3">CAIDAS</th>
              </tr>
              <tr>
                <th rowspan="2">Nº</th>
                <th rowspan="2">UBIC.</th>
                <th rowspan="2">DISPON.</th>
                <th colspan="2">UTILIZADAS</th>
              </tr>
              <tr><th>PROGRAM.</th><th>EXTRAS</th></tr>
              @for (n of equipos; track n) {
                <tr>
                  <td>{{ n }}</td>
                  <td><app-campo [alcance]="al" [campo]="'eq' + n + ':ubic'" tipo="texto" etiqueta="Ubicación del equipo" /></td>
                  @for (c of equiposCol; track c) {
                    <td><app-campo [alcance]="al" [campo]="'eq' + n + ':' + c" [etiqueta]="'Equipo ' + n + ' ' + c" /></td>
                  }
                </tr>
              }
              <tr class="totales">
                <td colspan="2">TOTAL</td>
                @for (c of equiposCol; track c) {
                  <td>{{ sumaEquipos(c) || '' }}</td>
                }
              </tr>
            </table>
          </div>
        </div>

        <p class="seccion"><span class="num">12-</span> RECURSOS HUMANOS</p>
        <div class="dos">
          <app-tabla-rrhh [alcance]="al" prefijo="prof" titulo="HS. PROFESIONALES (Trab. en el mes)" />
          <app-tabla-rrhh [alcance]="al" prefijo="tec" titulo="HS. TECNICOS (Trab. en el mes)" />
        </div>

        <div class="pie">
          <div class="obs">
            <p><span class="num">13-</span> OBSERVACIONES:</p>
            <div class="renglon"><app-campo [alcance]="al" campo="obs1" tipo="texto" etiqueta="Observaciones" /></div>
            <div class="renglon"><app-campo [alcance]="al" campo="obs2" tipo="texto" etiqueta="Observaciones (continuación)" /></div>
            <p class="entregado"><span class="num">14-</span> ENTREGADO FECHA:
              <span class="renglon corto"><app-campo [alcance]="al" campo="entregado" tipo="texto" etiqueta="Fecha de entrega" /></span>
            </p>
          </div>
          <app-tabla-administrativos [alcance]="al" />
        </div>

        <app-firmas [firmas]="['Vº Bº JEFE ESTADISTICA', 'Vº Bº DIRECTOR', 'Vº Bº JEFE DE RADIOLOGIA']" />
      </div>
    </div>
  `,
  styles: `
    .rx { display: flex; flex-direction: column; gap: 1.6mm; }
    .cab { position: relative; text-align: center; }
    .org { position: absolute; left: 0; top: 0; font-size: 6.5pt; line-height: 1.15; text-align: center; }
    .titulo { padding-top: 7mm; font-size: 12pt; font-weight: 700; }
    .linea-datos { display: flex; align-items: flex-end; gap: 1.5mm; font-size: 8pt; }
    .punteado { flex: 1; min-height: 4mm; border-bottom: 0.3mm dotted #000; font-size: 9pt; padding-left: 2mm; }
    .punteado.ancho { flex: 2.4; }
    .punteado.corto { flex: 0.5; }
    .num { font-size: 6.5pt; }
    .chico { font-size: 6pt; }
    .estudios th { font-size: 7.5pt; height: 5mm; }
    .estudios td { height: 5.3mm; font-size: 8pt; }
    .centro { text-align: center !important; font-weight: 700; letter-spacing: 1mm; }
    .totales td { font-weight: 700; }
    .seccion { text-align: center; font-size: 9.5pt; font-weight: 700; padding-top: 1mm; }
    .pacientes th { font-size: 6.8pt; height: 4.6mm; }
    .pacientes .valores td { height: 7mm; font-size: 9pt; }
    .dos { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; }
    .chica th { font-size: 6.5pt; height: 4.2mm; }
    .chica td { height: 4.6mm; font-size: 8pt; }
    .pie { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 5mm; align-items: start; padding-top: 1.5mm; }
    .obs { font-size: 8pt; font-weight: 700; display: flex; flex-direction: column; gap: 1mm; }
    .renglon { display: block; height: 4.6mm; border-bottom: 0.3mm dotted #000; font-weight: 400; font-size: 8.5pt; }
    .entregado { display: flex; align-items: flex-end; gap: 1.5mm; padding-top: 1mm; }
    .renglon.corto { flex: 1; }
  `,
})
export class ModuloRadiologia {
  protected readonly registros = inject(Registros);
  private readonly estado = inject(Estado);

  protected readonly estudios = RADIOLOGIAS;
  protected readonly libres = Array.from({ length: RADIOLOGIAS_LIBRES }, (_, i) => `libre${i + 1}`);
  protected readonly ambulatorios = AMBULATORIOS;
  protected readonly internados = INTERNADOS;
  protected readonly placas = PLACAS;
  protected readonly placasCol = PLACAS_COL;
  protected readonly equipos = EQUIPOS;
  protected readonly equiposCol = EQUIPOS_COL;

  protected readonly a = computed(() => this.registros.delMes('radiologia'));
  protected readonly establecimiento = computed(
    () => this.registros.get(this.registros.general(), 'establecimiento') || this.estado.establecimiento() || ''
  );

  /** Estudios que suman en '7- TOTAL' (las radioscopias van aparte) */
  private readonly claves = [...RADIOLOGIAS.map((e) => e.codigo), ...this.libres];

  private readonly formularios = inject(Formularios);
  protected readonly deHsi = computed(() => this.formularios.estudios());
  /** Estudios de HSI que entran en la hoja */
  protected readonly cantidad = computed(() => {
    const e = this.deHsi().rx;
    return Object.values(e.porCodigo).reduce((a, b) => a + b, 0) +
      e.otros.slice(0, RADIOLOGIAS_LIBRES).reduce((a, o) => a + o[1], 0);
  });

  /** Lo escrito a mano o, si no, lo que trae HSI (estudios en consultorio externo y pacientes) */
  private n(campo: string): number {
    const e = this.deHsi().rx;
    let auto: number | undefined;
    const [clave, col] = campo.split(':');
    if (col === 'ce') {
      const libre = /^libre(\d+)$/.exec(clave);
      auto = libre ? e.otros[Number(libre[1]) - 1]?.[1] : e.porCodigo[clave];
    }
    if (campo === 'pac:ce') auto = e.pacientes;
    return this.registros.numO(this.a(), campo, auto);
  }

  protected total(codigo: string): number {
    return this.n(`${codigo}:ce`) + this.n(`${codigo}:int`);
  }

  protected suma(col: string): number {
    return this.claves.reduce((s, c) => s + this.n(`${c}:${col}`), 0);
  }

  protected pacientes(claves: string[]): number {
    return claves.reduce((s, k) => s + this.n(`pac:${k}`), 0);
  }

  protected totalPlaca(p: string): number {
    return PLACAS_COL.reduce((s, c) => s + this.n(`${p}:${c}`), 0);
  }

  protected sumaPlacas(c: string): number {
    return PLACAS.reduce((s, p) => s + this.n(`${p}:${c}`), 0);
  }

  protected totalPlacas(): number {
    return PLACAS.reduce((s, p) => s + this.totalPlaca(p), 0);
  }

  protected sumaEquipos(c: string): number {
    return EQUIPOS.reduce((s, n) => s + this.n(`eq${n}:${c}`), 0);
  }
}
