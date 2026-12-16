# Upsell de un clic

Implementado en local el 2026-12-16. Todavía no se ha probado en el hosting.

## Qué hace

Cuando el comprador llena el formulario y toca «Enviar solicitud», la landing le muestra una oferta antes de guardar el pedido. La oferta es unidades extra **del mismo producto** a un precio especial, por ejemplo «+1 unidad por $29.900».

- Con «Sí», las unidades se suman al mismo pedido y al mismo envío. No vuelve a llenar nada.
- Con «No», al cerrar la ventana (Escape) o cuando se acaba la cuenta regresiva, el pedido se guarda como estaba.

El usuario decidió el 2026-12-16 que solo se ofrezca el mismo producto, porque hoy cada pedido lleva un solo producto y Dropi recibe una sola línea. Ofrecer un producto distinto queda para más adelante y exige pedidos de varios productos.

## Configuración (por landing)

Se configura en el editor, en «Producto y página → Upsell de un clic». Se guarda en `content.commerce.upsell` y lo valida `Upsells::settings`, llamado desde `Blocks::commerce`.

| Campo | Regla |
|---|---|
| `enabled` | Activa la oferta. |
| `units` | Unidades extra, de 1 a 10. |
| `price` | Precio total de esas unidades en COP. Es obligatorio si la oferta está activa. |
| `title` | Hasta 80 caracteres. Si se deja vacío, se usa el texto por defecto. |
| `text` | Hasta 240 caracteres. |
| `accept` | Texto del botón para aceptar, hasta 40 caracteres. |
| `decline` | Texto del botón para rechazar, hasta 40 caracteres. |
| `image` | Una de las imágenes de la landing. Si no es una de ellas, se usa la principal. |
| `seconds` | 0 apaga la cuenta regresiva. Si se usa, va de 10 a 300 segundos. |

La oferta no se muestra en estos casos:

- el plan no incluye «offers»;
- la landing tiene «Arma tu kit» visible;
- la landing no tiene precio público.

## Cálculo en el servidor

`Upsells::apply` se ejecuta en `Leads::save`:

- Entra después del precio del paquete por cantidad, del kit y del cupón. Va antes de cotizar el envío con Dropi y antes del pago en línea.
- El navegador solo envía `upsell: true`. Las unidades y el precio salen siempre de la landing publicada.
- La cantidad del pedido pasa a ser la original más las unidades extra.
- El precio unitario pasa a ser el promedio, `(total anterior + precio del upsell) / cantidad`, redondeado a centavos como en los cupones.
- `product_data.upsell` guarda `units`, `price`, `goods_before`, `quantity_before` y `unit_before`.

Efectos sobre el resto del pedido:

- **Cupón:** descuenta solo el pedido original; no toca las unidades del upsell.
- **Pago en línea:** el descuento de Wompi se aplica al total, upsell incluido.
- **Valor de compra:** el evento Purchase del píxel y la API de Conversiones usan el total con el upsell.
- **Envío con Dropi:** se cotiza con la cantidad final.
- **Notas para Dropi:** llevan «Incluye upsell: +N unidades por $X».

Si el comprador aceptó pero la oferta ya no está disponible, el servidor responde 409 con `upsell_unavailable` y no guarda nada. Puede pasar porque la apagaron, porque el plan cambió o porque un producto propio no tiene unidades suficientes. En ese caso la landing quita la oferta y el comprador vuelve a enviar sin ella.

## Landing

- `src/landing-upsell.ts` lee `data-upsell` del `<body>`, que genera `LandingRenderer` con `Upsells::forLanding`.
- La ventana usa el mismo estilo que la confirmación «¡Listo, la recibimos!».
- Muestra el precio especial, el precio normal tachado y lo que se ahorra. El precio normal es el precio unitario actual (paquete o variante) por las unidades extra.
- La oferta se pregunta una sola vez por cada solicitud. Si el envío falla y el comprador reintenta, se conserva su respuesta.

## Pedidos

- En la lista, el pedido lleva la etiqueta «Upsell».
- En el detalle aparece la línea «Upsell aceptado en la landing», con las unidades, el precio y el pedido original.

## Pruebas

`tests/upsell.mjs` (26 comprobaciones) se ejecuta con `tests/run-suites.ps1 -Only upsell`, contra la MariaDB local aislada y con Wompi simulado. Cubre:

- la validación de la configuración;
- la oferta apagada y el «sí» falsificado;
- el pedido aceptado y el rechazado;
- dos unidades más el upsell;
- el pago en línea;
- el envío repetido;
- el plan sin «offers»;
- en el navegador: aceptar, rechazar, la vista móvil y la cuenta regresiva.

El helper `orders-helper.php dropi-notes <id>` muestra las notas que se mandarían a Dropi, sin enviar nada.

## Pendiente

- [ ] Probarlo en el hosting con un pedido real.
- [ ] Ofrecer un producto distinto, que requiere pedidos de varios productos.
