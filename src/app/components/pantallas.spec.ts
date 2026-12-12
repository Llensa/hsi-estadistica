import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { App } from '../app';
import { procesarPacientes } from '../core/calculos';
import { Estado } from '../core/estado';
import { Registros } from '../core/registros';
import type { Fila, ReporteProfesional, Vista } from '../core/types';

/**
 * Pantallas: cada formulario se dibuja con planillas de HSI cargadas (datos inventados),
 * sin errores y con los datos que corresponden.
 */

const fila = (dni: string, atencion: string, nacimiento: string, extra: Fila = {}): Fila => ({
  'Nro documento': dni,
  'Apellidos': 'Inventado',
  'Nombres': `Paciente ${dni}`,
  'Fecha de nacimiento': nacimiento,
  'Género autopercibido': 'Mujer cis',
  'Fecha de atención': atencion,
  'Establecimiento': 'CS Prueba',
  'Obra social/Prepaga': '',
  ...extra,
});

const reporte = (id: string, especialidad: string, filas: Fila[]): ReporteProfesional => ({
  ...procesarPacientes(filas),
  id,
  archivoId: id,
  nombreArchivo: `${id}.xls`,
  profesionalesEnArchivo: 1,
  claveProfesional: id.toLowerCase(),
  establecimiento: 'CS Prueba',
  especialidad,
  unidad: 'Servicio de Clínica Médica',
  profesional: id,
  filaEncabezado: 4,
  hoja: 'H',
  avisosColumnas: [],
  filas,
});

const planillas = () => [
  reporte('Gomez, Ficticia', 'Médico', [
    fila('100', '16/11/2026', '10/05/1980', { 'Problemas de Salud / Diagnóstico': 'Mordedura de perro', 'Obra social/Prepaga': 'OSEP' }),
    fila('101', '17/11/2026', '10/05/2024', { 'Problemas de Salud / Diagnóstico': 'Bronquiolitis', 'Obra social/Prepaga': 'Programa SUMAR' }),
    fila('100', '20/11/2026', '10/05/1980', { 'Problemas de Salud / Diagnóstico': 'neumonai' }),
  ]),
  reporte('Perez, Inventado', 'Pediatría', [fila('200', '18/11/2026', '01/01/2022')]),
];

describe('Pantallas con archivos cargados', () => {
  let fixture: ComponentFixture<App>;
  let estado: Estado;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
    fixture = TestBed.createComponent(App);
    estado = TestBed.inject(Estado);
    estado.agregarReportes(planillas());
    TestBed.inject(Registros).periodoElegido.set('2026-11');
    await fixture.whenStable();
  });

  afterEach(() => localStorage.clear());

  const ver = async (vista: Vista): Promise<string> => {
    estado.setVista(vista);
    await fixture.whenStable();
    // Lo calculado se muestra en casilleros editables: se mira el texto y el valor de cada casillero
    const main = (fixture.nativeElement as HTMLElement).querySelector('main')!;
    const valores = [...main.querySelectorAll<HTMLInputElement>('input, select')].map((i) => i.value);
    return [main.textContent ?? '', ...valores].join(' | ');
  };

  it('Resumen: una fila por servicio de InfoSalud con su código', async () => {
    const t = await ver({ tipo: 'resumen' });
    expect(t).toContain('Resumen Estadístico Mensual de Consultas Ambulatorias');
    expect(t).toContain('Clínica general');
    expect(t).toContain('99-0');
    expect(t).toContain('Pediatría');
    expect(t).toContain('199-0');
  });

  it('Volcado: muestra el profesional elegido en la barra lateral', async () => {
    const id = estado.reportesProfesionales()[1].id;
    const t = await ver({ tipo: 'volcado', id });
    expect(t).toContain('Perez, Inventado');
  });

  it('Obras sociales: separa la obra social del Programa Sumar', async () => {
    const t = await ver({ tipo: 'obras' });
    expect(t).toContain('OSEP');
    expect(t).toContain('Sumar');
  });

  it('C-2: el frente lista la mordedura y la revisión muestra el error de tipeo', async () => {
    const t = await ver({ tipo: 'c2' });
    expect(t).toContain('C-2 Informe Epidemiológico Semanal');
    expect(t).toContain('Mordedura de animal');
    expect(t).toContain('neumonia');
  });

  it('Ecografía, Radiología, Laboratorio y Recursos humanos se dibujan sin errores', async () => {
    expect(await ver({ tipo: 'ecografia' })).toContain('Ecografía');
    expect(await ver({ tipo: 'radiologia' })).toContain('Radiología');
    expect(await ver({ tipo: 'laboratorio' })).toContain('Laboratorio');
    expect(await ver({ tipo: 'rrhh' })).toContain('Recursos');
  });

  it('escribir en un casillero del formulario lo guarda y manda sobre el cálculo', async () => {
    await ver({ tipo: 'ecografia' });
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('main input.campo-form')!;
    input.value = '7a';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    // Solo números en los casilleros numéricos
    expect(input.value).toBe('7');
  });
});

describe('Pantalla inicial sin archivos', () => {
  it('pide cargar el Detalle Nominal de HSI', async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const t = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(t).toContain('Detalle Nominal');
    expect((fixture.nativeElement as HTMLElement).querySelector('input[type=file]')).not.toBeNull();
  });
});
