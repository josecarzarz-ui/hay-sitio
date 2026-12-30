// Cálculos sin efectos: aquí se decide qué se enseña y en qué orden.

export const MINIMO = 12; // con menos contratos parecidos, un porcentaje no dice nada

// Prefijos del CPV (la clasificación europea de tipos de trabajo). Gana el más largo.
const PREFIJOS = {
  informatica: '72 48 302 325 503 642',
  comunicacion: '793 7952 7953 7954 798 7993 7996 7997 921 922 924 22',
  cultura: '92 7995 79995 513 246 323 373',
  deporte: '926 9233 552 374 375',
  formacion: '80',
  cuidados: '85 33 719 753',
  limpieza: '909 906 9831',
  residuos: '90 65',
  jardines: '77 852 03',
  arquitectura: '71',
  mantenimiento: '50 51 45 42 43 44 39 38 32 31 09',
  transporte: '60 63 641 34',
  comidas: '55 15',
  seguridad: '797 35',
  asesoria: '79 73 75 66 70 982',
  seguros: '665',
  otros: '795 799',
};
export const OFICIOS = Object.keys(PREFIJOS);
const POR_PREFIJO = new Map(OFICIOS.flatMap(o => PREFIJOS[o].split(' ').map(p => [p, o])));

export function oficioDe(cpv) {
  for (let n = cpv.length; n > 1; n--) {
    const oficio = POR_PREFIJO.get(cpv.slice(0, n));
    if (oficio) return oficio;
  }
  return 'otros';
}

const SIGNOS = {
  quot: '"', amp: '&', lt: '<', gt: '>', apos: "'", euro: '€', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’',
  ldquo: '“', rdquo: '”', bdquo: '„', sbquo: '‚', bull: '•', hellip: '…', trade: '™', minus: '−', le: '≤', ge: '≥',
};
// Los 96 signos del 160 al 255, en orden.
'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'
  .split(' ').forEach((nombre, i) => { SIGNOS[nombre] = String.fromCharCode(160 + i); });

function texto(html) {
  let entendido = true;
  const limpio = html.replace(/<[^>]+>/g, ' ').replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (_, decimal, hexadecimal, nombre) => {
    if (nombre) return SIGNOS[nombre] ?? ((entendido = false), '');
    return String.fromCodePoint(decimal ? Number(decimal) : parseInt(hexadecimal, 16));
  }).replace(/\s+/g, ' ').trim();
  return entendido && limpio ? limpio : null;
}

// La ficha oficial es la única que da la hora de cierre y el tipo de trabajo.
export function leerFicha(html) {
  const titulo = html.match(/Objeto del contrato<\/dt>\s*<dd>([\s\S]*?)<\/dd>/);
  const tipos = [...html.matchAll(/>CPV<\/div>\s*<div[^>]*>\s*(\d{8})-\d([\s\S]*?)<\/div>/g)];
  const principal = tipos.find(t => /\(Principal\)/.test(t[2])) ?? tipos[0];
  const cierre = html.match(/presentaci&oacute;n de ofertas o solicitudes de participaci&oacute;n<\/div>\s*<div[^>]*>\s*(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)/);
  return {
    titulo: titulo && texto(titulo[1]),
    cpv: principal?.[1] ?? null,
    cierre: cierre && `${cierre[3]}-${cierre[2]}-${cierre[1]}T${cierre[4]}`,
    lotes: /Divisi&oacute;n en lotes<\/div>\s*<div[^>]*>\s*S&iacute;/.test(html),
  };
}

function mediana(numeros) {
  const o = numeros.toSorted((a, b) => a - b);
  const medio = o.length >> 1;
  return o.length % 2 ? o[medio] : (o[medio - 1] + o[medio]) / 2;
}

const rebaja = ({ base, precio }) => (base > 0 && precio > 0 ? (base - precio) / base : NaN);

export function resumir(contratos) {
  const r = contratos.map(rebaja).filter(x => x >= -0.02 && x <= 0.9);
  return {
    n: contratos.length,
    solo: contratos.filter(c => c.n === 1).length / contratos.length,
    mediana: mediana(contratos.map(c => c.n)),
    nRebaja: r.length,
    rebaja: r.length ? mediana(r) : null,
  };
}

export function rebajas(contratos) {
  return [1, 2, 3].map(empresas => {
    const { nRebaja, rebaja } = resumir(contratos.filter(c => Math.min(c.n, 3) === empresas));
    return { empresas, n: nRebaja, rebaja };
  });
}

export function crearParecidos(historico) {
  const grupos = Map.groupBy(historico, c => c.cpv.slice(0, 3));
  return (cpv, org) => {
    const todos = grupos.get(cpv.slice(0, 3)) ?? [];
    const suyos = todos.filter(c => c.org === org);
    const mismoOrganismo = suyos.length >= MINIMO;
    if (!mismoOrganismo && todos.length < MINIMO) return { n: todos.length };
    const { n, solo, mediana } = resumir(mismoOrganismo ? suyos : todos);
    return { n, solo, mediana, mismoOrganismo };
  };
}

export const ordenar = contratos => contratos.toSorted((a, b) =>
  (b.p.solo ?? -1) - (a.p.solo ?? -1) || (a.p.mediana ?? 0) - (b.p.mediana ?? 0) || a.cierre.localeCompare(b.cierre));

export function ultimoDia(cierre) {
  const [dia, hora] = cierre.split('T');
  return hora === '00:00' ? sumarDias(dia, -1) : dia;
}

export function sumarDias(dia, n) {
  const fecha = new Date(`${dia}T00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + n);
  return fecha.toISOString().slice(0, 10);
}
