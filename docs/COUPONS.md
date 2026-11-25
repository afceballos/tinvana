# Cupones de descuento

Estado: implementado y probado en local el 2026-11-25. **Sin desplegar ni probar en el hosting.**

## Qué hace

La tienda crea códigos de descuento en **Ventas → Cupones**. Esos códigos aplican a los pedidos de sus landings.

- **Tipo:** porcentaje (1 a 90 %, entero) o valor fijo (desde $100). El descuento se calcula sobre los productos, nunca sobre el envío.
- **Dónde aplica:** toda la tienda, o los productos elegidos de «Mis productos».
- **Límites opcionales:**
  - Fechas de inicio y fin.
  - Usos máximos.
  - Compra mínima, medida sobre los productos sin envío.
  - Un uso por cliente, reconocido por el celular del pedido.
- **Estado:** cada cupón puede quedar activo o pausado. El panel lo muestra como *Activo*, *Programado*, *Pausado*, *Vencido* o *Agotado*, y además indica cuántos usos lleva.

### Decisiones del usuario (2026-11-25)

- El tipo de descuento puede ser porcentaje o valor fijo.
- El cliente usa el cupón de dos formas:
  - lo escribe en el campo del formulario;
  - llega con un enlace `?cupon=CODIGO`, que lo deja aplicado (`?coupon=` también funciona).
- El cupón **se suma a todo**. Orden de cálculo:
  1. precio de la variante;
  2. paquete por cantidad o tamaño del kit;
  3. **cupón**;
  4. descuento por pagar en línea;
  5. envío.
- Están disponibles los cuatro límites: fechas, usos máximos, compra mínima y un uso por cliente.

**Ejemplo:** dos unidades en un paquete de $100.000 cada una suman $200.000. El cupón del 10 % las deja en $180.000. El 10 % por pagar en línea deja **$162.000**, más el envío.

## Cómo funciona

### Panel

Las rutas de la API son:

- `GET /api/coupons`: devuelve los cupones con sus usos y los productos de la tienda, para el selector.
- `POST /api/coupons`: crea un cupón.
- `PUT /api/coupons/{id}`: edita un cupón; también sirve para pausarlo o activarlo.
- `DELETE /api/coupons/{id}`: elimina un cupón.

Reglas de estas rutas:

- Exigen la función de plan `landings` para escribir.
- Tienen un límite de 60 cambios cada 10 minutos.
- Cada cuenta solo ve y edita sus propios cupones.

Reglas del código:

- El código se guarda en mayúsculas. Admite de 3 a 30 caracteres: `A-Z`, `0-9`, `-` y `_`.
- Es único por tienda.
- Cada tienda puede tener hasta 200 cupones.

Al eliminar un cupón, los pedidos que ya lo usaron conservan su descuento, porque el pedido guarda su propia copia.

### Landing

- El formulario muestra «¿Tienes un cupón de descuento?» solo si la tienda tiene **al menos un cupón activo, sin vencer y válido para ese producto**.
- **«Aplicar»** consulta `POST /p/{slug}/coupon`. Esa ruta exige CSRF y tiene un límite de 30 consultas por hora por IP, para que no se puedan adivinar códigos.
- Si el cupón aplica, el campo queda bloqueado y el botón cambia a «Quitar». El total del formulario muestra el descuento como una estimación del navegador.
- Por debajo de la compra mínima, el formulario lo avisa y no descuenta.
- El panel tiene un botón «Copiar ?cupon=CODIGO» para armar enlaces de anuncios o de influenciadores.

### Servidor

Al guardar un pedido de landing, `Leads::save` llama a `Coupons::apply` después del paquete o el kit. Esa función:

1. revisa que el cupón esté activo, sus fechas, el producto, los usos máximos, la compra mínima y si es de un uso por cliente;
2. baja el **precio unitario** del pedido: `(productos − descuento) / cantidad`, con dos decimales;
3. guarda la copia `product_data.coupon` con `code`, `kind`, `value`, `goods_before` y `discount`.

Como el descuento queda en el precio unitario, todo lo que depende de él lo toma solo:

