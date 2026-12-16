# Multi tienda

Estado: implementado y probado en local el 2026-12-14. **Sin desplegar.**

## Decisión del usuario (2026-12-14)

Alcance «Marca y vitrina»: una cuenta puede tener varias tiendas, y cada una se ve como una marca distinta ante el comprador.

| Es de cada tienda | Se comparte en la cuenta |
|---|---|
| Nombre y subdominio | Cuentas de Dropi y productos |
| Plantilla de marca: colores, logo y color del encabezado | WhatsApp, IA y agente |
| Píxeles, etiquetas de Google y API de Conversiones de Meta | Cupones |
| Cuenta de Wompi | Notificaciones y correos de pedidos |
| Sus landings y los pedidos que llegan por ellas | Plan y cobro (Mi plan) |

## Límite por plan

Lo crea la migración 086 (MySQL) o la 050 (PostgreSQL) y se cambia en Superadmin → Planes con el límite «Tiendas».

| Plan | Tiendas |
|---|---|
| Arranque | 1 |
| Emprende | 1 |
| Escala | 3 |
| Pro | 8 |

Una cuenta sin plan no tiene límite, igual que en los demás límites. El límite «Integraciones Dropi» no cambió.

## Cómo funciona

- **Tienda principal:**
  - Cada cuenta tiene una, con el **mismo id que el usuario**. Así, los datos de antes (`store_id = user_id`) siguen en ella.
  - La migración la crea para todas las cuentas. Las cuentas nuevas la reciben la primera vez que se necesita (`Stores::ensure`).
  - Su nombre sale de «Empresa» del perfil, o es «Mi tienda». No se puede eliminar.
- **Tienda actual:**
  - El panel trabaja sobre una tienda, guardada en la sesión (`$_SESSION['store_id']`). Si no hay ninguna, es la principal.
  - El selector del menú lateral la cambia y recarga la página.
  - Al iniciar sesión vuelve a la principal.
- **Qué usa la tienda actual:**
  - Plantilla de marca, píxeles, API de Conversiones, Wompi y subdominio (en Perfil).
  - «Mis productos» muestra las landings de esa tienda y los productos que aún no tienen landing.
  - Una landing nueva queda en la tienda actual y toma su plantilla.
- **Editor de landings:**
  - Al abrir una landing de otra tienda, el panel pasa a esa tienda, para que los píxeles y la marca sean los de la landing.
  - El selector «Tienda» de la barra superior mueve la landing. Si está publicada, se pide confirmación, porque cambian su dirección, su marca, sus píxeles y su Wompi.
- **Landing publicada:** usa la marca, los píxeles, el Wompi y el subdominio de su tienda.
  - En `tienda.dominio` solo se sirven las landings de esa tienda.
  - El sitemap usa el subdominio de cada tienda.
  - La página `/pedido` busca solo los pedidos de esa tienda y muestra su nombre y su color. La tienda principal sigue usando el nombre de remitente de los correos.
- **Pedidos:**
  - Guardan la tienda de la landing donde se hicieron (`orders.store_id`).
  - En «Pedidos», con más de una tienda, hay un filtro «Todas las tiendas» o una sola, y cada pedido muestra su tienda.
  - Los enlaces de seguimiento usan el subdominio de la tienda del pedido.
- **Consultas recibidas y Pendientes** (desde el 2026-12-16):
  - Con más de una tienda, tienen el mismo filtro «Todas las tiendas» o una sola.
  - En «Consultas recibidas», cada consulta muestra su tienda: la de su landing.
  - En «Pendientes», con una tienda elegida, solo salen los pedidos de esa tienda.
  - Los chats de WhatsApp esperando asesor y las plantillas rechazadas son de toda la cuenta, así que se ven siempre, marcados «Toda la cuenta».
  - Los mensajes de chat fallidos solo salen con «Todas las tiendas».
  - El contador del menú sigue contando lo urgente de toda la cuenta.
- **API de Conversiones:**
  - El token se cifra con el id de la tienda (`meta-capi:<tienda>`). La principal tiene el id del usuario, así que los tokens guardados antes se siguen leyendo.
  - El cron toma la tienda desde la consulta de cada evento.
- **Eliminar una tienda:** solo las adicionales, y solo cuando no tienen landings.
  - Sus pedidos pasan a la tienda principal.
  - Su plantilla y sus píxeles se borran, y su cuenta de Wompi se desconecta de Tinbana. En Wompi no cambia nada.

