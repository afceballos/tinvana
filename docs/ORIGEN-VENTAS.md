# Origen de las ventas (UTM)

Estado: implementado y probado en local el 2026-12-16. **Sin subir.**

## Qué hace

Cuando un comprador entra a una landing desde un enlace con parámetros, Tinbana guarda de dónde vino y lo copia a la consulta y al pedido. Lee estos parámetros:

- UTM: `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` y `utm_term`;
- identificadores de clic de anuncio: `fbclid` (Meta), `gclid` (Google) y `ttclid` (TikTok).

**En el navegador del comprador** (`src/landing-attribution.ts`):
- La landing guarda esos datos en el navegador durante 30 días. Si vuelve después sin UTM, la compra sigue contando para el anuncio.
- Gana la última visita que trajo datos de anuncio.
- Si no hay datos de anuncio, se envía solo el dominio del sitio de origen (por ejemplo, `blog.ejemplo.com`), nunca la dirección completa.
- En la vista previa del editor no se guarda nada.

**En el servidor** (`backend/src/Attribution.php`):
- Limpia los datos:
  - textos de hasta 150 caracteres;
  - identificadores de clic con formato válido;
  - hora de la visita de máximo 30 días atrás, y no en el futuro;
  - del sitio de origen, solo el dominio.
- Si los datos son inválidos se descartan, sin rechazar el pedido.
- Asigna un **canal**:

| Canal | Se reconoce por |
|---|---|
| Meta | `fbclid`; fuente `facebook`, `fb`, `ig`, `instagram`, `meta` o `messenger`; o venir de facebook.com o instagram.com |
| Google | `gclid`; fuente `google`, `adwords`, `youtube` o `gads`; o venir de Google |
| TikTok | `ttclid`; fuente `tiktok`; o venir de tiktok.com |
| Otra fuente | Cualquier otro `utm_source` |
| Otro sitio | Viene de otro dominio, sin UTM |
| Directo | Sin datos |
| Chat de WhatsApp | Pedidos hechos en el chat |

Los datos vienen del navegador del comprador: solo sirven como etiqueta. Nunca cambian precios ni permisos.

## Dónde se ve

- **En «Pedidos»:**
  - cada pedido que vino de un anuncio muestra una etiqueta, por ejemplo «Meta · Black Friday»;
  - hay filtros «Todos los orígenes» y «Todas las campañas»;
  - las campañas son las de los últimos 180 días, con su número de pedidos.
- **En el detalle del pedido:** la tarjeta «Origen de la venta» muestra campaña, anuncio o contenido, fuente, medio, término, sitio de origen, clic de anuncio y la fecha en que llegó desde el anuncio.
- **En el webhook (GHL):**
  - la consulta lleva también `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `fbclid`, `gclid`, `ttclid` (si existen) y `ad_channel`;
  - son campos nuevos que se agregan a los anteriores.
- **En la API de Conversiones de Meta:** si el navegador no tenía la cookie `_fbc` (píxel bloqueado o ausente) pero la visita trajo `fbclid`, se arma `fbc` a partir del clic. Así Meta puede atribuir mejor la compra.

## Cómo poner UTM en los anuncios

En Meta, en el campo «Parámetros de URL» del anuncio:

```text
utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}
```

Meta agrega `fbclid` por su cuenta. Google agrega `gclid` si el etiquetado automático está activo.

## Base de datos y API

| Motor | Migraciones |
|---|---|
| MySQL/MariaDB | 087 (`leads.attribution`) y 088 (`orders.attribution`, `ad_channel`, `ad_campaign` e índice) |
| PostgreSQL | 051 |

- Los pedidos de antes no tienen canal: los del chat cuentan como «Chat de WhatsApp» y el resto como «Directo».
- `GET /api/orders?channel=&campaign=`: filtro por canal y por campaña. Un canal desconocido responde 422.
- `GET /api/orders/campaigns`: campañas de la cuenta y nombres de los canales.
- El formulario de la landing envía `attribution`, que es opcional.

## Pruebas

- `tests/attribution.mjs` (25 comprobaciones):
  - reglas de canal, `fbc` y campos del webhook;
  - pedidos con datos válidos, basura o sin datos;
  - filtros y aislamiento entre cuentas;
  - en el navegador: la landing guarda la visita y la envía al volver sin UTM.

## Pendiente

- [ ] Subir y probar en el hosting con un anuncio real.
- [ ] ROAS real: cruzar los pedidos por campaña con el gasto en anuncios (fase 8.0, requiere la app de Meta).
- [ ] Tomar el origen de los pedidos del chat que llegan por anuncios «Click to WhatsApp» (dato `referral` de Meta).
