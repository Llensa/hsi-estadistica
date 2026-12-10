import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Registros } from '../core/registros';

/**
 * Celda que se completa a mano dentro de un formulario.
 * En pantalla se ve como un casillero editable; al imprimir queda solo el valor.
 * Flechas arriba/abajo y Enter mueven a la celda de la fila de al lado.
 */
@Component({
  selector: 'app-campo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    <input
      class="campo-form"
      [class.campo-texto]="tipo() === 'texto'"
      [class.campo-auto]="esAuto()"
      [attr.inputmode]="tipo() === 'num' ? 'numeric' : null"
      [value]="mostrado()"
      [attr.aria-label]="etiqueta() || campo()"
      [attr.title]="esAuto() ? 'Calculado desde HSI. Escribí para reemplazarlo.' : null"
      (input)="cambiar($any($event.target))"
      (keydown)="mover($event)"
    />
  `,
})
export class Campo {
  private readonly registros = inject(Registros);

  readonly alcance = input.required<string>();
  readonly campo = input.required<string>();
  readonly tipo = input<'num' | 'texto'>('num');
  /** Valor sugerido cuando no se cargó nada a mano */
  readonly auto = input<string | number | null>(null);
  readonly etiqueta = input('');

  private readonly manual = computed(() => this.registros.get(this.alcance(), this.campo()));
  protected readonly esAuto = computed(() => !this.manual() && this.auto() !== null && this.auto() !== '');
  protected readonly mostrado = computed(() => this.manual() || String(this.auto() ?? ''));

  protected cambiar(el: HTMLInputElement): void {
    let v = el.value;
    if (this.tipo() === 'num') {
      v = v.replace(/[^0-9.,]/g, '');
      if (v !== el.value) el.value = v;
    }
    this.registros.set(this.alcance(), this.campo(), v);
  }

  protected mover(ev: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(ev.key)) return;
    const td = (ev.target as HTMLElement).closest('td');
    const tr = td?.parentElement;
    if (!td || !tr) return;
    const hacia = ev.key === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling;
    const destino = hacia?.children[td.cellIndex]?.querySelector('input');
    if (destino instanceof HTMLInputElement) {
      ev.preventDefault();
      destino.focus();
      destino.select();
    }
  }
}