- el total del pedido;
- la cotización de flete;
- el monto de Wompi;
- el valor de la compra para el píxel;
- la línea de producto que se envía a Dropi;
- los correos.

**Registro del uso:** dentro de la misma transacción del pedido, `Coupons::redeem` bloquea la fila del cupón y vuelve a revisar los usos y el cliente. Así, dos compras al mismo tiempo no pueden pasar el límite. Después inserta el uso en `coupon_redemptions`.

**Reglas sobre los usos:**

- **Un uso cuenta mientras su pedido no esté cancelado.** Cancelar el pedido, o que venza su pago en línea, libera ese uso.
- Un reenvío del mismo pedido (mismo `idempotency_key`) devuelve ese mismo pedido y no vuelve a validar ni a contar el cupón.
- Los pedidos creados desde el chat de WhatsApp no usan cupones.

### Pedido

El detalle del pedido muestra «Cupón CODIGO (ya descontado del precio) −$X».

## Base de datos

| Motor | Migración |
|---|---|
| PostgreSQL | `backend/migrations/045_coupons.sql` |
| MySQL/MariaDB | `backend/mysql/migrations/070_coupons.sql` y `071_coupon_redemptions.sql` (una sentencia por archivo) |

Tablas:

- **`coupons`:** `id`, `user_id`, `code` (único por tienda), `active` (0 o 1) y `settings`. `settings` es un JSON con `kind`, `value`, `product_ids` (vale `null` cuando el cupón es para toda la tienda), `starts_at`, `ends_at` (ISO UTC), `max_uses`, `min_purchase` y `once_per_customer`.
- **`coupon_redemptions`:** `coupon_id`, `lead_id` (único), `phone` y `created_at`. Si se borra el cupón o el lead, sus usos se borran en cascada.

## Archivos

- **Servidor:**
  - `backend/src/Coupons.php`
  - Llamadas en `Leads.php`, `Payments.php` (flete prepagado con el precio con cupón) y `Api.php`.
  - Ruta `/coupon` en `backend/public/index.php`.
  - Campo del formulario en `LandingRenderer.php`.
- **Panel:**
  - `src/Coupons.tsx` y `src/coupons.css`.
  - Menú y ruta `/panel/cupones` en `src/main.tsx`.
  - Línea del cupón en `src/Orders.tsx`.
- **Landing:**
  - `src/landing-coupon.ts`.
  - Los totales pasan por `goodsTotal()` en `src/landing-runtime.ts`.
  - Estilos en `src/landing-form.css`.
- **Pruebas:** `tests/coupons.mjs` (34 comprobaciones).

## Pruebas

`tests/run-suites.ps1 -Only coupons`, siempre contra la base local aislada, con Wompi simulado. Cubre:

- **Validaciones del panel:** el código, los porcentajes, el valor mínimo, los productos ajenos y las fechas.
- **Aislamiento:** la cuenta de otra tienda no ve ni edita los cupones.
- **Landing:**
  - el campo aparece solo cuando corresponde;
  - «Aplicar» acepta el código en minúsculas;
  - un código desconocido se rechaza;
  - la ruta exige CSRF.
- **Pedido:**
  - el 10 % se aplica en el servidor;
  - el valor para el píxel sale ya descontado;
  - el valor fijo se reparte entre las unidades;
  - se respeta la compra mínima.
- **Usos:**
  - un uso por cliente;
  - el máximo de usos;
  - el doble envío cuenta una sola vez;
  - un pedido cancelado libera su uso.
- **Combinación:** paquete, luego cupón, luego descuento en línea.
- **Estados:**
  - un cupón futuro todavía no aplica;
  - un cupón vencido se rechaza;
  - un cupón pausado ni se muestra ni se acepta;
  - al eliminarlo, el pedido conserva su descuento.

## Pendiente

- [ ] Desplegar en el hosting. Las migraciones 070 y 071 se aplican solas con el cron `migrate:auto`.
- [ ] Probar en el hosting con un cupón real.
- [ ] Opcional, si el usuario lo pide:
  - línea del cupón en los correos y en el comprobante de Wompi (hoy muestran el precio ya descontado);
  - cupones para pedidos creados desde el chat de WhatsApp.
