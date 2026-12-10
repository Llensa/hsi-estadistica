import { normalizarDni, parseFecha } from './calculos';
import { indexarFila, normClave, texto, valor } from './columnas';
import { mesDe } from './periodo';
import type { ReporteProfesional } from './types';

/**
 * Ecografías y radiografías del mes, sacadas de HSI.
 *
 * Solo se miran las atenciones de servicios de imágenes (Diagnóstico por imágenes, Ecografía,
 * Radiología, técnico radiólogo...). El estudio sale de 'Prácticas/estudios', 'Procedimientos'
 * o 'Motivo de consulta' (HSI lo guarda en distintos lugares según quién lo cargó).
 * Solo devuelve conteos: nunca datos de pacientes.
 */

export interface ConteoEstudios {
  /** Cantidad por código del formulario */
  porCodigo: Record<string, number>;
  /** Estudios reconocidos como eco o rx pero sin renglón en el formulario: [texto, cantidad] */
  otros: [string, number][];
  /** Pacientes distintos con algún estudio de este tipo */
  pacientes: number;
}

export interface EstudiosImagen {
  eco: ConteoEstudios;
  rx: ConteoEstudios;
  /** Atenciones de servicios de imágenes donde HSI no dice qué estudio se hizo */
  sinDetalle: { eco: number; rx: number; otras: number };
  /** Atenciones de servicios de imágenes en el mes */
  atenciones: number;
}

const ES_SERVICIO_IMAGENES = /imagen|ecograf|radiolog|rayos|tomograf|mamograf/;
const ES_ECO = /ecograf|ecocardio|eco ?doppler|doppler|ultrasonograf|\beco\b/;
const ES_RX = /radiograf|radioscop|\brx\b|rayos x|mamograf|tomograf|\btac\b|seriada|colon por enema|urograf|cistograf|histerosalping|espinograf|telerradiograf/;

/** Código del formulario de Ecografía (-18-) para un texto de HSI, o null si no tiene renglón */
export function codigoEcografia(t: string): string | null {
  const s = normClave(t);
  if (!ES_ECO.test(s)) return null;
  if (/ecocardio/.test(s)) {
    if (/transesofag/.test(s)) return '18.02.03.';
    return /doppler|color/.test(s) ? '18.02.02.' : '18.02.01.';
  }
  if (/doppler/.test(s)) {
    if (/fetal/.test(s)) return '18.03.01.';
    if (/obstetric/.test(s)) return '18.03.03.';
    if (/miembro|mmii|mmss|venos|extremidad/.test(s)) return '18.03.02.';
    if (/vascular|periferic|carot|arterial/.test(s)) return '18.03.04.';
    return '18.03.05.';
  }
  if (/transvaginal|endovaginal/.test(s)) return '18.02.04.01';
  if (/transrectal/.test(s)) return '18.02.25.';
  if (/amniocent/.test(s)) return '18.01.21.';
  if (/mama/.test(s)) return '18.01.06.';
  if (/cerebr|transfontanel/.test(s)) return '18.01.07.';
  if (/ocular|oftalm|\bojo/.test(s)) return '18.01.09.';
  if (/tiroid/.test(s)) return '18.01.10.';
  if (/testic|escrot/.test(s)) return '18.01.11.';
  if (/cadera/.test(s)) return '18.02.22.';
  if (/nalga|glute/.test(s)) return '18.02.24.';
  if (/partes blandas/.test(s)) {
    return /extremidad|miembro|brazo|pierna|muslo|antebrazo/.test(s) ? '18.02.23.' : '18.02.04.02';
  }
  if (/aort/.test(s)) return '18.01.17.';
  if (/pancrea|suprarrenal/.test(s)) return '18.01.18.';
  if (/renal|rinon/.test(s)) return '18.01.16.';
  if (/vesicula|hepat|higado|biliar|esplen|bazo|torac/.test(s)) return '18.01.13.';
  if (/vesic|vejiga|prostat|suprapubic/.test(s)) return '18.01.14.';
  if (/abdom/.test(s)) return '18.01.12.';
  if (/gineco|obstet|tocogin|pelv|utero|ovari|embaraz|gestac/.test(s)) return '18.02.04.';
  return null;
}

