// Descarga los datos oficiales, comprueba que han llegado enteros y los guarda.
// Si algo falla no toca los del día anterior y termina con error.
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { leerFicha, sumarDias } from './calcular.mjs';

// shortcut: este servicio se apaga el 1 de abril de 2027; antes hay que pasar a /procurements/v1/ y añadir su clave en «cabeceras».
const SERVICIO = {
  api: 'https://api.euskadi.eus/procurements/',
  web: 'https://www.contratacion.euskadi.eus/',
  cabeceras: { Accept: 'application/json' },
  espera: 2000,
  minimos: { anuncios: 8000, contratos: 4000, organismos: 700 },
};

const SERVICIOS = 2; // tipo de contrato
const CON_CONVOCATORIA = [1, 15, 18]; // abierto, abierto simplificado y simplificado abreviado
const EN_PLAZO = 3;
const ZONAS = { BIZ: 'bizkaia', GIP: 'gipuzkoa', ARA: 'araba' }; // el resto es toda Euskadi

export const horaDeMadrid = fecha =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(fecha).replace(' ', 'T');

async function pedir(servicio, url) {
  for (let intento = 1; ; intento++) {
    try {
      const respuesta = await fetch(url, { headers: servicio.cabeceras, signal: AbortSignal.timeout(60_000) });
      if (!respuesta.ok) throw new Error(`${respuesta.status} en ${url}`);
      return await respuesta.arrayBuffer();
    } catch (error) {
      if (intento === 3) throw error;
      await esperar(servicio.espera * intento);
    }
  }
}

async function deOchoEnOcho(lista, tarea) {
  const resultados = [];
  let siguiente = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (siguiente < lista.length) {
      const i = siguiente++;
      resultados[i] = await tarea(lista[i]);
    }
  }));
  return resultados;
}

async function listar(servicio, recurso, filtros) {
  const pagina = async n => {
    const consulta = new URLSearchParams({ ...filtros, itemsOfPage: 50, currentPage: n });
    return JSON.parse(new TextDecoder().decode(await pedir(servicio, `${servicio.api}${recurso}?${consulta}`)));
  };
  const primera = await pagina(1);
  const resto = await deOchoEnOcho(Array.from({ length: Math.max(primera.totalPages - 1, 0) }, (_, i) => i + 2), pagina);
  const distintos = new Map([primera, ...resto].flatMap(p => p.items ?? []).map(x => [x.id, x]));
  if (distintos.size !== primera.totalItems) throw new Error(`${recurso}: han llegado ${distintos.size} de ${primera.totalItems}`);
  return [...distintos.values()];
}

async function abrirFicha(servicio, anuncio) {
  const url = anuncio.mainEntityOfPage;
  if (!Number.isInteger(anuncio.id) || !url?.startsWith(servicio.web)) return null;
  let ficha;
  try {
    ficha = leerFicha(new TextDecoder('latin1').decode(await pedir(servicio, url)));
  } catch {
    return null;
  }
  if (!ficha.cpv || !ficha.cierre) return null;
  return {
    id: anuncio.id,
    titulo: ficha.titulo ?? anuncio.object,
    org: anuncio.contractingAuthority.id,
    zona: ZONAS[anuncio.contractingAuthority.scope?.slice(0, 3)] ?? 'capv',
    importe: anuncio.budgetWithoutVAT ?? null,
    cierre: ficha.cierre,
    cambiado: anuncio.lastPublicationDate,
    cpv: ficha.cpv,
    lotes: ficha.lotes,
    url,
  };
}

function hacerHistorico(anuncios, contratos, desde) {
  const porAnuncio = Map.groupBy(contratos, c => Number(c._links?.contractingNotice?.href.split('/').pop()));
  return anuncios.flatMap(a => {
    const suyos = porAnuncio.get(a.id) ?? [];
    const cpv = suyos.find(c => c.CPV)?.CPV.slice(0, 8);
    if (!cpv || !(a.numberBidders >= 1) || a.firstPublicationDate < desde) return [];
    const base = a.budgetWithoutVAT;
    const precio = suyos[0].awardAmountWithoutVAT;
    // Con varios contratos no se sabe qué parte del presupuesto le toca a cada uno.
    return { org: a.contractingAuthority.id, cpv, n: a.numberBidders, ...(suyos.length === 1 && base > 0 && precio > 0 && { base, precio }) };
  });
}

export async function descargar(servicio, ahora = new Date()) {
  const actualizado = horaDeMadrid(ahora);
  const inicio = new Date(`${actualizado.slice(0, 10)}T00:00Z`);
  inicio.setUTCFullYear(inicio.getUTCFullYear() - 2);
  const desde = inicio.toISOString().slice(0, 10);
  const vispera = sumarDias(desde, -1); // el servicio busca «posterior a»

  const anuncios = [];
  const contratos = [];
  for (const tipo of CON_CONVOCATORIA) {
    const filtros = { 'contract-type-id': SERVICIOS, 'contract-procedure-type-id': tipo, lang: 'SPANISH' };
    anuncios.push(...await listar(servicio, 'contracting-notices', { ...filtros, 'publication-date.gt': vispera }));
    contratos.push(...await listar(servicio, 'contracts', { ...filtros, 'award-date.gt': vispera }));
  }
  const nombres = await listar(servicio, 'contracting-authorities', { lang: 'SPANISH' });

  const cuantos = { anuncios: anuncios.length, contratos: contratos.length, organismos: nombres.length };
  for (const [que, minimo] of Object.entries(servicio.minimos)) {
    if (cuantos[que] < minimo) throw new Error(`${que}: ${cuantos[que]}, y se esperaban al menos ${minimo}`);
  }

  const enPlazo = anuncios.filter(a => a.contractProcedureStatus?.id === EN_PLAZO && a.contractingAuthority.name !== 'Poder ficticio KPE');
  const abiertos = (await deOchoEnOcho(enPlazo, a => abrirFicha(servicio, a))).filter(Boolean);
  if (!enPlazo.length || abiertos.length < enPlazo.length * 0.9) throw new Error(`solo se entienden ${abiertos.length} de ${enPlazo.length} fichas`);

  return {
    actualizado,
    abiertos,
    historico: hacerHistorico(anuncios, contratos, desde),
    organismos: Object.fromEntries(nombres.map(o => [o.id, o.name])),
  };
}

export async function actualizar(servicio, archivo, ahora) {
  const datos = await descargar(servicio, ahora);
  await mkdir(dirname(archivo), { recursive: true });
  await writeFile(`${archivo}.nuevo`, JSON.stringify(datos));
  await rename(`${archivo}.nuevo`, archivo);
  return datos;
}

if (import.meta.main) {
  try {
    const { abiertos, historico } = await actualizar(SERVICIO, fileURLToPath(new URL('../datos/datos.json', import.meta.url)));
    console.log(`Guardado: ${abiertos.length} contratos abiertos y ${historico.length} ya adjudicados.`);
  } catch (error) {
    console.error(`No se ha guardado nada. ${error.message}`);
    process.exit(1);
  }
}
