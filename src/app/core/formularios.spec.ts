import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { avisosDeReporte } from './avisos';
import { procesarPacientes } from './calculos';
import { Estado } from './estado';
import { CELDAS_EDAD, Formularios } from './formularios';
import { programasDeAtencion, trimestre } from './programas';
import { Registros } from './registros';
import type { Fila, ReporteProfesional } from './types';

/**
 * Formularios mensuales de punta a punta: planillas de HSI (datos inventados) -> Volcado -> Resumen,
 * con lo escrito a mano y el cambio de mes.
 */

const fila = (dni: string, atencion: string, nacimiento: string, genero = 'Mujer cis', extra: Fila = {}): Fila => ({
  'Nro documento': dni,
  'Fecha de nacimiento': nacimiento,
  'Género autopercibido': genero,
  'Fecha de atención': atencion,
  ...extra,
});

const reporte = (id: string, especialidad: string, filas: Fila[], extra: Partial<ReporteProfesional> = {}) =>
  ({
    ...procesarPacientes(filas),
    id,
    archivoId: id,
    nombreArchivo: `${id}.xls`,
    profesionalesEnArchivo: 1,
    claveProfesional: id.toLowerCase(),
    establecimiento: 'CS Prueba',
    especialidad,
    profesional: id,
    filaEncabezado: 4,
    hoja: 'H',
    avisosColumnas: [],
    filas,
    ...extra,
  }) as ReporteProfesional;

const clinico = () =>
  reporte('Clinico', 'Médico', [
    fila('1', '02/03/2026', '10/05/1980'),
    fila('1', '09/03/2026', '10/05/1980'),
    fila('2', '02/03/2026', '01/01/2020', 'Varón cis'),
    fila('3', '03/03/2026', '01/01/1950', 'No binario'),
    // Otro mes: no entra en marzo
    fila('4', '02/04/2026', '01/01/1990'),
  ], { unidad: 'Servicio de Clínica Médica' });

const pediatra = () =>
  reporte('Pediatra', 'Pediatría', [
    fila('10', '05/03/2026', '01/02/2026', 'Varón cis'),
    fila('11', '05/03/2026', '01/01/2023'),
  ]);

const enfermera = () => reporte('Enfermera', 'Enfermería', [fila('20', '05/03/2026', '01/01/1990')]);

describe('Formularios: Volcado y Resumen de punta a punta', () => {
  let estado: Estado;
  let registros: Registros;
  let formularios: Formularios;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    estado = TestBed.inject(Estado);
    registros = TestBed.inject(Registros);
    formularios = TestBed.inject(Formularios);
    estado.agregarReportes([clinico(), pediatra(), enfermera()]);
    registros.periodoElegido.set('2026-03');
  });

  afterEach(() => localStorage.clear());

  const volcado = (id: string) => formularios.volcados().find((v) => v.reporte.id === id)!;

  it('el volcado de cada profesional solo tiene los días del mes elegido', () => {
    const v = volcado('Clinico');
    expect(v.total['N']).toBe(3);
    expect(v.total['R']).toBe(1);
    expect(v.diasConAtencion).toBe(3);
    // El 2 de abril no aparece en marzo
    expect(v.dias[1]['N']).toBe(2);
  });

  it('en cada día, M + F + sin especificar = N + R', () => {
    for (const v of formularios.volcados()) {
      v.dias.forEach((d) => {
        const porSexo = CELDAS_EDAD.reduce((a, c) => a + (d[c.id] ?? 0), 0) + (d['se'] ?? 0);
        expect(porSexo).toBe((d['N'] ?? 0) + (d['R'] ?? 0));
      });
    }
    expect(volcado('Clinico').sinSexo).toBe(1);
  });

  it('lo escrito a mano manda y borrarlo vuelve al cálculo', () => {
    const v = volcado('Clinico');
    registros.set(v.alcance, '2:N', '5');
    expect(volcado('Clinico').dias[1]['N']).toBe(5);
    expect(volcado('Clinico').total['N']).toBe(6);
    registros.set(v.alcance, '2:N', '');
    expect(volcado('Clinico').dias[1]['N']).toBe(2);
  });

  it('la carga horaria semanal completa las horas de cada día del mes', () => {
    const v = volcado('Clinico');
    registros.set(v.alcanceHorario, 'd1', '6'); // lunes
    // Marzo de 2026 tiene 5 lunes (2, 9, 16, 23 y 30)
    expect(volcado('Clinico').total['has']).toBe(30);
    expect(volcado('Clinico').dias[1]['has']).toBe(6);
    expect(volcado('Clinico').dias[2]['has']).toBe(0);
  });

  it('el Resumen arma una fila por servicio de InfoSalud y deja afuera enfermería', () => {
    const r = formularios.resumen();
    expect(r.filas.map((f) => f.codigo)).toEqual(['99-0', '199-0']);
    const clinica = r.filas[0];
    expect(clinica.valores['total']).toBe(4);
    expect(clinica.valores['masc'] + clinica.valores['fem'] + clinica.sinSexo).toBe(4);
    expect(r.total['total']).toBe(6);
    expect(r.afuera).toEqual([{ servicio: 'Enfermería', profesionales: 1 }]);
  });

  it('el turno vespertino cambia el código del Resumen', () => {
    const v = volcado('Pediatra');
    expect(formularios.sinTurno()).toContain('Pediatra');
    registros.set(v.alcanceHorario, 'turno', 'vespertino');
    expect(formularios.resumen().filas.map((f) => f.codigo)).toContain('199-50');
    expect(formularios.sinTurno()).not.toContain('Pediatra');
  });

  it('al cargar archivos de otro mes, los formularios pasan a ese mes', () => {
    registros.periodoElegido.set('2025-10');
    TestBed.tick();
    estado.agregarReportes([reporte('Nuevo', 'Pediatría', [fila('30', '04/05/2026', '01/01/2024')])]);
    TestBed.tick();
    expect(registros.periodo()).toBe('2026-05');
  });

  it('un mes elegido a mano que está en los archivos se respeta', () => {
    registros.periodoElegido.set('2026-03');
    TestBed.tick();
    estado.agregarReportes([reporte('Nuevo', 'Pediatría', [fila('30', '04/05/2026', '01/01/2024')])]);
    TestBed.tick();
    expect(registros.periodo()).toBe('2026-03');
  });

  it('quitar todos los archivos borra las correcciones del frente del C-2 (tienen datos de pacientes)', () => {
    estado.correccionesFrente.set({ 'x|1': { paciente: 'Inventado' } });
    estado.limpiar();
    expect(estado.correccionesFrente()).toEqual({});
    expect(estado.reportesProfesionales()).toEqual([]);
  });
});

