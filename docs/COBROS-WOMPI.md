# Cobro de planes con Wompi, página «Planes» y «Mi plan»

Estado: implementado y probado en local el 2026-12-02 con **Wompi simulado**. **Sin desplegar ni probar con la cuenta real de Wompi de Tinbana.**

## Decisiones del usuario (2026-12-02)

- Que el público vea los planes y haya una página «Mi plan» en el panel.
- Cobrar con **la cuenta de Wompi de Tinbana**, configurada en el superadmin. Al principio se dijo Stripe, pero se corrigió el mismo día. El borrador de Stripe nunca se subió y se reemplazó por completo.
- **Pago mensual con aviso:** sin cobro automático. Cada pago da un mes de plan, y Tinbana avisa 5 días antes de que venza.
- **Precio fijo en pesos (COP)** por plan, editable en el superadmin.

## Precios iniciales

Los crea la migración 074. Son de referencia y se cambian en Superadmin → Planes.

| Plan | Precio |
|---|---|
| Arranque | Gratis |
| Emprende | $159.000 al mes |
| Escala | $359.000 al mes |
| Pro | $799.000 al mes |

Equivalen aproximadamente a los USD 39, 89 y 199 del documento de planes.

## Qué hace

### Página de inicio → «Planes»

- Está en `home.html` (`#planes`) y la dibuja `src/home/Pricing.tsx`, con la comparación completa.
- Lee `GET /api/public/plans`, así que los cambios del superadmin se ven solos.
- **Botones:**
  - plan gratis: «Empezar gratis», que lleva al registro;
  - planes pagos: «Elegir …», que lleva a `/panel/mi-plan?plan=…`. Si la persona no ha iniciado sesión, el login la devuelve ahí.

### Panel → Configuración → «Mi plan»

- **Plan actual** con barras de uso y la fecha hasta la que está pagado.
- **Avisos:**
  - en naranja, cuando faltan 5 días o menos;
  - «Tu plan anterior venció», cuando la cuenta pasó al plan gratis.
- **Botones:**
  - «Renovar un mes» para el plan actual;
  - «Pasar a …» o «Cambiar a …» para los otros planes, que abren **Wompi Web Checkout** (tarjeta, PSE, Nequi o Bancolombia).
- **Historial de pagos:** fecha, plan, valor, medio de pago, estado y hasta cuándo dejó activo el plan.
- **Al volver de Wompi** (`?pago=tbp-…`), la página consulta el pago (`/api/billing/verify`) por si el evento de Wompi todavía no ha llegado.
- **No depende de ninguna función del plan:** una cuenta bloqueada siempre puede ver y pagar su plan.

### Superadmin → «Cobros (Wompi)»

- **Las cuatro llaves de Wompi de Tinbana** (pública, privada, eventos e integridad):
  - deben ser del mismo ambiente;
  - se comprueban con Wompi antes de guardarlas (comercio y búsqueda de transacciones);
  - los tres secretos se guardan cifrados en `app_settings.billing_wompi` y nunca se devuelven.
- Muestra el comercio, la llave pública abreviada, los planes pagos activos y lo cobrado en el mes.
- También muestra la **URL de eventos** (`APP_URL/wompi/billing-events`), con botón para copiarla, y una guía de 4 pasos.
- Esta cuenta es la de Tinbana, distinta de las cuentas de Wompi de cada tienda (`wompi_accounts`).

## Cómo funciona

1. **Pago:** `POST /api/billing/checkout {plan_id}`.
   - Crea un registro en `billing_payments` con la referencia `tbp-<16 hex>`, el valor en centavos de COP y el ambiente.
   - Devuelve el enlace de Web Checkout con la firma de integridad, el correo del cliente y, en HTTPS, `redirect-url` hacia «Mi plan».
   - Solo se puede pagar un plan activo, en COP, con precio mayor que 0 y periodo mensual o anual.
2. **Eventos (`/wompi/billing-events`):**
   - El checksum se valida con el secreto de eventos (`Wompi::eventValid`).
   - Los eventos de otro ambiente se ignoran.
   - Solo se aplican las referencias `tbp-`.
3. **Cómo se aplica cada pago (`settle`):**
   - Es idempotente y bloquea la fila del pago.
   - **APPROVED con el valor exacto:** el plan queda activo **un mes**, o un año si su periodo es anual. Se cuenta desde hoy, o **desde la fecha de fin actual** si se renueva el mismo plan antes de que venza.
   - Se marcan `users.billing_status='active'`, `plan_expires_at` y el registro en la auditoría (`billing_plan_paid`).
   - **DECLINED, ERROR o VOIDED:** queda en el historial y el plan no cambia.
   - **Un valor distinto:** no activa nada.
4. **Cron `mail:work` (`Billing::work`):**
   - **5 días antes:** un aviso (`plan`) en la campana y por correo, una sola vez por periodo.
   - **Al vencer:** la cuenta pasa al **plan gratis**, con `billing_status='expired'`, un aviso y un registro en la auditoría (`billing_plan_ended`). No se borra nada.
   - Solo afecta a cuentas con `billing_status='active'`. Los planes asignados a mano en el superadmin no se tocan.

## Base de datos

| Motor | Migración |
|---|---|
| PostgreSQL | `backend/migrations/049_billing.sql` |
| MySQL/MariaDB | `075_plan_billing.sql` y `076_billing_payments.sql` |

- En `users` se agregan `billing_status` y `plan_reminded_at`.
- Tabla nueva `billing_payments`.

## Archivos

- **Servidor:**
  - `backend/src/Billing.php`.
  - Rutas en `Api.php`: `/api/public/plans`, `/api/billing`, `/api/billing/checkout` y `/api/billing/verify`.
  - Ruta en `Admin.php`: `/api/admin/billing`.
  - `backend/public/index.php`: la ruta de eventos, y las rutas `mi-plan` y `admin/cobros` de la aplicación.
  - Aviso `plan` en `Notifications.php`.
  - `Billing::work` en `bin/console.php` (`mail:work`).
- **Panel:**
  - `src/MyPlan.tsx`, `src/AdminBilling.tsx` y `src/my-plan.css`.
  - Menú y rutas en `main.tsx`; pestaña en `Admin.tsx`.
- **Página de inicio:** `home.html`, `src/home/Pricing.tsx` y `src/home/home.css`.
- **Pruebas:**
  - `tests/billing.mjs` (28 comprobaciones; Wompi simulado en 8449).
  - Ayudantes `billing-reset`, `billing-user`, `billing-expire-in`, `billing-work` y `billing-notes` en `backend/tests/orders-helper.php`.

## Pendiente

- [ ] Desplegar. El cron `migrate:auto` aplica la 074, la 075 y la 076.
- [ ] En el superadmin, conectar las llaves **de prueba** de Wompi de Tinbana y configurar la URL de eventos en Wompi.
- [ ] Pagar un plan de punta a punta con los datos de prueba de Wompi.
- [ ] Pasar a las llaves de producción.
- [ ] Ajustar los precios en pesos en Superadmin → Planes.
- [ ] Definir IVA y factura electrónica.
- [ ] Reglas del documento de planes que aún faltan:
  - prueba de 14 días;
  - 50 % del primer mes al subir de plan;
  - plan anual (con su precio);
  - Fundadores;
  - afiliados.
