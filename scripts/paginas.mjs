// Escribe la web entera a partir de datos/datos.json.
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearParecidos, MINIMO, OFICIOS, oficioDe, ordenar, rebajas, resumir, ultimoDia } from './calcular.mjs';
import { calendario } from './calendario.mjs';
import es from '../textos/es.mjs';

const esc = texto => String(texto).replace(/[&<>"]/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);
const numero = (t, n) => new Intl.NumberFormat(t.lang).format(n);
const euros = (t, n) => new Intl.NumberFormat(t.lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const parrafos = lista => lista.map(p => `<p>${p}</p>`).join('\n');
const puntos = lista => `<ul>\n${lista.map(p => `<li>${p}</li>`).join('\n')}\n</ul>`;
const opciones = pares => pares.map(([valor, nombre]) => `<option value="${valor}">${nombre}</option>`).join('');

// El móvil recoloca las celdas con CSS y Safari deja entonces de leerlas como una tabla. Los papeles se lo recuerdan.
const PAPELES = { table: 'table', thead: 'rowgroup', tbody: 'rowgroup', tr: 'row', td: 'cell', 'th scope="col"': 'columnheader', 'th scope="row"': 'rowheader' };
const conPapeles = html => html.replace(/<(table|thead|tbody|tr|td|th scope="(?:col|row)")(?=[ >])/g, (todo, celda) => `${todo} role="${PAPELES[celda]}"`);

// Una fila de sillas: las ocupadas y, si hace falta, las libres.
function sillas(ocupadas, libres = 0, clase = 'sillas') {
  const todas = Array.from({ length: ocupadas + libres }, (_, i) => `<use href="#silla" x="${i * 23}" width="22" height="26"${i < ocupadas ? '' : ' class="libre"'}/>`);
  return `<svg class="${clase}" viewBox="0 0 ${todas.length * 23} 26" aria-hidden="true">${todas.join('')}</svg>`;
}

function marco(t, datos, pagina, { titulo, descripcion, frente, cuerpo }) {
  const menu = Object.entries(t.menu).map(([p, nombre]) => `<a href="${p}.html"${p === pagina ? ' aria-current="page"' : ''}>${nombre}</a>`).join('\n');
  return `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · ${t.nombre}</title>
<meta name="description" content="${descripcion}">
<meta name="theme-color" content="#ffd21f">
<link rel="icon" href="icono.svg" type="image/svg+xml">
<link rel="stylesheet" href="estilo.css">
<noscript><style>.con-js{display:none}</style></noscript>
<script src="app.js" defer></script>
</head>
<body data-actualizado="${datos.actualizado}">
<svg hidden><symbol id="silla" viewBox="0 0 22 26"><path d="M3 2h5v11h11v11h-5v-6H8v6H3z"/></symbol></svg>
<a class="saltar" href="#contenido">${t.saltar}</a>
<header class="cabecera">
<div class="ancho">
<a class="marca" href="index.html">${sillas(1)}${t.nombre}</a>
<nav>
${menu}
</nav>
</div>
</header>
<main id="contenido">
<div class="frente">
<div class="ancho">
<h1>${titulo}</h1>
${frente}
</div>
</div>
<div class="ancho">
<p class="viejo" id="viejo" hidden>${t.viejo}</p>
${cuerpo}
</div>
</main>
<footer>
<div class="ancho">
<p>${t.pie(t.momento(...datos.actualizado.split('T')))}</p>
<p>${t.independiente}</p>
</div>
</footer>
</body>
</html>
`;
}

const cuantasEmpresas = (t, p) => (p.solo === undefined ? t.index.pocos(p.n) : t.index.suele(p.mediana));

function tarjeta(t, datos, c) {
  const sitio = c.p.solo === undefined
    ? `<p>${cuantasEmpresas(t, c.p)}</p>`
    : `${sillas(Math.ceil(c.p.mediana), 1)}
<p><strong>${cuantasEmpresas(t, c.p)}</strong> ${t.index.parecidos(c.p)}</p>`;
  return `<li class="contrato" id="c${c.id}" data-oficio="${oficioDe(c.cpv)}" data-zona="${c.zona}" data-cierre="${c.cierre}">
<div>
<h3 id="t${c.id}">${esc(c.titulo)}</h3>
<p class="quien">${esc(datos.organismos[c.org])} · ${t.zonas[c.zona] ?? t.zonaCapv}</p>
<div class="sitio">
${sitio}
</div>
</div>
<div>
<p class="importe"><strong>${c.importe ? euros(t, c.importe) : '—'}</strong> ${t.index.sinIva}</p>
<p>${t.index.cierre(ultimoDia(c.cierre), c.cierre.slice(11))}.${c.lotes ? ` ${t.index.lotes}` : ''}</p>
<p class="acciones"><a href="${esc(c.url)}" aria-describedby="t${c.id}">${t.index.anuncio}</a> <a href="calendarios/${c.id}.ics" aria-describedby="t${c.id}">${t.index.guardar}</a></p>
</div>
</li>`;
}

function portada(t, datos, contratos) {
  const i = t.index;
  const cal = t.calendario;
  const oficios = Object.entries(t.oficios).filter(([o]) => o !== 'otros').toSorted((a, b) => a[1].localeCompare(b[1], t.lang));
  return {
    titulo: i.titulo,
    descripcion: i.descripcion,
    frente: `<p class="intro">${i.intro(Math.round(resumir(datos.historico).solo * 100))}</p>
<form class="filtros con-js">
<label for="oficio">${i.oficio}</label>
<select id="oficio" autocomplete="off">${opciones([['', i.cualquiera], ...oficios, ['otros', t.oficios.otros]])}</select>
<label for="zona">${i.zona}</label>
<select id="zona" autocomplete="off">${opciones(Object.entries(t.zonas))}</select>
</form>
${sillas(1, 23, 'sala')}`,
    cuerpo: `<details class="calendario con-js">
<summary>${cal.titulo}</summary>
<p id="cal-texto" data-elige="${cal.elige}" data-texto="${cal.texto}">${cal.elige}</p>
<div id="cal-enlaces" hidden>
<p class="botones"><a class="boton" id="cal-apple">${cal.apple}</a> <a class="boton" id="cal-google">${cal.google}</a> <button class="boton" type="button" id="cal-copiar" data-bien="${cal.copiada}" data-mal="${cal.noCopiada}">${cal.copiar}</button></p>
<p>${cal.nota}</p>
<p id="cal-aviso" role="status"></p>
</div>
</details>
<section aria-labelledby="lista-titulo">
<div class="titular">
<h2 id="lista-titulo">${i.lista}</h2>
<p id="cuenta" role="status" data-uno="${i.uno}" data-varios="${i.varios}">${contratos.length === 1 ? i.uno : i.varios.replace('{}', numero(t, contratos.length))}</p>
</div>
<p class="clave"><span>${sillas(1)}${i.clave[0]}</span> <span>${sillas(0, 1)}${i.clave[1]}</span></p>
<ol class="lista" id="lista" role="list">
${contratos.map(c => tarjeta(t, datos, c)).join('\n')}
</ol>
<p class="nada" id="nada" hidden>${i.nada}</p>
</section>
<section class="texto" aria-labelledby="antes">
<h2 id="antes">${i.antes}</h2>
${puntos(i.consejos)}
</section>`,
  };
}

function precios(t, datos) {
  const p = t.precios;
  const general = resumir(datos.historico);
  const grupos = rebajas(datos.historico);
  const mayor = Math.max(...grupos.map(g => g.rebaja ?? 0));
  const rebaja = r => (r.nRebaja < MINIMO ? `<span class="tenue">${p.pocos}</span>` : t.porciento(r.rebaja));
  const tabla = (id, columna, filas) => `<table id="${id}">
<thead><tr><th scope="col">${columna}</th><th scope="col">${p.contratos}</th><th scope="col">${p.solo}</th><th scope="col">${p.rebaja}</th></tr></thead>
<tbody>
${filas.map(([nombre, r]) => `<tr><th scope="row">${esc(nombre)}</th><td>${numero(t, r.n)}</td><td>${t.porciento(r.solo)}<span class="medidor" style="--v:${r.solo.toFixed(3)}"></span></td><td>${rebaja(r)}</td></tr>`).join('\n')}
</tbody>
</table>`;
  const agrupar = clave => [...Map.groupBy(datos.historico, clave)].filter(([, suyos]) => suyos.length >= MINIMO).map(([id, suyos]) => [id, resumir(suyos)]);
  const porOficio = agrupar(c => oficioDe(c.cpv)).map(([o, r]) => [t.oficios[o], r]).toSorted((a, b) => b[1].solo - a[1].solo);
  const porOrganismo = agrupar(c => c.org).map(([id, r]) => [datos.organismos[id], r]).toSorted((a, b) => a[0].localeCompare(b[0], t.lang));
  return {
    titulo: p.titulo,
    descripcion: p.descripcion,
    frente: `<p class="intro">${p.intro(numero(t, general.nRebaja))}</p>`,
    cuerpo: conPapeles(`<table class="rebajas">
<thead><tr><th scope="col">${p.empresas}</th><th scope="col">${p.rebaja}</th><th scope="col">${p.contratos}</th></tr></thead>
<tbody>
${grupos.map((g, i) => `<tr><th scope="row">${sillas(g.empresas)}${p.filas[i]}</th><td>${g.n ? `<span class="barra" style="--v:${Math.max(0, g.rebaja / mayor).toFixed(3)}"></span><strong>${t.porciento(g.rebaja)}</strong>` : p.pocos}</td><td>${numero(t, g.n)}</td></tr>`).join('\n')}
</tbody>
</table>
<p>${p.mediana}</p>
<section class="texto" aria-labelledby="ojo">
<h2 id="ojo">${p.ojo}</h2>
${puntos(p.ojos)}
</section>
<section aria-labelledby="por-oficio">
<h2 id="por-oficio">${p.oficio}</h2>
${tabla('oficios', p.oficioColumna, porOficio)}
</section>
<section aria-labelledby="por-organismo">
<h2 id="por-organismo">${p.organismo}</h2>
<p class="medida">${p.organismoTexto(t.porciento(general.solo))}</p>
<div class="buscador con-js">
<label for="buscar">${p.buscar}</label>
<input type="search" id="buscar" autocomplete="off">
<p id="encontrados" role="status" data-uno="${p.uno}" data-varios="${p.varios}">${p.varios.replace('{}', porOrganismo.length)}</p>
</div>
${tabla('organismos', p.organismoColumna, porOrganismo)}
</section>`),
  };
}

const sobre = t => ({
  titulo: t.datos.titulo,
  descripcion: t.datos.descripcion,
  frente: '',
  cuerpo: t.datos.secciones.map(([titulo, textos]) => `<section class="texto">\n<h2>${titulo}</h2>\n${parrafos(textos)}\n</section>`).join('\n'),
});

function evento(t, datos, c) {
  const importe = c.importe ? [`${euros(t, c.importe)} ${t.index.sinIva}`] : [];
  return {
    id: c.id,
    dia: ultimoDia(c.cierre),
    sello: c.cambiado,
    titulo: t.calendario.evento(c.titulo, c.cierre.slice(11)),
    texto: [datos.organismos[c.org], ...importe, cuantasEmpresas(t, c.p), t.calendario.comprueba, c.url].join('\n'),
    url: c.url,
  };
}

export async function construir(datos, carpeta) {
  const nueva = `${carpeta}.nueva`;
  await rm(nueva, { recursive: true, force: true });
  await mkdir(join(nueva, 'calendarios'), { recursive: true });
  const parecidos = crearParecidos(datos.historico);
  const contratos = ordenar(datos.abiertos.filter(c => c.cierre > datos.actualizado).map(c => ({ ...c, p: parecidos(c.cpv, c.org) })));
  const paginas = { index: portada(es, datos, contratos), precios: precios(es, datos), datos: sobre(es) };
  for (const [nombre, pagina] of Object.entries(paginas)) await writeFile(join(nueva, `${nombre}.html`), marco(es, datos, nombre, pagina));
  const guardar = (nombre, titulo, suyos) => writeFile(join(nueva, 'calendarios', `${nombre}.ics`), calendario(titulo, suyos.map(c => evento(es, datos, c))));
  for (const o of OFICIOS) await guardar(o, es.calendario.nombre(es.oficios[o]), contratos.filter(c => oficioDe(c.cpv) === o));
  for (const c of contratos) await guardar(c.id, es.nombre, [c]);
  await cp(fileURLToPath(new URL('../estatico', import.meta.url)), nueva, { recursive: true });
  await rm(carpeta, { recursive: true, force: true });
  await rename(nueva, carpeta);
  return contratos.length;
}

if (import.meta.main) {
  const datos = JSON.parse(await readFile(new URL('../datos/datos.json', import.meta.url)));
  console.log(`Web escrita con ${await construir(datos, fileURLToPath(new URL('../web', import.meta.url)))} contratos abiertos.`);
}