## Base de datos

| Motor | Migraciones |
|---|---|
| MySQL/MariaDB | 077 a 086 (una sentencia por archivo) |
| PostgreSQL | `050_stores.sql` |

- Tabla nueva `stores`: `id`, `user_id`, `name`, `subdomain` (única), `template`, `tracking` y fechas.
- La migración copia a la tienda principal:
  - `users.store_subdomain`;
  - `template_settings` sin `ai`, `layouts` ni `aiProvider`, que siguen siendo de la cuenta;
  - `store_tracking`.
- Las columnas y tablas viejas no se borran. Ya no se leen, y quedan para volver atrás si hace falta.
- `landing_pages.store_id` y `orders.store_id` se rellenan con `user_id`.
- `wompi_accounts.store_id`:
  - se rellena con `user_id`;
  - pasa a ser la clave única (una cuenta de Wompi por tienda);
  - `user_id` queda como índice normal.
- El límite `stores` se agrega a los cuatro planes de Tinbana.

## API

| Ruta | Qué hace |
|---|---|
| `GET /api/stores` | Tiendas, tienda actual, límite y dominio base |
| `POST /api/stores` `{name, subdomain?}` | Crea una tienda (con límite de plan) y la deja como actual |
| `PUT /api/stores/{id}` `{name?, subdomain?}` | Renombra la tienda o cambia su subdominio |
| `DELETE /api/stores/{id}` | Elimina una tienda adicional sin landings |
| `POST /api/stores/{id}/select` | Cambia la tienda actual |
| `POST /api/landings/{id}/store` `{store_id}` | Mueve una landing a otra tienda |
| `GET /api/orders?store=` | Filtra los pedidos por tienda |
| `GET /api/leads?store=` | Filtra las consultas por tienda. Cada consulta trae su `store_id` |
| `GET /api/pending?store=` y `POST /api/pending/review` `{key, store?}` | Pendientes de una tienda. Las secciones de WhatsApp vienen con `shared: true` |

Además:
- La sesión y el inicio de sesión devuelven `user.stores` con `{current, list}`.
- `GET /api/landings/{id}` devuelve `stores`, porque puede cambiar la tienda actual.

## Archivos

- **Servidor:**
  - `backend/src/Stores.php`, nuevo.
  - `Store.php`: el subdominio ahora es de cada tienda; `Store::find` reemplaza a `Store::owner`.
  - `StoreBrand.php`, `StoreTracking.php`, `MetaCapi.php`, `WompiAccount.php` y `Payments.php`.
  - `Landing.php`, `LandingRenderer.php`, `Leads.php`, `Orders.php`, `OrderLookup.php`, `OrderMail.php`, `OrderStatusNotices.php`, `WhatsAppChatOrder.php`, `WhatsAppOrderChat.php` y `Media.php`.
  - `Entitlements.php`: límite `stores`.
  - `Api.php`, `Auth.php` y `public/index.php`.
- **Panel:**
  - `src/Stores.tsx` (selector, aviso de tienda y «Mis tiendas») y `src/stores.css`.
  - `main.tsx`, `Builder.tsx` (selector «Tienda») y `Orders.tsx` (filtro).
  - `TemplateStudio.tsx`, `WompiConnection.tsx` y `StoreAddress.tsx` (aviso «de la tienda X»).
  - `MyPlan.tsx`: uso de tiendas.
  - Ícono `store` en `ui.tsx`.
- **Pruebas:**
  - `tests/stores.mjs`.
  - `backend/tests/store-subdomain.php` y `store-helper.php`, adaptados.
  - `seed-plans` agrega el límite de tiendas.

## Pendiente

- [ ] Desplegar. El cron `migrate:auto` aplica de la 077 a la 086.
- [ ] Probar en el hosting: crear una segunda tienda con subdominio, publicar una landing en ella y abrirla en `tienda.tinbana.com`.
- [ ] Vender el mismo producto en dos tiendas. Hoy cada producto tiene una sola landing, que pertenece a una tienda.
- [x] Separar por tienda las consultas recibidas y Pendientes (local, 2026-12-16).
- [ ] Separar por tienda los eventos de Wompi del panel. Hoy se ven todos los de la cuenta.
- [ ] Multimoneda (por tienda) y plataformas distintas a Dropi: lo siguiente que pidió el usuario.
