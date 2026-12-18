import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Confirmacion } from '../core/confirmacion';
import { Estado } from '../core/estado';
import { Formularios } from '../core/formularios';
import { Registros } from '../core/registros';
import { BarraFormulario } from './barra-formulario';
import { Campo } from './campo';

const PERSONAS_POR_HOJA = 7;
const DIAS = Array.from({ length: 31 }, (_, i) => i + 1);
const ACTIVIDADES = [
  { id: 'asis', etiqueta: 'Asistenciales' },
  { id: 'inv', etiqueta: 'Invest. Y Docen.' },
  { id: 'otr', etiqueta: 'Otras' },
];
const TIPOS = [
  { id: 'prof', etiqueta: 'PROFESIONALES' },
  { id: 'aux', etiqueta: 'AUXILIARES TÉCNICOS' },
  { id: 'adm', etiqueta: 'ADMINISTRATIVOS' },
  { id: 'sg', etiqueta: 'SERVICIOS GENERALES' },
];

const nuevoId = () => Math.random().toString(36).slice(2, 8);

/** Resumen Diario Mensual Recursos Humanos: distribución horaria según actividad */
@Component({
  selector: 'app-modulo-rrhh',
  imports: [BarraFormulario, Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <app-barra-formulario
      titulo="Resumen Diario Mensual de Recursos Humanos"
      descripcion="Una planilla por especialidad, con las mismas divisiones del Resumen estadístico mensual (servicio, código y turno de InfoSalud). Odontología, enfermería, laboratorio y lo que no va en el Resumen tienen su propia planilla. Las horas asistenciales salen del Volcado de cada profesional (en verde); escribí encima para corregirlas. Se imprimen 7 personas por hoja."
      etiquetaImprimir="Imprimir RRHH"
      [alcances]="[a()]"
    >
      <div class="flex flex-wrap items-end gap-3 text-sm">
        <label class="flex flex-col gap-1">
          <span class="font-medium text-slate-700">Planilla (especialidad)</span>
          <select
            [value]="planilla()"
            (change)="planillaElegida.set($any($event.target).value)"
            class="rounded-md border border-slate-300 bg-white px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            @for (p of planillasOrdenadas(); track p) {
              <option [value]="p" [selected]="p === planilla()">{{ nombrePlanilla(p) }}</option>
            }
          </select>
        </label>
        <button type="button" (click)="agregarPlanilla()" [class]="boton">Nueva planilla</button>
        @if (planillas().length > 1 || personas().length > 0) {
          <button type="button" (click)="quitarPlanilla()" [class]="botonQuitar">Quitar planilla</button>
        }
        <button type="button" (click)="agregarPersona()" [class]="botonPrincipal">Agregar persona</button>
        @if (formularios.reportesDelMes().length > 0) {
          <button
            type="button"
            (click)="traerDeHsi()"
            [class]="boton"
            title="Arma una planilla por cada división del Resumen mensual (y Odontología, Enfermería... aparte) con los profesionales que atendieron en el mes. No borra nada de lo cargado."
          >
            Traer profesionales de HSI
          </button>
        }
      </div>
      @if (traidos() !== null) {
        <p class="text-sm text-slate-600" role="status">
          {{ traidos() === 0 ? 'Ya estaban todos los profesionales del mes.' : 'Se agregaron ' + traidos() + ' profesionales. Revisá cada planilla y cargá las horas.' }}
        </p>
      }
      @if (division(); as d) {
        @if (d.enResumen) {
          <p
            class="rounded-lg border p-3 text-sm"
            [class]="difiere() ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-teal-200 bg-teal-50 text-teal-900'"
          >
            Esta planilla es la fila {{ d.codigo ? d.codigo + ' ' : '' }}{{ d.nombre }} del Resumen mensual.
            Horas asistenciales: {{ fmt(totalGeneralAct('asis')) }} acá y {{ fmt(horasResumen()) }} en el Resumen.
            @if (difiere()) {
              No coinciden: revisá las horas corregidas a mano acá o en el Volcado de cada profesional.
            }
          </p>
        } @else {
          <p class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            {{ d.nombre }} no va en el Resumen mensual (no es consultorio externo de InfoSalud), pero sus horas se
            informan en Recursos humanos.
          </p>
        }
      }
      @if (personas().length > 0) {
        <ul class="flex flex-wrap gap-2 text-sm">
          @for (p of personas(); track p) {
            <li class="flex items-center gap-1 rounded-full bg-slate-100 py-1 pr-1 pl-3 text-slate-700">
              {{ registros.get(a(), p + ':nombre') || 'Sin nombre' }}
              <button
                type="button"
                (click)="quitarPersona(p)"
                [attr.aria-label]="'Quitar a ' + (registros.get(a(), p + ':nombre') || 'esta persona')"
                class="rounded-full px-2 text-slate-500 hover:bg-red-100 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                ×
              </button>
            </li>
          }
        </ul>
      } @else {
        <p class="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
          Todavía no hay personas en esta planilla. Tocá "Agregar persona".
        </p>
      }
    </app-barra-formulario>

    <div class="hoja-hojas">
      @for (grupo of hojas(); track $index; let ultima = $last; let h = $index) {
        <div class="hoja hoja-h rrhh">
          @let al = a();
          <div class="cab">
            <p class="org">PROGRAMA DE ESTADÍSTICAS DE SALUD<br /><u>MENDOZA</u></p>
            <div class="centro">
              <p class="titulo">RESUMEN DIARIO MENSUAL RECURSOS HUMANOS</p>
              <p class="sub">Distribución Horaria Según Actividad (Asistentes - investigación - Docencia - Otras)</p>
              <p class="linea-datos">
                <span>Establecimiento:</span><span class="punteado ancho">{{ establecimiento() }}</span>
                <span>Servicio:</span>
                <span class="punteado ancho">
                  @if (h === 0) {
                    <app-campo [alcance]="al" campo="servicio" tipo="texto" etiqueta="Servicio" />
                  } @else {
                    {{ registros.get(al, 'servicio') }}
                  }
                </span>
                <span>Mes:</span><span class="punteado">{{ registros.mesNombre() }}</span>
                <span>Año:</span><span class="punteado corto">{{ registros.anio() }}</span>
              </p>
            </div>
            <p class="hoja-n">Hoja {{ h + 1 }} de {{ hojas().length }}</p>
          </div>

          <div class="tipos">
            @for (t of tipos; track t.id) {
              <span class="tipo">
                {{ t.etiqueta }}
                <span
                  class="caja"
                  role="checkbox"
                  tabindex="0"
                  [attr.aria-checked]="marcado(t.id)"
                  [attr.aria-label]="t.etiqueta"
                  (click)="alternar(t.id)"
                  (keydown.space)="alternar(t.id); $event.preventDefault()"
                  >{{ marcado(t.id) ? 'X' : '' }}</span
                >
              </span>
            }
            <span class="tipo">ESTADO</span>
            <span class="tipo">
              RENTADO
              <span class="caja" role="checkbox" tabindex="0" [attr.aria-checked]="marcado('rent')" aria-label="Rentado"
                (click)="alternar('rent')" (keydown.space)="alternar('rent'); $event.preventDefault()"
                >{{ marcado('rent') ? 'X' : '' }}</span>
            </span>
            <span class="tipo">
              NO RENTADO
              <span class="caja" role="checkbox" tabindex="0" [attr.aria-checked]="marcado('norent')" aria-label="No rentado"
                (click)="alternar('norent')" (keydown.space)="alternar('norent'); $event.preventDefault()"
                >{{ marcado('norent') ? 'X' : '' }}</span>
            </span>
          </div>

          <table class="tabla-form grilla">
            <colgroup>
              <col style="width: 8%" /><col style="width: 10%" /><col style="width: 6.4%" />
              @for (d of dias; track d) {
                <col style="width: 1.93%" />
              }
              <col style="width: 4.4%" /><col style="width: 4.4%" /><col style="width: 4.4%" /><col style="width: 4.6%" />
            </colgroup>
            <tr>
              <th rowspan="2">Profesión - Jurisdicción</th>
              <th rowspan="2">Apellido y Nombre</th>
              <th rowspan="2" class="chico">DIAS / ACTIVIDAD</th>
              @for (d of dias; track d) {
                <th rowspan="2">{{ d }}</th>
              }
              <th colspan="4">TOTALES</th>
            </tr>
            <tr>
              <th class="chico">Asist.</th><th class="chico">Invest. Docen.</th><th class="chico">Otras</th><th class="chico">Gral.</th>
            </tr>
            @for (p of grupo; track $index) {
              @for (act of actividades; track act.id; let i = $index) {
                <tr>
                  @if (i === 0) {
                    <td rowspan="4" class="persona">
                      @if (p) {
                        <app-campo [alcance]="al" [campo]="p + ':prof'" tipo="texto" etiqueta="Profesión" />
                      }
                    </td>
                    <td rowspan="4" class="persona">
                      @if (p) {
                        <app-campo [alcance]="al" [campo]="p + ':nombre'" tipo="texto" etiqueta="Apellido y nombre" />
                      }
                    </td>
                  }
                  <td class="izq act">{{ act.etiqueta }}</td>
                  @for (d of dias; track d) {
                    <td>
                      @if (p) {
                        <app-campo [alcance]="al" [campo]="p + ':' + act.id + ':' + d" [auto]="auto(p, act.id, d)" [etiqueta]="act.etiqueta + ' día ' + d" />
                      }
                    </td>
                  }
                  @for (col of actividades; track col.id) {
                    <td [class.gris]="col.id !== act.id">{{ col.id === act.id && p ? totalAct(p, act.id) || '' : '' }}</td>
                  }
                  <td class="gris"></td>
                </tr>
              }
              <tr class="total-persona">
                <td class="izq act">Total</td>
                @for (d of dias; track d) {
                  <td>{{ p ? totalDia(p, d) || '' : '' }}</td>
                }
                <td class="gris"></td><td class="gris"></td><td class="gris"></td>
                <td>{{ p ? totalPersona(p) || '' : '' }}</td>
              </tr>
            }
            @if (ultima) {
              <tr class="total-general">
                <td colspan="3" class="izq">TOTAL GENERAL</td>
                @for (d of dias; track d) {
                  <td>{{ totalGeneralDia(d) || '' }}</td>
                }
                @for (col of actividades; track col.id) {
                  <td>{{ totalGeneralAct(col.id) || '' }}</td>
                }
                <td>{{ totalGeneral() || '' }}</td>
              </tr>
            }
          </table>
          <div class="firma"><span class="linea"></span><span>Firma y sello</span></div>
        </div>
      }
    </div>
  `,
  styles: `
    .rrhh { display: flex; flex-direction: column; gap: 1.5mm; }
    .cab { display: grid; grid-template-columns: 46mm 1fr 30mm; align-items: start; }
    .org { font-size: 7pt; text-align: center; line-height: 1.3; }
    .centro { text-align: center; }
    .titulo { font-size: 11pt; font-weight: 700; }
    .sub { font-size: 8pt; }
    .hoja-n { text-align: right; font-size: 7.5pt; }
    .linea-datos { display: flex; align-items: flex-end; gap: 1.5mm; font-size: 8pt; padding-top: 1.5mm; text-align: left; }
    .punteado { flex: 1; height: 4.2mm; border-bottom: 0.3mm dotted #000; font-size: 8.5pt; padding-left: 1mm; }
    .punteado.ancho { flex: 2; }
    .punteado.corto { flex: 0.5; }
    .tipos { display: flex; flex-wrap: wrap; gap: 6mm; font-size: 7.5pt; padding: 1mm 0 0.5mm; align-items: center; }
    .tipo { display: inline-flex; align-items: center; gap: 1.5mm; }
    .caja { display: inline-flex; align-items: center; justify-content: center; width: 4.5mm; height: 4.5mm; border: 0.3mm solid #000; font-weight: 700; cursor: pointer; }
    .grilla th { font-size: 6.5pt; height: 4.2mm; }
    .grilla th.chico { font-size: 5.6pt; }
    .grilla td { height: 4.6mm; font-size: 7pt; }
    .persona { font-size: 7pt; vertical-align: middle; }
    .persona .campo-form { height: 18mm; white-space: normal; }
    .act { font-size: 6.2pt !important; }
    .total-persona td { border-bottom: 0.5mm solid #000; font-weight: 700; }
    .total-general td { font-weight: 700; height: 5mm; }
    .firma { margin-top: auto; align-self: flex-end; width: 70mm; display: flex; flex-direction: column; align-items: center; gap: 1mm; font-size: 7.5pt; }
    .linea { width: 100%; border-bottom: 0.3mm dotted #000; }
  `,
})
export class ModuloRrhh {
  protected readonly registros = inject(Registros);
  private readonly estado = inject(Estado);
  private readonly confirmacion = inject(Confirmacion);
  protected readonly formularios = inject(Formularios);
  protected readonly traidos = signal<number | null>(null);

  /**
   * Una planilla por cada división del Resumen mensual (y Odontología, Enfermería, Laboratorio...
   * aparte) con los profesionales de HSI del mes. Solo agrega lo que falta: no borra nada.
   */
  protected traerDeHsi(): void {
    const norm = (x: string) => x.trim().toLowerCase();
    let planillas = this.planillas();
    let agregados = 0;
    let primera = '';
    for (const { division, volcados } of this.formularios.divisionesRrhh()) {
      const servicio = division.codigo ? `${division.codigo} ${division.nombre}` : division.nombre;
      let id = planillas.find((p) => {
        const al = this.registros.delMes(`rrhh:${p}`);
        return (
          norm(this.registros.get(al, 'division')) === norm(division.nombre) ||
          norm(this.registros.get(al, 'servicio')) === norm(servicio)
        );
      });
      if (!id) {
        // Se aprovecha la planilla vacía del principio
        const vacia = planillas.find((p) => !this.registros.tieneDatos(this.registros.delMes(`rrhh:${p}`)));
        id = vacia ?? `p${nuevoId()}`;
        if (!vacia) planillas = [...planillas, id];
        this.registros.set(this.registros.delMes(`rrhh:${id}`), 'servicio', servicio);
      }
      const al = this.registros.delMes(`rrhh:${id}`);
      this.registros.set(al, 'division', division.nombre);
      const lista = this.registros.get(al, 'personas');
      const personas = lista ? lista.split(',') : [];
      const yaNombres = new Set(personas.map((p) => norm(this.registros.get(al, `${p}:nombre`))));
      const yaClaves = new Set(personas.map((p) => this.registros.get(al, `${p}:vol`)).filter(Boolean));
      for (const v of volcados) {
        const clave = this.formularios.claveVolcado(v);
        if (yaClaves.has(clave)) continue;
        const mismo = personas.find((p) => norm(this.registros.get(al, `${p}:nombre`)) === norm(v.reporte.profesional));
        if (mismo) {
          // Ya estaba cargado a mano: se une a su Volcado para sugerir las horas
          if (!this.registros.get(al, `${mismo}:vol`)) this.registros.set(al, `${mismo}:vol`, clave);
          continue;
        }
        if (yaNombres.has(norm(v.reporte.profesional))) continue;
        const p = nuevoId();
        personas.push(p);
        this.registros.set(al, `${p}:nombre`, v.reporte.profesional);
        this.registros.set(al, `${p}:prof`, v.servicio);
        this.registros.set(al, `${p}:vol`, clave);
        yaClaves.add(clave);
        agregados++;
      }
      this.registros.set(al, 'personas', personas.join(','));
      primera ||= id;
    }
    this.registros.set(this.registros.delMes('rrhh'), 'planillas', planillas.join(','));
    if (primera) this.planillaElegida.set(primera);
    this.traidos.set(agregados);
  }

  /** Horas sugeridas desde el Volcado: asistenciales y otras de ese día (null si no hay) */
  protected auto(p: string | null, act: string, d: number): number | null {
    if (!p || act === 'inv') return null;
    const clave = this.registros.get(this.a(), `${p}:vol`);
    const v = clave ? this.formularios.volcadoPorClave().get(clave) : undefined;
    const horas = v?.dias[d - 1]?.[act === 'asis' ? 'has' : 'hot'];
    return horas ? horas : null;
  }

  /** División de la planilla elegida (si salió de HSI) */
  protected readonly division = computed(() => {
    const nombre = this.registros.get(this.a(), 'division');
    return nombre ? (this.formularios.divisionesRrhh().find((g) => g.division.nombre === nombre)?.division ?? null) : null;
  });

  /** Horas asistenciales de la misma fila en el Resumen mensual */
  protected readonly horasResumen = computed(() => {
    const d = this.division();
    return this.formularios.resumen().filas.find((f) => f.servicio === d?.nombre)?.valores['has'] ?? 0;
  });

  protected readonly difiere = computed(() => Math.abs(this.totalGeneralAct('asis') - this.horasResumen()) > 0.01);

  /** Planillas en el orden del Resumen; las que se armaron a mano, al final */
  protected readonly planillasOrdenadas = computed(() => {
    const orden = new Map(this.formularios.divisionesRrhh().map((g, i) => [g.division.nombre, i]));
    const pos = (p: string) => orden.get(this.registros.get(this.registros.delMes(`rrhh:${p}`), 'division')) ?? Infinity;
    return [...this.planillas()].sort((a, b) => pos(a) - pos(b));
  });

  /** 12 -> '12'; 7.5 -> '7,5' */
  protected fmt(n: number): string {
    return (Math.round(n * 10) / 10).toLocaleString('es-AR');
  }

  protected async quitarPlanilla(): Promise<void> {
    const id = this.planilla();
    const r = await this.confirmacion.pedir({
      titulo: `¿Quitar la planilla ${this.nombrePlanilla(id)}?`,
      mensaje: 'Se borran las personas y las horas cargadas en esta planilla del mes.',
      opciones: [{ id: 'si', etiqueta: 'Quitar', peligro: true }],
    });
    if (r !== 'si') return;
    this.registros.borrar(this.a());
    const quedan = this.planillas().filter((p) => p !== id);
    this.registros.set(this.registros.delMes('rrhh'), 'planillas', (quedan.length ? quedan : ['p1']).join(','));
    this.planillaElegida.set(quedan[0] ?? 'p1');
  }

  protected readonly dias = DIAS;
  protected readonly actividades = ACTIVIDADES;
  protected readonly tipos = TIPOS;
  protected readonly boton =
    'rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';
  protected readonly botonQuitar =
    'rounded-md border border-slate-300 bg-white px-3 py-2 text-red-700 hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';
  protected readonly botonPrincipal =
    'rounded-md bg-teal-700 px-3 py-2 font-medium text-white hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2';

  protected readonly planillaElegida = signal('');

  /** Planillas del mes (una por servicio). Siempre hay al menos 'p1'. */
  protected readonly planillas = computed(() => {
    const lista = this.registros.get(this.registros.delMes('rrhh'), 'planillas');
    return lista ? lista.split(',') : ['p1'];
  });

  protected readonly planilla = computed(() =>
    this.planillas().includes(this.planillaElegida()) ? this.planillaElegida() : this.planillas()[0]
  );

  protected readonly a = computed(() => this.registros.delMes(`rrhh:${this.planilla()}`));

  protected readonly establecimiento = computed(
    () => this.registros.get(this.registros.general(), 'establecimiento') || this.estado.establecimiento() || ''
  );

  protected readonly personas = computed(() => {
    const lista = this.registros.get(this.a(), 'personas');
    return lista ? lista.split(',') : [];
  });

  /** Personas repartidas de a 7 por hoja (con renglones vacíos para completar a mano) */
  protected readonly hojas = computed(() => {
    const p = this.personas();
    const hojas: (string | null)[][] = [];
    for (let i = 0; i < Math.max(p.length, 1); i += PERSONAS_POR_HOJA) {
      const grupo: (string | null)[] = p.slice(i, i + PERSONAS_POR_HOJA);
      while (grupo.length < PERSONAS_POR_HOJA) grupo.push(null);
      hojas.push(grupo);
    }
    return hojas;
  });

  protected nombrePlanilla(id: string): string {
    const servicio = this.registros.get(this.registros.delMes(`rrhh:${id}`), 'servicio');
    return servicio || `Planilla ${this.planillas().indexOf(id) + 1}`;
  }

  protected agregarPlanilla(): void {
    const id = `p${nuevoId()}`;
    this.registros.set(this.registros.delMes('rrhh'), 'planillas', [...this.planillas(), id].join(','));
    this.planillaElegida.set(id);
  }

  protected agregarPersona(): void {
    this.registros.set(this.a(), 'personas', [...this.personas(), nuevoId()].join(','));
  }

  protected async quitarPersona(p: string): Promise<void> {
    const nombre = this.registros.get(this.a(), `${p}:nombre`) || 'esta persona';
    const r = await this.confirmacion.pedir({
      titulo: `¿Quitar a ${nombre}?`,
      mensaje: 'Se borran sus horas cargadas en esta planilla del mes.',
      opciones: [{ id: 'si', etiqueta: 'Quitar', peligro: true }],
    });
    if (r !== 'si') return;
    this.registros.set(this.a(), 'personas', this.personas().filter((x) => x !== p).join(','));
  }

  protected marcado(id: string): boolean {
    return this.registros.get(this.a(), `tipo:${id}`) === 'X';
  }

  protected alternar(id: string): void {
    this.registros.set(this.a(), `tipo:${id}`, this.marcado(id) ? '' : 'X');
  }

  /** Lo escrito a mano o, si no, lo que sugiere el Volcado */
  private n(p: string, act: string, d: number): number {
    return this.registros.numO(this.a(), `${p}:${act}:${d}`, this.auto(p, act, d) ?? undefined);
  }

  protected totalAct(p: string, act: string): number {
    return DIAS.reduce((s, d) => s + this.n(p, act, d), 0);
  }

  protected totalDia(p: string, d: number): number {
    return ACTIVIDADES.reduce((s, act) => s + this.n(p, act.id, d), 0);
  }

  protected totalPersona(p: string): number {
    return ACTIVIDADES.reduce((s, act) => s + this.totalAct(p, act.id), 0);
  }

  protected totalGeneralDia(d: number): number {
    return this.personas().reduce((s, p) => s + this.totalDia(p, d), 0);
  }

  protected totalGeneralAct(act: string): number {
    return this.personas().reduce((s, p) => s + this.totalAct(p, act), 0);
  }

  protected totalGeneral(): number {
    return this.personas().reduce((s, p) => s + this.totalPersona(p), 0);
  }
}
