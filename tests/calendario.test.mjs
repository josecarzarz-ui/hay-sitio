import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendario } from '../scripts/calendario.mjs';

const evento = { id: 1446302, dia: '2027-01-06', sello: '2026-12-28', titulo: 'Último día: limpieza', texto: 'Hasta las 13:00', url: 'https://www.contratacion.euskadi.eus/x' };
const lineas = ics => ics.replace(/\r\n /g, '').split('\r\n');

test('un evento ocupa el día entero y acaba al día siguiente', () => {
  const l = lineas(calendario('Limpieza', [{ ...evento, dia: '2026-12-31' }]));
  assert.ok(l.includes('DTSTART;VALUE=DATE:20261231'));
  assert.ok(l.includes('DTEND;VALUE=DATE:20270101'));
});

test('el identificador no cambia entre descargas, así que el móvil no duplica', () => {
  const uid = ics => lineas(ics).filter(x => x.startsWith('UID:'));
  assert.deepEqual(uid(calendario('A', [evento])), ['UID:1446302@hay-sitio']);
  assert.deepEqual(uid(calendario('B', [{ ...evento, titulo: 'Otro', dia: '2027-02-01' }])), ['UID:1446302@hay-sitio']);
});

test('las comas, los puntos y comas, las barras y los saltos van escapados', () => {
  const l = lineas(calendario('Obras, reparaciones; y más', [{ ...evento, titulo: 'a, b; c\\d', texto: 'uno\ndos' }]));
  assert.ok(l.includes('X-WR-CALNAME:Obras\\, reparaciones\\; y más'));
  assert.ok(l.includes('SUMMARY:a\\, b\\; c\\\\d'));
  assert.ok(l.includes('DESCRIPTION:uno\\ndos'));
});

test('ninguna línea pasa de 75 bytes ni parte una letra por la mitad', () => {
  const largo = 'Diseño, señalización y ñoquis a 100 € – «Ambigú» '.repeat(9).trim();
  const ics = calendario('Diseño', [{ ...evento, titulo: largo }]);
  for (const linea of ics.split('\r\n')) assert.ok(Buffer.byteLength(linea) <= 75, linea);
  assert.ok(!ics.includes('\ufffd'));
  assert.ok(lineas(ics).includes('SUMMARY:' + largo.replaceAll(',', '\\,')));
});

test('un calendario sin contratos sigue siendo un calendario válido', () => {
  const l = lineas(calendario('Limpieza', []));
  assert.equal(l[0], 'BEGIN:VCALENDAR');
  assert.equal(l.at(-2), 'END:VCALENDAR');
  assert.ok(!l.includes('BEGIN:VEVENT'));
});
