import { normalizarDni, parseFecha } from './calculos';
import { esVacio, indexarFila, normClave, texto, valor } from './columnas';
import { mesDe, servicioDe } from './periodo';
import type { ReporteProfesional } from './types';

/**
 * Cobertura de las atenciones del mes según 'Obra social/Prepaga' de HSI.
 * El Programa Sumar no es una obra social: se cuenta aparte. Solo conteos.
 */

/**
 * Valores de 'Obra social/Prepaga' que significan "no tiene cobertura".
 * Se comparan normalizados (sin tildes ni signos). Agregá los que use tu HSI.
 */
const SIN_COBERTURA = new Set(
  [
    '-', '--', '0', 'no', 'ninguna', 'ninguno', 'no tiene', 'no posee', 'sin obra social',
    'sin cobertura', 'sin os', 's d', 'n a', 'sd', 'na',
  ].map(normClave)
);

export type Cobertura = 'obra' | 'sumar' | 'sin';

export function tipoCobertura(v: unknown): Cobertura {
  if (esVacio(v)) return 'sin';
  const n = normClave(texto(v));
  if (n === '' || SIN_COBERTURA.has(n)) return 'sin';
  return /\bsumar\b|plan nacer/.test(n) ? 'sumar' : 'obra';
}

export interface Conteo {
  atenciones: number;
  pacientes: number;
}

export interface FilaObraSocial extends Conteo {
  nombre: string;
  /** Atenciones sin número de afiliado (hace falta para facturar) */
  sinAfiliado: number;
}

export interface FilaServicioCobertura {
  servicio: string;
  obra: number;
  sumar: number;
  sin: number;
}

export interface ResumenCobertura {
  total: Conteo;
  porTipo: Record<Cobertura, Conteo>;
  /** Obras sociales y prepagas (sin el Programa Sumar), de mayor a menor */
  obras: FilaObraSocial[];
  porServicio: FilaServicioCobertura[];
}

export function resumirCobertura(reportes: ReporteProfesional[], periodo: string): ResumenCobertura {
  const pacientes = { total: new Set<string>(), obra: new Set<string>(), sumar: new Set<string>(), sin: new Set<string>() };
  const atenciones = { total: 0, obra: 0, sumar: 0, sin: 0 };
  const obras = new Map<string, { nombre: string; atenciones: number; sinAfiliado: number; pacientes: Set<string> }>();
  const servicios = new Map<string, FilaServicioCobertura>();

  reportes.forEach((r, ri) => {
    r.filas.forEach((fila, fi) => {
      const c = indexarFila(fila);
      const fecha = parseFecha(valor(c, 'atencion'));
      if (!fecha || mesDe(fecha) !== periodo) return;
      const os = valor(c, 'obraSocial');
      const tipo = tipoCobertura(os);
      const paciente = normalizarDni(valor(c, 'documento')) || `fila-${ri}-${fi}`;

      atenciones.total++;
      atenciones[tipo]++;
      pacientes.total.add(paciente);
      pacientes[tipo].add(paciente);

      const servicio = texto(valor(c, 'especialidad')) || servicioDe(r);
      const s = servicios.get(servicio) ?? { servicio, obra: 0, sumar: 0, sin: 0 };
      s[tipo]++;
      servicios.set(servicio, s);

      if (tipo !== 'obra') return;
      const nombre = texto(os);
      const clave = normClave(nombre);
      const g = obras.get(clave) ?? { nombre, atenciones: 0, sinAfiliado: 0, pacientes: new Set<string>() };
      g.atenciones++;
      if (esVacio(valor(c, 'afiliado'))) g.sinAfiliado++;
      g.pacientes.add(paciente);
      obras.set(clave, g);
    });
  });

  const conteo = (k: keyof typeof atenciones): Conteo => ({ atenciones: atenciones[k], pacientes: pacientes[k].size });
  return {
    total: conteo('total'),
    porTipo: { obra: conteo('obra'), sumar: conteo('sumar'), sin: conteo('sin') },
    obras: [...obras.values()]
      .map((g) => ({ nombre: g.nombre, atenciones: g.atenciones, pacientes: g.pacientes.size, sinAfiliado: g.sinAfiliado }))
      .sort((a, b) => b.atenciones - a.atenciones || a.nombre.localeCompare(b.nombre, 'es')),
    porServicio: [...servicios.values()].sort(
      (a, b) => b.obra + b.sumar + b.sin - (a.obra + a.sumar + a.sin) || a.servicio.localeCompare(b.servicio, 'es')
    ),
  };
}
