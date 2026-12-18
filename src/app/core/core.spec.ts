import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import * as XLSX from 'xlsx';
import { filtrarProfesionales } from './busqueda';
import {
  calcularEdad,
  normalizarGenero,
  parseFecha,
  procesarPacientes,
  rangoEdad,
} from './calculos';
import { Estado } from './estado';
import {
  armarLibroC2,
  atencionesC2,
  calcularDorso,
  calcularFrente,
  claveSemana,
  grupoC2,
  hojasFrente,
  nombreArchivoC2,
  semanaEpidemiologica,
  semanasDisponibles,
} from './c2';
import { horasDelMes } from './horario';
import { horasPorProfesion, profesionDe } from './horas-profesion';
import { separarPorEstablecimiento } from './parse-reporte';
import { PRESTACIONES_LAB, atencionesLaboratorio, esLaboratorio } from './laboratorio';
import { divisionRrhh, filaInfoSalud, tieneVespertino, type Turno } from './infosalud';
import { programasDeAtencion } from './programas';
import { codigoEcografia, codigoRadiologia, contarEstudios } from './imagenes';
import { leerGuardado, limpiarDatos } from './registros';
import { resumirCobertura, tipoCobertura } from './obras-sociales';
import type { Fila, ReporteProfesional } from './types';

const fila = (dni: unknown, atencion: unknown, extra: Fila = {}): Fila => ({
  'Nro documento': dni,
  'Fecha de nacimiento': '10/05/1980',
  'Género autopercibido': 'Mujer cis',
  'Fecha de atención': atencion,
  ...extra,
});

const reporte = (profesional: string, filas: Fila[], extra: Partial<ReporteProfesional> = {}) =>
  ({
    ...procesarPacientes(filas),
    id: profesional,
    archivoId: profesional,
    nombreArchivo: `${profesional}.xls`,
    profesionalesEnArchivo: 1,
    claveProfesional: profesional.toLowerCase(),
    establecimiento: 'CS Prueba',
    especialidad: 'Clínica Médica',
    profesional,
    filaEncabezado: 1,
    hoja: 'H',
    avisosColumnas: [],
    filas,
    ...extra,
  }) as ReporteProfesional;


describe('parseFecha', () => {
  it('lee serial de Excel con hora, sin correrse de día', () => {
    expect(parseFecha(46084.99)).toEqual({ y: 2026, m: 3, d: 3 });
  });
  it('lee texto dd/mm/aaaa y aaaa-mm-dd', () => {
    expect(parseFecha('05/03/2026')).toEqual({ y: 2026, m: 3, d: 5 });
    expect(parseFecha('2026-03-05')).toEqual({ y: 2026, m: 3, d: 5 });
  });
  it('rechaza fechas imposibles y un DNI', () => {
    expect(parseFecha('31/04/2026')).toBeNull();
    expect(parseFecha(30111222)).toBeNull();
  });
  it('valida el 29 de febrero según el año', () => {
    expect(parseFecha('29/02/2024')).not.toBeNull();
    expect(parseFecha('29/02/2026')).toBeNull();
  });
});

describe('edad y rangos', () => {
  it('cumple años el mismo día de la atención', () => {
    const nac = { y: 2000, m: 3, d: 5 };
    expect(calcularEdad(nac, { y: 2026, m: 3, d: 5 })).toBe(26);
    expect(calcularEdad(nac, { y: 2026, m: 3, d: 4 })).toBe(25);
  });
  it('respeta los bordes de cada rango', () => {
    const casos: [number, string][] = [
      [0, '-1'], [1, '1'], [2, '2 a 4'], [4, '2 a 4'], [5, '5 a 9'], [9, '5 a 9'],
      [10, '10 a 14'], [14, '10 a 14'], [15, '15 a 19'], [19, '15 a 19'], [20, '20 a 49'],
      [49, '20 a 49'], [50, '50 a 64'], [64, '50 a 64'], [65, '65 y más'],
    ];
    for (const [edad, rango] of casos) expect(rangoEdad(edad)).toBe(rango as never);
  });
});

describe('género', () => {
  it('solo cis se asigna a M o F', () => {
    expect(normalizarGenero('Varón cis')).toBe('M');
    expect(normalizarGenero('Mujer cis')).toBe('F');
    expect(normalizarGenero('Mujer trans')).toBe('Sin Especificar');
    expect(normalizarGenero('')).toBe('Sin Especificar');
    // Si el género no sirve, se usa la columna Sexo
    expect(normalizarGenero('', 'Masculino')).toBe('M');
    expect(normalizarGenero('No binario', 'F')).toBe('F');
    expect(normalizarGenero('Varón cis', 'F')).toBe('M');
  });
});

