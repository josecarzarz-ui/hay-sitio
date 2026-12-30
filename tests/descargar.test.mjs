import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { actualizar, descargar } from '../scripts/descargar.mjs';

const FICHA = readFileSync(new URL('ficha-es.html', import.meta.url));
const AHORA = new Date('2026-12-30T16:00:00Z');

// Un servicio como el oficial, en pequeño: 45 anuncios cerrados y 11 abiertos, en páginas de 50.
async function servicioSimulado(t, { cambiar = {}, estropear = () => false } = {}) {
  const pedidas = [];
  const servidor = createServer((pedido, respuesta) => {
    const url = new URL(pedido.url, 'http://x');
    pedidas.push(url);
    const estropeada = estropear(url, pedidas);
    if (typeof estropeada === 'number') return respuesta.writeHead(estropeada).end();
    if (url.pathname.startsWith('/web/')) return respuesta.end(estropeada ? '<html>Mantenimiento</html>' : FICHA);
    const recurso = url.pathname.replace('/api/', '');
    const todos = url.searchParams.get('contract-procedure-type-id') > 1 ? [] : listas[recurso];
    const pagina = Number(url.searchParams.get('currentPage'));
    const items = todos.slice((pagina - 1) * 50, pagina * 50);
    respuesta.end(JSON.stringify({ totalItems: todos.length, totalPages: Math.ceil(todos.length / 50), ...(items.length && { items: estropeada ? items.slice(1) : items }) }));
  });
  await new Promise(listo => servidor.listen(0, '127.0.0.1', listo));
  t.after(() => servidor.close());
  const raiz = `http://127.0.0.1:${servidor.address().port}/`;

  const anuncios = Array.from({ length: 56 }, (_, i) => ({
    id: i + 1,
    object: `Servicio ${i + 1}`,
    firstPublicationDate: '2026-02-01',
    lastPublicationDate: '2026-12-28',
    contractingAuthority: { id: 7, name: 'Ayuntamiento de Eskoriatza', scope: 'GIPUZKOA' },
    contractProcedureStatus: { id: i < 45 ? 8 : 3 },
    budgetWithoutVAT: 1000,
    numberBidders: i < 45 ? 2 : null,
    mainEntityOfPage: `${raiz}web/es/contenidos/${i + 1}/es_doc/index.html`,
    ...cambiar[i + 1],
  }));
  const contratos = anuncios.slice(0, 45).map(a => ({
    id: `c${a.id}`, CPV: '92331210-5', awardAmountWithoutVAT: 900,
    _links: { contractingNotice: { href: `${raiz}api/contracting-notices/${a.id}` } },
  }));
  contratos.push({ ...contratos[0], id: 'c1-segundo-lote' });
  const listas = {
    'contracting-notices': anuncios,
    contracts: contratos,
    'contracting-authorities': [{ id: 7, name: 'Eskoriatza' }],
  };
  return { api: `${raiz}api/`, web: `${raiz}web/`, espera: 1, minimos: { anuncios: 50, contratos: 40, organismos: 1 }, pedidas };
}

test('un contrato abierto junta el servicio de datos y la ficha oficial', async t => {
  const servicio = await servicioSimulado(t);
  const datos = await descargar(servicio, AHORA);
  const { abiertos, actualizado, organismos } = datos;
  assert.deepEqual(Object.keys(datos), ['actualizado', 'abiertos', 'historico', 'organismos']);
  assert.equal(abiertos.length, 11);
  assert.deepEqual(abiertos[0], {
    id: 46,
    titulo: 'Servicio para adolescentes del municipio de Eskoriatza. (GAZTELEKU)',
    org: 7,
    zona: 'gipuzkoa',
    importe: 1000,
    cierre: '2027-01-07T00:00',
    cambiado: '2026-12-28',
    cpv: '92331210',
    lotes: false,
    url: `${servicio.web}es/contenidos/46/es_doc/index.html`,
  });
  assert.equal(actualizado, '2026-12-30T17:00', 'la hora es la de Madrid');
  assert.deepEqual(organismos, { 7: 'Eskoriatza' });
});

test('no se pide lo que la web no enseña: ni fichas ni nombres en euskera', async t => {
  const servicio = await servicioSimulado(t);
  await descargar(servicio, AHORA);
  assert.deepEqual(servicio.pedidas.filter(u => u.pathname.includes('/eu/') || u.searchParams.get('lang') === 'BASQUE').map(String), []);
});

test('el histórico lleva empresas e importes, y sin importes si hay varios contratos', async t => {
  const { historico } = await descargar(await servicioSimulado(t), AHORA);
  assert.equal(historico.length, 45);
  assert.deepEqual(historico[0], { org: 7, cpv: '92331210', n: 2 });
  assert.deepEqual(historico[1], { org: 7, cpv: '92331210', n: 2, base: 1000, precio: 900 });
});

