import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerFicha, oficioDe, OFICIOS, crearParecidos, resumir, rebajas, ordenar, ultimoDia } from '../scripts/calcular.mjs';

const ficha = nombre => readFileSync(new URL(nombre, import.meta.url), 'utf8');
const contratos = (veces, datos) => Array.from({ length: veces }, () => ({ org: 1, cpv: '79341000', n: 1, ...datos }));

test('de la ficha sale el tipo de trabajo principal, aunque no sea el primero', () => {
  assert.equal(leerFicha(ficha('ficha-es.html')).cpv, '92331210');
});

test('si ningún tipo de trabajo está marcado como principal, vale el primero', () => {
  assert.equal(leerFicha(ficha('ficha-es.html').replace('(Principal)', '')).cpv, '85311300');
});

test('el cierre es el de las ofertas, con su hora, y no el de las consultas', () => {
  assert.equal(leerFicha(ficha('ficha-es.html')).cierre, '2027-01-07T00:00');
});

test('el título sale de la ficha', () => {
  assert.equal(leerFicha(ficha('ficha-es.html')).titulo, 'Servicio para adolescentes del municipio de Eskoriatza. (GAZTELEKU)');
});

test('el título descodifica acentos, comillas y signos', () => {
  const con = titulo => leerFicha(ficha('ficha-es.html').replace(/<p>Servicio para adolescentes[^<]*<\/p>/, `<p>${titulo}</p>`)).titulo;
  assert.equal(con('Dise&ntilde;o &ldquo;Ambig&uuml;&rdquo; &amp; m&aacute;s\n  &ndash; 5 &lt; 6 &#8364;'), 'Diseño “Ambigü” & más – 5 < 6 €');
  assert.equal(con('T&iacute;tulo con &rarezas;'), null, 'un signo desconocido no se enseña a medias');
});

test('se sabe si el contrato va dividido en lotes', () => {
  assert.equal(leerFicha(ficha('ficha-es.html')).lotes, false);
  assert.equal(leerFicha(ficha('ficha-es.html').replace(/(en lotes<\/div>\s*<div[^>]*>)No/, '$1S&iacute;')).lotes, true);
});

test('una página que no es una ficha devuelve huecos, no inventos', () => {
  assert.deepEqual(leerFicha('<html><body>Mantenimiento</body></html>'), { titulo: null, cpv: null, cierre: null, lotes: false });
});

test('cada tipo de trabajo cae en su oficio y manda el prefijo más largo', () => {
  assert.equal(oficioDe('79530000'), 'comunicacion');
  assert.equal(oficioDe('79512000'), 'otros');
  assert.equal(oficioDe('79110000'), 'asesoria');
  assert.equal(oficioDe('92331210'), 'deporte');
  assert.equal(oficioDe('92310000'), 'cultura');
  assert.equal(oficioDe('90911200'), 'limpieza');
  assert.equal(oficioDe('90511100'), 'residuos');
  assert.equal(oficioDe('00000000'), 'otros');
  for (let i = 0; i < 1000; i++) assert.ok(OFICIOS.includes(oficioDe(String(i).padStart(3, '0') + '00000')));
});

test('con 12 parecidos del mismo organismo se usan solo esos', () => {
  const h = [...contratos(9), ...contratos(3, { n: 4 }), ...contratos(100, { org: 2, n: 9 })];
  assert.deepEqual(crearParecidos(h)('79340000', 1), { n: 12, solo: 0.75, mediana: 1, mismoOrganismo: true });
});

test('con 11 del mismo organismo se pasa a los de todos los organismos', () => {
  const h = [...contratos(11), ...contratos(11, { org: 2, n: 3 })];
  assert.deepEqual(crearParecidos(h)('79340000', 1), { n: 22, solo: 0.5, mediana: 2, mismoOrganismo: false });
});

test('con menos de 12 en total no hay porcentaje, solo cuántos hay', () => {
  assert.deepEqual(crearParecidos(contratos(11))('79340000', 1), { n: 11 });
  assert.deepEqual(crearParecidos([])('79340000', 1), { n: 0 });
});

test('otro tipo de trabajo no cuenta como parecido', () => {
  assert.deepEqual(crearParecidos(contratos(20, { cpv: '90911200' }))('79340000', 1), { n: 0 });
});

test('el resumen de un grupo cuenta empresas y rebaja por separado', () => {
  const h = [...contratos(2, { base: 100, precio: 90 }), ...contratos(1, { n: 3, base: 100, precio: 70 }), ...contratos(1, { n: 2 })];
  assert.deepEqual(resumir(h), { n: 4, solo: 0.5, mediana: 1.5, nRebaja: 3, rebaja: 0.1 });
});

test('la rebaja se agrupa en una, dos y tres o más empresas', () => {
  const h = [...contratos(3, { base: 100, precio: 97 }), ...contratos(1, { n: 2, base: 100, precio: 90 }), ...contratos(1, { n: 3, base: 100, precio: 80 }), ...contratos(1, { n: 8, base: 100, precio: 60 })];
  assert.deepEqual(rebajas(h).map(r => [r.empresas, r.n, +r.rebaja.toFixed(4)]), [[1, 3, 0.03], [2, 1, 0.1], [3, 2, 0.3]]);
});

test('un importe imposible no entra en la rebaja', () => {
  const una = (base, precio) => resumir(contratos(1, { base, precio })).nRebaja;
  assert.equal(una(100, 102), 1);
  assert.equal(una(100, 102.1), 0);
  assert.equal(una(100, 10), 1);
  assert.equal(una(100, 9.9), 0);
  assert.equal(una(0, 50), 0);
  assert.equal(una(100, undefined), 0);
});

test('primero los que suelen tener menos candidatos; los que no se sabe, al final', () => {
  const c = (id, p, cierre) => ({ id, p, cierre });
  const lista = [c('sin', { n: 3 }, '2027-01-01'), c('poco', { solo: 0.2, mediana: 3 }, '2027-01-01'), c('tarde', { solo: 0.5, mediana: 1 }, '2027-02-01'), c('pronto', { solo: 0.5, mediana: 1 }, '2027-01-02'), c('mas', { solo: 0.5, mediana: 2 }, '2027-01-01')];
  assert.deepEqual(ordenar(lista).map(x => x.id), ['pronto', 'tarde', 'mas', 'poco', 'sin']);
});

test('si cierra a las 00:00, el último día útil es el anterior', () => {
  assert.equal(ultimoDia('2027-01-07T00:00'), '2027-01-06');
  assert.equal(ultimoDia('2027-01-01T00:00'), '2026-12-31');
  assert.equal(ultimoDia('2027-01-07T00:01'), '2027-01-07');
});