describe('Programas: trimestre del embarazo', () => {
  it('lee el trimestre escrito de varias formas', () => {
    expect(trimestre('embarazo 1er trimestre')).toBe(1);
    expect(trimestre('control prenatal 2do trimestre')).toBe(2);
    expect(trimestre('embarazo 3ro trimestre')).toBe(3);
    expect(trimestre('embarazo 3º trimestre')).toBe(3);
    expect(trimestre('embarazo tercer trimestre')).toBe(3);
  });

  it('lee semanas + días (20+3) y semanas con decimales sin confundirlos', () => {
    expect(trimestre('embarazo EG 20+3 semanas')).toBe(2);
    expect(trimestre('embarazo de 20,5 semanas')).toBe(2);
    expect(trimestre('gestación 30.2 sem')).toBe(3);
    expect(trimestre('embarazo 8 semanas')).toBe(1);
  });

  it('sin trimestre ni semanas no adivina', () => {
    expect(trimestre('embarazo')).toBeNull();
    expect(trimestre('dolor lumbar 2 semanas')).toBeNull();
  });

  it('una atención con semanas + días va al trimestre correcto', () => {
    expect(programasDeAtencion(['control de embarazo, EG 20+3 semanas'], 25, false)).toEqual(['e5']);
    expect(programasDeAtencion(['embarazo de 20,5 semanas'], 25, true)).toEqual(['e2']);
  });
});

describe('Avisos', () => {
  it('un archivo de varios meses avisa que cada formulario muestra solo el mes elegido', () => {
    const r = reporte('X', 'Pediatría', [fila('1', '05/03/2026', '01/01/2020'), fila('1', '05/04/2026', '01/01/2020')]);
    const textos = avisosDeReporte(r).map((a) => a.texto);
    const varios = textos.find((t) => t.includes('varios meses'))!;
    expect(varios).toContain('Marzo 2026, Abril 2026');
    expect(varios).toContain('solo el mes elegido');
    expect(varios).not.toContain('se suman en la misma fila');
  });

  it('informa filas descartadas, sin documento y géneros sin especificar', () => {
    const r = reporte('X', 'Pediatría', [
      fila('', '05/03/2026', '01/01/2020'),
      fila('2', '05/03/2026', '01/01/2020', ''),
      fila('3', 'sin fecha', '01/01/2020'),
    ]);
    const textos = avisosDeReporte(r).map((a) => a.texto).join(' | ');
    expect(textos).toContain('1 atención no tiene número de documento');
    expect(textos).toContain("1 atención quedó en 'Sin Especificar'");
    expect(textos).toContain('1 fila no se contó');
  });
});
