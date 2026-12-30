// Todos los textos de la web, también su nombre.

const fecha = (dia, opciones) => new Intl.DateTimeFormat('es', { timeZone: 'UTC', ...opciones }).format(new Date(`${dia}T00:00Z`));
const diaCorto = dia => fecha(dia, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');

export default {
  lang: 'es',
  nombre: 'Hay sitio',
  menu: { index: 'Contratos', precios: 'Precios', datos: 'Sobre los datos' },
  saltar: 'Saltar al contenido',
  viejo: 'Estos datos tienen varios días. Puede faltar algún contrato nuevo.',
  pie: actualizado => `Datos de <a href="https://opendata.euskadi.eus/">Open Data Euskadi</a>, con licencia <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a>. Actualizados el ${actualizado}.`,
  independiente: 'Esta web es independiente. No es del Gobierno Vasco.',

  diaCorto,
  momento: (dia, hora) => `${fecha(dia, { day: 'numeric', month: 'long', year: 'numeric' })} a las ${hora}`,
  porciento: x => `${Math.round(x * 100)}\u00a0%`,

  oficios: {
    informatica: 'Informática, webs y telecomunicaciones',
    comunicacion: 'Comunicación, diseño, traducción e imprenta',
    cultura: 'Cultura, espectáculos y eventos',
    deporte: 'Deporte, ocio y campamentos',
    formacion: 'Cursos y formación',
    cuidados: 'Cuidados, servicios sociales y salud',
    limpieza: 'Limpieza y lavandería',
    residuos: 'Residuos, agua y medio ambiente',
    jardines: 'Jardines, montes y animales',
    arquitectura: 'Arquitectura e ingeniería',
    mantenimiento: 'Reparaciones, instalaciones y obras',
    transporte: 'Transporte, mensajería y viajes',
    comidas: 'Comedores y bares',
    seguridad: 'Seguridad y vigilancia',
    asesoria: 'Asesoría, consultoría y estudios',
    seguros: 'Seguros',
    otros: 'Otros trabajos',
  },
  zonas: { '': 'Toda Euskadi', araba: 'Araba', bizkaia: 'Bizkaia', gipuzkoa: 'Gipuzkoa' },
  zonaCapv: 'Euskadi',

  index: {
    titulo: 'Contratos públicos con pocos candidatos',
    descripcion: 'Contratos de servicios abiertos en Euskadi, ordenados por los que suelen tener menos empresas candidatas. Gratis y sin registro.',
    intro: cien => `En ${cien} de cada 100 contratos de servicios en Euskadi se presentó una sola empresa. Aquí están los que siguen abiertos. Primero salen los que suelen tener menos candidatos.`,
    oficio: '¿A qué te dedicas?',
    cualquiera: 'Cualquier trabajo',
    zona: '¿Dónde?',
    lista: 'Abiertos ahora',
    uno: '1 contrato',
    varios: '{} contratos',
    clave: ['Empresas que suelen presentarse', 'Tu sitio'],
    nada: 'Ahora no hay ninguno abierto. Cambia el trabajo o la zona, o suscríbete al calendario y el próximo te aparecerá solo.',
    sinIva: 'sin IVA',
    cierre: (dia, hora) => `Último día: ${diaCorto(dia)}, hasta ${hora === '00:00' ? 'medianoche' : `las\u00a0${hora}`}`,
    lotes: 'Dividido en lotes: el importe es el de todos juntos.',
    anuncio: 'Anuncio oficial',
    guardar: 'Guardar en el calendario',
    suele: m => (m === 1 ? 'Suele presentarse 1 empresa.' : `Suelen presentarse ${Number.isInteger(m) ? m : `${Math.floor(m)} o ${Math.ceil(m)}`} empresas.`),
    parecidos: ({ n, solo, mismoOrganismo }) => {
      const k = Math.round(n * solo);
      const cuantos = k === 0 ? 'ninguno tuvo' : k === 1 ? '1 tuvo' : `${k} tuvieron`;
      return `De ${n} contratos parecidos ${mismoOrganismo ? 'de este organismo' : 'en Euskadi'}, ${cuantos} una sola (${Math.round(solo * 100)}\u00a0%).`;
    },
    pocos: n => (n === 0 ? 'No hay contratos parecidos en los dos últimos años.' : `Solo hay ${n} ${n === 1 ? 'contrato parecido' : 'contratos parecidos'} en los dos últimos años.`) + ' No sabemos cuántas empresas suelen presentarse.',
    antes: 'Antes de presentarte',
    consejos: [
      'Mira en los pliegos qué facturación y qué experiencia piden como mínimo. Están en el anuncio oficial.',
      'Comprueba cómo se entrega la oferta y si hace falta estar en un registro de empresas.',
      'Algunos contratos están reservados a centros especiales de empleo y empresas de inserción.',
      'Que suela presentarse poca gente no garantiza que ganes ni que el precio compense.',
    ],
  },

  calendario: {
    nombre: oficio => `Hay sitio: ${oficio}`,
    elige: 'Elige a qué te dedicas y podrás tener estos plazos en el calendario del móvil.',
    titulo: 'Recibir los plazos en mi calendario',
    texto: 'Suscríbete y los contratos nuevos de «{}» aparecerán solos, también los de otras zonas. Sin registro y sin dar tu correo.',
    apple: 'En iPhone o Mac',
    google: 'En Google Calendar',
    copiar: 'Copiar la dirección',
    nota: 'Para Google Calendar, hazlo desde un ordenador. Luego se verá también en el móvil.',
    copiada: 'Dirección copiada. Pégala en tu calendario, donde pone «añadir por URL».',
    noCopiada: 'No se ha podido copiar. La dirección es:',
    evento: (titulo, hora) => `Plazo (${hora === '00:00' ? 'medianoche' : hora}): ${titulo}`,
    comprueba: 'Comprueba el plazo en el anuncio oficial, porque puede cambiar.',
  },

  precios: {
    titulo: 'Cuando solo se presenta una empresa, el precio casi no baja',
    descripcion: 'Cuánto baja el precio de los contratos públicos de servicios en Euskadi según cuántas empresas se presentan.',
    intro: n => `La Administración fija un precio máximo y las empresas ofrecen hacerlo por menos. Esta es la rebaja habitual en ${n} contratos de servicios anunciados en Euskadi en los dos últimos años.`,
    empresas: 'Se presentaron',
    filas: ['1 empresa', '2 empresas', '3 o más'],
    rebaja: 'Rebaja habitual',
    contratos: 'Contratos',
    mediana: 'La rebaja habitual es la mediana: la mitad de los contratos bajó más y la otra mitad, menos.',
    ojo: 'Qué significa y qué no',
    ojos: [
      'Las dos cosas van juntas, pero eso no demuestra que una cause la otra. Un trabajo muy especializado, por ejemplo, también atrae a menos empresas.',
      'Que se presente una sola empresa es legal y no indica nada raro.',
    ],
    oficio: 'Por tipo de trabajo',
    oficioColumna: 'Tipo de trabajo',
    organismo: 'Por organismo',
    organismoColumna: 'Organismo',
    organismoTexto: media => `Solo salen los que tienen 12 contratos o más. En toda Euskadi, el ${media} tuvo una sola empresa. Un porcentaje más alto puede deberse al tipo de trabajos que contrata cada organismo.`,
    buscar: 'Busca un organismo',
    uno: '1 organismo',
    varios: '{} organismos',
    solo: 'Con una sola empresa',
    pocos: 'Pocos datos',
  },

  datos: {
    titulo: 'De dónde salen los datos',
    descripcion: 'Fuente, método y límites de los datos sobre contratos públicos en Euskadi.',
    secciones: [
      ['Fuente', [
        'Todo sale de <a href="https://opendata.euskadi.eus/api-procurements">Open Data Euskadi</a>, el servicio de datos abiertos del Gobierno Vasco, y de los <a href="https://www.contratacion.euskadi.eus/">anuncios oficiales</a>. Se usan con licencia CC BY 4.0. Al pie de cada página pone cuándo se actualizaron.',
        'Los títulos y los importes son los que publica cada organismo. Los importes se redondean al euro.',
      ]],
      ['Qué contratos salen', [
        'Contratos de servicios con convocatoria abierta, simplificada o simplificada abreviada.',
        'No están las obras, los suministros, los contratos menores, los negociados sin anuncio ni los de la Administración del Estado.',
      ]],
      ['Cuántas empresas suelen presentarse', [
        'Para cada contrato abierto buscamos los anunciados en los dos últimos años con el mismo tipo de trabajo: las tres primeras cifras del CPV, el código europeo que clasifica los contratos.',
        'Si el mismo organismo tiene 12 o más, usamos solo esos. Si no, los de toda Euskadi. Con menos de 12 no damos ninguna cifra.',
        'Las sillas negras son la mediana: la mitad de esos contratos tuvo ese número de empresas o menos.',
      ]],
      ['¿Acierta el orden?', [
        'Lo probamos el 30 de diciembre de 2026 con 934 contratos anunciados desde mayo, ordenándolos solo con lo que se sabía antes.',
        'En el cuarto de arriba de la lista, 55 de cada 100 tuvieron una sola empresa. En el de abajo, 26 de cada 100. Orienta, pero no adivina.',
      ]],
      ['Qué puede fallar', [
        'Comparamos 69 contratos con su anuncio. En 62 coincidía el número de empresas y en 7 el anuncio enseñaba más. Los porcentajes de una sola empresa pueden salir algo altos.',
        'En los contratos por lotes, el número de empresas es el de todos los lotes juntos. En cada lote suele haber menos.',
        'La rebaja solo se calcula cuando el anuncio acabó en un único contrato y se publicaron los dos importes.',
        'Un plazo puede cambiar después de la última actualización. Vale el del anuncio oficial.',
        'Si ves un error, avisa en la <a href="https://github.com/josecarzarz-ui/hay-sitio/issues">página del proyecto en GitHub</a>. Hace falta una cuenta, que es gratuita.',
      ]],
      ['Privacidad', [
        'No hay cookies, registro ni estadísticas de visitas. Los filtros funcionan dentro de tu navegador y no envían nada.',
        'La web está alojada en GitHub, que guarda por seguridad la dirección IP de cada visita. Quien hace esta web no la ve. Lo explica la <a href="https://docs.github.com/es/site-policy/privacy-policies/github-general-privacy-statement">declaración de privacidad de GitHub</a>.',
        'No se publican nombres de empresas ganadoras ni de personas.',
      ]],
      ['Inteligencia artificial', [
        'El código y los textos los ha escrito Claude, una inteligencia artificial de Anthropic, a partir de las decisiones de una persona. En los cálculos no interviene: son recuentos, medianas y porcentajes que cualquiera puede repetir.',
      ]],
    ],
  },
};