/** Código del formulario de Radiología (34.xx) para un texto de HSI, o null si no tiene renglón */
export function codigoRadiologia(t: string): string | null {
  const s = normClave(t);
  if (!ES_RX.test(s) || ES_ECO.test(s)) return null;
  if (/tomograf|\btac\b/.test(s)) return '34. 10';
  if (/radioscop/.test(s)) return '34.01';
  if (/mamograf|mama|histerosalping/.test(s)) return '34. 06';
  if (/urograf|cistograf|uretro|renal|vesic/.test(s)) return '34. 05';
  if (/seriada|esofag|gastr|duoden|colon|abdom|transito/.test(s)) return '34. 04';
  if (/angio|cardi|coronari/.test(s)) return '34. 08';
  if (/mielograf|neumoencef/.test(s)) return '34. 07';
  if (/torax|pulmon|telerradiograf/.test(s)) return '34. 03';
  if (
    /column|cervical|dorsal|lumbar|sacro|coxis|craneo|senos paranasales|\bspn\b|rodilla|mano|muneca|dedo|pie\b|tobillo|calcaneo|hombro|codo|cadera|pelvis|femur|tibia|perone|humero|antebrazo|brazo|pierna|clavicula|costilla|parrilla|hueso|oseo|escafoides|espinograf|esqueleto/.test(
      s
    )
  ) {
    return '34. 02';
  }
  return null;
}

/** Separa por comas, sin cortar lo que está entre paréntesis */
const partes = (v: string): string[] =>
  v
    .split(/,(?![^(]*\))/)
    .map((p) => p.trim())
    .filter(Boolean);

const vacio = (): { porCodigo: Record<string, number>; otros: Map<string, number>; pacientes: Set<string> } => ({
  porCodigo: {},
  otros: new Map(),
  pacientes: new Set(),
});

export function contarEstudios(reportes: ReporteProfesional[], periodo: string): EstudiosImagen {
  const eco = vacio();
  const rx = vacio();
  const sinDetalle = { eco: 0, rx: 0, otras: 0 };
  let atenciones = 0;

  reportes.forEach((r, ri) => {
    r.filas.forEach((fila, fi) => {
      const c = indexarFila(fila);
      const servicio = normClave(texto(valor(c, 'especialidad')) || r.especialidad);
      if (!ES_SERVICIO_IMAGENES.test(servicio)) return;
      const fecha = parseFecha(valor(c, 'atencion'));
      if (!fecha || mesDe(fecha) !== periodo) return;
      atenciones++;
      const paciente = normalizarDni(valor(c, 'documento')) || `fila-${ri}-${fi}`;

      // Cada estudio cuenta una vez por atención aunque se repita en varias columnas
      const vistos = new Set<string>();
      let hubo = false;
      for (const col of ['practicas', 'procedimientos', 'motivo'] as const) {
        for (const p of partes(texto(valor(c, col)))) {
          const s = normClave(p);
          const destino = ES_ECO.test(s) ? eco : ES_RX.test(s) ? rx : null;
          if (!destino) continue;
          hubo = true;
          const codigo = destino === eco ? codigoEcografia(p) : codigoRadiologia(p);
          const clave = codigo ?? `otro:${s}`;
          if (vistos.has(clave)) continue;
          vistos.add(clave);
          destino.pacientes.add(paciente);
          if (codigo) destino.porCodigo[codigo] = (destino.porCodigo[codigo] ?? 0) + 1;
          else {
            const nombre = p.toUpperCase().slice(0, 60);
            destino.otros.set(nombre, (destino.otros.get(nombre) ?? 0) + 1);
          }
        }
      }
      if (hubo) return;
      if (/ecograf/.test(servicio)) sinDetalle.eco++;
      else if (/radiolog|rayos|tomograf|mamograf/.test(servicio)) sinDetalle.rx++;
      else sinDetalle.otras++;
    });
  });

  const cerrar = (x: ReturnType<typeof vacio>): ConteoEstudios => ({
    porCodigo: x.porCodigo,
    otros: [...x.otros.entries()].sort((a, b) => b[1] - a[1]),
    pacientes: x.pacientes.size,
  });
  return { eco: cerrar(eco), rx: cerrar(rx), sinDetalle, atenciones };
}
