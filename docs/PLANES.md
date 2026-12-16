# Planes Tinbana

Estado: creados en local el 2026-12-01 a partir del documento «Planes Tinbana» (19 de noviembre de 2026), **solo con lo que existe hoy**. **Sin desplegar.**

## Decisiones del usuario (2026-12-01)

- Wompi, cupones y «Arma tu kit» van **desde Emprende**.
- Se agregan interruptores nuevos para que los planes se diferencien:
  - ofertas por cantidad y kits;
  - cupones;
  - API de Conversiones;
  - quitar «Hecho con Tinbana».
- Los planes se crean **sin predeterminado**: ninguna cuenta cambia hasta que el superadmin le asigne uno.
- Se crean con una **migración automática**, solo si no existe ya un plan con el mismo nombre. Después se editan desde el superadmin.
- Multi tienda: hecha en local el 2026-12-14 (límite «Tiendas» por plan; ver [MULTI-TIENDA.md](MULTI-TIENDA.md)).
- Siguientes temas: multimoneda y plataformas distintas a Dropi.

## Los cuatro planes

Precios en **COP**, fijos y pagados con Wompi (decisión del 2026-12-02). Se guardan como número entero en pesos; las cifras son de referencia y se cambian en el superadmin.

| | Arranque | Emprende | Escala | Pro |
|---|---|---|---|---|
| Precio | Gratis (`free`) | $159.000 / mes | $359.000 / mes | $799.000 / mes |
| Landings publicadas | 1 | 5 | Ilimitadas | Ilimitadas |
| Productos | 1 | Ilimitados | Ilimitados | Ilimitados |
| Cuentas de Dropi conectadas | 1 | 1 | 3 | 8 |
| Conversaciones con IA en WhatsApp al mes | 30 | Ilimitadas | Ilimitadas | Ilimitadas |
| Landing con IA, contraentrega, píxel, WhatsApp con IA, Dropi, envío, correos y subdominio | ✓ | ✓ | ✓ | ✓ |
| Pagos con Wompi | — | ✓ | ✓ | ✓ |
| Ofertas por cantidad, «Arma tu kit» y upsell de un clic (`offers`) | — | ✓ | ✓ | ✓ |
| Cupones (`coupons`) | — | ✓ | ✓ | ✓ |
| API de Conversiones (`meta_capi`) | — | ✓ | ✓ | ✓ |
| Sin «Hecho con Tinbana» (`white_label`) | — | ✓ | ✓ | ✓ |
| Conexión GHL | — | ✓ | ✓ | ✓ |

### Equivalencias con el documento

Algunos límites del documento no existen todavía. Mientras tanto se usa el más parecido:

| Límite del documento | Qué se usa hoy |
|---|---|
| «30 pedidos confirmados» de Arranque | Límite de **30 conversaciones atendidas por la IA al mes** |
| «Tiendas» (1, 3 y 8) | Límite **«Tiendas»** desde el 2026-12-14 (Arranque 1, Emprende 1, Escala 3, Pro 8; migración 086/050). El límite de cuentas de Dropi conectadas sigue igual |

**Escala y Pro** solo se diferencian de Emprende por las landings ilimitadas y el número de cuentas de Dropi. Sus funciones propias aparecen en los textos del plan como «Próximamente».

## Cómo funcionan los interruptores

- `Entitlements::FEATURES` suma `offers`, `coupons`, `meta_capi` y `white_label`.
- Una cuenta **sin plan** sigue teniendo todo, igual que antes. La excepción es `white_label`, que está en `DEFAULT_OFF`: solo un plan o una excepción por cuenta lo enciende, así que el pie de Tinbana se mantiene.
- **Ofertas (`offers`) apagado:**
  - el servidor no aplica paquetes (`QuantityOffers::forLanding`) ni kits (`Kits::apply`);
  - la landing no muestra la sección del kit;
  - la landing no muestra el upsell de un clic y el servidor rechaza un «sí» con 409 (`Upsells::forLanding`);
  - `PUT /api/products/{id}/offers` responde 403.
- **Cupones (`coupons`) apagado:**
  - la landing no muestra el campo;
  - `apply`, `find` y `preview` no aceptan códigos;
  - escribir en `/api/coupons` responde 403.
- **API de Conversiones (`meta_capi`) apagado:** no se encola nada (`MetaCapi::active`) y `/api/store/tracking/meta-capi` responde 403.
- **Sin marca (`white_label`) encendido:** el pie de la landing ya no dice «Página creada con Tinbana».
- **Bloqueo suave en el panel:**
  - la sesión trae `access.unlock`, con el primer plan activo que incluye cada función que falta;
  - `Gate` y `PlanLock` muestran «Disponible desde el plan Emprende»;
  - la tarjeta del kit sale en gris en «Agregar sección»;
  - la ventana de píxeles muestra la API de Conversiones bloqueada.

## Archivos

- **Migraciones:**
  - PG: `backend/migrations/048_tinbana_plans.sql`.
  - MySQL: `backend/mysql/migrations/074_tinbana_plans.sql`, una sola sentencia con `WHERE NOT EXISTS` por nombre.
- **Servidor:** `Entitlements.php`, `QuantityOffers.php`, `Kits.php`, `Coupons.php`, `MetaCapi.php`, `LandingRenderer.php` y `Api.php` (reglas de acceso).
- **Panel:**
  - `access.tsx` (`PlanLock` y `unlockOf`);
  - `Builder.tsx`, `StoreTracking.tsx` y `main.tsx` (Cupones con la función `coupons`);
  - estilos en `builder.css`.
- **Pruebas:**
  - `tests/plans.mjs` (20 comprobaciones).
  - Ayudantes `seed-plans`, `set-plan` y `plans` en `backend/tests/orders-helper.php`.

## Pendiente

- [ ] Desplegar. El cron `migrate:auto` aplica la 074.
- [ ] En el superadmin, revisar los cuatro planes y asignarlos a las cuentas. Decidir si Arranque será el plan predeterminado.
- [x] Cobro mensual con la cuenta de Wompi de Tinbana, implementado en local el 2026-12-02 (ver [COBROS-WOMPI.md](COBROS-WOMPI.md)). Faltan la prueba de 14 días, el cupo de Fundadores y los afiliados.
- [ ] Conteo real de «pedidos confirmados» por mes.
- [ ] Varios usuarios por cuenta y píxel de TikTok.
- [x] Multi tienda (local, 2026-12-14; falta desplegar).
- [ ] Multimoneda y plataformas distintas a Dropi (siguiente bloque).
