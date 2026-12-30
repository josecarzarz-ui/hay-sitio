import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { OFICIOS } from '../scripts/calcular.mjs';
import { construir } from '../scripts/paginas.mjs';
import es from '../textos/es.mjs';

const abierto = (id, otros) => ({ id, titulo: `Contrato ${id}`, org: 1, zona: 'bizkaia', importe: 34085.4, cierre: '2027-01-18T13:00', cambiado: '2026-12-20', cpv: '90911200', lotes: false, url: `https://www.contratacion.euskadi.eus/es/${id}`, ...otros });
const historico = (veces, otros) => Array.from({ length: veces }, () => ({ org: 1, cpv: '90910000', n: 1, base: 100, precio: 97, ...otros }));
const DATOS = {
  actualizado: '2026-12-30T17:29',
  organismos: { 1: 'Ayuntamiento de Basauri', 2: 'Agencia <A & B>' },
  historico: [...historico(15), ...historico(5, { n: 4, precio: 70 }), ...historico(5, { org: 2, cpv: '79341000' })],
  abiertos: [
    abierto(1, { titulo: 'Redes', cpv: '79341000', org: 2, zona: 'capv', cierre: '2027-01-07T00:00', lotes: true }),
    abierto(2, { titulo: 'Limpieza <script>alert("x")</script> & «más»' }),
    abierto(3, { titulo: 'Ya cerrado', cierre: '2026-12-30T17:29' }),
  ],
};

let web;
const leer = async archivo => (await readFile(join(web, archivo), 'utf8')).replaceAll('\u00a0', ' ');
const tarjeta = async (archivo, id) => (await leer(archivo)).match(new RegExp(`<li[^>]*id="c${id}"[\\s\\S]*?</li>`))?.[0];

before(async () => {
  web = join(await mkdtemp(join(tmpdir(), 'web-')), 'web');
  await construir(DATOS, web);
});

test('todos los oficios tienen nombre', () => {
  assert.deepEqual(Object.keys(es.oficios), OFICIOS);
});

test('un contrato enseña importe, plazo, organismo y cuántas empresas suelen ir', async () => {
  const t = await tarjeta('index.html', 2);
  for (const dato of ['34.085 €', 'Último día: lunes 18 de enero, hasta las 13:00', 'Ayuntamiento de Basauri', 'Bizkaia', 'Suele presentarse 1 empresa.', 'De 20 contratos parecidos de este organismo, 15 tuvieron una sola (75 %).']) assert.ok(t.includes(dato), dato);
  assert.ok(t.includes('href="https://www.contratacion.euskadi.eus/es/2"'));
});

test('un título con código no se ejecuta', async () => {
  const pagina = await leer('index.html');
  assert.ok(!pagina.includes('<script>alert'));
  assert.ok(pagina.includes('Limpieza &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; «más»'));
  assert.ok((await tarjeta('index.html', 1)).includes('Agencia &lt;A &amp; B&gt;'));
});

test('si cierra a las 00:00, la web y el calendario dicen el día anterior', async () => {
  assert.ok((await tarjeta('index.html', 1)).includes('Último día: miércoles 6 de enero, hasta medianoche'));
  const ics = await leer('calendarios/1.ics');
  assert.match(ics, /DTSTART;VALUE=DATE:20270106\r\n/);
  assert.match(ics, /SUMMARY:Plazo \(medianoche\): Redes\r\n/);
});

test('con pocos contratos parecidos no se da ninguna cifra', async () => {
  const t = await tarjeta('index.html', 1);
  assert.ok(t.includes('Solo hay 5 contratos parecidos en los dos últimos años.'));
  assert.ok(!t.includes(' %') && !t.includes('#silla'));
  assert.ok(t.includes(es.index.lotes));
});

test('sale primero el que suele tener menos candidatos y no salen los cerrados', async () => {
  assert.deepEqual([...(await leer('index.html')).matchAll(/<li[^>]*id="c(\d+)"/g)].map(m => m[1]), ['2', '1']);
});

test('hay un calendario por oficio, también de los que no tienen contratos', async () => {
  for (const oficio of OFICIOS) assert.match(await leer(`calendarios/${oficio}.ics`), /^BEGIN:VCALENDAR/);
  assert.match(await leer('calendarios/limpieza.ics'), /UID:2@/);
  assert.doesNotMatch(await leer('calendarios/limpieza.ics'), /UID:[13]@/);
  assert.doesNotMatch(await leer('calendarios/comidas.ics'), /VEVENT/);
});

test('la página de precios enseña la rebaja y solo organismos con 12 contratos o más', async () => {
  const pagina = await leer('precios.html');
  assert.match(pagina, /1 empresa[\s\S]*?3 %[\s\S]*?3 o más[\s\S]*?30 %/);
  assert.ok(pagina.includes('Ayuntamiento de Basauri'));
  assert.ok(!pagina.includes('Agencia &lt;A'));
});

test('las tablas se siguen leyendo como tablas cuando el móvil las recoloca', async () => {
  const pagina = await leer('precios.html');
  assert.equal(pagina.match(/<(table|thead|tbody|tr|th|td)\b(?![^>]* role=)[^>]*>/g), null);
  for (const papel of ['table', 'rowgroup', 'row', 'columnheader', 'rowheader', 'cell']) assert.ok(pagina.includes(` role="${papel}"`), papel);
});

test('ningún enlace interno está roto y nada se carga de otra web', async () => {
  const paginas = (await readdir(web, { recursive: true })).filter(f => f.endsWith('.html'));
  assert.deepEqual(paginas.toSorted(), ['datos.html', 'index.html', 'precios.html']);
  for (const pagina of paginas) {
    const html = await leer(pagina);
    for (const [, atributo, destino] of html.matchAll(/ (href|src)="([^"#?]+)[^"]*"/g)) {
      if (/^https:/.test(destino)) assert.equal(atributo, 'href', `${pagina} carga ${destino}`);
      else assert.ok(existsSync(join(web, dirname(pagina), destino)), `${pagina} → ${destino}`);
    }
    assert.doesNotMatch(html, /<link[^>]+https:|undefined|NaN|\[object/);
  }
});

test('todo lo que busca el programa del navegador está en alguna página', async () => {
  const paginas = (await Promise.all(['index', 'precios', 'datos'].map(p => leer(`${p}.html`)))).join('');
  const buscados = [...(await leer('app.js')).matchAll(/\$\('#([\w-]+)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(buscados)].filter(id => !paginas.includes(` id="${id}"`)), []);
  assert.ok(buscados.length > 10);
});

test('al reconstruir desaparece lo del día anterior', async () => {
  await construir({ ...DATOS, abiertos: DATOS.abiertos.slice(0, 1) }, web);
  assert.ok(!existsSync(join(web, 'calendarios/2.ics')));
  assert.ok(existsSync(join(web, 'calendarios/1.ics')));
  assert.ok(!existsSync(`${web}.nueva`));
});