describe('procesarPacientes', () => {
  it('la primera atención por fecha es N y las siguientes R, aunque estén desordenadas', () => {
    const r = procesarPacientes([fila(1, '20/03/2026'), fila(1, '05/03/2026')]);
    expect(r.matriz[4].N).toBe(1);
    expect(r.matriz[19].R).toBe(1);
  });
  it('compara DNI como número o texto con puntos', () => {
    const r = procesarPacientes([fila(30111222, '05/03/2026'), fila('30.111.222', '06/03/2026')]);
    expect(r.matriz.reduce((a, d) => a + d.R, 0)).toBe(1);
  });
  it('sin documento cuenta como N y se informa', () => {
    const r = procesarPacientes([fila('', '05/03/2026'), fila('', '05/03/2026')]);
    expect(r.matriz[4].N).toBe(2);
    expect(r.sinDocumento).toBe(2);
  });
  it('descarta filas sin fecha válida e ignora las vacías', () => {
    const vacia: Fila = { 'Nro documento': '', 'Fecha de atención': '' };
    const r = procesarPacientes([fila(1, 'sin fecha'), vacia, fila(2, '05/03/2026')]);
    expect(r.descartadas.length).toBe(1);
    expect(r.totalAtenciones).toBe(1);
  });
});

describe('búsqueda', () => {
  const lista = [reporte('García, Ana', []), reporte('Torres, Inés', [], { especialidad: 'Ginecología' })];
  const nombres = (q: string) => filtrarProfesionales(lista, q).map((r) => r.profesional);

  it('ignora tildes, mayúsculas y orden', () => {
    expect(nombres('ANA GARCIA')).toEqual(['García, Ana']);
  });
  it('busca por especialidad', () => {
    expect(nombres('gineco')).toEqual(['Torres, Inés']);
  });
  it('sin texto devuelve todo', () => {
    expect(nombres('  ').length).toBe(2);
  });
});

describe('laboratorio', () => {
  it('reconoce el laboratorio por la especialidad o la unidad', () => {
    expect(esLaboratorio('Bioquímica clínica')).toBeTrue();
    expect(esLaboratorio('Gestión de calidad en el laboratorio')).toBeTrue();
    expect(esLaboratorio('Médico', 'Servicio de Laboratorio')).toBeTrue();
    expect(esLaboratorio('Médico', 'Servicio de Clínica Médica')).toBeFalse();
  });
  it('cuenta las atenciones de laboratorio del mes', () => {
    const lab = reporte('Lab', [fila(1, '05/05/2026'), fila(2, '06/05/2026'), fila(3, '02/06/2026')], {
      especialidad: 'Bioquímica clínica',
      periodos: ['2026-05', '2026-06'],
    });
    const otro = reporte('Clin', [fila(4, '05/05/2026')], { especialidad: 'Médico', periodos: ['2026-05'] });
    expect(atencionesLaboratorio([lab, otro], '2026-05')).toBe(2);
  });
  it('cada prestación tiene un id distinto (la planilla repite el código 660015)', () => {
    expect(new Set(PRESTACIONES_LAB.map((x) => x.id)).size).toBe(PRESTACIONES_LAB.length);
  });
});

describe('archivo con dos CAPS', () => {
  it('separa las filas por establecimiento; las que no lo dicen van con el principal', () => {
    const caps = (e: string) => fila(1, '05/03/2026', { Establecimiento: e });
    const grupos = separarPorEstablecimiento([caps('CAPS 50'), caps('CAPS 76'), caps(''), caps('CAPS 50')]);
    expect(grupos.map((g) => g.length)).toEqual([3, 1]);
  });
});

