import {
  calcularDorso,
  calcularFrente,
  clasificarProblema,
  corregirDorso,
  corregirFrente,
  campoDorso,
  expandirDestino,
  revisarDiagnosticos,
  type AtencionC2,
} from './c2';
import { distancia, parecidoA, prepararTexto } from './c2-texto';

/** Datos inventados */
const at = (clave: string, problema: string, edad: number | null = 30, sexo: 'M' | 'F' | '' = 'F'): AtencionC2 => ({
  fecha: { y: 2026, m: 11, d: 18 },
  semana: '2026-46',
  clave,
  dni: clave,
  paciente: `Prueba, ${clave}`,
  sexo,
  edad,
  edadTexto: edad === null ? '' : String(edad),
  domicilio: '',
  localidad: '',
  departamento: '',
  problema,
  establecimiento: 'CS Prueba',
});

const donde = (texto: string, edad: number | null = 30) => {
  const c = clasificarProblema(texto, 'F', edad);
  return [...c.dorso, ...c.frente];
};

describe('C-2: texto de HSI', () => {
  it('expande abreviaturas y códigos CIE-10', () => {
    expect(prepararTexto('NAC')).toBe('neumonia adquirida en la comunidad');
    expect(prepararTexto('OMA derecha')).toBe('otitis media aguda derecha');
    expect(prepararTexto('J21.9')).toContain('bronquiolitis');
    expect(prepararTexto('A09X')).toContain('diarrea');
    expect(prepararTexto('Vitamina B12 baja')).toBe('vitamina b12 baja');
  });
  it('mide errores de tipeo, con letras dadas vuelta como un solo error', () => {
    expect(distancia('neumonai', 'neumonia')).toBe(1);
    expect(distancia('bronquilitis', 'bronquiolitis')).toBe(1);
    expect(distancia('hipertension', 'bronquiolitis')).toBe(3);
    expect(parecidoA('bronquilitis aguda')).toBe('bronquiolitis');
    expect(parecidoA('bronquitis aguda')).toBe('');
  });
});

describe('C-2: clasificación de diagnósticos', () => {
  it('la bronquitis (con o sin obstrucción) y el asma van a BOR; la bronquiolitis aparte', () => {
    const bor = 'Síndrome bronquial obstructivo recurrente (BOR)';
    expect(donde('Bronquitis aguda')).toEqual([bor]);
    expect(donde('J20.9')).toEqual([bor]);
    expect(donde('Bronquitis obstructiva')).toEqual([bor]);
    expect(donde('bronquitis aguda con broncoespasmo')).toEqual([bor]);
    expect(donde('SBO')).toEqual([bor]);
    expect(donde('Crisis asmática')).toEqual([bor]);
    expect(donde('Bronquiolitis aguda', 1)).toEqual(['Bronquiolitis']);
  });
  it('la bronquiolitis de 2 años o más, o sin edad, queda a revisar', () => {
    const c = clasificarProblema('Bronquiolitis', 'F', 3);
    expect([c.estado, c.dorso, c.frente, c.sugerencia]).toEqual(['revisar', [], [], 'F:Bronquiolitis']);
    expect(clasificarProblema('Bronquiolitis', 'F', null).estado).toBe('revisar');
  });
  it('entiende jerga y abreviaturas', () => {
    expect(donde('NAC')).toEqual(['Neumonía']);
    expect(donde('OMA')).toEqual(['I.R.A. media']);
    expect(donde('FAD')).toEqual(['I.R.A. alta']);
    expect(donde('Crup')).toEqual(['I.R.A. alta']);
    for (const ivas of ['IVAS', 'Ivas', 'IVA', 'IVRS', 'IRAS', 'CVAS', 'Infección de vía aérea superior']) {
      expect(donde(ivas)).withContext(ivas).toEqual(['I.R.A. alta']);
    }
    expect(donde('GEA')).toEqual(['Diarreas']);
    expect(donde('Síndrome diarreico')).toEqual(['Diarreas']);
    expect(donde('Estado gripal')).toEqual(['Enfermedad tipo influenza (ETI)']);
    expect(donde('Síndrome coqueluchoide')).toEqual(['Coqueluche']);
    expect(donde('Rinitis alérgica')).toEqual([]);
  });
  it('un error de tipeo se sugiere pero no se cuenta', () => {
    const c = clasificarProblema('neumonai', 'F', 30);
    expect([c.estado, c.dorso, c.frente, c.sugerencia]).toEqual(['revisar', [], [], 'F:Neumonía']);
  });
  it('descartado, contacto o control quedan a revisar; la sospecha se cuenta', () => {
    expect(clasificarProblema('Varicela descartada', 'F', 5).estado).toBe('revisar');
    expect(clasificarProblema('Contacto de TBC', 'F', 5).estado).toBe('revisar');
    expect(clasificarProblema('Control de neumonía', 'F', 5).estado).toBe('revisar');
    expect(donde('Sospecha de dengue')).toEqual(['Dengue']);
  });
  it('COVID-19 y lo que parece de vigilancia quedan a revisar', () => {
    expect(clasificarProblema('COVID-19', 'F', 30).estado).toBe('revisar');
    expect(clasificarProblema('IRAB', 'F', 30).estado).toBe('revisar');
    expect(clasificarProblema('Tos', 'F', 30).estado).toBe('sin-evento');
    expect(clasificarProblema('Control de niño sano', 'F', 1).estado).toBe('sin-evento');
    expect(clasificarProblema('Hipertensión arterial', 'F', 30).estado).toBe('sin-evento');
  });
  it('el diccionario propio manda sobre las reglas', () => {
    const dic = { 'bronquitis aguda': 'D:I.R.A. alta', 'faringitis aguda': '-' };
    const c = clasificarProblema('Bronquitis aguda', 'F', 30, dic);
    expect([c.estado, c.origen, c.dorso]).toEqual(['contado', 'diccionario', ['I.R.A. alta']]);
    expect(clasificarProblema('Faringitis  AGUDA', 'F', 30, dic).estado).toBe('no-notifica');
  });
  it('los eventos con par van al frente y al dorso', () => {
    expect(expandirDestino('D:Mordidos por animales domésticos')).toEqual({
      dorso: ['Mordidos por animales domésticos'],
      frente: ['Mordedura de animal'],
    });
    expect(expandirDestino('D:No existe')).toEqual({ dorso: [], frente: [] });
  });
});

