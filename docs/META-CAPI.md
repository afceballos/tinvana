# API de Conversiones de Meta

Estado: implementado y probado en local el 2026-12-01, con Meta y Wompi simulados. **Sin probar contra Meta real.**

## Qué hace

Envía la compra (**Purchase**) también desde el servidor, además del píxel del navegador. Así Meta no pierde ventas por bloqueadores de anuncios, iPhone (iOS) ni cookies bloqueadas.

### Decisiones del usuario (2026-12-01)

- **Contraentrega:** la compra cuenta **al crearse el pedido**, igual que el píxel.
- **Wompi:** la compra cuenta **cuando el pago se aprueba**. Si el pago vence sin aprobarse, el evento se descarta.

## Configuración (por tienda)

Está en el editor de la landing: **Producto y página → SEO y píxeles → «Configurar píxeles»**. Se abre una ventana con las pestañas **Meta** y **Google**; la tarjeta «API de Conversiones» está en la pestaña Meta (desde el 2026-12-01). La configuración aplica a toda la tienda.

- **Token de acceso.** Se genera en Meta: Administrador de eventos → tu píxel → Configuración → API de Conversiones → «Generar token de acceso».
  - Se guarda cifrado (`Crypto`, contexto `meta-capi:{owner}`) dentro de `store_tracking.settings.metaCapi`.
  - Nunca se devuelve al navegador.
  - Guardar los píxeles conserva el token.
- **Código de eventos de prueba** (opcional, `TEST…`).
  - Mientras esté puesto, los eventos solo aparecen en «Probar eventos» de Meta y no cuentan para las campañas.
  - El botón «Enviar evento de prueba» manda un `PageView` con ese código.
- **Requisito:** también tiene que estar el **ID del píxel de Meta**.
- **Estado en el panel:** compras enviadas, en cola, esperando pago y con error, más el último error.

Rutas de la API (todas con la función de plan `landings`):

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/store/tracking/meta-capi` | Ver el estado y los contadores |
| `PUT` | `/api/store/tracking/meta-capi` | Guardar `{token, testCode}` o desconectar con `{remove:true}`. Límite: 20 cada 10 min |
| `POST` | `/api/store/tracking/meta-capi/test` | Enviar el evento de prueba. Límite: 10 cada 10 min |

## Cómo funciona

### 1. Cola

Al crear un pedido de landing, `Leads::save` llama a `MetaCapi::queue` dentro de la misma transacción. Se encola en `meta_events`:

| Pago | `event_id` | Valor | Estado inicial |
|---|---|---|---|
| Contraentrega | `idempotency_key` del formulario | Productos sin envío | `pending` |
| Wompi | Referencia de pago `tb-…` | Monto pagado | `waiting` |

- El `event_id` es el mismo `eventID` que usa el píxel del navegador, así que Meta deduplica la compra.
- Los pedidos creados desde el chat de WhatsApp no se encolan.

### 2. Datos del cliente

Se envían cifrados con SHA-256 y normalizados:

- correo en minúsculas;
- celular en formato E.164, solo dígitos (por ejemplo, `57…`);
- nombre y apellido en minúsculas y sin espacios;
- ciudad, departamento y país;
- `external_id`, que es el hash del celular.

Sin cifrar van la IP, el navegador (user agent) y las cookies de Meta `_fbp` y `_fbc`, como pide Meta. Los datos del cliente se borran de la cola en cuanto Meta acepta el evento.

### 3. Wompi

- Cuando el pago se aprueba, `Payments::settle` llama a `MetaCapi::paid`. El evento pasa a `pending` con la hora de la aprobación.
- Un pago tardío, que llega después de cancelado el pedido, no se envía.
- Si el pedido vence sin pagarse (`Payments::expire`), el evento queda como `skipped`.

### 4. Envío

El cron `mail:work`, que ya corre cada minuto, llama a `MetaCapi::work`. La petición es `POST graph.facebook.com/{versión}/{pixel}/events`, con el token en la cabecera `Authorization: Bearer` y el `test_event_code` si existe. Usa `WhatsAppGraph::request`, que tiene la misma base y el mismo simulador de pruebas.

### 5. Reintentos

| Caso | Qué pasa |
|---|---|
| Error de red, 5xx, 408 o 429 | Se reintenta a 1 min, 5 min, 15 min, 1 h y 4 h, con un máximo de 6 intentos |
| Token o píxel inválido (código 190, 100, 200 o 10; u otro 4xx) | El evento queda `failed`, sin más reintentos |
| Evento con más de 6 días | `failed`: Meta no acepta eventos de más de 7 días |

Un fallo de Meta nunca afecta el pedido.

## Base de datos

| Motor | Migración |
|---|---|
| PostgreSQL | `backend/migrations/047_meta_events.sql` |
| MySQL/MariaDB | `backend/mysql/migrations/073_meta_events.sql` |

**Tabla `meta_events`:** `user_id`, `lead_id`, `event_name`, `event_id` (único por tienda y evento), `status` (`waiting`, `pending`, `sent`, `failed` o `skipped`), `payload`, `attempts`, `next_attempt_at`, `last_error` y `sent_at`.

## Archivos

- **Servidor:**
  - `backend/src/MetaCapi.php`.
  - Llamadas en `Leads.php`, `Payments.php`, `Api.php`, `StoreTracking.php` (conserva el token) y `bin/console.php` (`mail:work`).
- **Panel:** `MetaCapiCard` dentro de la ventana de píxeles de `src/StoreTracking.tsx`, con estilos en `src/store-tracking.css`.
- **Pruebas:**
  - `tests/meta-capi.mjs` (29 comprobaciones).
  - Ayudantes `meta-work`, `meta-events` y `meta-due` en `backend/tests/orders-helper.php`.

## Pendiente

- [ ] Desplegar. El cron `migrate:auto` aplica la 073.
- [ ] Probar con el token real y el código de prueba: «Enviar evento de prueba», y después un pedido contraentrega, revisando en Meta → Probar eventos que llegue como «Servidor» y deduplicado con el navegador.
- [ ] Quitar el código de prueba cuando todo esté bien.
- [ ] Opcional: enviar también `InitiateCheckout` o `Lead` desde el servidor.
