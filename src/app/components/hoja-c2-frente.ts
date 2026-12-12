import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  CAMPOS_FRENTE,
  COLUMNAS_FRENTE,
  type CampoFrente,
  type CasoFrenteCorregido,
  type DatosC2,
  type SemanaEpi,
} from '../core/c2';
import { formatearFecha } from '../core/calculos';
import { Estado } from '../core/estado';

export const FILAS_POR_HOJA = 20;

/** Frente del formulario C-2 de Mendoza, igual al impreso. Una hoja A4 horizontal. */
@Component({
  selector: 'app-hoja-c2-frente',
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
    .cabecera {
      display: grid;
      grid-template-columns: 78mm 1fr;
      gap: 2mm;
      height: 31mm;
      box-sizing: border-box;
      padding: 2.5mm 4mm 2mm;
      border: 0.4mm solid #333;
      border-radius: 5mm;
      background: #d4d4d4;
    }
    .depto {
      font-size: 14.5pt;
      font-weight: 700;
      line-height: 1;
      white-space: nowrap;
    }
    .direccion {
      margin-top: 2.5mm;
      font-size: 7.5pt;
      font-weight: 700;
      line-height: 1.2;
    }
    .direccion span {
      display: inline-block;
      width: 13mm;
    }
    .derecha {
      display: flex;
      flex-direction: column;
    }
    .arriba {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
    }
    .titulo {
      margin-top: 5mm;
      font-size: 10.5pt;
      font-weight: 700;
    }
    .ministerio {
      display: flex;
      align-items: center;
      gap: 2mm;
      font-family: Arial, Helvetica, sans-serif;
    }
    .ministerio b {
      font-size: 12pt;
    }
    .ministerio small {
      font-size: 6.5pt;
      line-height: 1.1;
    }
    .campos {
      margin-top: auto;
      display: grid;
      grid-template-columns: 50mm 29mm 1fr;
      column-gap: 2mm;
      row-gap: 1.5mm;
      font-size: 7.5pt;
      font-weight: 700;
    }
    .campo {
      display: flex;
      align-items: baseline;
      gap: 1mm;
      white-space: nowrap;
    }
    .linea {
      flex: 1;
      min-width: 6mm;
      border-bottom: 0.25mm solid #000;
      font-family: Arial, Helvetica, sans-serif;
      font-weight: 400;
      font-size: 8pt;
      text-align: center;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .doble {
      display: flex;
      gap: 3mm;
    }
    table {
      width: 100%;
      margin-top: 2mm;
      border-collapse: collapse;
      table-layout: fixed;
      border: 0.4mm solid #000;
    }
    th {
      height: 11mm;
      padding: 0 0.8mm;
      border: 0.3mm solid #000;
      font-size: 7.5pt;
      font-weight: 700;
      line-height: 1.1;
      text-align: center;
    }
    td {
      height: 7.15mm;
      padding: 0 0.8mm;
      border: 0.3mm solid #000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 7pt;
      line-height: 1.05;
      overflow: hidden;
    }
    .c {
      text-align: center;
    }
  `,
  template: `
    <div class="cabecera">
      <div>
        <div class="depto">Departamento de Epidemiología</div>
        <div class="direccion">
          Avenida España 1425 - Primer Piso<br />
          Ciudad - Mendoza<br />
          <span>Teléfono:</span> (0261) 4132442 / 2451<br />
          <span>Fax:</span> (0261) 4250486<br />
          E-mail: epidemiologia&#64;mendoza.gov.ar
        </div>
      </div>
      <div class="derecha">
        <div class="arriba">
          <div class="titulo">INFORME EPIDEMIOLÓGICO SEMANAL C-2 (Ley Nacional 15.465)</div>
          <div class="ministerio">
            <b>MENDOZA</b>
            <small>Ministerio de Salud,<br />Desarrollo Social<br />y Deportes</small>
          </div>
        </div>
        <div class="campos">
          <div class="campo">Semana Epidemiológica N° <span class="linea">{{ semana().numero }}</span></div>
          <div class="campo">Hoja {{ hoja() }} de <span class="linea">{{ total() }}</span></div>
          <div class="campo">Establecimiento <span class="linea">{{ datos().establecimiento }}</span></div>
          <div class="campo">Desde el Domingo <span class="linea">{{ desde() }}</span></div>
          <div class="campo">al Sábado <span class="linea">{{ hasta() }}</span></div>
          <div class="doble">
            <div class="campo" style="flex: 1">Localidad <span class="linea">{{ datos().localidad }}</span></div>
            <div class="campo" style="flex: 1">Departamento <span class="linea">{{ datos().departamento }}</span></div>
          </div>
        </div>
      </div>
    </div>

    <table>
      <colgroup>
        @for (w of anchos; track $index) {
          <col [style.width.%]="w" />
        }
      </colgroup>
      <thead>
        <tr>
          @for (col of columnas; track col) {
            <th scope="col">{{ col }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (c of casos(); track c.id) {
          <tr>
            @for (k of campos; track k) {
              <td [title]="k === 'evento' ? 'En HSI: ' + c.diagnostico : ''">
                <input
                  class="campo-form"
                  [class.campo-texto]="!centradas.includes(k)"
                  [class.campo-auto]="!corregido(c.id, k)"
                  [value]="c[k] ?? ''"
                  [attr.aria-label]="k + ' de ' + c.paciente"
                  (input)="corregir(c.id, k, $any($event.target).value)"
                />
              </td>
            }
          </tr>
        }
        @for (v of vacias(); track $index) {
          <tr>
            @for (col of columnas; track col) {
              <td></td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class HojaC2Frente {
  readonly semana = input.required<SemanaEpi>();
  readonly datos = input.required<DatosC2>();
  readonly casos = input.required<CasoFrenteCorregido[]>();
  readonly hoja = input(1);
  readonly total = input(1);

  private readonly estado = inject(Estado);

  protected readonly columnas = COLUMNAS_FRENTE;
  protected readonly campos = CAMPOS_FRENTE;
  protected readonly centradas: CampoFrente[] = ['fecha', 'dni', 'sexo', 'edad'];

  /** Lo corregido a mano se ve en negro; lo que vino de HSI, en verde */
  protected corregido(id: string, k: CampoFrente): boolean {
    return this.estado.correccionesFrente()[id]?.[k] !== undefined;
  }

  /** Solo en memoria: el frente tiene datos de pacientes y no se guarda. Borrar vuelve a lo de HSI. */
  protected corregir(id: string, k: CampoFrente, valor: string): void {
    this.estado.correccionesFrente.update((c) => {
      const caso = { ...(c[id] ?? {}) };
      if (valor === '') delete caso[k];
      else caso[k] = valor;
      return { ...c, [id]: caso };
    });
  }
  /** Proporciones de las columnas del formulario impreso */
  protected readonly anchos = [7.5, 8.1, 20.2, 3.5, 3.5, 18.3, 7.3, 7.3, 15.4, 8.9];

  protected readonly desde = computed(() => formatearFecha(this.semana().desde));
  protected readonly hasta = computed(() => formatearFecha(this.semana().hasta));
  protected readonly vacias = computed(() =>
    Array.from({ length: Math.max(0, FILAS_POR_HOJA - this.casos().length) })
  );
}
