// Escribe calendarios .ics (RFC 5545). Un contrato es un aviso de día completo en su último día útil.
import { sumarDias } from './calcular.mjs';

const escapar = t => t.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
const fecha = dia => dia.replaceAll('-', '');

// Ninguna línea puede pasar de 75 bytes; la continuación empieza por un espacio.
function plegar(linea) {
  let salida = '';
  let largo = 0;
  for (const letra of linea) {
    const bytes = Buffer.byteLength(letra);
    if (largo + bytes > 75) {
      salida += '\r\n ';
      largo = 1;
    }
    salida += letra;
    largo += bytes;
  }
  return salida;
}

export function calendario(nombre, eventos) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//hay-sitio//ES',
    'METHOD:PUBLISH',
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    `X-WR-CALNAME:${escapar(nombre)}`,
    ...eventos.flatMap(e => [
      'BEGIN:VEVENT',
      `UID:${e.id}@hay-sitio`,
      `DTSTAMP:${fecha(e.sello)}T000000Z`,
      `DTSTART;VALUE=DATE:${fecha(e.dia)}`,
      `DTEND;VALUE=DATE:${fecha(sumarDias(e.dia, 1))}`,
      `SUMMARY:${escapar(e.titulo)}`,
      `DESCRIPTION:${escapar(e.texto)}`,
      `URL:${e.url}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ].map(plegar).join('\r\n');
}
