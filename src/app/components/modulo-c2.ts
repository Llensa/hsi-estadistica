import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  armarLibroC2,
  atencionesC2,
  calcularDorso,
  calcularFrente,
  claveSemana,
  etiquetaSemana,
  hojasFrente,
  nombreArchivoC2,
  semanasDisponibles,
  type DatosC2,
} from '../core/c2';
import { Confirmacion } from '../core/confirmacion';
import { Estado } from '../core/estado';
import { BotonImprimir } from './boton-imprimir';
import { HojaC2Dorso } from './hoja-c2-dorso';
import { FILAS_POR_HOJA, HojaC2Frente } from './hoja-c2-frente';

type Cara = 'frente' | 'dorso' | 'ambas';

/** Puente que expone electron/preload.cjs. No existe en el navegador. */
interface Escritorio {
  guardarPdf(nombre: string): Promise<boolean>;
}
const escritorio = (): Escritorio | undefined => (window as { escritorio?: Escritorio }).escritorio;

const CAMPO =
  'rounded-md border border-slate-300 bg-white px-2 py-1 font-normal text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600';
const SECUNDARIO =
  'rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:cursor-wait disabled:opacity-60';
const PRINCIPAL =
  'rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60';

/** Informe Epidemiológico Semanal C-2: frente (casos con nombre) y dorso (conteo por edad) */
@Component({
  selector: 'app-modulo-c2',
  imports: [BotonImprimir, HojaC2Frente, HojaC2Dorso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <header class="no-print flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 class="text-2xl font-semibold text-slate-900">C-2 Informe Epidemiológico Semanal</h2>
        <p class="mt-1 text-sm text-slate-600">
          Formulario del Departamento de Epidemiología de Mendoza. Frente: casos a notificar con
          nombre. Dorso: notificación semanal por grupo de edad.
        </p>
      </div>
      @if (semana()) {
        <div class="flex flex-wrap items-center justify-end gap-2">
          <button type="button" (click)="exportar()" [disabled]="ocupado()" [class]="secundario">
            Exportar a Excel
          </button>
          <app-boton-imprimir etiqueta="Imprimir" />
          <button type="button" (click)="descargarPdf()" [disabled]="ocupado()" [class]="principal">
            {{ ocupado() === 'pdf' ? 'Generando…' : 'Descargar C-2 (PDF)' }}
          </button>
        </div>
      }
    </header>

    @if (estado.reportesProfesionales().length === 0) {
      <p class="no-print rounded-lg bg-slate-100 p-4 text-sm text-slate-600">
        Primero cargá los archivos de HSI desde la barra lateral.
      </p>
    } @else if (!semana()) {
      <p class="no-print rounded-lg bg-slate-100 p-4 text-sm text-slate-600">
        Los archivos no tienen atenciones con 'Problemas de salud' y fecha de atención válida.
      </p>
    } @else {
      @let s = semana()!;
      @let d = datos();

      <div class="no-print flex flex-wrap items-end gap-3 text-sm">
        <label class="flex flex-col gap-1 font-medium text-slate-700">
          Semana epidemiológica
          <select [value]="claveElegida()" (change)="elegirSemana($any($event.target).value)" [class]="campo">
            @for (op of semanas(); track op.clave) {
              <option [value]="op.clave">{{ op.etiqueta }}</option>
            }
          </select>
        </label>
        @for (c of campos; track c.clave) {
          <label class="flex flex-col gap-1 font-medium text-slate-700">
            {{ c.etiqueta }}
            <input
              type="text"
              [value]="d[c.clave]"
              (input)="cambiar(c.clave, $any($event.target).value)"
              [class]="campo + ' w-44'"
            />
          </label>
        }
        <div role="group" aria-label="Qué cara ver e imprimir" class="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
          @for (o of caras; track o.id) {
            <button
              type="button"
              (click)="cara.set(o.id)"
              [attr.aria-pressed]="cara() === o.id"
              [class]="
                'rounded px-3 py-1.5 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ' +
                (cara() === o.id ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100')
              "
            >
              {{ o.etiqueta }}
            </button>
          }
        </div>
      </div>
      @if (error()) {
        <p role="alert" class="no-print text-sm text-red-700">{{ error() }}</p>
      }
      @if (cara() !== 'dorso' && frente().length === 0) {
        <p class="no-print text-sm text-slate-600">Esta semana no hay casos para el frente.</p>
      }

      <div class="c2-marco space-y-6 overflow-x-auto">
        @if (cara() !== 'dorso') {
          @for (hoja of hojas(); track $index; let i = $index) {
            <app-hoja-c2-frente
              class="shadow-sm ring-1 ring-slate-200"
              [semana]="s"
              [datos]="d"
              [casos]="hoja"
              [hoja]="i + 1"
              [total]="hojas().length"
            />
          }
        }
        @if (cara() !== 'frente') {
          <app-hoja-c2-dorso class="shadow-sm ring-1 ring-slate-200" [dorso]="dorso()" />
        }
      </div>

      @if (cara() !== 'frente') {
        <!-- Sin <details>: Chromium agrega una hoja en blanco al imprimir aunque esté oculto -->
        <div class="no-print rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <button
            type="button"
            (click)="verDiagnosticos.set(!verDiagnosticos())"
            [attr.aria-expanded]="verDiagnosticos()"
            class="font-semibold text-slate-900 hover:text-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            {{ verDiagnosticos() ? '▾' : '▸' }} Qué diagnósticos de HSI se contaron en el dorso
          </button>
          @if (verDiagnosticos()) {
          <p class="mt-2 text-slate-600">
            La patología sale de las palabras de 'Problemas de salud'. Revisá que cada diagnóstico esté
            en la fila correcta. Cada paciente cuenta una vez por patología en la semana.
          </p>
          <ul class="mt-2 space-y-1">
            @for (sec of dorso(); track sec.seccion) {
              @for (f of sec.filas; track f.nombre) {
                @if (f.diagnosticos.length) {
                  <li><b>{{ f.nombre }}:</b> {{ f.diagnosticos.join(' · ') }}</li>
                }
              }
            }
          </ul>
          }
        </div>
      }
    }
  `,
})
export class ModuloC2 {
  protected readonly estado = inject(Estado);
  private readonly confirmacion = inject(Confirmacion);

  protected readonly campo = CAMPO;
  protected readonly secundario = SECUNDARIO;
  protected readonly principal = PRINCIPAL;

  protected readonly cara = signal<Cara>('ambas');
  protected readonly caras: { id: Cara; etiqueta: string }[] = [
    { id: 'frente', etiqueta: 'Frente' },
    { id: 'dorso', etiqueta: 'Dorso' },
    { id: 'ambas', etiqueta: 'Ambas' },
  ];
  protected readonly campos: { clave: keyof DatosC2; etiqueta: string }[] = [
    { clave: 'establecimiento', etiqueta: 'Establecimiento' },
    { clave: 'localidad', etiqueta: 'Localidad' },
    { clave: 'departamento', etiqueta: 'Departamento' },
  ];

  protected readonly ocupado = signal<'' | 'pdf' | 'excel'>('');
  protected readonly verDiagnosticos = signal(false);
  protected readonly error = signal('');

  private readonly atenciones = computed(() => atencionesC2(this.estado.reportesProfesionales()));

  private readonly disponibles = computed(() => semanasDisponibles(this.atenciones()));

  protected readonly semanas = computed(() =>
    this.disponibles().map((s) => ({ clave: claveSemana(s), etiqueta: etiquetaSemana(s) }))
  );

  /** La elegida si sigue existiendo; si no, la más reciente */
  protected readonly semana = computed(() => {
    const lista = this.disponibles();
    return lista.find((s) => claveSemana(s) === this.estado.semanaC2()) ?? lista[0] ?? null;
  });

  protected readonly claveElegida = computed(() => {
    const s = this.semana();
    return s ? claveSemana(s) : '';
  });

  private readonly deLaSemana = computed(() =>
    this.atenciones().filter((a) => a.semana === this.claveElegida())
  );

  protected readonly dorso = computed(() => calcularDorso(this.deLaSemana()));
  protected readonly frente = computed(() => calcularFrente(this.deLaSemana()));
  protected readonly hojas = computed(() => hojasFrente(this.frente(), FILAS_POR_HOJA));

  /** El establecimiento y el departamento salen de HSI si no se escribió otro */
  protected readonly datos = computed<DatosC2>(() => {
    const d = this.estado.datosC2();
    const unicos = (v: string[]) => [...new Set(v.filter(Boolean))].join(', ');
    const semana = this.deLaSemana();
    return {
      ...d,
      establecimiento: d.establecimiento || unicos(semana.map((a) => a.establecimiento)),
      departamento: d.departamento || unicos(semana.map((a) => a.departamento)),
    };
  });

  protected elegirSemana(clave: string): void {
    this.estado.semanaC2.set(clave);
  }

  protected cambiar(clave: keyof DatosC2, valor: string): void {
    this.estado.datosC2.update((d) => ({ ...d, [clave]: valor }));
  }

  private avisoDatos(titulo: string, opciones: { id: string; etiqueta: string; peligro?: boolean }[]) {
    return this.confirmacion.pedir({
      titulo,
      mensaje:
        'El frente tiene nombres, DNI y diagnósticos de pacientes. El archivo queda en esta PC bajo tu responsabilidad.',
      opciones,
    });
  }

  /** PDF con el formulario completo: todas las hojas del frente y el dorso */
  protected async descargarPdf(): Promise<void> {
    const s = this.semana();
    if (!s) return;
    const ok = await this.avisoDatos('Descargar C-2 en PDF', [
      { id: 'si', etiqueta: 'Descargar PDF', peligro: true },
    ]);
    if (!ok) return;

    const anterior = this.cara();
    this.cara.set('ambas');
    this.ocupado.set('pdf');
    this.error.set('');
    try {
      // Esperar a que se dibujen las dos caras antes de generar el PDF
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 100)));
      const puente = escritorio();
      if (puente) await puente.guardarPdf(nombreArchivoC2(s, 'pdf'));
      else window.print();
    } catch {
      this.error.set('No se pudo generar el PDF.');
    } finally {
      this.cara.set(anterior);
      this.ocupado.set('');
    }
  }

  protected async exportar(): Promise<void> {
    const s = this.semana();
    if (!s) return;
    const eleccion = await this.avisoDatos('Exportar C-2 a Excel', [
      { id: 'dorso', etiqueta: 'Solo dorso (sin pacientes)' },
      { id: 'ambas', etiqueta: 'Frente y dorso', peligro: true },
    ]);
    if (!eleccion) return;

    this.ocupado.set('excel');
    this.error.set('');
    try {
      const XLSX = await import('xlsx');
      const wb = armarLibroC2(XLSX, s, this.datos(), this.dorso(), eleccion === 'ambas' ? this.frente() : null);
      XLSX.writeFile(wb, nombreArchivoC2(s));
    } catch {
      this.error.set('No se pudo generar el Excel.');
    } finally {
      this.ocupado.set('');
    }
  }
}
