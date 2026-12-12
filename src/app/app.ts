import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { AvisoResponsabilidad } from './components/aviso-responsabilidad';
import { DialogoConfirmar } from './components/dialogo-confirmar';
import { Dropzone } from './components/dropzone';
import { ModuloC2 } from './components/modulo-c2';
import { ModuloEcografia } from './components/modulo-ecografia';
import { ModuloLaboratorio } from './components/modulo-laboratorio';
import { ModuloObras } from './components/modulo-obras';
import { ModuloRadiologia } from './components/modulo-radiologia';
import { ModuloResumen } from './components/modulo-resumen';
import { ModuloRrhh } from './components/modulo-rrhh';
import { ModuloVolcado } from './components/modulo-volcado';
import { Sidebar } from './components/sidebar';
import { Estado } from './core/estado';

/** Formularios que se pueden completar a mano aunque no haya archivos de HSI */
const SOLO_MANUAL = ['ecografia', 'radiologia', 'laboratorio', 'rrhh'];

@Component({
  selector: 'app-root',
  imports: [
    AvisoResponsabilidad,
    DialogoConfirmar,
    Dropzone,
    ModuloC2,
    ModuloEcografia,
    ModuloLaboratorio,
    ModuloObras,
    ModuloRadiologia,
    ModuloResumen,
    ModuloRrhh,
    ModuloVolcado,
    Sidebar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
})
export class App {
  protected readonly estado = inject(Estado);
  protected readonly tipoVista = computed(() => this.estado.vista().tipo);
  protected readonly esC2 = computed(() => this.tipoVista() === 'c2');
  protected readonly sinArchivos = computed(
    () => this.estado.reportesProfesionales().length === 0 && !SOLO_MANUAL.includes(this.tipoVista())
  );

  constructor() {
    // Con datos cargados, cerrar pide confirmación (se pierden: no se guardan en disco)
    window.addEventListener('beforeunload', (ev) => {
      if (this.estado.reportesProfesionales().length > 0) ev.preventDefault();
    });

    // Al cambiar de vista, volver al principio de la página
    effect(() => {
      this.estado.vista();
      window.scrollTo({ top: 0 });
    });
  }
}
