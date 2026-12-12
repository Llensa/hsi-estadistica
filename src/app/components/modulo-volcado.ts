import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Estado } from '../core/estado';
import { Formularios, type Volcado } from '../core/formularios';
import { DIAS_SEMANA } from '../core/horario';
import { tieneVespertino, type Turno } from '../core/infosalud';
import { QuitarReportes } from '../core/quitar';
import { Registros } from '../core/registros';
import { AvisosReporte } from './avisos-reporte';
import { BarraFormulario } from './barra-formulario';
import { HojaVolcado } from './hoja-volcado';

const CAMPO =
  'rounded-md border border-slate-300 bg-white px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';

@Component({
  selector: 'app-modulo-volcado',
  imports: [AvisosReporte, BarraFormulario, HojaVolcado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <app-barra-formulario
      titulo="Resumen/Volcado de Consultas Ambulatorias"
      descripcion="Un formulario por profesional y servicio. Lo que se puede sacar de HSI (consultas, edades, sexo sin especificar, niños, programas) y las horas del horario aparecen en verde; escribí encima para corregirlo y si borrás lo escrito vuelve lo calculado. Las flechas o Enter pasan al día siguiente."
      etiquetaImprimir="Imprimir volcado"
      [alcances]="actual() ? [actual()!.alcance] : []"
    >
      @if (actual(); as v) {
        <section class="flex flex-wrap items-start gap-6 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div class="flex min-w-64 flex-col gap-2">
            <label class="flex flex-col gap-1">
              <span class="font-medium text-slate-700">Profesional</span>
              <select [value]="v.alcance" (change)="elegir($any($event.target).value)" [class]="campo">
                @for (o of formularios.volcados(); track o.alcance) {
                  <option [value]="o.alcance" [selected]="o.alcance === v.alcance">
                    {{ o.reporte.profesional }} · {{ o.servicio }}
                  </option>
                }
              </select>
            </label>
            <button
              type="button"
              (click)="quitar.quitar(v.reporte)"
              class="self-start rounded-md px-2 py-1 text-slate-600 hover:bg-red-50 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Quitar a este profesional
            </button>
          </div>

          <fieldset class="flex flex-col gap-2">
            <legend class="font-medium text-slate-700">Carga horaria (días que atiende y horas)</legend>
            <div class="flex flex-wrap items-end gap-2">
              @for (d of diasSemana; track d.n) {
                @let h = horas(d.n);
                <div class="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    (click)="alternarDia(d.n)"
                    [attr.aria-pressed]="h > 0"
                    [attr.aria-label]="d.nombre"
                    [title]="d.nombre"
                    [class]="
                      'h-9 w-9 rounded-full border text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ' +
                      (h > 0 ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')
                    "
                  >
                    {{ d.corto }}
                  </button>
                  <input
                    [value]="h || ''"
                    (input)="cambiarHoras(d.n, $any($event.target).value)"
                    inputmode="decimal"
                    [attr.aria-label]="'Horas del ' + d.nombre"
                    placeholder="-"
                    class="w-12 rounded-md border border-slate-300 px-1 py-1 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  />
                </div>
              }
              <div class="ml-2 flex flex-col gap-1">
                <span class="text-slate-600">Horas por día</span>
                <div class="flex gap-1">
                  <input
                    #todas
                    inputmode="decimal"
                    aria-label="Horas para todos los días marcados"
                    placeholder="6"
                    class="w-14 rounded-md border border-slate-300 px-2 py-1 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  />
                  <button
                    type="button"
                    (click)="aplicarATodos(todas.value)"
                    class="rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    Aplicar
                  </button>
                </div>
              </div>
            </div>
            @if (pideTurno()) {
              <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Turno">
                <span class="text-slate-700">Turno:</span>
                @for (t of turnos; track t.id) {
                  <button
                    type="button"
                    (click)="elegirTurno(t.id)"
                    [attr.aria-pressed]="turno() === t.id"
                    [class]="
                      'rounded-md border px-3 py-1 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ' +
                      (turno() === t.id ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')
                    "
                  >
                    {{ t.etiqueta }}
                  </button>
                }
                @if (!turno()) {
                  <span class="text-amber-800">Marcalo: InfoSalud separa este servicio en mañana y tarde.</span>
                }
              </div>
            }
            <p class="text-slate-600">
              Semana: <strong>{{ horasSemana() }} h</strong> · Mes: <strong>{{ v.total['has'] || 0 }} h</strong>
              ({{ diasConHoras() }} días). El horario queda guardado para los próximos meses; feriados y
              cambios se corrigen en la columna "Asistencial" de la hoja.
            </p>
          </fieldset>
        </section>

        @if (v.sinSexo > 0) {
          <p class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            {{ v.sinSexo }} {{ v.sinSexo === 1 ? 'atención no tiene' : 'atenciones no tienen' }} sexo ni
            género cis en HSI: van en la columna "Sin especificar".
          </p>
        }
        @if (v.embarazoSinTrimestre > 0) {
          <p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {{ v.embarazoSinTrimestre }}
            {{ v.embarazoSinTrimestre === 1 ? 'control de embarazo no dice' : 'controles de embarazo no dicen' }}
            el trimestre en HSI: cargalos a mano en "Control de Embarazadas".
          </p>
        }
        <app-avisos-reporte [reporte]="v.reporte" />
      }
    </app-barra-formulario>

    @if (!actual()) {
      <p class="no-print rounded-lg bg-slate-100 p-4 text-sm text-slate-600">
        No hay atenciones en {{ registros.mesNombre() }} {{ registros.anio() }}. Elegí otro mes arriba.
      </p>
    } @else {
      <div class="hoja-hojas">
        <app-hoja-volcado
          [volcado]="actual()!"
          [establecimiento]="establecimiento()"
          [departamento]="departamento()"
          [mes]="registros.mesNombre()"
          [anio]="registros.anio()"
        />
      </div>
    }
  `,
})
export class ModuloVolcado {
  protected readonly estado = inject(Estado);
  protected readonly registros = inject(Registros);
  protected readonly formularios = inject(Formularios);
  protected readonly quitar = inject(QuitarReportes);

  protected readonly campo = CAMPO;
  protected readonly diasSemana = DIAS_SEMANA;
  protected readonly elegido = signal('');

  /** El profesional tocado en la barra lateral manda; si no, el elegido acá o el primero */
  protected readonly actual = computed<Volcado | undefined>(() => {
    const lista = this.formularios.volcados();
    const v = this.estado.vista();
    const desdeLista = v.tipo === 'volcado' && v.id ? lista.find((x) => x.reporte.id === v.id) : undefined;
    return desdeLista ?? lista.find((x) => x.alcance === this.elegido()) ?? lista[0];
  });

  protected readonly establecimiento = computed(
    () => this.registros.get(this.registros.general(), 'establecimiento') || this.actual()?.reporte.establecimiento || ''
  );

  protected readonly departamento = computed(
    () =>
      this.registros.get(this.registros.general(), 'departamento') ||
      this.actual()?.reporte.departamento ||
      this.estado.departamentos()[0] ||
      ''
  );

  protected readonly turnos: { id: Turno; etiqueta: string }[] = [
    { id: 'matutino', etiqueta: 'Matutino' },
    { id: 'vespertino', etiqueta: 'Vespertino' },
  ];

  /** Solo los servicios que InfoSalud separa en mañana y tarde (código vespertino) piden turno */
  protected readonly pideTurno = computed(() => {
    const a = this.actual();
    return !!a && tieneVespertino(a.servicio, this.formularios.unidadDe(a.reporte));
  });

  protected readonly turno = computed(() => {
    const a = this.actual();
    return a ? this.formularios.turnoDe(a) : '';
  });

  /** Tocar el turno marcado lo desmarca */
  protected elegirTurno(t: Turno): void {
    const a = this.actual();
    if (a) this.registros.set(a.alcanceHorario, 'turno', this.turno() === t ? '' : t);
  }

  protected readonly horasSemana = computed(() =>
    DIAS_SEMANA.reduce((a, d) => a + this.horas(d.n), 0)
  );

  protected readonly diasConHoras = computed(
    () => this.actual()?.dias.filter((d) => d['has'] > 0).length ?? 0
  );

  protected elegir(alcance: string): void {
    this.elegido.set(alcance);
    const v = this.formularios.volcados().find((x) => x.alcance === alcance);
    this.estado.setVista(v ? { tipo: 'volcado', id: v.reporte.id } : { tipo: 'volcado' });
  }

  protected horas(dia: number): number {
    const a = this.actual();
    return a ? this.registros.num(a.alcanceHorario, `d${dia}`) : 0;
  }

  private guardarHoras(dia: number, valor: string): void {
    const a = this.actual();
    if (a) this.registros.set(a.alcanceHorario, `d${dia}`, valor);
  }

  protected cambiarHoras(dia: number, texto: string): void {
    const limpio = texto.replace(/[^0-9.,]/g, '').replace(',', '.');
    this.guardarHoras(dia, Number(limpio) > 0 ? limpio : '');
  }

  /** Tocar un día lo marca con las horas del último día marcado (o 6) o lo desmarca */
  protected alternarDia(dia: number): void {
    if (this.horas(dia) > 0) {
      this.guardarHoras(dia, '');
      return;
    }
    const otro = DIAS_SEMANA.map((d) => this.horas(d.n)).find((h) => h > 0);
    this.guardarHoras(dia, String(otro ?? 6));
  }

  protected aplicarATodos(texto: string): void {
    const h = texto.replace(',', '.').replace(/[^0-9.]/g, '');
    if (!(Number(h) > 0)) return;
    const marcados = DIAS_SEMANA.filter((d) => this.horas(d.n) > 0);
    // Sin días marcados, se marcan de lunes a viernes
    for (const d of marcados.length ? marcados : DIAS_SEMANA.slice(0, 5)) this.guardarHoras(d.n, h);
  }
}
