import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ENO_INMEDIATA, ENO_SEMANAL, GRUPOS_C2, campoDorso, type SeccionDorso } from '../core/c2';
import { Campo } from './campo';

/** Dorso del formulario C-2 de Mendoza, igual al impreso. Una hoja A4 horizontal. */
@Component({
  selector: 'app-hoja-c2-dorso',
  imports: [Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'c2-hoja block' },
  styles: `
    :host {
      width: 281mm;
      height: 193mm;
      box-sizing: border-box;
      padding: 1mm;
      background: #fff;
      color: #000;
      font-family: 'Times New Roman', Times, serif;
    }
    .cuerpo {
      display: grid;
      grid-template-columns: 109mm 1fr;
      gap: 3mm;
      height: 178mm;
    }
    .rotulo {
      border: 0.4mm solid #333;
      border-radius: 2.5mm;
      background: #d4d4d4;
      font-family: Arial, Helvetica, sans-serif;
      font-weight: 700;
      text-align: center;
      color: #222;
    }
    .rotulo.grande {
      padding: 1mm;
      font-size: 10.5pt;
      line-height: 1.1;
    }
    .rotulo small {
      display: block;
      font-size: 8pt;
      font-weight: 400;
    }
    .panel {
      margin-top: 1.5mm;
      padding: 0.8mm 1.2mm 1.2mm;
      border: 0.4mm solid #555;
      border-radius: 2.5mm;
      background: #d4d4d4;
    }
    .panel h4 {
      margin: 0 0 0.8mm;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 9pt;
      font-weight: 700;
      text-align: center;
      color: #222;
    }
    .listas {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1mm;
    }
    .lista {
      padding: 1mm 1.5mm;
      border-radius: 2mm;
      background: #fff;
      font-size: 6.2pt;
      line-height: 1.2;
    }
    .lista b {
      display: block;
      margin-top: 0.9mm;
    }
    .lista b:first-child {
      margin-top: 0;
    }
    .lista span {
      display: block;
    }
    .tabla {
      padding: 1.2mm;
      margin-top: 1.5mm;
      border: 0.4mm solid #555;
      border-radius: 2.5mm;
      background: #d4d4d4;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    th,
    td {
      border: 0.3mm solid #000;
      background: #fff;
      text-align: center;
      font-size: 7.5pt;
    }
    thead th {
      height: 6.5mm;
      font-size: 8pt;
    }
    thead th:first-child {
      font-size: 11pt;
    }
    tbody th {
      height: 6.6mm;
      padding: 0 1mm;
      font-size: 7.5pt;
      font-weight: 400;
      text-align: left;
      line-height: 1.05;
    }
    td {
      font-family: Arial, Helvetica, sans-serif;
    }
    .banda th {
      height: 5.2mm;
      border-left: 0;
      border-right: 0;
      background: #d4d4d4;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      font-weight: 700;
      text-align: center;
      color: #222;
    }
    .pie {
      display: grid;
      grid-template-columns: 1fr 1fr;
      align-items: end;
      margin-top: 1mm;
      font-size: 8pt;
    }
    .firma {
      width: 65%;
      margin: 0 auto;
      padding-top: 0.5mm;
      border-top: 0.25mm dotted #000;
      text-align: center;
    }
  `,
  template: `
    <div class="cuerpo">
      <div>
        <div class="rotulo grande">
          Eventos de Notificación Obligatoria (ENO)
          <small>Resolución 1715/07 y modificaciones</small>
        </div>
        <div class="panel">
          <h4>Individual inmediata ante caso sospechoso</h4>
          <div class="listas">
            @for (columna of inmediata; track $index) {
              <div class="lista">
                @for (g of columna; track $index) {
                  @if (g.titulo) {
                    <b>{{ g.titulo }}</b>
                  }
                  @for (e of g.eventos; track e) {
                    <span>{{ e }}</span>
                  }
                }
              </div>
            }
          </div>
        </div>
        <div class="panel">
          <h4>Individual semanal ante caso sospechoso</h4>
          <div class="listas">
            @for (columna of semanal; track $index) {
              <div class="lista">
                @for (g of columna; track $index) {
                  @if (g.titulo) {
                    <b>{{ g.titulo }}</b>
                  }
                  @for (e of g.eventos; track e) {
                    <span>{{ e }}</span>
                  }
                }
              </div>
            }
          </div>
        </div>
      </div>

      <div>
        <div class="rotulo grande" style="font-size: 12pt; padding: 2mm">Notificación Semanal por grupo de edad</div>
        <div class="tabla">
          <table>
            <colgroup>
              <col style="width: 28%" />
              @for (g of columnas; track g) {
                <col />
              }
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Patologías</th>
                @for (g of columnas; track g) {
                  <th scope="col">{{ g }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (sec of dorso(); track sec.seccion; let si = $index) {
                <tr class="banda">
                  <th [attr.colspan]="columnas.length + 1" scope="colgroup">{{ sec.seccion }}</th>
                </tr>
                @for (f of sec.filas; track f.nombre; let fi = $index) {
                  @let calc = calculado()?.[si]?.filas?.[fi];
                  <tr>
                    <th scope="row">{{ f.nombre }}</th>
                    <td><b>{{ f.total || '' }}</b></td>
                    @for (v of f.porGrupo; track $index) {
                      <td>
                        @if (alcance(); as al) {
                          <app-campo
                            [alcance]="al"
                            [campo]="campo(f.nombre, $index)"
                            [auto]="calc?.porGrupo?.[$index] || null"
                            [etiqueta]="f.nombre + ' ' + grupos[$index]"
                          />
                        } @else {
                          {{ v || '' }}
                        }
                      </td>
                    }
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="pie">
      <div>
        Notificar al dorso con datos completos<br /><br />
        * Eventos que requieren ficha especial
      </div>
      <div class="firma">Firma del Responsable</div>
    </div>
  `,
})
export class HojaC2Dorso {
  /** Dorso con las correcciones a mano ya aplicadas */
  readonly dorso = input.required<SeccionDorso[]>();
  /** Dorso calculado desde HSI (se muestra en verde mientras no se escriba otro número) */
  readonly calculado = input<SeccionDorso[] | null>(null);
  /** Dónde se guardan las correcciones. Sin alcance, la hoja no se puede editar. */
  readonly alcance = input<string | null>(null);

  protected readonly grupos = GRUPOS_C2;
  protected readonly campo = campoDorso;

  protected readonly inmediata = ENO_INMEDIATA;
  protected readonly semanal = ENO_SEMANAL;
  protected readonly columnas = ['Total', ...GRUPOS_C2];
}