test('lo anunciado hace más de dos años no entra en el histórico', async t => {
  const servicio = await servicioSimulado(t, { cambiar: { 1: { firstPublicationDate: '2024-12-29' }, 2: { firstPublicationDate: '2024-12-30' } } });
  assert.equal((await descargar(servicio, AHORA)).historico.length, 44);
  assert.equal(servicio.pedidas[0].searchParams.get('publication-date.gt'), '2024-12-29');
});

test('un 29 de febrero también se pide una fecha que existe', async t => {
  const servicio = await servicioSimulado(t);
  await descargar(servicio, new Date('2028-02-29T12:00:00Z'));
  assert.equal(servicio.pedidas[0].searchParams.get('publication-date.gt'), '2026-02-28');
});

test('el organismo de pruebas y los enlaces a otras webs no salen', async t => {
  const servicio = await servicioSimulado(t, { cambiar: {
    50: { contractingAuthority: { id: 1, name: 'Poder ficticio KPE', scope: 'CAPV' } },
    51: { mainEntityOfPage: 'https://example.com/es/contenidos/51/es_doc/index.html' },
  } });
  const ids = (await descargar(servicio, AHORA)).abiertos.map(a => a.id);
  assert.deepEqual(ids, [46, 47, 48, 49, 52, 53, 54, 55, 56]);
});

test('un identificador que no es un número no sale, porque da nombre a un archivo', async t => {
  const servicio = await servicioSimulado(t, { cambiar: { 50: { id: '../../fuera' } } });
  assert.deepEqual((await descargar(servicio, AHORA)).abiertos.map(a => a.id), [46, 47, 48, 49, 51, 52, 53, 54, 55, 56]);
});

test('si una petición falla se repite', async t => {
  const servicio = await servicioSimulado(t, { estropear: (url, pedidas) => (pedidas.length <= 2 ? 503 : false) });
  assert.equal((await descargar(servicio, AHORA)).abiertos.length, 11);
});

const conArchivo = async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'contratos-'));
  await writeFile(join(carpeta, 'datos.json'), 'lo de ayer');
  return carpeta;
};

test('si faltan datos de una página, lo de ayer no se toca', async t => {
  const servicio = await servicioSimulado(t, { estropear: url => url.pathname.endsWith('contracts') });
  const carpeta = await conArchivo();
  await assert.rejects(actualizar(servicio, join(carpeta, 'datos.json'), AHORA), /contracts: han llegado 45 de 46/);
  assert.equal(await readFile(join(carpeta, 'datos.json'), 'utf8'), 'lo de ayer');
  assert.deepEqual(await readdir(carpeta), ['datos.json']);
});

test('si llega muy poco, lo de ayer no se toca', async t => {
  const servicio = await servicioSimulado(t);
  servicio.minimos.anuncios = 57;
  const carpeta = await conArchivo();
  await assert.rejects(actualizar(servicio, join(carpeta, 'datos.json'), AHORA), /anuncios: 56, y se esperaban al menos 57/);
  assert.equal(await readFile(join(carpeta, 'datos.json'), 'utf8'), 'lo de ayer');
});

test('si cambia el formato de las fichas, lo de ayer no se toca', async t => {
  const rotas = n => ({ estropear: url => new RegExp(`/es/contenidos/(${Array.from({ length: n }, (_, i) => 46 + i).join('|')})/`).test(url.pathname) });
  assert.equal((await descargar(await servicioSimulado(t, rotas(1)), AHORA)).abiertos.length, 10, 'una ficha suelta ilegible solo se salta');
  const caida = { estropear: url => (url.pathname.includes('/es/contenidos/46/') ? 404 : false) };
  assert.equal((await descargar(await servicioSimulado(t, caida), AHORA)).abiertos.length, 10, 'una ficha suelta que no responde, también');
  const carpeta = await conArchivo();
  await assert.rejects(actualizar(await servicioSimulado(t, rotas(2)), join(carpeta, 'datos.json'), AHORA), /9 de 11 fichas/);
  assert.equal(await readFile(join(carpeta, 'datos.json'), 'utf8'), 'lo de ayer');
});

test('en una copia recién bajada, sin carpeta de datos, también se guardan', async t => {
  const archivo = join(await mkdtemp(join(tmpdir(), 'contratos-')), 'datos', 'datos.json');
  await actualizar(await servicioSimulado(t), archivo, AHORA);
  assert.equal(JSON.parse(await readFile(archivo, 'utf8')).abiertos.length, 11);
});

test('con todo bien, los datos nuevos sustituyen a los de ayer', async t => {
  const carpeta = await conArchivo();
  await actualizar(await servicioSimulado(t), join(carpeta, 'datos.json'), AHORA);
  assert.equal(JSON.parse(await readFile(join(carpeta, 'datos.json'), 'utf8')).abiertos.length, 11);
  assert.deepEqual(await readdir(carpeta), ['datos.json']);
});
