// Filtra la lista, esconde lo que ya ha cerrado y prepara los calendarios. Sin esto la web se lee igual.
const $ = selector => document.querySelector(selector);
const ahora = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(new Date()).replace(' ', 'T');
const contar = (elemento, n) => { elemento.textContent = n === 1 ? elemento.dataset.uno : elemento.dataset.varios.replace('{}', n); };

const TRES_DIAS = 3 * 24 * 60 * 60 * 1000;
$('#viejo').hidden = Date.parse(ahora) - Date.parse(document.body.dataset.actualizado) < TRES_DIAS;

if ($('#lista')) prepararLista();
if ($('#buscar')) prepararBuscador();

function prepararLista() {
  const oficio = $('#oficio');
  const zona = $('#zona');
  const contratos = [...document.querySelectorAll('.contrato')].filter(c => c.dataset.cierre > ahora || c.remove());
  const direccion = () => new URL(`calendarios/${oficio.value}.ics`, location.href.split(/[?#]/)[0]).href;

  function filtrar() {
    let quedan = 0;
    for (const c of contratos) {
      // Lo que contrata un organismo de toda Euskadi interesa en cualquier provincia.
      c.hidden = (oficio.value && c.dataset.oficio !== oficio.value) || (zona.value && ![zona.value, 'capv'].includes(c.dataset.zona));
      quedan += !c.hidden;
    }
    contar($('#cuenta'), quedan);
    $('#nada').hidden = quedan > 0;

    const texto = $('#cal-texto');
    texto.textContent = oficio.value ? texto.dataset.texto.replace('{}', oficio.selectedOptions[0].text) : texto.dataset.elige;
    $('#cal-enlaces').hidden = !oficio.value;
    $('#cal-aviso').textContent = '';
    const webcal = direccion().replace(/^https?/, 'webcal');
    $('#cal-apple').href = webcal;
    $('#cal-google').href = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;

    const eleccion = new URLSearchParams([oficio, zona].filter(s => s.value).map(s => [s.id, s.value])).toString();
    try {
      history.replaceState(null, '', eleccion ? `?${eleccion}` : location.pathname);
    } catch { /* dentro de otra página puede estar prohibido; solo se pierde la dirección con filtros */ }
  }

  const pedido = new URLSearchParams(location.search);
  for (const campo of [oficio, zona]) {
    const valor = pedido.get(campo.id);
    if ([...campo.options].some(o => o.value === valor)) campo.value = valor;
    campo.addEventListener('change', filtrar);
  }
  $('#cal-copiar').addEventListener('click', async ({ currentTarget: { dataset } }) => {
    try {
      await navigator.clipboard.writeText(direccion());
      $('#cal-aviso').textContent = dataset.bien;
    } catch {
      $('#cal-aviso').textContent = `${dataset.mal} ${direccion()}`;
    }
  });
  filtrar();
}

function prepararBuscador() {
  const simple = texto => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const filas = [...document.querySelectorAll('#organismos tbody tr')].map(fila => [fila, simple(fila.cells[0].textContent)]);
  $('#buscar').addEventListener('input', ({ target }) => {
    const buscado = simple(target.value.trim());
    for (const [fila, nombre] of filas) fila.hidden = !nombre.includes(buscado);
    contar($('#encontrados'), filas.filter(([fila]) => !fila.hidden).length);
  });
}
