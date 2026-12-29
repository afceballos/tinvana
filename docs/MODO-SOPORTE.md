# Modo soporte del superadmin

Implementado en local el 2026-12-29. Todavía no se ha probado en el hosting.

## Qué hace

El superadmin entra a la cuenta de un cliente para ayudarle. Ve y edita el panel como lo ve el cliente: productos, landings, pedidos, pendientes, plantilla, tiendas, cupones, correos y WhatsApp.

Nunca ve ni cambia:
- las conexiones y claves de la cuenta: Dropi, Wompi, WhatsApp, GHL, IA y el token de la API de Conversiones;
- sus datos de acceso: contraseña, perfil y foto;
- el pago de su plan.

Decisiones del usuario del 2026-12-29:
- se puede editar desde el principio;
- el aviso por correo al cliente existe, pero empieza apagado y se activa con un clic.

## Uso

1. Ve a «Superadmin → Cuentas» y abre la cuenta.
2. En la tarjeta «Soporte · Entrar a la cuenta», escribe el motivo (mínimo 5 caracteres) y toca «Entrar como soporte».
3. El panel abre «Mis productos» de esa cuenta, en su tienda principal. Arriba aparece la barra «Modo soporte · correo del cliente», con el motivo, la hora de cierre y el botón «Salir del modo soporte».
4. Al salir, vuelves a la ficha de la cuenta en tu propia sesión y recuperas tu tienda.

Reglas:
- **Duración:** la sesión de soporte dura 60 minutos. Al vencer, el panel vuelve solo a la sesión del superadmin.
- **Panel de superadmin:** mientras dure el modo soporte responde 404. Hay que salir primero.
- **Cuentas no permitidas:** no se entra a otra cuenta de superadmin, a una cuenta suspendida ni a una que no haya verificado su correo.

## Aviso por correo

El interruptor «Avisar al cliente por correo cuando soporte entre» está en la misma tarjeta y aplica a todas las cuentas.
- Se guarda en `app_settings`, clave `support`.
- Está apagado por defecto.
- Activo, al entrar se envía al cliente el correo «Soporte entró a tu cuenta», con la fecha, la hora (Colombia) y el motivo.
- Si el correo falla, no bloquea la entrada. La respuesta indica `notified: true/false`.

## Registro (auditoría)

Todo queda en `admin_audit` y se ve en el historial de la cuenta y en «Auditoría».

| Acción | Qué guarda |
|---|---|
| `support_started` | El motivo, los minutos y si se avisó al cliente. |
| `support_write` | Cada cambio: método, ruta y nombres de los campos enviados. **Nunca los valores.** |
| `support_ended` | Los minutos que duró. |
| `support_notice_on` / `support_notice_off` | Los cambios del interruptor del correo. |

Los intentos bloqueados no se registran como cambios.

## Técnico

- `SupportAccess.php` guarda el estado en la sesión, en `$_SESSION['support']`: superadmin, cuenta, motivo, inicio, vencimiento y tienda propia.
- `Auth::user()` devuelve la cuenta del cliente cuando el modo soporte está activo y es válido. `Auth::real()` devuelve siempre a la persona que inició sesión. Así toda la API, los medios y las vistas previas trabajan sobre la cuenta del cliente sin tocar cada módulo.
- `SupportAccess::guard()`, llamado desde `Api.php`, devuelve 403 con `support_blocked` en estas rutas:
  - cambios en `/api/integrations` (el catálogo de Dropi se sigue leyendo);
  - `/api/webhook-settings`, `/api/wompi/account*`, `/api/whatsapp/account*`, `/api/ai/connections*` y `/api/store/tracking/meta-capi*`;
  - cambios en `/api/profile`, `/api/profile/password` y `/api/profile/avatar`;
  - `/api/billing/checkout`.
- **Rutas nuevas:**
  - `POST /api/admin/users/{id}/support` con `{reason}`;
  - `GET` y `PUT /api/admin/support` con `{notify}`;
  - `POST /api/support/exit`.
- **Panel:** `src/SupportMode.tsx`, con la barra y la tarjeta.
- **Migraciones:** ninguna.

## Pruebas

`tests/support.mjs` (35 comprobaciones) se ejecuta con `tests/run-suites.ps1 -Only support`, contra la MariaDB local aislada. Cubre:
- quién puede entrar, el motivo obligatorio y las cuentas no permitidas;
- que se ven y se editan los datos del cliente;
- las 10 rutas bloqueadas;
- que la sesión del cliente no cambia;
- la salida, el registro sin valores, el interruptor del correo y el vencimiento simulado;
- en el navegador, la entrada y salida con la barra.

El helper `orders-helper.php support-expire` vence las sesiones de soporte locales. En local no hay servicio de correo configurado, así que no se envía ningún correo.

## Pendiente

- [ ] Probarlo en el hosting.
- [ ] Probar el correo de aviso con el servicio de correo real.
- [ ] Revisar los términos y condiciones para que digan que soporte puede entrar a la cuenta (Ley 1581).