describe('Estado', () => {
  let estado: Estado;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    estado = TestBed.inject(Estado);
  });

  it('acepta otro mes con el mismo nombre de archivo', () => {
    const base = { nombreArchivo: 'reporte.xlsx', claveProfesional: 'p' };
    const enero = reporte('P', [fila(1, '05/01/2026')], { ...base, id: 'e', archivoId: 'e' });
    const febrero = reporte('P', [fila(1, '05/02/2026')], { ...base, id: 'f', archivoId: 'f' });
    expect(estado.agregarReportes([enero]).agregados.length).toBe(1);
    expect(estado.agregarReportes([febrero]).agregados.length).toBe(1);
    expect(estado.agregarReportes([febrero]).repetidos.length).toBe(1);
  });
  it('avisa si un profesional viene de dos archivos con el mismo mes', () => {
    const x = reporte('P', [fila(1, '05/03/2026')], { id: 'x', archivoId: 'x', nombreArchivo: 'x.xls' });
    const y = reporte('P', [fila(1, '06/03/2026')], { id: 'y', archivoId: 'y', nombreArchivo: 'y.xls' });
    estado.agregarReportes([x, y]);
    expect(estado.duplicados().get('x')).toEqual(['y.xls']);
  });
  it('separa por CAPS: cada uno ve sus planillas y el mismo profesional en dos CAPS no es duplicado', () => {
    const a = reporte('P', [fila(1, '05/03/2026')], { id: 'a', archivoId: 'a', nombreArchivo: 'a.xls', establecimiento: 'CAPS 50' });
    const b = reporte('P', [fila(1, '06/03/2026')], { id: 'b', archivoId: 'b', nombreArchivo: 'b.xls', establecimiento: 'CAPS 76' });
    estado.agregarReportes([a, b]);
    expect(estado.establecimientos()).toEqual(['CAPS 50', 'CAPS 76']);
    expect(estado.reportes().map((r) => r.id)).toEqual(['a']);
    estado.establecimientoElegido.set('CAPS 76');
    expect(estado.reportes().map((r) => r.id)).toEqual(['b']);
    expect(estado.duplicados().size).toBe(0);
  });
  it('quitar el profesional abierto vuelve al volcado sin profesional elegido', () => {
    estado.agregarReportes([reporte('P', [fila(1, '05/03/2026')])]);
    estado.setVista({ tipo: 'volcado', id: 'P' });
    estado.quitarReporte('P');
    expect(estado.vista()).toEqual({ tipo: 'volcado' });
  });
});

