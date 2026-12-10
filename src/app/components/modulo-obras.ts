import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Formularios } from '../core/formularios';
import { resumirCobertura, type Cobertura } from '../core/obras-sociales';
import { Registros } from '../core/registros';
import { BarraFormulario } from './barra-formulario';

/** Cuántas obras sociales se dibujan; el resto se junta en "Otras" */
const TOPE = 10;

const TIPOS: { id: Cobertura; nombre: string; color: string }[] = [
  { id: 'obra', nombre: 'Obra social o prepaga', color: '#257de0' },
  { id: 'sumar', nombre: 'Programa Sumar', color: '#f47230' },
  { id: 'sin', nombre: 'Sin cobertura', color: '#00b894' },
];

/** Totales por obra social del mes, con el Programa Sumar aparte. Solo conteos. */
@Component({
  selector: 'app-modulo-obras',
  imports: [BarraFormulario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    <app-barra-formulario
      titulo="Obras sociales"
      descripcion="Atenciones del mes según la 'Obra social/Prepaga' de HSI. El Programa Sumar no es una obra social: se muestra aparte. Pasá el mouse sobre las barras para ver el detalle."
      etiquetaImprimir="Imprimir"
    />

    @let r = resumen();
    @if (r.total.atenciones === 0) {
      <p class="rounded-lg bg-slate-100 p-4 text-sm text-slate-600">
        No hay atenciones en {{ registros.mesNombre() }} {{ registros.anio() }}. Elegí otro mes arriba.
      </p>
    } @else {
      <section class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Totales del mes">
        <div class="tarjeta">
          <p class="etq">Atenciones</p>
          <p class="cifra">{{ r.total.atenciones }}</p>
          <p class="sub">{{ r.total.pacientes }} pacientes</p>
        </div>
        @for (t of tipos; track t.id) {
          <div class="tarjeta">
            <p class="etq"><span class="punto" [style.background]="t.color"></span>{{ t.nombre }}</p>
            <p class="cifra">{{ r.porTipo[t.id].atenciones }}</p>
            <p class="sub">{{ pct(r.porTipo[t.id].atenciones) }} · {{ r.porTipo[t.id].pacientes }} pacientes</p>
          </div>
        }
      </section>

      <section class="panel" aria-labelledby="t-cob">
        <h3 id="t-cob" class="titulo">Cobertura de las atenciones</h3>
        <div class="leyenda">
          @for (t of tipos; track t.id) {
            <span><span class="punto" [style.background]="t.color"></span>{{ t.nombre }}</span>
          }
        </div>
        <div class="apilada" role="img" [attr.aria-label]="textoCobertura()">
          @for (t of tipos; track t.id) {
            @if (r.porTipo[t.id].atenciones > 0) {
              <div
                class="tramo"
                [style.flex-grow]="r.porTipo[t.id].atenciones"
                [style.background]="t.color"
                [title]="t.nombre + ': ' + r.porTipo[t.id].atenciones + ' atenciones (' + pct(r.porTipo[t.id].atenciones) + ')'"
              >
                @if (r.porTipo[t.id].atenciones / r.total.atenciones >= 0.08) {
                  <span>{{ pct(r.porTipo[t.id].atenciones) }}</span>
                }
              </div>
            }
          }
        </div>
      </section>

      <div class="grid gap-6 xl:grid-cols-2">
        <section class="panel" aria-labelledby="t-os">
          <h3 id="t-os" class="titulo">Obras sociales con más atenciones</h3>
          <p class="nota">Sin el Programa Sumar. {{ r.obras.length }} obras sociales o prepagas distintas.</p>
          <ul class="barras">
            @for (o of primeras(); track o.nombre) {
              <li [title]="o.nombre + ': ' + o.atenciones + ' atenciones, ' + o.pacientes + ' pacientes'">
                <span class="nombre">{{ o.nombre }}</span>
                <span class="pista">
                  <span class="barra" [style.width.%]="(o.atenciones / maxObra()) * 100" [style.background]="tipos[0].color"></span>
                </span>
                <span class="valor">{{ o.atenciones }}</span>
              </li>
            }
          </ul>
          @if (resto(); as x) {
            <p class="nota mt-2">
              Y {{ x.cantidad }} obras sociales más con {{ x.atenciones }} atenciones en total (ver la tabla de abajo).
            </p>
          }
        </section>

        <section class="panel" aria-labelledby="t-serv">
          <h3 id="t-serv" class="titulo">Cobertura por servicio</h3>
          <div class="leyenda">
            @for (t of tipos; track t.id) {
              <span><span class="punto" [style.background]="t.color"></span>{{ t.nombre }}</span>
            }
          </div>
          <ul class="barras">
            @for (s of r.porServicio; track s.servicio) {
              <li [title]="s.servicio + ': obra social ' + s.obra + ', Sumar ' + s.sumar + ', sin cobertura ' + s.sin">
                <span class="nombre">{{ s.servicio }}</span>
                <span class="pista">
                  <span class="apilada-chica" [style.width.%]="((s.obra + s.sumar + s.sin) / maxServicio()) * 100">
                    @for (t of tipos; track t.id) {
                      @if (s[t.id] > 0) {
                        <span class="tramo-chico" [style.flex-grow]="s[t.id]" [style.background]="t.color"></span>
                      }
                    }
                  </span>
                </span>
                <span class="valor">{{ s.obra + s.sumar + s.sin }}</span>
              </li>
            }
          </ul>
        </section>
      </div>

      <section class="panel" aria-labelledby="t-tabla">
        <h3 id="t-tabla" class="titulo">Todas las obras sociales</h3>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-slate-200 text-left text-slate-600">
                <th scope="col" class="py-2 pr-4 font-medium">Obra social / prepaga</th>
                <th scope="col" class="py-2 pr-4 text-right font-medium">Atenciones</th>
                <th scope="col" class="py-2 pr-4 text-right font-medium">Pacientes</th>
                <th scope="col" class="py-2 text-right font-medium">Sin n° de afiliado</th>
              </tr>
            </thead>
            <tbody>
              <tr class="border-b border-slate-100 bg-orange-50/60">
                <th scope="row" class="py-1.5 pr-4 text-left font-medium">Programa Sumar (no es obra social)</th>
                <td class="py-1.5 pr-4 text-right tabular-nums">{{ r.porTipo.sumar.atenciones }}</td>
                <td class="py-1.5 pr-4 text-right tabular-nums">{{ r.porTipo.sumar.pacientes }}</td>
                <td class="py-1.5 text-right text-slate-400">-</td>
              </tr>
              @for (o of r.obras; track o.nombre) {
                <tr class="border-b border-slate-100">
                  <th scope="row" class="py-1.5 pr-4 text-left font-normal">{{ o.nombre }}</th>
                  <td class="py-1.5 pr-4 text-right tabular-nums">{{ o.atenciones }}</td>
                  <td class="py-1.5 pr-4 text-right tabular-nums">{{ o.pacientes }}</td>
                  <td class="py-1.5 text-right tabular-nums">{{ o.sinAfiliado || '' }}</td>
                </tr>
              }
              <tr class="border-b border-slate-100">
                <th scope="row" class="py-1.5 pr-4 text-left font-normal text-slate-600">Sin cobertura</th>
                <td class="py-1.5 pr-4 text-right tabular-nums">{{ r.porTipo.sin.atenciones }}</td>
                <td class="py-1.5 pr-4 text-right tabular-nums">{{ r.porTipo.sin.pacientes }}</td>
                <td class="py-1.5 text-right text-slate-400">-</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="font-semibold">
                <th scope="row" class="py-2 pr-4 text-left">Total</th>
                <td class="py-2 pr-4 text-right tabular-nums">{{ r.total.atenciones }}</td>
                <td class="py-2 pr-4 text-right tabular-nums">{{ r.total.pacientes }}</td>
                <td class="py-2 text-right tabular-nums">{{ sinAfiliado() || '' }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p class="nota mt-2">
          Un paciente puede contar en más de una fila si cambió de cobertura en el mes.
        </p>
      </section>
    }
  `,
  styles: `
    .tarjeta { border: 1px solid #e2e8f0; border-radius: 0.75rem; background: #fff; padding: 0.9rem 1rem; }
    .etq { display: flex; align-items: center; gap: 0.4rem; font-size: 0.8rem; color: #475569; }
    .cifra { margin-top: 0.2rem; font-size: 1.75rem; font-weight: 600; color: #0f172a; font-variant-numeric: tabular-nums; }
    .sub { font-size: 0.8rem; color: #64748b; }
    .punto { display: inline-block; width: 0.65rem; height: 0.65rem; border-radius: 2px; flex-shrink: 0; }
    .panel { border: 1px solid #e2e8f0; border-radius: 0.75rem; background: #fff; padding: 1rem 1.25rem; break-inside: avoid; }
    .titulo { font-size: 1rem; font-weight: 600; color: #0f172a; }
    .nota { font-size: 0.8rem; color: #64748b; }
    .leyenda { display: flex; flex-wrap: wrap; gap: 1rem; margin: 0.5rem 0 0.75rem; font-size: 0.8rem; color: #334155; }
    .leyenda > span { display: inline-flex; align-items: center; gap: 0.4rem; }
    .apilada { display: flex; gap: 2px; height: 24px; }
    .tramo { display: flex; align-items: center; justify-content: center; min-width: 2px; color: #fff; font-size: 0.75rem; font-weight: 600; }
    .tramo:first-child { border-radius: 0; }
    .tramo:last-child { border-radius: 0 4px 4px 0; }
    .barras { margin-top: 0.75rem; display: flex; flex-direction: column; gap: 6px; }
    .barras li { display: grid; grid-template-columns: minmax(8rem, 24rem) 1fr 3rem; align-items: center; gap: 0.75rem; font-size: 0.8rem; color: #334155; }
    .nombre { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pista { display: block; height: 14px; }
    .barra { display: block; height: 100%; min-width: 2px; border-radius: 0 4px 4px 0; }
    .apilada-chica { display: flex; gap: 2px; height: 100%; min-width: 2px; }
    .tramo-chico { display: block; min-width: 2px; }
    .tramo-chico:last-child { border-radius: 0 4px 4px 0; }
    .valor { text-align: right; font-variant-numeric: tabular-nums; color: #0f172a; }
    .barras li:hover .nombre { color: #0f172a; font-weight: 600; }
    @media print { .tarjeta, .panel { border-color: #999; } }
  `,
})
export class ModuloObras {
  protected readonly registros = inject(Registros);
  private readonly formularios = inject(Formularios);

  protected readonly tipos = TIPOS;
  protected readonly resumen = computed(() =>
    resumirCobertura(this.formularios.reportesDelMes(), this.registros.periodo())
  );

  /** Las que se dibujan; el resto va en una línea de texto para no aplastar las barras */
  protected readonly primeras = computed(() => this.resumen().obras.slice(0, TOPE));
  protected readonly resto = computed(() => {
    const r = this.resumen().obras.slice(TOPE);
    return r.length ? { cantidad: r.length, atenciones: r.reduce((a, x) => a + x.atenciones, 0) } : null;
  });

  protected readonly maxObra = computed(() => Math.max(1, ...this.primeras().map((o) => o.atenciones)));
  protected readonly maxServicio = computed(() =>
    Math.max(1, ...this.resumen().porServicio.map((s) => s.obra + s.sumar + s.sin))
  );
  protected readonly sinAfiliado = computed(() => this.resumen().obras.reduce((a, o) => a + o.sinAfiliado, 0));

  protected readonly textoCobertura = computed(() => {
    const r = this.resumen();
    return TIPOS.map((t) => `${t.nombre}: ${r.porTipo[t.id].atenciones}`).join(', ');
  });

  protected pct(n: number): string {
    const t = this.resumen().total.atenciones;
    return t ? `${Math.round((n / t) * 100)}%` : '0%';
  }
}