describe('C-2: nada se pierde y todo se puede corregir', () => {
  const semana = [
    at('1', 'Bronquiolitis', 1),
    at('2', 'Bronquiolitis', 4),
    at('3', 'bronquitis aguda, HTA', 50),
    at('4', 'neumonai', 70),
    at('4', 'NAC', 70),
  ];
  it('cada diagnóstico aparece en la revisión, contado o no', () => {
    const r = revisarDiagnosticos(semana);
    expect(r.map((d) => [d.texto, d.estado])).toEqual([
      ['Bronquiolitis', 'revisar'],
      ['neumonai', 'revisar'],
      ['Bronquiolitis', 'contado'],
      ['bronquitis aguda', 'contado'],
      ['NAC', 'contado'],
      ['HTA', 'sin-evento'],
    ]);
  });
  it('lo asignado en el diccionario pasa al C-2', () => {
    const frente = calcularFrente(semana, { neumonai: 'F:Neumonía' });
    expect(frente.filter((c) => c.evento === 'Neumonía').length).toBe(1);
    expect(frente.find((c) => c.evento === 'Neumonía')!.diagnostico).toBe('neumonai');
  });
  it('lo escrito a mano reemplaza lo calculado en el dorso', () => {
    const dorso = calcularDorso([at('1', 'Diarrea', 30), at('2', 'GEA', 3)]);
    const corregido = corregirDorso(dorso, { [campoDorso('Diarreas', 2)]: '5', [campoDorso('Diarreas', 8)]: '' });
    const fila = corregido.flatMap((s) => s.filas).find((f) => f.nombre === 'Diarreas')!;
    expect([fila.porGrupo[2], fila.porGrupo[6], fila.total]).toEqual([5, 1, 6]);
  });
  it('el frente se corrige por caso', () => {
    const [caso] = calcularFrente([at('9', 'Sífilis')]);
    const [c] = corregirFrente([caso], { [caso.id]: { observaciones: 'Derivada', domicilio: 'Calle 1' } });
    expect([c.observaciones, c.domicilio, c.evento]).toEqual(['Derivada', 'Calle 1', 'Sífilis']);
  });
});