describe('C-2: semana epidemiológica', () => {
  const se = (y: number, m: number, d: number) => semanaEpidemiologica({ y, m, d });
  it('va de domingo a sábado y la semana 1 tiene el 4 de enero', () => {
    expect(claveSemana(se(2026, 11, 8))).toBe('2026-45');
    expect(claveSemana(se(2026, 11, 14))).toBe('2026-45');
    expect(claveSemana(se(2026, 11, 15))).toBe('2026-46');
    expect(claveSemana(se(2026, 1, 4))).toBe('2026-01');
    expect(claveSemana(se(2026, 1, 1))).toBe('2025-53');
    const s = se(2026, 11, 18);
    expect([s.desde, s.hasta]).toEqual([{ y: 2026, m: 11, d: 15 }, { y: 2026, m: 11, d: 21 }]);
  });
  it('agrupa las edades como el dorso', () => {
    expect([0, 1, 4, 9, 14, 24, 34, 44, 64, 65].map(grupoC2)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(grupoC2(null)).toBe(10);
  });
});

describe('C-2: frente y dorso (datos inventados)', () => {
  const at = (dni: string, fecha: string, problema: string, extra: Fila = {}) =>
    fila(dni, fecha, { 'Problemas de salud': problema, Apellidos: 'Prueba', Nombres: dni, ...extra });
  const r = reporte('Inventada', [
    at('1', '16/11/2026', 'Mordedura de perro'),
    at('1', '17/11/2026', 'Mordedura de perro'),
    at('2', '16/11/2026', 'Intento de autoeliminación'),
    at('3', '18/11/2026', 'Faringitis aguda', { 'Fecha de nacimiento': '01/05/2026' }),
    at('4', '18/11/2026', 'Secreción genital', { 'Género autopercibido': 'Varón cis' }),
    at('5', '18/11/2026', 'Secreción genital', { 'Género autopercibido': 'Mujer cis' }),
    at('6', '18/11/2026', 'Picadura de alacrán con mordedura'),
    at('7', '19/11/2026', 'Sífilis'),
    at('8', '19/11/2026', 'COVID-19 SARS-CoV-2'),
    at('9', '10/11/2026', 'Bronquiolitis'),
    at('10', '18/11/2026', ''),
    at('11', '18/11/2026', 'bronquitis, gripe con faringitis'),
    at('12', '18/11/2026', 'IVAS - infección de vía aérea superior'),
    at('13', '18/11/2026', 'ideación suicida'),
    at('14', '18/11/2026', 'HTA - hipertensión arterial, sífilis'),
  ]);
  const todas = atencionesC2([r]);
  const semana = todas.filter((a) => a.semana === '2026-46');
  const dorso = calcularDorso(semana);
  const fila_ = (n: string) => dorso.flatMap((s) => s.filas).find((f) => f.nombre === n)!;
  const frente = calcularFrente(semana);

  it('solo toma atenciones con problema de salud y separa las semanas', () => {
    expect(todas.length).toBe(14);
    expect(semanasDisponibles(todas).map(claveSemana)).toEqual(['2026-46', '2026-45']);
  });
  it('el dorso cuenta un paciente una vez por patología y por edad', () => {
    expect(fila_('Mordidos por animales domésticos').total).toBe(1);
    expect(fila_('Mordidos por animales domésticos').porGrupo[8]).toBe(1);
    expect(fila_('Intento de suicidio').total).toBe(1);
    expect(fila_('I.R.A. alta').porGrupo[0]).toBe(1);
  });
  it('clasifica cada problema de la celda por separado', () => {
    expect(fila_('Enfermedad tipo influenza (ETI)').diagnosticos).toEqual(['gripe con faringitis']);
    expect(fila_('I.R.A. alta').diagnosticos).toEqual([
      'Faringitis aguda',
      'IVAS - infección de vía aérea superior',
    ]);
    expect(fila_('Intento de suicidio').diagnosticos).toEqual(['Intento de autoeliminación']);
  });
  it('lee la columna "Problemas de Salud / Diagnóstico" del Detalle Nominal', () => {
    const dnce = reporte('Dnce', [
      fila('1', '18/11/2026', {
        'Problemas de Salud / Diagnóstico': 'sífilis',
        Municipio: 'SAN MARTIN',
        'Apellidos paciente': 'Prueba',
        'Nombres paciente': 'Inventada',
      }),
    ]);
    const [a] = atencionesC2([dnce]);
    expect([a.problema, a.departamento, a.paciente]).toEqual(['sífilis', 'SAN MARTIN', 'Prueba, Inventada']);
  });
  it('la secreción genital depende del sexo', () => {
    expect(fila_('Secreción genital en mujeres').total).toBe(1);
    expect(fila_('Secreción genital sin especificar en varones').total).toBe(1);
    expect(fila_('Secreción genital purulenta en varones').total).toBe(0);
  });
  it('el frente lista los casos especiales y no confunde ponzoñosos ni COVID', () => {
    expect(frente.map((c) => c.evento)).toEqual([
      'Mordedura de animal',
      'Intento de suicidio / autoeliminación',
      'Envenenamiento por animal ponzoñoso',
      'Sífilis',
      'Sífilis',
    ]);
    expect(frente[3].diagnostico).toBe('sífilis');
    expect(frente[0].fecha).toBe('16/11/2026');
    expect(semana.find((a) => a.dni === '3')!.edadTexto).toBe('6 m');
  });
  it('arma hojas de 20 renglones y el Excel según los datos elegidos', () => {
    expect(hojasFrente([]).length).toBe(1);
    expect(hojasFrente(Array(41).fill(frente[0])).map((h) => h.length)).toEqual([20, 20, 1]);
    const s = semanaEpidemiologica({ y: 2026, m: 11, d: 18 });
    const datos = { establecimiento: 'CS Prueba', localidad: '', departamento: '' };
    expect(armarLibroC2(XLSX, s, datos, dorso, null).SheetNames).toEqual(['C2 Dorso']);
    const ambos = armarLibroC2(XLSX, s, datos, dorso, frente);
    expect(ambos.SheetNames).toEqual(['C2 Frente', 'C2 Dorso']);
    expect(XLSX.utils.sheet_to_csv(ambos.Sheets['C2 Frente'])).toContain('Referencias');
    expect(nombreArchivoC2(s)).toBe('c2-se46-2026.xlsx');
  });
});

describe('Formularios mensuales', () => {
  it('cuenta las consultas nuevas de niños por día y por edad', () => {
    const nac = (anios: number) => `10/01/${2026 - anios}`;
    const { matriz } = procesarPacientes([
      fila('1', '05/03/2026', { 'Fecha de nacimiento': '01/12/2025' }),
      fila('1', '06/03/2026', { 'Fecha de nacimiento': '01/12/2025' }),
      fila('2', '05/03/2026', { 'Fecha de nacimiento': nac(3) }),
      fila('3', '05/03/2026', { 'Fecha de nacimiento': nac(10) }),
      fila('4', '05/03/2026', { 'Fecha de nacimiento': nac(30) }),
    ]);
    expect(matriz[4].nuevosNinos).toEqual([1, 1, 1]);
    expect(matriz[5].nuevosNinos).toEqual([0, 0, 0]);
    expect(matriz[5].R).toBe(1);
  });
  it('usa la columna Sexo cuando el género está vacío', () => {
    const { matriz } = procesarPacientes([
      fila('1', '05/03/2026', { 'Género autopercibido': '', Sexo: 'Masculino' }),
    ]);
    expect(matriz[4].M['20 a 49']).toBe(1);
  });
  it('el guardado y el respaldo solo aceptan texto', () => {
    const { datos, campos } = limpiarDatos({ 'volcado|2026-03': { '1:has': 6, x: { mal: 1 } }, malo: 5 });
    expect(datos).toEqual({ 'volcado|2026-03': { '1:has': '6' } });
    expect(campos).toBe(1);
    expect(leerGuardado('{"version":1,"periodo":"2026-08","datos":{"a":{"b":"c"}}}')).toEqual({
      version: 1, periodo: '2026-08', datos: { a: { b: 'c' } },
    });
    // Respaldo viejo (solo los datos) y archivos rotos
    expect(leerGuardado('{"a":{"b":"c"}}').datos).toEqual({ a: { b: 'c' } });
    expect(leerGuardado('no es json').datos).toEqual({});
    expect(leerGuardado(null).periodo).toBe('');
  });
});

describe('ecografía y radiología desde HSI', () => {
  it('ubica cada ecografía en su renglón del formulario', () => {
    expect(codigoEcografia('ecografía abdominal')).toBe('18.01.12.');
    expect(codigoEcografia('ecografía ginecológica')).toBe('18.02.04.');
    expect(codigoEcografia('ecografía de partes blandas')).toBe('18.02.04.02');
    expect(codigoEcografia('ecografía tiroidea')).toBe('18.01.10.');
    expect(codigoEcografia('ecografía renal y vesical')).toBe('18.01.16.');
    expect(codigoEcografia('ecografia vesicoprostática')).toBe('18.01.14.');
    expect(codigoEcografia('ecografía de vesícula')).toBe('18.01.13.');
    expect(codigoEcografia('eco doppler obstétrico')).toBe('18.03.03.');
    expect(codigoEcografia('ecografía rara')).toBeNull();
    expect(codigoEcografia('examen ginecológico')).toBeNull();
  });

  it('ubica cada radiografía en su aparato', () => {
    expect(codigoRadiologia('Radiografía de tórax frente')).toBe('34. 03');
    expect(codigoRadiologia('Rx columna lumbar')).toBe('34. 02');
    expect(codigoRadiologia('mamografía bilateral')).toBe('34. 06');
    expect(codigoRadiologia('tomografía de cerebro')).toBe('34. 10');
    expect(codigoRadiologia('gingivitis debida a placa dental')).toBeNull();
  });

  it('cuenta solo los servicios de imágenes del mes y avisa lo que no tiene detalle', () => {
    const img = (dni: string, fecha: string, extra: Fila) =>
      fila(dni, fecha, { Especialidad: 'Diagnóstico por imágenes', ...extra });
    const r = reporte('Imágenes', [
      img('1', '05/10/2026', { 'Motivo de consulta': 'ecografía abdominal' }),
      img('1', '06/10/2026', { 'Motivo de consulta': 'ecografía abdominal, ecografía renal' }),
      img('2', '07/10/2026', { 'Motivo de consulta': 'ecografía de hombro' }),
      img('3', '08/10/2026', { Procedimientos: 'radiografía de tórax' }),
      img('4', '09/10/2026', {}),
      img('5', '09/11/2026', { 'Motivo de consulta': 'ecografía abdominal' }),
      fila('6', '09/10/2026', { Especialidad: 'Médico', 'Motivo de consulta': 'ecografía abdominal' }),
    ]);
    const e = contarEstudios([r], '2026-10');
    expect(e.eco.porCodigo['18.01.12.']).toBe(2);
    expect(e.eco.porCodigo['18.01.16.']).toBe(1);
    expect(e.eco.otros).toEqual([['ECOGRAFÍA DE HOMBRO', 1]]);
    expect(e.eco.pacientes).toBe(2);
    expect(e.rx.porCodigo['34. 03']).toBe(1);
    expect(e.sinDetalle.otras).toBe(1);
    expect(e.atenciones).toBe(5);
  });
});

describe('obras sociales', () => {
  it('separa obra social, Programa Sumar y sin cobertura', () => {
    expect(tipoCobertura('OSEP')).toBe('obra');
    expect(tipoCobertura('Programa Sumar Mendoza')).toBe('sumar');
    expect(tipoCobertura('Sin obra social')).toBe('sin');
    expect(tipoCobertura('-')).toBe('sin');
    expect(tipoCobertura('')).toBe('sin');
  });

  it('cuenta atenciones y pacientes del mes por cobertura y por obra social', () => {
    const os = (dni: string, fecha: string, cob: string, afiliado = '') =>
      fila(dni, fecha, { 'Obra social/Prepaga': cob, 'Nro de afiliado': afiliado, Especialidad: 'Médico' });
    const r = reporte('A', [
      os('1', '05/10/2026', 'OSEP', '123'),
      os('1', '06/10/2026', 'osep'),
      os('2', '07/10/2026', 'Programa Sumar Mendoza'),
      os('3', '08/10/2026', ''),
      os('4', '08/11/2026', 'OSEP'),
    ]);
    const c = resumirCobertura([r], '2026-10');
    expect(c.total).toEqual({ atenciones: 4, pacientes: 3 });
    expect(c.porTipo.obra).toEqual({ atenciones: 2, pacientes: 1 });
    expect(c.porTipo.sumar.atenciones).toBe(1);
    expect(c.porTipo.sin.atenciones).toBe(1);
    expect(c.obras).toEqual([{ nombre: 'OSEP', atenciones: 2, pacientes: 1, sinAfiliado: 1 }]);
    expect(c.porServicio).toEqual([{ servicio: 'Médico', obra: 2, sumar: 1, sin: 1 }]);
  });
});

describe('programas desde HSI', () => {
  it('control de crecimiento por edad, solo en menores de 15', () => {
    expect(programasDeAtencion(['consulta de niño sano'], 0, true)).toEqual(['cc1']);
    expect(programasDeAtencion(['', '', 'consulta de niño sano'], 3, false)).toEqual(['cc2']);
    expect(programasDeAtencion(['control de salud'], 9, true)).toEqual(['cc3']);
    expect(programasDeAtencion(['estado del control de salud del adulto'], 40, true)).toEqual([]);
  });
  it('anticoncepción: ingreso si es nueva, en programa si es repetida; ignora antecedentes', () => {
    expect(programasDeAtencion(['prescripción de anticoncepción'], 25, true)).toEqual(['a1']);
    expect(programasDeAtencion(['implante anticonceptivo subcutáneo presente'], 25, false)).toEqual(['a2']);
    expect(programasDeAtencion(['antecedente de uso de anticonceptivos'], 25, true)).toEqual([]);
    expect(programasDeAtencion(['no utiliza anticoncepción'], 25, true)).toEqual([]);
  });
  it('embarazo va al trimestre solo si HSI lo dice', () => {
    expect(programasDeAtencion(['embarazada'], 25, true)).toEqual(['emb?']);
    expect(programasDeAtencion(['embarazo de 20 semanas de gestación'], 25, false)).toEqual(['e5']);
    expect(programasDeAtencion(['control prenatal, primer trimestre'], 25, true)).toEqual(['e1']);
    expect(programasDeAtencion(['posible embarazo'], 25, true)).toEqual([]);
  });
  it('desnutrición 1ra vez / ulterior', () => {
    expect(programasDeAtencion(['desnutrición leve'], 3, true)).toEqual(['de1']);
    expect(programasDeAtencion(['desnutrición leve'], 3, false)).toEqual(['de2']);
  });
});

describe('carga horaria', () => {
  it('reparte las horas en los días de la semana del mes', () => {
    // Octubre 2026: el 1 es jueves; 31 días
    const porDia = [0, 6, 6, 6, 6, 6, 0]; // lunes a viernes, 6 h
    const h = horasDelMes(porDia, '2026-10');
    expect(h[0]).toBe(6); // jueves 1
    expect(h[2]).toBe(0); // sábado 3
    expect(h[3]).toBe(0); // domingo 4
    expect(h.reduce((a, b) => a + b, 0)).toBe(22 * 6);
  });
  it('no pone horas en los días que el mes no tiene', () => {
    const h = horasDelMes([4, 4, 4, 4, 4, 4, 4], '2026-02');
    expect(h.slice(28)).toEqual([0, 0, 0]);
    expect(h.reduce((a, b) => a + b, 0)).toBe(28 * 4);
  });
});

describe('horas por profesión (Resumen)', () => {
  it('reconoce la profesión por el servicio y deja el resto en Médicos', () => {
    expect(profesionDe('Cirugía General')).toBe('Médicos');
    expect(profesionDe('Clínica Médica')).toBe('Médicos');
    expect(profesionDe('Tocoginecología y Obstetricia')).toBe('Médicos');
    expect(profesionDe('PSICOLOGIA INFANTIL')).toBe('Psicología');
    expect(profesionDe('Psicopedagogía')).toBe('Psicopedagogía');
    expect(profesionDe('Fonoaudiología')).toBe('Fonoaudiología');
    expect(profesionDe('Obstetricia')).toBe('Obstetricia');
    expect(profesionDe('Psicología - Psicopedagogía')).toBe('Psicología');
    expect(profesionDe('Atención embarazo y parto (lic. en obstetricia)')).toBe('Obstetricia');
    expect(profesionDe('Diagnóstico por imagen')).toBe('Diagnóstico por imagen');
    expect(profesionDe('Estomatología')).toBe('Odontología');
  });
  it('arma las filas del Resumen con los servicios y códigos de InfoSalud', () => {
    const f = (esp: string, turno: Turno | '' = '', unidad = '') => {
      const x = filaInfoSalud(esp, turno, unidad);
      return x ? `${x.codigo} ${x.fila}` : null;
    };
    expect(f('Medicina Familiar')).toBe('99-3 Medicina de familia');
    expect(f('Medicina General y Familiar', 'vespertino')).toBe('99-53 Medicina de familia vespertino');
    expect(f('Medicina General')).toBe('99-0 Clínica general');
    expect(f('Clínica Médica, Cardiología', 'vespertino')).toBe('99-50 Clínica vespertina');
    expect(f('PEDIATRIA', 'vespertino')).toBe('199-50 Pediatría vespertina');
    expect(f('Tocoginecología y Obstetricia')).toBe('41-0 Tocoginecología');
    expect(f('Obstetricia')).toBe('42-42 Atención embarazo y parto (lic. en obstetricia)');
    expect(f('Traumatología', 'vespertino')).toBe('46-50 Ortopedia y traumatología vespertina');
    expect(f('Oftalmología')).toBe('44-0 Oftalmología');
    expect(f('Cardiología', 'vespertino')).toBe('7-0 Cardiología');
    expect(f('PSICOLOGIA INFANTIL')).toBe('57-0 Psicología - Psicopedagogía');
    expect(f('Psicología clínica')).toBe('57-0 Psicología - Psicopedagogía');
    expect(f('Psicopedagogía')).toBe('57-0 Psicología - Psicopedagogía');
    expect(f('Nutrición')).toBe('40-0 Nutrición y dietología');
    expect(f('Fonoaudiología (r)')).toBe('216-0 Fonoaudiología');
    expect(f('Trabajo social en salud (r)')).toBe('314-0 Trabajo social');
    expect(f('Guardia')).toBe('35 Emergencia - Guardia');
    expect(f('Oncología clínica')).toBe('45 Oncología');
    // Orden de InfoSalud: por código y especificación
    expect(filaInfoSalud('Cardiología')!.orden).toBeLessThan(filaInfoSalud('Medicina General')!.orden);
    expect(filaInfoSalud('Medicina General')!.orden).toBeLessThan(filaInfoSalud('Medicina Familiar')!.orden);
  });
  it('usa la unidad jerárquica cuando la especialidad es general (criterio de Juan)', () => {
    const f = (esp: string, unidad: string, turno: Turno | '' = '') => filaInfoSalud(esp, turno, unidad)?.codigo ?? null;
    // En Servicio de Clínica Médica todo va a 99, sea cual sea el título
    for (const esp of ['Médico', 'Emergentologia', 'Medicina del trabajo', 'Salud pública', 'Cirugía general'])
      expect(f(esp, 'Servicio de Clínica Médica')).withContext(esp).toBe('99-0');
    expect(f('Médico', 'Servicio de Clínica Médica', 'vespertino')).toBe('99-50');
    expect(f('Médico', 'Servicio de Medicina de Familia')).toBe('99-3');
    // Manda la especialidad si es de la lista
    expect(f('Medicina general y/o medicina de familia', 'Servicio de Pediatría')).toBe('99-3');
    expect(f('Obstetricia', 'Servicio de Tocoginecología')).toBe('42-42');
    expect(f('licenciado en obstetricia', 'Servicio de Obstetricia')).toBe('42-42');
    expect(f('Psicología (r)', 'Servicio de PPMI')).toBe('57-0');
    expect(f('trabajador social', 'Servicio de PPMI')).toBe('314-0');
    // Sin especialidad útil ni unidad: no se sabe, no va
    expect(f('Médico', '')).toBeNull();
    expect(f('Cirugía general', '')).toBeNull();
  });
  it('deja afuera lo que no es consultorio externo de InfoSalud', () => {
    for (const [esp, uni] of [
      ['Enfermería', ''],
      ['Odontología (r)', 'Servicio de Odontopediatría'],
      ['Bioquímica clínica', 'Servicio de Laboratorio'],
      ['Gestión de calidad en el laboratorio', 'Servicio de Laboratorio'],
      ['agente sanitario', ''],
      ['Médico', 'Servicio de Odontología'],
      // Odontología con otros nombres no cae en Clínica general ni en Traumatología
      ['Estomatología', 'Servicio de Clínica Médica'],
      ['Cirugía y traumatología bucomaxilofacial', ''],
      ['Ortodoncia', 'Servicio de Clínica Médica'],
      ['Odontólogo', 'Servicio de Medicina de Familia'],
    ])
      expect(filaInfoSalud(esp, '', uni)).withContext(esp).toBeNull();
  });
  it('junta ecografía y radiología en la fila Diagnóstico por imagen (Juan, 18-dic-2026)', () => {
    for (const [esp, uni] of [
      ['Radiología (r)', 'Servicio de Diagnóstico por Imágenes'],
      ['técnico radiólogo', ''],
      ['Diagnóstico por imágenes', ''],
      ['Ecografía obstétrica', ''],
      ['Médico', 'Servicio de Diagnóstico por Imágenes'],
    ]) {
      const f = filaInfoSalud(esp, 'vespertino', uni);
      expect(f?.fila).withContext(esp).toBe('Diagnóstico por imagen');
      expect(f?.codigo).withContext(esp).toBe('');
    }
    // Al final del Resumen, después de las filas con código
    expect(filaInfoSalud('Radiología')!.orden).toBeGreaterThan(filaInfoSalud('Trabajo social')!.orden);
    expect(tieneVespertino('Radiología')).toBeFalse();
  });
  it('arma las planillas de Recursos humanos con las divisiones del Resumen', () => {
    const d = (esp: string, turno: Turno | '' = '', uni = '') => {
      const x = divisionRrhh(esp, turno, uni);
      return `${x.codigo}|${x.nombre}|${x.enResumen}`;
    };
    expect(d('Medicina Familiar')).toBe('99-3|Medicina de familia|true');
    expect(d('Pediatría', 'vespertino')).toBe('199-50|Pediatría vespertina|true');
    expect(d('Médico', '', 'Servicio de Clínica Médica')).toBe('99-0|Clínica general|true');
    expect(d('Ecografía')).toBe('|Diagnóstico por imagen|true');
    // Odontología, aparte de Clínica general aunque atienda en esa unidad
    expect(d('Odontología')).toBe('|Odontología|false');
    expect(d('Estomatología', '', 'Servicio de Clínica Médica')).toBe('|Odontología|false');
    expect(d('Médico', '', 'Servicio de Odontología')).toBe('|Odontología|false');
    expect(d('Enfermería')).toBe('|Enfermería|false');
    expect(d('Bioquímica clínica')).toBe('|Laboratorio|false');
    // General sin unidad: por su especialidad de HSI
    expect(d('Médico')).toBe('|Médico|false');
    // Orden: primero las del Resumen, después odontología y el resto
    const orden = (esp: string) => divisionRrhh(esp).orden;
    expect(orden('Medicina Familiar')).toBeLessThan(orden('Radiología'));
    expect(orden('Radiología')).toBeLessThan(orden('Odontología'));
    expect(orden('Odontología')).toBeLessThan(orden('Enfermería'));
    expect(orden('Enfermería')).toBeLessThan(orden('Médico'));
  });
  it('pide turno solo en los servicios que InfoSalud separa en mañana y tarde', () => {
    for (const s of ['Medicina General', 'Medicina de Familia', 'Pediatría', 'Tocoginecología', 'Oftalmología', 'Traumatología'])
      expect(tieneVespertino(s)).withContext(s).toBeTrue();
    expect(tieneVespertino('Médico', 'Servicio de Clínica Médica')).toBeTrue();
    for (const s of ['Cardiología', 'Psicología', 'Fonoaudiología', 'Obstetricia', 'Cirugía general', 'Guardia', 'Enfermería'])
      expect(tieneVespertino(s)).withContext(s).toBeFalse();
  });
  it('suma las horas de cada fila en su profesión, con Médicos primero', () => {
    const r = horasPorProfesion([
      { servicio: 'Psicología', valores: { has: 20 } },
      { servicio: 'Clínica vespertina', valores: { has: 12, hot: 2 } },
      { servicio: 'Pediatría', valores: { has: 30.5 } },
      { servicio: 'Fonoaudiología', valores: {} },
    ]);
    expect(r.profesiones.map((p) => [p.profesion, p.asistenciales])).toEqual([
      ['Médicos', 42.5],
      ['Fonoaudiología', 0],
      ['Psicología', 20],
    ]);
    expect(r.profesiones[0].servicios.map((s) => s.servicio)).toEqual(['Clínica vespertina', 'Pediatría']);
    expect([r.asistenciales, r.otras]).toEqual([62.5, 2]);
  });
});
