# Hay sitio

Qué contratos públicos de servicios abiertos en Euskadi suelen tener pocos candidatos.

**La web: https://josecarzarz-ui.github.io/hay-sitio/**

Usa los datos de [Open Data Euskadi](https://opendata.euskadi.eus/api-procurements), con licencia CC BY 4.0. Es independiente: no es del Gobierno Vasco.

## Usarla en tu ordenador

Hace falta Node 24. No hay nada que instalar.

```bash
npm run descargar
```

Baja los datos oficiales en un minuto. Si algo falla, se quedan los que había.

```bash
npm run paginas
```

Escribe la web en `web/`.

```bash
python3 -m http.server 3004 --directory web
```

La abre en http://localhost:3004. Las pruebas se pasan con `npm test`.

## Dónde se cambia cada cosa

| Qué | Dónde |
|---|---|
| Nombre y textos | `textos/es.mjs` |
| Aspecto | `estatico/estilo.css` |
| Qué contratos se parecen, en qué orden salen y a qué oficio va cada uno | `scripts/calcular.mjs` |
| De dónde y cómo se descarga | `scripts/descargar.mjs` |
| Qué lleva cada página | `scripts/paginas.mjs` |

## Inteligencia artificial

El código y los textos los ha escrito Claude, una inteligencia artificial de Anthropic, a partir de las decisiones de una persona. En los cálculos no interviene.
