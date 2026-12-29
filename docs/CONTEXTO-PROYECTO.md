# Tinbana: documento maestro de contexto y continuidad

Última actualización: **27 de octubre de 2026** (confirmación de pedidos por WhatsApp).

Documento vivo para el propietario del proyecto, desarrolladores y otras IA. Describe el estado conocido al cerrar la última implementación; no garantiza que un túnel, proceso o servicio externo siga activo en otra sesión.

## 1. Lectura rápida para retomar

- **Producto:** plataforma privada para administrar integraciones Dropi, seleccionar productos, crear/publicar landings y recibir consultas. Se amplía con pedidos y ventas por WhatsApp.
- **Marca actual:** Tinbana. Zenzales/Dropi + Zenzales son nombres anteriores que aún aparecen en rutas, configuraciones técnicas y algunos documentos.
- **Proyecto real:** en producción en **`https://tinbana.com`** (GoDaddy cPanel) con PHP + MySQL (`DB_DRIVER=mysql`); catálogo obtenido de Dropi. Supabase PostgreSQL queda como entorno histórico. No existe fallback de productos inventados. Los datos de pruebas están aislados.
- **Estado de producción (confirmado por el usuario el 2026-10-23):** despliegue sobre **MariaDB 10.11.19** (no MySQL), login y flujos de la aplicación, correo con Resend, HTTPS Let's Encrypt (raíz y comodín `*.tinbana.com`), subdominio por tienda y cron de trabajadores funcionando. El asistente no lo comprobó directamente.
- **Última entrega funcional:** envío de pedidos confirmados a Dropi (migración 015), con estado `PENDIENTE CONFIRMACION` y cobro contra entrega, probado contra un Dropi simulado. **Sin desplegar y sin orden real de prueba todavía.**
- **Todavía no:** sincronización de estados/guías desde Dropi, agente vendedor de WhatsApp, sincronización bidireccional de GHL, logística ni conciliación financiera.
- **Últimas comprobaciones locales:** ver la bitácora del 2026-10-22 (subdominio de tienda, interfaz y regresiones). Los checks externos se distinguen de las pruebas aisladas.
- **Siguiente paso operativo:** desplegar, ejecutar `migrate` (aplica 015) y hacer una orden real de prueba en Dropi con autorización del usuario; después probar copia de seguridad/restauración de MySQL y medios, confirmar la renovación automática de los certificados en diciembre de 2026 y avanzar en el contrato oficial de órdenes Dropi y en GHL/WhatsApp.

Leyenda:

- `[x]` Implementado o realizado, con el alcance que indica el texto.
- `[ ]` Pendiente; no asumir que existe por aparecer en un diseño o documento.
- Una función implementada puede tener una comprobación externa pendiente: ambas se registran por separado.

## 2. Objetivo y restricciones acordadas

- [x] Proyecto independiente del catálogo original; se reutilizan diseño, comportamiento y mapeo donde corresponde.
- [x] React + TypeScript + Vite + Tailwind CSS + React Router.
- [x] PHP 8.2+ con Composer, API REST JSON y autenticación/autorización en servidor.
- [x] PDO conserva PostgreSQL/Supabase como driver legado verificado; la base productiva está aún en PostgreSQL.
- [x] Configuración por entorno y selector PDO `DB_DRIVER` (`pgsql`/`mysql`); la conversión de consultas y las rutas MySQL específicas están implementadas y cubiertas por pruebas de dialecto locales.
- [x] React no accede directamente a la base ni recibe secretos de integraciones.
- [x] Guardar productos seleccionados y copias necesarias; no importar todo Dropi.
- [x] Una plantilla reutilizable por landing, no un proyecto React por producto.
- [x] Adaptación de backend para MySQL: capa PDO/dialecto, resultados `RETURNING`, upserts, límites, runner de migraciones y verificación de 18 tablas implementados.
- [x] Verificación con servidor MySQL real en GoDaddy: `pdo_mysql`, migración y flujos de la aplicación (confirmado por el usuario el 2026-10-23; sin suite automatizada contra MySQL).

Referencia original, que debe permanecer intacta: `C:\Users\andre\Desktop\Proyectos\Dropi - GHL\catalogo`.

Workspace actual: `C:\Users\andre\Desktop\Zenzales\Dropi + Zenzales`. La marca cambió; no renombrar carpetas ni contratos técnicos automáticamente.

Repositorio GitHub: `https://github.com/afceballos/tinvana`, rama `master`. El código está publicado; esto no significa que se haya desplegado en GoDaddy.

`backend/mysql/schema.sql` define el esquema inicial de 18 tablas para MySQL 8.0.16+. Está importado en GoDaddy y, según el usuario, `migrate` y los flujos de la aplicación funcionan allí. El asistente no ha consultado ese servidor; no hay suite automatizada contra MySQL (el PHP local carece de `pdo_mysql`).

## 3. Arquitectura y organización

```text
Panel React -> API PHP -> PostgreSQL o MySQL (según DB_DRIVER)
                    |-> Dropi: catálogo real por integración
                    |-> OpenAI / Anthropic: propuestas para landings
                    |-> Cola de leads -> webhook GHL u otro receptor
Visitantes -> PHP /p/{slug}: HTML específico + interacciones React
Formularios -> lead + entrega pendiente + borrador de pedido (misma transacción)
```

| Ruta | Responsabilidad |
|---|---|
| `src/` | Panel, editor, formularios, componentes, estilos y runtime de landings. |
| `src/main.tsx` | Sesión React, navegación y rutas privadas. |
| `src/api.ts` | Cliente HTTP, CSRF y manejo de sesión expirada. |
| `backend/public/index.php` | Entrada web, API, rutas públicas, medios y entrega de SPA. |
| `backend/src/` | Servicios PHP: Auth, Dropi, Landing, Leads, Orders, Media, etc. |
| `backend/migrations/` | Migraciones SQL versionadas; no modificar una ya aplicada. |
| `backend/bin/console.php` | Instalación, migraciones, administrador y trabajadores de colas. |
| `backend/storage/` | Archivos y recursos privados; no servir como carpeta estática. |
| `tests/`, `backend/tests/` | Pruebas HTTP, navegador, validaciones y fixtures aislados. |
| `.tools/` | Herramientas locales, configuración y procesos temporales; excluido de Git. |
| `docs/` | Guías funcionales y técnicas. |
| `Iconos y logos/` | Recursos originales de marca. |
| `output/pdf/` | PDF explicativo ya generado de la ampliación WhatsApp. |

### Migraciones existentes

| Versión | Contenido principal |
|---|---|
| 001 | Usuarios, integraciones, seleccionados, landings, plantilla, leads, entregas y límites. |
| 002 | Restricciones de acceso a roles HTTP del proveedor. |
| 003 | Configuración de webhook por usuario. |
| 004 | Medios subidos. |
| 005 | Constructor de landings y publicación de contenido. |
| 006 | Conexiones de IA por usuario. |
| 007 | Dirección y teléfono de leads. |
| 008 | Perfil de usuario. |
| 009 | Verificación, recuperación y correo de cuentas. |
| 010 | Biblioteca de imágenes por cuenta y mes. |
| 011 | Pedidos locales y eventos. |
| 012 | Ofertas comerciales, historial de versiones y snapshots de oferta/variante en pedidos; aplicada a Supabase y al entorno local. |
| 013 | Subdominio por landing (`landing_pages.subdomain`, `published_subdomain`); sustituido por 014, columnas sin uso. |
| 014 | Subdominio de tienda por usuario (`users.store_subdomain`), en PostgreSQL y MySQL. |
| 019 | Superusuario y planes: `users.status`, `plan_id`, `plan_expires_at`, `entitlement_overrides`, `admin_note`, `last_login_at` y rol `superadmin`; tablas `plans`, `app_settings` y `admin_audit` (en MySQL, 020 a 025). |
| 020 | Ventas por WhatsApp, etapa 1: `whatsapp_accounts`, `whatsapp_events`, `whatsapp_contacts`, `whatsapp_conversations` y `whatsapp_messages` (en MySQL, archivos 026 a 030). Aplicada solo en las bases locales de prueba. |
| 026 | Último enfoque de IA por landing: `landing_pages.ai_brief` (en MySQL, 042). Aplicada solo en las bases locales de prueba. |
| 025 | Plantillas de WhatsApp: `whatsapp_templates` (en MySQL, 041). Aplicada solo en las bases locales de prueba. |
| 024 | Notificaciones de la tienda: `notifications` y `notification_settings` (en MySQL, 039 y 040). Aplicada solo en las bases locales de prueba. |
| 023 | Anuncios y ofertas de WhatsApp: `whatsapp_offers`, `whatsapp_ads`, `whatsapp_entries` y campos de origen en `whatsapp_conversations` (en MySQL, 035 a 038). Aplicada solo en las bases locales de prueba. |
| 022 | Agente de WhatsApp: `whatsapp_agent_settings`, `whatsapp_product_sheets` y campos del agente en `whatsapp_conversations` (en MySQL, 032 a 034). Aplicada solo en las bases locales de prueba. |
| 021 | WhatsApp con app de Meta propia por tienda: clave secreta cifrada y token de verificación por cuenta (en MySQL, 031). Aplicada solo en las bases locales de prueba. |
| 018 | Logística reflejada desde Dropi: valores ampliados de `logistics_status` (en MySQL, 019). |
| 017 | Seguimiento de Dropi: `orders.dropi_status`, `dropi_tracking` y `dropi_synced_at` (en MySQL, 018). |
| 016 | Correos de pedidos: tabla `order_mail` y `users.mail_settings` (en MySQL, archivos 016 y 017). |
| 038 | Productos propios (sin Dropi): `selected_products.source`, `integration_id` y `dropi_id` opcionales; `orders.fulfillment` y `orders.stock_units` (en MySQL, 059 y 060). Aplicada solo en la base local de pruebas. |
| 015 | Envío a Dropi: estados `sending/sent/failed/unknown`, `orders.dropi_order_id` e `integration_data`, en PostgreSQL y MySQL. Aplicada solo en la base local de pruebas. |

Esquema acumulativo: consultar el SQL real antes de cambiarlo. Hay relaciones de propietario y restricciones de unicidad; la autorización de aplicación sigue siendo obligatoria aunque exista RLS en tablas específicas.

## 4. Funcionalidades de la plataforma

### 4.1 Acceso, cuentas y perfil

- [x] Login/logout reales con password_hash/password_verify.
- [x] Sesiones PHP, cookie HttpOnly, Secure en producción HTTPS, SameSite, regeneración y CSRF.
- [x] Límites de login y controles de propietario en API; rutas privadas React.
- [x] Instalación de administrador por comando, sin contraseña predeterminada.
- [x] Perfil con nombre, apellido, empresa, foto, teléfono y dirección; email/usuario no editables.
- [x] Menú de cuenta y cambio de contraseña con revocación de sesiones según versión.
- [x] Registro con verificación por email y establecimiento de contraseña mediante enlace.
- [x] Enlace de verificación de 24 horas y recuperación de 30 minutos; tokens de un uso almacenados como hash.
- [x] Envío de correo con cola y SMTP o Resend, con plantilla HTML de marca Tinbana y remitente «Tinbana».
- [x] Resend configurado en producción (dominio `tinbana.com`, cron `mail:work`) y entrega de extremo a extremo funcionando (confirmado por el usuario el 2026-10-23).
- [ ] Verificación por SMS: no desarrollada ni servicio contratado.

No solicitar que se peguen secretos en el chat. El remitente `no-reply@zenzales.com` fue solo la propuesta inicial; el dominio de envío actual es `tinbana.com`.

### 4.2 Dropi, catálogo y selección

- [x] Integraciones por usuario, token cifrado con cifrado autenticado y clave de entorno fuera de la base.
- [x] Reemplazo de token y prueba de conexión; el frontend solo recibe estado de configuración.
- [x] Cliente PHP cURL, TLS verificado, timeouts, destinos fijos y redacción de secretos.
- [x] Catálogo con búsqueda debounce, cuatro órdenes: ID ascendente/descendente y nombre A-Z/Z-A.
- [x] 32 productos visibles: solicitar 50 y usar desplazamiento `(página-1)*32`; no usar `count:0` como total.
- [x] Búsqueda, orden y página en URL; cancelación de solicitudes obsoletas.
- [x] Modal, galería, estados de carga/vacío/error y diseño responsive.
- [x] Selección persistente entre páginas/sesiones y sección Mis productos.
- [x] Mapeo real: precio, SKU, imágenes principales, categorías, bodegas, variantes y atributos disponibles.
- [x] URLs absolutas conservadas; rutas de imagen relativas prefijadas con CloudFront; stock desconocido no inventado.
- [x] Catálogo y categorías respondieron realmente durante verificaciones anteriores; hubo un 401 inicial antes de ajustar compatibilidad del cliente.
- [ ] Revalidar conexión desde el hosting definitivo: el éxito desde este equipo no garantiza otra IP/red.

- [x] Productos propios creados desde cero, sin Dropi: landing, stock propio y despacho marcado por la tienda ([OWN-PRODUCTS.md](OWN-PRODUCTS.md)). Comprobado en local; sin desplegar.
- [x] Píxel de Meta, Google Analytics 4, Google Ads, Tag Manager y verificación de dominio por tienda, con eventos PageView/ViewContent, InitiateCheckout y Purchase ([STORE-TRACKING.md](STORE-TRACKING.md)). Comprobado en local con peticiones interceptadas; sin desplegar.
- [ ] Verificar con un píxel real (Pixel Helper y Tag Assistant) en el hosting.
- [ ] Fase 2: API de Conversiones de Meta desde el servidor, deduplicada con el `eventID` del pedido.
- [x] Visita guiada del panel para usuarios nuevos, con botón «?» para repetirla ([MODERN-UI.md](MODERN-UI.md)). Comprobado en local; sin desplegar.
- [ ] Pagos con Wompi por tienda, en 5 fases ([WOMPI.md](WOMPI.md)).
  - [x] Fase 0: firmas y sandbox comprobados; Dropi cotiza con pago anticipado. Falta que Dropi confirme `SIN RECAUDO`.
  - [x] Fase 1 (conexión) desplegada y comprobada en el hosting (2026-11-17): aviso real del sandbox recibido y secretos en verde.
  - [x] Fase 2 (pago en la landing) desplegada y comprobada en el hosting con el sandbox (reportado por el usuario).
  - [x] Fase 3 (link de pago por WhatsApp) desplegada y comprobada en el hosting (reportado por el usuario).
  - [x] Fase 4 (Dropi SIN RECAUDO y avisos) implementada y comprobada en local. Falta el primer pedido real SIN RECAUDO. Sin desplegar.

No volver a añadir filtro de favoritos sin comprobarlo. Categorías, orden por precio y selector de tamaño no están expuestos inicialmente en el catálogo del panel.

### 4.3 Landings, editor y publicación

- [x] Copia del producto al generar landing; contenido comercial separado del original.
- [x] Editor de título, slug, descripción, precio público, galería, botones, colores y SEO.
- [x] Constructor de bloques reutilizables, plantillas guardadas y listado de productos seleccionados de la cuenta.
- [x] Actualización explícita del producto que conserva cambios comerciales.
- [x] Menú de anclas, encabezado oscuro sticky y logo reemplazable.
- [x] Borradores iniciales, preview autorizada o firmada temporal y publicación/despublicación.
- [x] PHP entrega HTML principal y metadatos propios en `/p/{slug}`; borradores/inexistentes devuelven 404.
- [x] Sitemap excluye borradores; no exposición automática de proveedor, costo o JSON interno.
- [x] WhatsApp aparece si se configura; no se inventan reseñas, garantías o promociones.

### 4.4 IA para contenido

- [x] Conexiones OpenAI y Anthropic/Claude por usuario, cifradas y con proveedor activo.
- [x] Generación de propuestas usando producto y bloques existentes; revisión humana antes de guardar/publicar.
- [x] Controles de validación y límites; no publicar automáticamente ni inventar disponibilidad.
- [x] Respuesta real de OpenAI comprobada anteriormente sin guardar la propuesta.
- [ ] Verificar respuesta externa real de Claude con credencial autorizada; las pruebas aisladas no sustituyen esa comprobación.
- [ ] Agente vendedor conversacional: pertenece a la fase nueva, no al generador del editor.

Una suscripción ChatGPT/Claude de usuario no implica acceso de API ni cubre necesariamente los cargos de Conversation AI de GHL.

### 4.5 Formularios, consultas y webhook

- [x] Nombre, apellido, email, teléfono con banderas, dirección, indicaciones, país, departamento, ciudad y código postal opcional.
- [x] Landings con entrega solo Colombia; perfil con selectores mundiales. Listados buscables, ordenados y flotantes.
- [x] Cantidad configurable y precios derivados de datos del servidor, no de campos manipulables del navegador.
- [ ] Aplicar ofertas por cantidad y selector de variantes al formulario público: la ampliación actual las usa en cotización interna, sin cambiar automáticamente las landings.
- [x] Lead guardado antes de intentar entrega; deduplicación por landing y clave idempotente.
- [x] Una configuración de webhook por usuario: visualizar identificador enmascarado, reemplazar o eliminar; URL cifrada.
- [x] Cola, reintentos y resultado HTTP/historial; vista compacta de consultas y detalle.
- [x] Payload con datos del formulario/dirección, producto, SKU, cantidad, precio Dropi, público, total, imagen, URL y tags.
- [x] “Precio inflado” significa precio público del editor, no porcentaje automático.
- [ ] Comprobar el workflow real de GHL, su mapeo, deduplicación y creación de contactos/oportunidades.

“Webhook aceptado” solo significa respuesta HTTP exitosa. El receptor debe deduplicar por `lead_id`; no se promete entrega externa exactamente una vez. Cambiar una cotización local no actualiza automáticamente el webhook original del lead.

### 4.6 Archivos y diseño

- [x] Carga JPEG/PNG/WebP y conversión real a WebP: entrada máxima 8 MB, salida máxima 1600 px y 400 KB.
- [x] Biblioteca privada por cuenta/mes, búsqueda, paginación, descarga y reutilización sin duplicar el archivo.
- [x] Rutas nuevas `backend/storage/media/{usuario}/{año}/{mes}/{uuid}.webp`; compatibilidad con archivos anteriores.
- [x] Tarjetas compactas, selección por borde/chulo y selección múltiple.
- [x] Eliminación con confirmación y protección de referencias guardadas en landings, versiones publicadas, leads y plantillas.
- [x] Marca Tinbana: paloma origami, Montserrat, naranja `#FF6A00`, secundario `#FFBA3D`, oscuro `#1E1E1E`, crema `#FFF8F1`, borde `#FFE0CD`.
- [x] Toasts flotantes, carga moderna, GSAP y escena Three.js sutil con reducción de movimiento y fallback.

La biblioteca es de imágenes, no un gestor genérico de PDF/documentos. Copiar una URL privada no la publica. Una referencia externa o edición sin guardar no se puede detectar al eliminar.

## 5. FASE APARTE: pedidos, WhatsApp, GHL y operación Dropi

### 5.1 Objetivo y responsabilidades propuestas

Unificar ventas de landing y chat en el mismo proyecto. Tinbana conserva ofertas, cotizaciones, aceptación y pedido; GHL gestiona contactos/conversación/asesores; Dropi acredita sus órdenes y datos logísticos disponibles. La IA conversa; el backend valida operaciones.

Documentos de origen: `Proyecto_ventas_WhatsApp_GHL_Dropi.docx` y la explicación `output/pdf/Tinbana-Integracion-Ventas-WhatsApp.pdf`. Son propuestas, no certifican funcionalidades ya existentes. El otro DOCX, `Proyecto_control_dropshipping_Boostec_GHL.docx`, no se incorpora automáticamente como requisito implementado.

### 5.2 Etapa 1 completada: pedidos locales supervisados

- [x] Tablas `orders` y `order_events`, migración 011, índices y aislamiento por propietario.
- [x] Borrador automático por cada consulta nueva, en la misma transacción que lead y entrega pendiente.
- [x] Conversión explícita de consultas anteriores, idempotente: **Abrir o crear pedido**.
- [x] Panel `/panel/pedidos`, filtro de venta y paginación en URL, detalle `/panel/pedidos/{id}`.
- [x] Copias de comprador, dirección y producto; una partida por pedido en esta etapa.
- [x] Cotización manual: cantidad, precio unitario público, flete y notas internas.
- [x] Total pendiente hasta indicar flete; cero debe introducirse explícitamente si corresponde.
- [x] Importes calculados en centavos enteros y almacenados con numeric; UI muestra decimales sin redondear el total.
- [x] Cotización con UUID, versión y vencimiento de 24 horas.
- [x] Bloqueo de cambios concurrentes mediante fila/versión; cambios sin guardar bloquean aceptación en UI.
- [x] Aceptación manual con evidencia del comprador, operador y cotización vigente.
- [x] Cancelación local con motivo; historial conservado.
- [x] Estados de venta `draft`, `confirmed`, `cancelled`.
- [x] Estados separados que permanecen en `integration_status=not_sent`, `logistics_status=not_requested`, `payment_status=pending`.
- [x] 38 comprobaciones específicas, 107 generales y comprobación del panel público en lectura.

Límites de la entrega inicial: dirección de solo lectura y sin selección de variantes; quedaron superados por la etapa 2 descrita a continuación. Siguen pendientes varias partidas y cotización automática. No se importó todo el historial. Marcar aceptación no registra una orden Dropi ni un pago; cancelar localmente no solicita cancelación externa.

### 5.3 Etapa 2: correcciones y condiciones comerciales

- [x] Editar comprador/dirección de Colombia con validación PHP, teléfono con banderas y selectores buscables flotantes. Conserva la consulta original, registra antes/después e invalida cotización; cambiar dirección también elimina el flete. Guardar sin cambios no invalida nada.
- [x] Devolver confirmados locales a revisión con motivo; la aceptación anterior queda histórica, vuelve a borrador y exige nuevo flete/cotización/aceptación. No se reabren cancelados ni se modifican directamente confirmados.
- [x] Selección de variantes con IDs de la copia del producto; verificación de pertenencia, snapshot y obligatoriedad cuando corresponde. Sin afirmar stock ni compatibilidad de órdenes externas.
- [ ] Múltiples partidas por pedido y variantes seleccionables desde el formulario público.
- [x] Ofertas internas por cantidad: hasta 10 tramos por producto, activación, vigencia opcional, historial versionado y aplicación explícita al cotizar. PHP resuelve el precio y congela la versión; el resumen no supera la vigencia de la oferta.
- [ ] Combos de varios productos y publicación automática de ofertas en landings.
- [x] Pantalla Mis productos → Precios por cantidad y auditoría privada de cambios/aceptaciones invalidadas.
- [x] 52 checks de edición, ofertas, variantes y preparación, incluidos guardado/reapertura desde navegador y móvil.
- [ ] Espacios por empresa/tienda, miembros y roles; hoy la pertenencia es por usuario.
- [ ] Registro anuncio → oferta → entrada → sesión → pedido.
- [ ] Consentimientos, exclusiones, responsables, tareas y bandeja operativa ampliada.
- [ ] Infraestructura de eventos entrantes, autenticación, outbox y correlación con sistemas externos.

### 5.4 Dropi: envío de órdenes implementado, orden real pendiente

Detalle en [DROPI-ORDERS.md](DROPI-ORDERS.md).

- [x] Contrato tomado del código del plugin Dropify 4.7.3 (wordpress.org): `POST /integrations/orders/myorders` con `dropi-integration-key`, el mismo token del catálogo. No hay documentación oficial pública; Scribd no es accesible sin sesión.
- [x] Botón **Enviar a Dropi** en pedidos confirmados, con vista previa y casilla de revisión. Estado `PENDIENTE CONFIRMACION` y `CON RECAUDO`, elegidos por el usuario el 2026-10-23; la guía se genera al confirmar en Dropi.
- [x] Traducción DANE → departamento/ciudad del plugin (1015 de 1122 municipios; el resto con nombre DANE).
- [x] Estados `sent`/`failed`/`unknown`, número de orden Dropi guardado, sin reintento automático ante resultado desconocido, verificación manual registrada y bloqueo de cambios locales tras el envío.
- [x] 27 checks unitarios y 36 de extremo a extremo contra un Dropi simulado, incluida la interfaz.
- [ ] Primera orden real autorizada: confirmar aceptación, formato de ciudad, confirmación y cancelación en el panel de Dropi.
- [ ] Consultar stock/cobertura/fletes antes de cotizar; hoy el operador lo revisa a mano.
- [ ] Consultar órdenes, guías, estados y novedades; verificar webhooks o polling permitido.
- [ ] Confirmar capacidades de modificación/cancelación y recaudos; no confundir cartera con conciliación de cada pedido.

Referencia histórica: <https://es.scribd.com/document/683043719/Documentacion-de-Dropi-docx-7>. Algunas URLs aparecen como `[Link]` en el contenido accesible. No se implementaron endpoints adivinados ni se crearon órdenes reales con esa documentación.

### 5.5 GHL y WhatsApp pendientes

- [ ] Subcuenta de pruebas, acceso administrativo autorizado y permisos API necesarios.
- [ ] Decidir conexión piloto con token privado o instalación multiempresa por OAuth.
- [ ] Vincular contacto, sesión, oportunidad y pedido exactos; dos compras de un teléfono no deben mezclarse.
- [x] Módulo propio «Ventas por WhatsApp» (API oficial de Meta, sin GHL ni n8n), etapa 1: conexión del número y webhook firmado con eventos deduplicados. Implementado y probado en local contra un simulador de Meta; detalle en [WHATSAPP.md](WHATSAPP.md).
- [x] WhatsApp oficial conectado con el número de prueba de Meta: conexión, webhook, suscripción de la app y mensajes entrantes en la bandeja (confirmado por el propietario el 2026-10-26). Pendiente: número real, cargos de la cuenta y una respuesta enviada desde la bandeja.
- [ ] Probar GHL → backend → GHL, incluyendo resultado asíncrono sin mensajes duplicados.
- [ ] Asesor IA con fichas aprobadas, captura guiada, cotización y confirmación vinculada a versión. Hecho y probado en local: fichas versionadas, captura guiada y paso a asesor (etapa 3). Falta: cotización y confirmación (etapa 5) y prueba con IA real.
- [ ] Reconocimiento de anuncio y oferta con metadatos reales; pedir aclaración ante ambigüedad. Hecho y probado en local con la estructura oficial del `referral` (etapa 4). Falta: probarlo con un anuncio real.
- [x] Intervención humana: tomar el chat pausa al agente y solo una acción explícita lo devuelve (etapas 2 y 3, probado en local). Los seguimientos se integran a esta regla en la etapa 6.
- [ ] Plantillas aprobadas y verificación de ventanas/consentimiento antes de cada envío. Hecho y probado en local (2026-10-27): plantillas creadas desde Tinbana y enviadas a Meta, sincronización, «Nuevo chat» y «Enviar plantilla» con ventana cerrada y casilla de permiso del cliente. Falta: crear y aprobar una plantilla real en Meta y enviarla.
- [x] Ventas por WhatsApp, etapas 2 a 4 (bandeja, agente de IA con fichas y ajustes, anuncios y ofertas), aviso al pasar a asesor y notificaciones de la tienda. Implementado y probado en local; detalle en [WHATSAPP.md](WHATSAPP.md).
- [ ] Confirmación de pedidos de landings por WhatsApp. Hecho y probado en local (2026-10-27): resumen con la plantilla aprobada y botones «Confirmar pedido»/«Cambiar algo», cotización automática con el precio de la landing y el envío de Dropi, evidencia del botón, revisión manual por defecto u opción de enviar a Dropi al confirmar, aviso en el formulario y envío desde el pedido. Desde la segunda entrega del 2026-10-27 el cliente escribe primero desde el popup con su código y recibe el resumen con botones sin plantilla; la plantilla queda como respaldo. Falta: comprobar las migraciones MySQL 043–045 en MariaDB, desplegar y probarlo con números reales.
- [x] Etapa 5: pedidos armados en el chat con origen WhatsApp, «1 SÍ / 2 NO», interruptor «Vender por WhatsApp» (probado en local el 2026-10-28; falta probar con la IA y Meta reales).
- [x] Etapa 6: avisos de estado Dropi por correo y WhatsApp, baja voluntaria, recordatorios y «Pendientes» (probado en local el 2026-10-28; falta probar con Meta y Dropi reales).
- [ ] **Siguiente:** etapa 7 (copia opcional a GHL y regresión completa con pedidos en MariaDB).
- [ ] Recuperación de compras incompletas identificables y parada al comprar/rechazar/revocar permiso.
- [ ] Sincronizar resultados y estados logísticos reales con la oportunidad correcta.

n8n es opcional, no dependencia instalada obligatoria. Para el piloto se pueden utilizar PHP, PostgreSQL y cron; escalar trabajadores según carga. No conectar dos bots como emisores simultáneos del mismo chat.

### 5.6 Finanzas y extensiones posteriores

- [ ] Conciliación de recaudos, producto, fletes, devoluciones, comisiones y margen efectivo.
- [ ] Pagos anticipados con confirmación del proveedor; un comprobante por chat no acredita pago.
- [ ] Shopify y definición de un único responsable de crear órdenes si se incorpora.
- [ ] Audios, comentarios sociales, marketplace de creativos y riesgo externo: fuera del MVP inicial.
- [ ] Piloto supervisado de una tienda en Colombia, un número y 5-10 productos.
- [ ] Pruebas de duplicados, timeout, cambio de dirección, stock agotado, toma humana y múltiples compras; lote supervisado antes de automatizar despachos.

### 5.7 Lo que necesitamos del propietario

- [ ] Confirmar si el piloto será una tienda propia o varias empresas desde el inicio.
- [ ] Conseguir acceso autorizado/documentación de órdenes Dropi y condiciones de pruebas.
- [ ] Autorizar acceso a subcuenta GHL de pruebas y definir quién administra sus conexiones.
- [ ] Elegir número WhatsApp, productos y dos anuncios para pruebas de atribución.
- [ ] Definir ofertas, precios, cobertura, transportadoras y reglas de excepciones.
- [ ] Designar operador que revise pedidos y atienda novedades.
- [ ] Confirmar hosting permanente y presupuesto de servicios externos.

## 6. Entornos, despliegue y secretos

- [x] Supabase PostgreSQL real (histórico): conexión PDO con TLS; migraciones hasta 012 aplicadas. Desde GoDaddy no es accesible (timeout en 5432/6543).
- [x] Demo histórica por túnel temporal de Cloudflare; ya no es el entorno de referencia.
- [x] Configuraciones y guías Apache/Nginx, frontend compilado y rutas al refrescar.
- [x] Despliegue definitivo en GoDaddy cPanel con dominio `tinbana.com`: backend privado en `~/tinvana`, público en `~/public_html`, vía `.cpanel.yml` (confirmado por el usuario el 2026-10-23).
- [x] MariaDB 10.11.19 con `pdo_mysql`, HTTPS (Let's Encrypt raíz y comodín) y cron `mail:work`, `webhooks:work` y `maintenance` funcionando en GoDaddy (confirmado por el usuario el 2026-10-23).
- [ ] Crear y restaurar backup MySQL y medios; probar recuperación.
- [ ] Confirmar que la primera renovación automática de los certificados (diciembre de 2026) se instala sola.

Los destinos anteriores (`dropizenzales.andresceballos.dev`, Hostinger) quedaron descartados.

Ubicaciones privadas a conocer, **sin transcribir su contenido**:

- `backend/.env`: base, clave de cifrado y configuración de servidor.
- Base de datos: tokens de integraciones cifrados, hashes de contraseñas y datos de clientes.
- `.tools/test-env.json`: configuración exclusivamente local de pruebas.
- `.tools/demo-runtime.json` y archivos PID: estado operativo temporal; comprobar antes de usar.
- `backend/storage/`: medios, certificados y almacenamiento privado según configuración.

Conservar `TOKEN_ENCRYPTION_KEY` y los archivos privados al cambiar el proveedor. El usuario autorizó migrar a MySQL para GoDaddy; producción permanece sin cambios mientras terminan las pruebas.

## 7. Pruebas y evidencia

| Comprobación | Último estado conocido | Qué acredita / qué no |
|---|---|---|
| `npm run build` | Aprobado en la etapa de pedidos | TypeScript/Vite y runtime. Advertencias conocidas de tamaño de chunks y assets públicos. |
| `backend/tests/mysql-dialect.php` | 16 checks aprobados el 2026-10-21 | Conversiones de SQL PostgreSQL y semántica `DO NOTHING` cubiertas; no ejecuta SQL en un servidor MySQL. |
| `backend/tests/run.php` | 69 checks aprobados el 2026-10-21 | Pruebas unitarias/funcionales sin conexión a MySQL real. |
| `composer validate` | Correcto el 2026-10-21; advertencia de licencia | Valida manifiesto/lock, no instala ni prueba `pdo_mysql`. |
| Integración MySQL/GoDaddy | Funcionando según el usuario (2026-10-23) | Uso manual en producción; no hay suite automatizada contra MySQL y el asistente no consultó la base del hosting. |
| Correo Resend en producción | Funcionando según el usuario (2026-10-23) | Entrega real reportada por el usuario; no se midió entregabilidad (SPF/DKIM, spam). |
| `npm test` | 107 checks aprobados | Sesión PHP, permisos, publicación, leads y receptor TLS local; no GHL real. |
| `node tests/orders.mjs` | 38 checks aprobados | Pedidos locales, permisos, cotización, expiración, precisión, concurrencia por versión, deduplicación y UI. |
| `node tests/order-editing.mjs` | 52 checks aprobados el 2026-10-23 | Edición/revisión, historial, ofertas versionadas y validación de variantes. Pruebas locales, sin órdenes externas. |
| `backend/tests/dropi-orders.php` | 27 checks aprobados el 2026-10-23 | Cuerpo de la orden, ciudades y clasificación de respuestas; sin red. |
| `node tests/dropi-orders.mjs` | 36 checks aprobados el 2026-10-23 | Envío, rechazo, resultado desconocido, verificación manual, bloqueo de duplicados e interfaz contra un Dropi simulado. **No acredita que la API real de Dropi acepte la orden.** |
| `php -l` PHP afectado | Aprobado | Sintaxis, no prueba externa de negocio. |
| Demo de pedidos | Aprobado en lectura | Ruta pública del panel, API autenticada y renderizado; sin modificar pedidos reales. |
| `node tests/media-delete.mjs` | 28 checks históricos aprobados | Borrado seguro y UI sobre archivos de pruebas. No reejecutado en la entrega de documentación. |
| Cuenta/email | Pruebas aisladas históricas aprobadas | Lógica de cuentas y plantilla; la entrega real se registra en la fila de Resend. |
| Dropi catálogo | Respuestas reales históricas comprobadas | No acredita permisos para crear órdenes. |
| OpenAI | Generación real histórica comprobada | No acredita Claude, saldo futuro ni agente WhatsApp. |

No sumar comprobaciones de distintas fechas como si todas se hubieran ejecutado hoy. `docs/VERIFICATION.md` contiene registros históricos, algunos con pendientes ya superados; contrastar con este estado y las guías de módulo.

### Repetir pruebas sin tocar producción

1. Usar `.tools/test-env.json` con MariaDB 10.11 local `zenzales_test` en `127.0.0.1:33307` (`DB_DRIVER=mysql`, el motor del hosting; desde el 2026-10-30). Detalle en [VERIFICATION.md](VERIFICATION.md#ejecutor-de-suites-windows-2026-10-27).
2. Iniciar MariaDB local y aplicar migraciones mediante `.tools/run-test-command.ps1 backend/bin/console.php migrate`.
3. Crear fixtures con `backend/tests/fixtures.php`; iniciar servidor de pruebas con `.tools/start-test-server.ps1` (8081).
4. Ejecutar `TEST_BASE_URL=http://127.0.0.1:8081 npm test`, adaptando asignación de entorno a PowerShell.
5. Para las suites de pedidos, mantener los leads de la suite general y ejecutar el helper de límites local antes de `node tests/orders.mjs` y `node tests/order-editing.mjs` (ver ORDERS.md). La segunda reinicia solo sus fixtures de pedidos/ofertas.
6. Limpiar fixtures con el helper, comprobar identidad de procesos y detener solo servicios de pruebas. No detener demo por confusión de PID/puerto.

Estado al cerrar las pruebas de pedidos: fixtures eliminados y servicios de pruebas detenidos; demo activa en la comprobación realizada. Revisar el estado real en la siguiente sesión.

## 8. Índice de guías

| Tema | Documento |
|---|---|
| Instalación y configuración | [INSTALLATION.md](INSTALLATION.md) |
| API y seguridad | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Despliegue y migración | [DEPLOYMENT.md](DEPLOYMENT.md), [MIGRATION.md](MIGRATION.md) |
| Demo temporal | [TEMPORARY-DEMO.md](TEMPORARY-DEMO.md) |
| Pedidos y correcciones | [ORDERS.md](ORDERS.md) |
| Ofertas y variantes | [PRODUCT-OFFERS.md](PRODUCT-OFFERS.md) |
| Upsell de un clic | [UPSELL.md](UPSELL.md) |
| Modo soporte del superadmin | [MODO-SOPORTE.md](MODO-SOPORTE.md) |
| Cupones de descuento | [COUPONS.md](COUPONS.md) |
| Logo y marca de la tienda; deshacer en el editor | Bitácora 2026-12-01 en este documento |
| API de Conversiones de Meta | [META-CAPI.md](META-CAPI.md) |
| Planes Tinbana | [PLANES.md](PLANES.md) |
| Cobro de planes con Wompi | [COBROS-WOMPI.md](COBROS-WOMPI.md) |
| Preparación de órdenes Dropi | [DROPI-ORDERS.md](DROPI-ORDERS.md) |
| Productos propios (sin Dropi) | [OWN-PRODUCTS.md](OWN-PRODUCTS.md) |
| Píxeles y medición de la tienda | [STORE-TRACKING.md](STORE-TRACKING.md) |
| Pagos con Wompi | [WOMPI.md](WOMPI.md) |
| Superusuario, planes y permisos | [ADMIN.md](ADMIN.md) |
| Ventas por WhatsApp | [WHATSAPP.md](WHATSAPP.md) |
| Privacidad y términos públicos | [LEGAL.md](LEGAL.md) |
| Consultas, dirección y GHL | [LEAD-FORM.md](LEAD-FORM.md), [GHL.md](GHL.md) |
| Constructor y encabezado | [BUILDER.md](BUILDER.md), [LANDING-HEADER.md](LANDING-HEADER.md) |
| Productos relacionados | [PRODUCT-LIST.md](PRODUCT-LIST.md) |
| IA | [AI-LANDINGS.md](AI-LANDINGS.md) |
| Perfil, cuentas y geografía | [PROFILE.md](PROFILE.md), [ACCOUNT-EMAIL.md](ACCOUNT-EMAIL.md), [GEOGRAPHY.md](GEOGRAPHY.md) |
| Biblioteca | [IMAGES.md](IMAGES.md) |
| Identidad y experiencia | [TINVANA-DESIGN.md](TINVANA-DESIGN.md), [MOTION.md](MOTION.md), [NOTIFICATIONS.md](NOTIFICATIONS.md) |
| Evidencia histórica | [VERIFICATION.md](VERIFICATION.md) |
| Plan de desarrollo por fases (viabilidad) | [PLAN-DESARROLLO.md](PLAN-DESARROLLO.md) |
| Página de inicio pública | [HOME.md](HOME.md), encargo en [PROMPT-HOME.md](PROMPT-HOME.md) |

## 9. Bitácora de hitos y continuidad

Hitos anteriores agrupados por funcionalidad; no se asignan fechas precisas que no estén acreditadas en las guías:

- Base real PHP/PostgreSQL y autenticación; selección y catálogo real Dropi.
- Editor/publicación, formularios con dirección, webhook por usuario y colas.
- IA por cuenta, perfiles, registro/recuperación y geografía.
- Biblioteca mensual y reutilización; rediseño Tinbana y eliminación segura de medios.

### 2026-10-19 · Primera etapa de pedidos

- **Cambio:** migración 011, servicio Orders, API privada, rutas, panel, detalle y vínculo desde consultas.
- **Comprobado:** 107 checks HTTP, 38 de pedidos, compilación, sintaxis y demo pública en lectura.
- **Datos reales:** migración aditiva aplicada; no se convirtieron consultas históricas ni se enviaron órdenes a Dropi.
- **Límites:** dirección solo lectura, cotización y aceptación manuales, sin conexión operativa externa.
- **Siguiente paso recomendado:** editor de datos/dirección con invalidación de cotización; en paralelo validar contrato oficial de órdenes Dropi.

### 2026-10-19 · Documento maestro y protocolo de actualización

- **Cambio:** creado este documento, checklist independiente de la fase nueva, índice y `AGENTS.md` con instrucciones de continuidad; enlazado desde README.
- **Verificación:** lectura de estructura, migraciones y guías; validación de enlaces locales y coherencia con la última entrega. No se reejecutaron pruebas funcionales por cambios exclusivamente documentales.
- **Pendiente externo:** correos reales, hosting definitivo, permisos de órdenes Dropi y subcuenta/WhatsApp de GHL.

### 2026-10-19 · Correcciones de pedidos, ofertas y preparación Dropi

- **Cambio:** edición de comprador/dirección, vuelta de confirmados a revisión, historial de datos/aceptación, ofertas por cantidad con vigencia y versiones, variantes en cotización y lista de preparación sin envío.
- **Esquema:** migración 012 aplicada en Supabase y PostgreSQL local; tablas de ofertas/versiones y snapshots de oferta/variante. No se crearon ofertas ni se editaron pedidos reales durante las pruebas.
- **Comprobado:** 107 checks generales, 38 base y 52 ampliados, build y revisión de escritorio/móvil. Sintaxis de los servicios PHP afectados comprobada.
- **Contrato comercial:** un cambio real invalida cotización/aceptación; si cambia dirección, también flete. Reabrir exige motivo y nueva aceptación. Una oferta modificada no reescribe cotizaciones anteriores; el precio de oferta se resuelve en servidor.
- **Límites:** una partida, ofertas internas sin publicación automática en landings, stock/cobertura/flete manuales. Preparación Dropi no habilita envío.
- **Siguiente paso:** validar contrato y acceso autorizado de órdenes Dropi; después cotización/registro externo seguro. Ofertas/variantes públicas y combos necesitan su propia ampliación.

### 2026-10-21 · Publicación del código en GitHub

- **Cambio:** se conectó el remoto `origin` y se publicó el commit `16733bb` en `master` del repositorio `afceballos/tinvana`; contiene la aplicación, migraciones, documentación, pruebas y recursos de marca.
- **Protección:** `.env`, certificados, sesiones, almacenamiento privado, `.tools`, `node_modules`, skills descargadas y temporales locales quedaron excluidos. No se encontraron patrones de claves en el historial ni en el conjunto preparado.
- **Comprobado:** el `git push` terminó con `master -> master`; la rama local sigue `origin/master`. No se desplegó código en GoDaddy ni se ejecutaron migraciones allí.
- **Siguiente paso:** comprobar en el cPanel Economy PHP y `pdo_pgsql`, conexión TLS a Supabase, raíz pública y Git Version Control; preparar despliegue a pruebas antes de producción.

### 2026-10-21 · Preparación del despliegue en cPanel (GoDaddy)

- **Cambio:** `backend/public/index.php` localiza el backend privado en el directorio padre o, si no existe allí, en `../tinvana` (para `public_html` + `~/tinvana`). Se añadió `.cpanel.yml` (copia el backend privado a `~/tinvana` y la parte pública a `~/public_html` sin tocar `.env`, `vendor` ni `storage`) y `scripts/package-vendor.ps1` (genera `output/deploy/tinvana-vendor.zip`, ignorado por git).
- **Comprobado:** `php -l` de `index.php`; el script generó el zip de `vendor` con Composer sin dependencias de desarrollo. No se probó el despliegue real ni la carga del sitio en cPanel.
- **Límites:** `pdo_pgsql` en el hosting, PHP 8.2+, salida TLS a Supabase, SSH/Terminal, cron y SMTP siguen sin verificar en GoDaddy. `AccountMail` lee el logo en `~/tinvana/public/brand` (lo copia `.cpanel.yml`).
- **Siguiente paso:** seguir [DEPLOYMENT.md](DEPLOYMENT.md#cpanel-git-version-control), ejecutar `console.php check` y probar login y landing.

### 2026-10-21 · Diagnóstico de conexión PostgreSQL y borrador MySQL

- **Resultado reportado por el usuario:** PHP 8.3.33, `pdo_pgsql` disponible, certificado CA no legible; conexión a los puertos 5432 y 6543 con timeout. Esto no acredita credenciales incorrectas; la conexión TCP no se establece.
- **Solicitud:** empezar limpio con una base MySQL que pueda importarse desde phpMyAdmin. Crear ese esquema requiere también adaptar PDO, consultas, migraciones, comandos y pruebas PHP; cambiar solo el SQL no hace compatible la aplicación.
- **Artefacto:** creado `backend/mysql/schema.sql` para MySQL 8.0.16+; no se ejecutó ni validó en un servidor MySQL. No incluye usuario, password hash, token Dropi, URL de webhook ni API key de IA. Los secretos se deben almacenar cifrados por el backend y la clave maestra fuera de la base.
- **Pendiente:** conversión integral a MySQL y pruebas contra una instancia MySQL aislada, o habilitación por GoDaddy de salida TCP a PostgreSQL. Corregir también el archivo CA legible manteniendo verificación TLS.

### 2026-10-21 · Inicio de adaptación PDO para GoDaddy MySQL

- **Cambio:** `Database` permite seleccionar `pgsql` o `mysql` mediante `DB_DRIVER`; `.env.example` declara explícitamente `pgsql` como valor actual por defecto, y `console.php check` comprueba la extensión PDO correspondiente y muestra el motor configurado.
- **Comprobado:** sintaxis PHP de `Database.php` y `console.php`. No se conectó a MySQL ni se ejecutaron migraciones.
- **Estado y límite:** SQL, migraciones e instalación MySQL siguen pendientes. No desplegar ni cambiar `DB_DRIVER` en producción todavía. El usuario informa que la base MySQL ya existe con tablas; la conexión `localhost` debe probarse desde GoDaddy.
- **Siguiente paso:** adaptar las consultas y migraciones, probar contra MySQL aislado y después ejecutar diagnóstico desde el hosting. No usar fixtures sobre la base del usuario.
### 2026-10-21 · Conversión MySQL: capa PDO, dialecto y esquema

- **Cambio:** selector de driver PDO (`pgsql`/`mysql`), comprobación de extensión según driver, conversiones SQL focalizadas (JSON, fechas, upserts, bloqueos y `RETURNING`), rutas MySQL para límites de login/IA, verificador de 18 tablas y registro de esquema base sin recrear tablas. `.cpanel.yml` incluye el paquete privado `backend/mysql`; Composer ya no exige exclusivamente `pdo_pgsql`.
- **Pruebas ejecutadas:** `backend/tests/mysql-dialect.php` (16 checks); `backend/tests/run.php` (69 checks); lint del código PHP propio; `npm run build`; `composer validate` válido con advertencia informativa de licencia. El build conserva avisos de chunk grande y rutas de banderas resueltas en runtime. No se conectó a un MySQL real.
- **Corrección de auditoría:** se preserva el resultado nulo de `INSERT ... ON CONFLICT DO NOTHING RETURNING` cuando no se insertó la fila, evitando duplicar entregas/eventos en reintentos idempotentes.
- **Límites:** el PHP local carece de `pdo_mysql` y no hay servidor MySQL local disponible. No se desplegó ni se alteró la base GoDaddy. El soporte local implementado aún no equivale a compatibilidad integral demostrada.
- **Siguiente paso:** ejecutar `check`/`migrate` desde GoDaddy con la versión/extensión confirmadas y probar los flujos esenciales con datos controlados; no activar tráfico real hasta que terminen.

### 2026-10-21 · Candidato MySQL publicado en GitHub

- **Commit:** `884af33` en `master` de `afceballos/tinvana`; incluye backend MySQL, esquema, build React y guías actualizadas.
- **Dependencias:** generado `output/deploy/tinvana-vendor.zip` (aprox. 4.0 MB) desde `composer.lock`; verificado que contiene `vendor/autoload.php` y no contiene `.env` ni `storage`. El ZIP es un artefacto local excluido de Git.
- **Comprobado:** `git push` completado. No se desplegó en cPanel, no se modificó `~/tinvana/.env` y no se ejecutaron consultas/migraciones en la base GoDaddy.
- **Siguiente paso:** desplegar HEAD desde cPanel, configurar `DB_DRIVER=mysql` y variables MySQL en el `.env` privado; correr `check` y `migrate` y devolver los resultados sin incluir la contraseña.

### 2026-10-21 · Exportación de datos PostgreSQL para MySQL

- **Cambio:** se generó localmente un SQL de solo inserciones a partir de una transacción PostgreSQL `READ ONLY`; no se cambió ni escribió en Supabase. Incluye las tablas de negocio y no incluye `schema_migrations` ni los límites temporales `rate_limits`.
- **Protección de transición:** tokens Dropi, webhook y claves de IA se descifraron en memoria y se volvieron a cifrar con una clave nueva, entregada en un archivo `.env` privado separado. Los enlaces de cuenta se invalidan y las entregas GHL pendientes/en proceso se marcan fallidas para revisión manual antes de reintentar.
- **Archivos locales excluidos de Git:** `.tools/tinvana-mysql-data.sql`, `.tools/tinvana-mysql-encryption.env` y `.tools/tinvana-media.zip`. Los medios se trasladan aparte del SQL.
- **Límite:** la base MySQL de GoDaddy aún no ha sido importada ni comprobada. Importar datos requiere tablas vacías con `backend/mysql/schema.sql` ya aplicado; verificar claves, relaciones, medios y login antes del corte. El dump contiene datos personales y se debe mantener privado.

### 2026-10-21 · Diagnóstico del error de conexión en producción

- **Reporte:** el usuario sigue viendo “PostgreSQL no está disponible” al completar una operación en el sitio.
- **Hallazgo de código:** `backend/public/index.php` imprimía ese texto fijo ante cualquier `PDOException`, aunque `DB_DRIVER=mysql`; el mensaje no permitía concluir qué motor estaba activo.
- **Cambio local:** el error visible ahora nombra el motor configurado y los logs registran solo driver y SQLSTATE. También se reconoce el SQLSTATE/clave de duplicado MySQL para responder conflicto correctamente, sin registrar DSN, credenciales ni mensaje PDO.
- **Documentación:** `docs/DEPLOYMENT.md` explica confirmar el HEAD desplegado, ubicación privada del `.env`, `DB_DRIVER=mysql`, `pdo_mysql` y ejecutar `php ~/tinvana/bin/console.php check` seguido de `migrate` desde cPanel.
- **Comprobado:** inspección del código y edición local. No se ha desplegado esta corrección ni probado el PHP/MySQL productivo; por tanto, la causa de la conexión sigue pendiente.
- **Siguiente paso:** desplegar el cambio y obtener el resultado literal de `php ~/tinvana/bin/console.php check` (sin mostrar variables ni secretos). Si no hay Terminal en el plan, revisar el error log de PHP de cPanel y confirmar que el commit HEAD se desplegó.
### 2026-10-21 · Capa visual moderna, modo oscuro y plantilla de marca

- **Cambio:** solo frontend. Nueva capa de movimiento y profundidad (barra lateral flotante con píldora deslizante, encabezado de vidrio, tarjetas y botones con micro-interacciones, diálogos y avisos con entrada suave), modo oscuro con interruptor y revelado circular, y rediseño de «Plantilla de marca» con paletas, contraste y vista previa en vivo. Guía: [MODERN-UI.md](MODERN-UI.md).
- **Comprobado:** `npm run build`; `node tests/modern.mjs` con 17 comprobaciones sobre API simulada; el `PUT /api/template-settings` sigue enviando los mismos cuatro campos. Capturas locales en claro y oscuro de login, catálogo, plantilla y constructor.
- **Límites:** modo oscuro revisado con datos simulados y estados vacíos en el resto de pantallas; sin ejecutar las pruebas con base local ni probar en GoDaddy. Las landings publicadas no cambian.
- **Siguiente paso:** revisar pedidos, archivos y consultas con datos reales en oscuro; decidir si se moderniza también el diseño de las landings públicas.

### 2026-10-22 · Barra lateral con scroll interno y scrolls sutiles

- **Cambio:** solo frontend. La barra lateral deja fijos cabecera y pie; solo la lista de opciones se desplaza, sin barra visible y con desvanecidos de borde. El resto de scrolls usan barras finas y translúcidas, con variante oscura. Detalle en [MODERN-UI.md](MODERN-UI.md).
- **Comprobado:** `npm run build`; `node tests/modern.mjs` (17 comprobaciones); revisión con ventana baja en claro y oscuro (sin scroll en la barra, lista desplazable, botón de contraer visible, estado contraído).
- **Límites:** los scrolls internos se revisaron visualmente solo en el constructor con datos simulados; sin pruebas con base local ni en GoDaddy.

### 2026-10-22 · Listas compactas de productos, consultas y pedidos

- **Cambio:** solo frontend. Tarjetas compactas en Mis productos con filtros y búsqueda, filas con avatar, contadores y chips en Consultas y Pedidos, detalle de consulta como panel lateral y ficha del pedido con resumen tipo factura y línea de tiempo. Sin cambios de API, datos ni flujos. Detalle en [MODERN-UI.md](MODERN-UI.md).
- **Comprobado:** `npm run build`; `node tests/compact.mjs` con 27 comprobaciones y `node tests/modern.mjs` con 17, ambos con API simulada; capturas en claro y oscuro.
- **Ajuste posterior:** toda la fila de consultas y pedidos es clicable; el botón es una flecha con nombre accesible.
- **Límites:** los contadores de consultas y pedidos son de la página cargada; no se añadieron datos de pago ni acciones inexistentes en el sistema; pruebas con base local y despliegue en GoDaddy sin ejecutar.

### 2026-10-22 · Corrección de la pantalla de carga inicial

- **Problema:** al cargar la hoja principal, el contenido de la pantalla de carga saltaba de estar centrado a quedar pegado arriba y se mantenía así mientras se verificaba la sesión. Causa: `backend/public/brand/brand.css` (logo y pie fijos, contenido centrado) y `src/motion.css` (logo y pie en el flujo con `space-between`) definían `.startup-loader` de forma incompatible.
- **Cambio:** `motion.css` usa el mismo esquema (contenido centrado, logo y pie fijos) y `LoadingScreen` usa el mismo logo que el HTML inicial, para que el paso del HTML a React no mueva ni cambie nada.
- **Comprobado:** medición cuadro a cuadro con la sesión retrasada, en claro y oscuro; `node tests/preload.mjs` (12 comprobaciones, API simulada): contenido centrado y sin movimiento entre el HTML y React a 1440 y 390 px. `tests/modern.mjs` (17) y `tests/compact.mjs` (27) siguen aprobando.
- **Límites:** los primeros milisegundos antes de que termine de cargar el CSS dependen del navegador y la red; no se probó en GoDaddy. `tests/motion.mjs` (con base local) no se ejecutó.

### 2026-10-22 · Correos de cuenta: marca, diagnóstico y configuración en cPanel

- **Hallazgos:** en producción faltaban `SMTP_*`/`RESEND_API_KEY` (solo existía `MAIL_FROM_ADDRESS`), por lo que registro y recuperación respondían «El envío de correos de cuenta todavía no está configurado»; además los envíos de la cola requieren el cron `mail:work`, y los errores de entrega no quedaban registrados.
- **Cambio:** plantilla con la marca Tinbana (logo PNG `tinvana-mail.png`, colores y textos), remitente «Tinbana», `SMTP_HOST=localhost` sin verificación de certificado (tráfico local), registro en `error_log` del motivo de cada fallo sin datos personales, `AccountMail::diagnose()` y comando `php bin/console.php mail:test correo@dominio`. Guía en [ACCOUNT-EMAIL.md](ACCOUNT-EMAIL.md).
- **Comprobado:** `node tests/mail-local.mjs` (8 comprobaciones) contra SMTP TLS local; `php backend/tests/account-resend.php` actualizado y aprobado; vista previa visual de los dos correos. **No** se envió ningún correo real ni se accedió a tinbana.com.
- **Pendiente:** crear el buzón (o cuenta Resend), completar el `.env` del servidor, crear el cron `mail:work` y ejecutar `mail:test` allí; confirmar que la consulta de cola funciona en MySQL (no hay MySQL local).

### 2026-10-22 · Resend como transporte de correo

- **Decisión:** usar Resend (HTTPS) en lugar de SMTP del hosting. El transporte ya existía; se mejoró el diagnóstico: `mail:test` comprueba la conexión HTTPS con `api.resend.com` y los fallos de Resend informan estado HTTP y motivo con la clave oculta.
- **Comprobado:** `php backend/tests/account-resend.php` (ahora exige el estado HTTP y que la clave no aparezca) y `node tests/mail-local.mjs`. No se contactó con Resend ni se envió ningún correo real.
- **Pendiente:** cuenta de Resend, verificación DNS de `tinbana.com` en GoDaddy, clave de API, variables en el `.env` del servidor, cron `mail:work` y `mail:test` en el servidor; confirmar la cola en MySQL.

### 2026-10-22 · HTTPS con Let's Encrypt en GoDaddy

- **Contexto:** se canceló el SSL de pago que GoDaddy cobró sin consulta; el hosting no tiene AutoSSL ni Terminal.
- **Cambio de infraestructura (sin cambios de código):** certificado de Let's Encrypt para `tinbana.com` y `www.tinbana.com` emitido e instalado con `acme.sh` y el gancho `cpanel_uapi` desde tareas de cron. Procedimiento en [DEPLOYMENT.md](DEPLOYMENT.md#https-en-godaddy-sin-autossl-letsencrypt-con-acmesh-por-cron).
- **Comprobado:** el navegador muestra el certificado de Let's Encrypt; el registro de `acme.sh` informa éxito y la próxima renovación el 21 de diciembre de 2026.
- **Pendiente de confirmar:** que la primera renovación automática (diciembre de 2026) se instale sola.

### 2026-10-22 · Subdominio opcional por landing y certificado comodín
- **Infraestructura (en producción):** registro DNS `A` `*`, CNAME `_acme-challenge` hacia acme-dns, certificado comodín de Let's Encrypt (`tinbana.com` y `*.tinbana.com`) emitido con `acme.sh --dns dns_acmedns` desde cron e instalado con `cpanel_uapi`, y dominio `*.tinbana.com` en cPanel. Comprobado desde fuera: `tinbana.com`, `www` y subdominios arbitrarios sirven el certificado nuevo (vence el 20 de enero de 2027) y responden HTTP 200 con la app.
- **Cambio de código inicial (histórico, sustituido el mismo día):** subdominio elegido por cada landing (migración 013, commit `9353369`). Se reemplazó por el subdominio de tienda de la entrada siguiente; las columnas `landing_pages.subdomain` y `published_subdomain` quedaron sin uso.
- **Comprobado (histórico):** las pruebas de ese diseño (46, 12 y 18 comprobaciones) se retiraron junto con él.
- **Limitaciones / pendiente:** confirmar que la primera renovación automática del comodín (diciembre de 2026) se instale sola; las cron de `maintenance` y `webhooks:work` necesitan `-d register_argc_argv=1` (ver DEPLOYMENT.md).

### 2026-10-22 · Subdominio por usuario (tienda)
- **Decisión del usuario:** cada usuario es una tienda; el subdominio es del usuario, no de cada producto, y los enlaces de sus productos quedan en él con las mismas reglas de nombre. Ampliación expresamente pedida (no solo visual).
- **Cambio:** `users.store_subdomain` (migración 014 en PostgreSQL y MySQL), clase `Store`, tarjeta «Tu tienda» en el perfil (`PUT /api/profile/store`), enlaces `<tienda>.<dominio>/p/<slug>` en la página, consultas, mapa del sitio, «Mis productos» y constructor; router que aísla cada tienda (solo sirve sus landings publicadas; tienda inexistente o raíz de tienda: 404). Se retiró el selector por landing. Guía: [STORE-SUBDOMAIN.md](STORE-SUBDOMAIN.md).
- **Comprobado (local, base PostgreSQL aislada, datos propios eliminados):** `store-subdomain.php` 50, `store-router.mjs` 20, `store-address.mjs` 20; regresión: `backend/tests/run.php` 69, `blocks.php` 101, `header.php` 15, `mysql-dialect.php` 16, `compact.mjs` 27, `modern.mjs` 17, `preload.mjs` 12; `tsc -b` y compilación sin errores.
- **Limitaciones / pendiente:** la migración MySQL no se probó con un MySQL real; hay que desplegar, ejecutar `migrate` (aplica 013 y 014) en el servidor y probar con una tienda real; la raíz de la tienda (`<tienda>.tinbana.com/`) devuelve 404 hasta que exista una página de inicio de tienda; cambiar el nombre de la tienda invalida los enlaces anteriores.

### 2026-10-22 · Tarjeta «Webhook actual» rediseñada
- **Cambio visual (sin tocar la API ni la lógica):** se quitó el borde izquierdo de color; tarjeta redondeada con icono, chip de estado y la URL enmascarada en un recuadro. Detalle en [MODERN-UI.md](MODERN-UI.md#tarjeta-webhook-actual).
- **Comprobado:** `tests/webhook-card.mjs` 13, y sin regresiones en `modern.mjs` 17, `compact.mjs` 27, `preload.mjs` 12 y `store-address.mjs` 20; `tsc -b` y compilación sin errores. Revisión visual en tema claro y oscuro. No se probó con un webhook real.

### 2026-10-22 · Alertas e informativos con color por tipo
- **Cambio visual (sin tocar lógica ni roles ARIA):** éxito verde, error rojo, advertencia ámbar e información azul, en notificaciones flotantes y mensajes en línea, con tema oscuro propio y sin borde lateral de color. Detalle en [NOTIFICATIONS.md](NOTIFICATIONS.md#colores-por-tipo-y-estilo-moderno-sin-borde-lateral).
- **Comprobado:** `tests/alerts.mjs` 18; sin regresiones en `modern.mjs` 17, `compact.mjs` 27, `preload.mjs` 12, `store-address.mjs` 20 y `webhook-card.mjs` 13; `tsc -b` y compilación sin errores; revisión visual en tema claro y oscuro.
- **No comprobado:** `tests/notifications.mjs` (usa un túnel externo caducado); los mensajes de las landings públicas no se modificaron.

### 2026-10-23 · Producción en GoDaddy confirmada
- **Reporte del usuario:** «ya todo está ok». Funcionan en `tinbana.com` el despliegue con MySQL (migraciones hasta 014), login y flujos de la aplicación, correo con Resend (cron `mail:work`), HTTPS Let's Encrypt raíz y comodín, subdominio por tienda y cron `webhooks:work`/`maintenance`.
- **Comprobado por el asistente:** solo que el repositorio local coincide con `origin/master` (commit `463808a`). No se accedió al servidor, a la base ni a Resend; el estado de producción es el que reporta el usuario.
- **Cambio:** solo documentación; se actualizaron la lectura rápida, las casillas de MySQL, correo y despliegue, la tabla de migraciones (013 y 014) y [ACCOUNT-EMAIL.md](ACCOUNT-EMAIL.md).
- **Pendiente:** backup y restauración de MySQL y medios; confirmar la renovación automática de certificados en diciembre de 2026; contrato de órdenes Dropi; GHL/WhatsApp.

### 2026-10-23 · Envío de pedidos a Dropi
- **Cambio:** `DropiOrders` envía pedidos confirmados a `POST https://api.dropi.co/integrations/orders/myorders` (contrato del plugin Dropify 4.7.3) con estado `PENDIENTE CONFIRMACION` y `CON RECAUDO`; migración 015 (PostgreSQL y MySQL); rutas `/api/orders/{id}/dropi` y `/dropi/resolve`; sección **Envío a Dropi** con vista previa; `backend/resources/geo/dropi-co.json`. Guía: [DROPI-ORDERS.md](DROPI-ORDERS.md).
- **Comprobado (local, PostgreSQL aislado, Dropi simulado):** `dropi-orders.php` 27, `dropi-orders.mjs` 36; regresión `npm test` 107, `orders.mjs` 38, `order-editing.mjs` 52, `run.php` 69, `mysql-dialect.php` 16, `compact.mjs` 27, `modern.mjs` 17; `tsc -b` y compilación sin errores. Fixtures retirados y servicios de prueba detenidos.
- **No comprobado:** ninguna llamada a la API real de Dropi; migración 015 sin aplicar en MySQL de GoDaddy.
- **Siguiente paso:** desplegar, `migrate`, y una orden real de prueba autorizada por el usuario; revisarla y cancelarla o confirmarla en Dropi.

### 2026-10-23 · Migraciones por cron en GoDaddy (MariaDB)
- **Resultado reportado por el usuario (log del cron):** `Aplicada: 014_store_subdomain.sql` y servidor `10.11.19-MariaDB`. La 014 **no estaba aplicada** hasta hoy, aunque antes se había registrado como aplicada; queda corregido. Después, `migrate:auto` empezó la 015 sin escribir resultado.
- **Causa:** `DROP CHECK` en `backend/mysql/migrations/015` es sintaxis exclusiva de MySQL y MariaDB la rechaza; la sentencia es única y no aplicó nada. El error no apareció porque PHP CGI del cron no define `STDERR`.
- **Cambio:** la 015 usa `DROP CONSTRAINT` (MariaDB 10.2+ y MySQL 8.0.19+); `console.php` envía los errores a la salida cuando no hay `STDERR` e incluye el SQLSTATE. Comando `migrate:auto` para cron cada minuto. El paso `migrate` de `.cpanel.yml` se retiró porque el despliegue se quedó cargando.
- **Comprobado:** `php -l`, `mysql-dialect.php` 16 y `migrate:auto` dos veces contra PostgreSQL local. Sin MariaDB local: la 015 corregida no se ha ejecutado contra MariaDB.
- **Siguiente paso:** desplegar, revisar en `~/migrate.log` que diga `Aplicada: 015_dropi_order_submission.sql`, y después hacer la orden real de prueba en Dropi.

### 2026-10-23 · Formulario de landing: país del teléfono
- **Reporte del usuario:** al enviar el formulario de una landing, la consola mostraba «An invalid form control with name='phone_country' is not focusable» y no se enviaba.
- **Diagnóstico:** el selector nativo de país del teléfono está oculto tras el de banderas y, a diferencia de departamento y ciudad, no tenía manejador de `invalid`; si quedaba vacío, el navegador bloqueaba el envío sin mensaje. No se reprodujo cómo quedó vacío en el caso del usuario: 244 países, prefijos escritos a mano y la landing real `andres.tinbana.com` (sin enviar) dejaron el campo válido.
- **Cambio:** `src/lead-form.ts` sincroniza el país solo con valores existentes, se corrige y reenvía si el oculto queda vacío, y muestra «Selecciona el país de tu teléfono.» en el campo visible cuando no hay país. Guía: [LEAD-FORM.md](LEAD-FORM.md).
- **Comprobado:** `tests/lead-phone-country.mjs` 6 y `tests/delivery-ui.mjs` en local; `tsc -b` y compilación. Sin desplegar.

### 2026-10-23 · Teléfono: «Verifica el teléfono y su prefijo internacional»
- **Reporte del usuario:** el formulario respondía ese mensaje aunque escribía el número con su prefijo.
- **Diagnóstico (local):** con el prefijo mostrado aparte, teclear `+` abre el buscador de países (comportamiento de `intl-tel-input`); escribir el prefijo sin `+` funciona, pero un `57` repetido o un `0` inicial llegan inválidos al servidor. La ayuda decía «Confirma el país y el prefijo de tu número». En la corrección de pedidos, escribir `57…` producía `+5757…`.
- **Cambio:** `DeliveryAddress::phone` reintenta sin ceros iniciales ni código de país repetido, y da un mensaje con el prefijo elegido que pide escribir sin él; la ayuda pide elegir la bandera y escribir sin prefijo. Guía: [LEAD-FORM.md](LEAD-FORM.md).
- **Comprobado:** `phone.php` 16, `run.php` 69, `npm test` 107, `delivery-ui.mjs`, `lead-phone-country.mjs` 6, `profile.mjs`, `order-editing.mjs` 52. No se sabe qué número exacto usó el usuario.

### 2026-10-23 · Confirmación animada al enviar el formulario
- **Pedido del usuario:** al enviar no se veía confirmación; cerrar el popup y mostrar otro con el pájaro de papel, moderno y con el estilo de la página.
- **Cambio:** `src/lead-success.ts`, `src/success-bird.ts`, estilos en `src/landing-form.css` y enganche en `src/landing-runtime.ts`. Pautas de las skills `gsap-core` (timeline, transformaciones, reducción de movimiento) y `ui-ux-pro-max` (confirmación visible, salida más rápida que la entrada, cierre claro). El buscador de `ui-ux-pro-max` no se pudo ejecutar porque no hay Python instalado; se consultaron sus CSV y referencias directamente. Guía: [LEAD-FORM.md](LEAD-FORM.md).
- **Comprobado (local):** `lead-success.mjs` 12, `lead-phone-country.mjs` 6, `delivery-ui.mjs`, `tsc -b` y compilación; capturas en escritorio y móvil.

### 2026-10-23 · Notificaciones flotantes sin recuadro
- **Reporte del usuario:** las tarjetas de error e informativas se veían como cortadas, con un recuadro alrededor de la sombra.
- **Causa:** `.toast-viewport` tiene `overflow` y solo 6 px de relleno, y recortaba la sombra de la tarjeta.
- **Cambio:** más relleno y posición compensada en `src/notifications.css`. Detalle en [NOTIFICATIONS.md](NOTIFICATIONS.md).
- **Comprobado:** `alerts.mjs` 18, `modern.mjs` 17, `compact.mjs` 27; capturas en claro y oscuro (escritorio). La vista móvil no se capturó.

### 2026-10-23 · MariaDB local, error al cotizar, fechas y rediseño del pedido
- **Reporte del usuario:** guardar la cotización respondía «MySQL no está disponible»; el detalle del pedido «se ve muy plantilla»; el envío debería venir prellenado.
- **Causa del error (reproducida en MariaDB 10.11.19 local):** la emulación de `UPDATE … RETURNING` pasaba demasiados parámetros (`HY093`). Afectaba a cotizar, aceptar, corregir, reabrir, cancelar y enviar a Dropi en producción. También fallaba la fecha ISO de las ofertas (`22007`) y las fechas se mostraban 5 horas corridas. Detalle en [MIGRATION.md](MIGRATION.md#errores-de-mariadb-corregidos-2026-10-23).
- **Cambio:** `MySqlDialect`, `Database` (fechas ISO UTC y `timestamp()`), `Orders` (`shipping_hint`, fecha de oferta), rediseño de `OrderDetail` y `order-detail.css`, y cabecera con icono en `OrderDropi`. Guía: [ORDERS.md](ORDERS.md).
- **Comprobado en MariaDB:** `order-editing.mjs` 52, `dropi-orders.mjs` 36, `compact.mjs` 27, `modern.mjs` 17, `lead-success.mjs` 12.
- **Comprobado en PostgreSQL:** `npm test` 107, `orders.mjs` 38, `order-editing.mjs` 52, `dropi-orders.mjs` 36, `compact.mjs` 27, `alerts.mjs` 18, `delivery-ui.mjs`, `lead-phone-country.mjs` 6, `lead-success.mjs` 12, `run.php` 69, `mysql-dialect.php` 18, `phone.php` 16, `shipping-hint.php` 9 y `dropi-orders.php` 27. También `tsc -b` y la compilación; capturas en claro, oscuro y móvil.
- **No comprobado:** el despliegue en GoDaddy con estos cambios.

### 2026-10-23 · Integraciones Dropi con el estilo de Conexión GHL
- **Pedido del usuario:** que la página de integraciones Dropi mantenga los estilos de Conexión GHL.
- **Cambio:** solo interfaz, sin tocar la API (`src/DropiIntegrations.tsx`, `src/modern.css`). Detalle en [MODERN-UI.md](MODERN-UI.md).
- **Comprobado:** `dropi-integrations-ui.mjs` 10, `webhook-card.mjs` 13, `modern.mjs` 17, compilación; capturas en claro, oscuro y móvil con la API simulada. No se probó con un token real.

### 2026-10-23 · Precio sugerido en el editor; envío calculado por Dropi pendiente
- **Pedido del usuario:** mostrar el precio sugerido de Dropi y, opcionalmente, el envío que calcula Dropi según la ciudad, sumado al total del formulario.
- **Cambio:** precio sugerido con el botón **Usar precio sugerido** en `src/Builder.tsx`. Guía: [BUILDER.md](BUILDER.md).
- **Comprobado:** comprobación manual en el editor local (aparece $20.000 y se aplica) y `builder.mjs` completa en PostgreSQL local.
- **Pendiente:** el cálculo automático del envío necesita confirmar el cotizador de Dropi con una consulta de solo lectura y el token real. No se implementaron endpoints adivinados.

### 2026-10-23 · Envío calculado por Dropi en las landings
- **Descubrimiento:** el usuario ejecutó `dropi:shipping-probe` en producción. `orders/cotizaEnvioTransportadoraV2` cotiza por transportadora con DANE de 8 dígitos (origen: ciudad de la bodega del producto). Ejemplo Cali → Bogotá contra entrega: ENVIA $16.164 … DEROCHA-EXPRESS $22.400. Algunas transportadoras devuelven error (mínimos o bodega).
- **Decisiones del usuario:** transportadora más barata disponible, redondeada hacia arriba a $1.000 y sumada al total del formulario.
- **Cambio:** `DropiShipping`, ruta `/p/{slug}/shipping`, opción en el editor, resumen en el formulario, consulta y webhook con el envío, y pedido con el envío prellenado. Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local, PostgreSQL y Dropi simulado):** `dropi-shipping.mjs` 20, `dropi-shipping.php` 9; regresión `npm test` 107, `orders.mjs` 38, `order-editing.mjs` 52, `dropi-orders.mjs` 36, `delivery-ui.mjs`, `lead-phone-country.mjs` 6, `lead-success.mjs` 12, `builder.mjs`, `webhook-card.mjs` 13 y las pruebas PHP.
- **No comprobado:** la cotización real desde el formulario en producción; es lo primero que hay que probar tras desplegar.

### 2026-10-23 · IA, perfil y contraseña con el estilo de Conexión GHL
- **Pedido del usuario:** Integraciones de IA y otros módulos se veían básicos; unificarlos con el estilo de GHL e Integraciones Dropi.
- **Cambio:** solo interfaz (`AiSettings.tsx`, `StoreAddress.tsx`, `Profile.tsx`, `ui.tsx`, `modern.css`). Detalle en [MODERN-UI.md](MODERN-UI.md).
- **Comprobado:** `store-address.mjs` 20, `alerts.mjs` 18, `modern.mjs` 17, `compact.mjs` 27, `webhook-card.mjs` 13, `dropi-integrations-ui.mjs` 10 y `profile.mjs`; capturas de escritorio con API simulada.

### 2026-10-23 · Correos de pedidos y su configuración
- **Pedido del usuario:** correo al comprador al entrar, confirmarse o cancelarse un pedido; correo al usuario por cada pedido nuevo; mismo estilo que los correos de cuenta; configuración en el perfil.
- **Cambio:** `OrderMail`; `AccountMail` separado en `layout()` y `deliver()` sin cambiar los correos de cuenta; migración 016; cola procesada por `mail:work`; pantalla **Correos de pedidos** con vista previa y prueba. Guía: [ACCOUNT-EMAIL.md](ACCOUNT-EMAIL.md#correos-de-pedidos-2026-10-23).
- **Comprobado (PostgreSQL local):** `order-mail.mjs` 23, `order-mail-worker.php` 11, `account-resend.php`, `mail-local.mjs` 8; regresión `npm test` 107, `orders.mjs` 38, `order-editing.mjs` 52, `dropi-orders.mjs` 36, `dropi-shipping.mjs` 20, `delivery-ui.mjs`, `lead-success.mjs` 12, `profile.mjs`, `modern.mjs` 17, `compact.mjs` 27, `run.php` 69 y `mysql-dialect.php` 19.
- **Pendiente en producción:** desplegar, aplicar la migración (cron `migrate:auto` o `migrate`) y probar con **Enviarme una prueba** y un pedido real.

### 2026-10-23 · Seguimiento de pedidos en Dropi
- **Reporte del usuario:** los pedidos ya se envían a Dropi; quiere ver el estado y su historial en Tinbana.
- **Descubrimiento:** `dropi:order-probe` en producción confirmó `GET orders/myorders/{id}` con estado, historial, guía, transportadora y flete. Detalle en [DROPI-ORDERS.md](DROPI-ORDERS.md#seguimiento-de-órdenes-en-dropi-2026-10-23).
- **Cambio:** `DropiTracking`, migración 017, cron `dropi:sync`, botón **Actualizar desde Dropi**, historial de estados y diferencia de flete en el detalle; estado de Dropi en la lista.
- **Comprobado (local, Dropi simulado):** `dropi-tracking.mjs` 19, `dropi-tracking.php` 8; regresión `orders.mjs` 38, `order-editing.mjs` 52, `dropi-orders.mjs` 36, `dropi-shipping.mjs` 20, `order-mail.mjs` 23, `compact.mjs` 27, `modern.mjs` 17 y las pruebas PHP.
- **Pendiente en producción:** desplegar, migrar, crear el cron `dropi:sync` cada 10 minutos y comprobar con un pedido real.

### 2026-10-23 · Estados de Dropi reflejados en Tinbana
- **Pedido del usuario:** si el pedido cambia de estado o se cancela en Dropi, que cambie también en Tinbana.
- **Cambio:** la logística sigue a Dropi; la cancelación en Dropi cancela la venta y avisa al comprador; la barra de avance tiene el paso «Entregado». Migración 018. Detalle en [DROPI-ORDERS.md](DROPI-ORDERS.md).
- **Comprobado (local):** `dropi-tracking.mjs` 26, `dropi-tracking.php` 11 y la regresión de pedidos, Dropi, correos e interfaz.

### 2026-10-23 · Envío confirmado y notas de Dropi (transportadora retirada)
- **Prueba real del usuario:** se eligió ENVIA y Dropi asignó VELOCES. La API ignora la transportadora, así que se retiró el selector y ya no se envía ese campo.
- **Se mantiene:** el envío pendiente o confirmado, con aceptación obligatoria para confirmada.
- **Nuevo:** las notas que se escriben en Dropi al cambiar de estado o cancelar se ven en el historial de Dropi y en el de Tinbana.
- **Comprobado (local, con Dropi simulado):** regresión completa.
- **Sin verificar en Dropi real:** que `PENDIENTE` equivalga a confirmar y el nombre del campo `notes` en una cancelación real.

### 2026-10-23 · Superusuario, planes y permisos
- **Pedido del usuario:** un superusuario para administrar las cuentas, activar o desactivar funciones, y gestionar planes y límites de landings, con valor global y valor por cuenta. Hoy todas las cuentas conservan acceso a todo.
- **Cambio:**
  - rol `superadmin`, asignado solo por consola;
  - sección Administración con cuentas, planes, valores globales y auditoría;
  - funciones y límites en tres capas: global, plan y cuenta;
  - suspensión de cuentas, con las landings fuera de línea.
  - Detalle en [ADMIN.md](ADMIN.md).
- **Corrección encontrada:** `/panel/correos` faltaba en la lista de rutas del panel que sirve PHP, así que al recargar daba 404. Corregido junto con las rutas de administración.
- **Comprobado (local):** `admin.mjs` 39 y la regresión de pedidos, Dropi, correos, perfil, tienda, constructor, IA e interfaz.
- **Pendiente:** aplicar en producción (deploy y `migrate:auto`, migraciones 020 a 026 en PostgreSQL; en MySQL 026 a 042) y asignar el superusuario con `superadmin:grant`. La pasarela de pago y la página pública de planes son el siguiente paso.

### 2026-10-24 · Filtro de pedidos por fecha
- **Cambio:** filtro por rango de fechas de creación en la lista de pedidos, en días de Colombia, con atajos y el rango en la URL. Detalle en [ORDERS.md](ORDERS.md).
- **Comprobado (local):** `order-dates.mjs` 13 (incluye el límite de medianoche en hora de Colombia), `orders.mjs` 38, `order-editing.mjs` 52, `admin.mjs` 39 y `npm test` 107.

### 2026-10-24 · Página de error animada y redirección por sesión vencida
- **Cambio:**
  - página de error con la marca, animada, para el 404 del panel y para todas las páginas que rechaza el servidor;
  - la vigilancia de sesión no la renueva y lleva al inicio de sesión con un aviso y regreso a la página anterior.
  - Detalle en [MODERN-UI.md](MODERN-UI.md).
- **Comprobado (local):** `errors-session.mjs` 15 (sesión de 8 s: las consultas de sondeo no la renuevan), `npm test` 107, `orders`, `order-dates`, `admin`, `compact` y `modern`.

### 2026-10-24 · Nueva pantalla de precarga
- **Cambio:** una sola escena animada (HTML y React con el mismo marcado y una sola hoja `preload.css`) y una salida de despegue en lugar de la entrada separada. Detalle en [MODERN-UI.md](MODERN-UI.md).
- **Comprobado (local):** `preload.mjs` 23, `errors-session.mjs` 15, `npm test` 107, `admin`, `orders`, `compact` y `modern`.
- **Limitación:** `motion.mjs` apunta a una URL de túnel antigua y no se puede ejecutar; no se modificó.
- **Observación:** `errors-session.mjs` falló una vez justo después de otras pruebas, sin causa identificada; las tres ejecuciones siguientes pasaron (15/15).

### 2026-10-24 · Precarga con duración mínima
- **Cambio:** a pedido del usuario, la precarga dura un mínimo de 1,8 s desde el inicio de la carga, más el despegue, para que se alcance a ver sin alargar las cargas lentas.
- **Comprobado (local):** `preload.mjs` 25 (medido: despegue a 2.024 ms y fin a 2.853 ms), `npm test` 107, `admin` 39 y `order-dates`.

### 2026-10-24 · Rediseño de las landings
- **Pedido del usuario:** bloques más modernos, animados y con mejor llamado a la acción, carga rápida, WhatsApp flotante, compartir opcional, cuadrículas sin huecos y configuración en la plantilla.
- **Cambio:**
  - tres estilos (moderno por defecto, cálido y audaz) y cuatro tipografías;
  - contraste automático del botón y ahorro real;
  - barra fija al pasar el producto, WhatsApp flotante y compartir opcional;
  - cuadrículas sin huecos y movimiento con CSS;
  - script de 160 KB a 91 KB, sin GSAP.
  - Se aplica a todas las landings (también las publicadas) sin cambiar su contenido. Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local):** `landing-design.mjs` 33, `template-design.mjs` 6, y regresión aislada idéntica a la línea base (`npm test` 107, PHP 69, `builder`, `lead-success`, `dropi-shipping`, `product-list`, `dropi-block`, `delivery-ui`, `store-router`, `orders`…). Capturas de los tres estilos en escritorio y móvil revisadas.
- **Pendiente:** verlo con productos e imágenes reales en producción; las pruebas usan imágenes de prueba.

### 2026-10-24 · Ritmo visual en landings generadas con IA
- **Cambio:** las landings completas creadas con IA alternan fondos entre secciones y cierran con una banda de llamado a la acción. Heredan el estilo, la tipografía, los colores y los botones flotantes de la landing. Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local):** `ai.php` 38 y `landing-design.mjs` 34.

### 2026-10-24 · Ajustes del rediseño: imagen fija, llamado a la acción y pasos
- **Cambio:** imagen fija junto a textos largos; llamado a la acción como título, texto, precio y botón, centrado por defecto; pasos con número centrado. Además se corrigió la barra fija de compra, que podía no aparecer con un desplazamiento rápido. Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local):** `landing-design.mjs` 39, `lead-success` 12, `builder`, `product-list`, `dropi-shipping` 20 y `ai.php` 38.

### 2026-10-24 · Alineación por sección y cantidad en el formulario
- **Cambio:**
  - alineación izquierda, centro o derecha por sección, aplicada también a las tarjetas y a los pasos;
  - «Cómo se usa» y el llamado a la acción empiezan centrados;
  - selector de cantidad dentro del formulario de pedido.
  - Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local):** `landing-design.mjs` 40, `template-design.mjs` 10, `builder`, `lead-success` 12, `product-list`, `blocks.php` 101, `ai.php` 38 y `run.php` 69.

### 2026-10-25 · Atajo para editar desde la landing
- **Cambio:** botón «Editar landing» en la página pública, visible solo para el dueño con sesión iniciada. Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local):** `owner-edit.mjs` 12, `landing-design.mjs` 40 y `store-router` 20.
- **Subdominios de tienda:** la landing consulta al dominio principal si quien la ve es el dueño (CORS solo para subdominios de tienda, sin ampliar la cookie de sesión). Comprobado con `owner-edit-store.mjs` 6.
- **Corrección:** se resolvió una condición de carrera por la que, tras confirmar una compra, la página podía quedar sin scroll.

### 2026-10-26 · Ventas por WhatsApp, etapa 1
- **Cambio:** conexión del número de WhatsApp Business por credenciales del piloto (token cifrado, prueba solo de lectura) y webhook público `/whatsapp/webhook` con verificación, firma HMAC, límite de 3 MB y eventos guardados una sola vez. Nuevo permiso de plan `whatsapp`, menú «Ventas WhatsApp» y pantalla de Conexión. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local):** `whatsapp-connection.mjs` 28 contra simulador de Meta; humo MySQL 11 en MariaDB 10.11.19 local (esquema + migraciones hasta 030, idempotentes); regresión `npm test` 107, `run.php` 69, `admin` 39, `orders` 38, `order-dates` 13, `dropi-orders` 36, `dropi-confirmed` 8, `dropi-shipping` 20, `dropi-integrations-ui` 10, `webhook-card` 13, `owner-edit` 12, `lead-success` 12, `store-router` 20, `errors-session` 15 (con `SESSION_LIFETIME=8`) y `account-access` 42 (router 8084).
- **Datos reales:** ninguno. No se contactó a Meta, no se desplegó ni se aplicó la migración en producción.
- **Límites y siguiente paso:** los eventos quedan `pending` hasta la etapa 2 (bandeja, respuestas manuales, estados y ventana de 24 h). Para el piloto real faltan las variables `WHATSAPP_*` en el servidor y la autorización expresa del propietario.

### 2026-10-26 · Política de privacidad y términos públicos
- **Cambio:** páginas públicas `/privacidad` y `/terminos` generadas en el servidor (sin sesión ni JavaScript), con el estilo de Tinbana, modo oscuro y móvil; enlaces en inicio de sesión y registro, y aviso de aceptación al registrarse. Datos del responsable desde `LEGAL_*` del `.env`. Detalle en [LEGAL.md](LEGAL.md).
- **Comprobado (local):** `legal-pages.mjs` 17, `npm test` 107, `account-access` 42 y `whatsapp-connection` 28.
- **Límites y siguiente paso:** el texto es una base redactada para Colombia (Ley 1581 de 2012, Ley 1480 de 2011) y debe revisarlo un abogado. En producción falta definir `LEGAL_NAME`, `LEGAL_ID`, `LEGAL_ADDRESS` y `LEGAL_EMAIL`.

### 2026-10-26 · WhatsApp: números en la app de Meta de cada tienda
- **Cambio:** cada tienda puede conectar un número de su propia app de Meta (clave secreta cifrada y token de verificación propio); el webhook acepta la firma de la plataforma o la de la cuenta nombrada, nunca la de una tienda para el número de otra. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local):** `whatsapp-connection.mjs` 38, `legal-pages.mjs` 17, MariaDB 10.11.19 (migración 031, humo 11 + 4).
- **Datos reales:** el propietario conectó el número de prueba de Meta en producción, verificó el webhook y escribió un mensaje de prueba (informado por él; el asistente solo comprobó que `/privacidad` responde 200 y que el webhook rechaza un token falso con 403).
- **Siguiente paso:** etapa 2 (bandeja).

### 2026-10-26 · Ventas por WhatsApp, etapa 2: bandeja
- **Cambio:** bandeja en `/panel/whatsapp` (lista con filtros y búsqueda, conversación, contexto), procesamiento de eventos a contactos, conversaciones y mensajes, respuesta manual del asesor, estados de entrega, ventana de 24 h, tomar y devolver la conversación y comando `whatsapp:work`. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local):** `whatsapp-inbox.mjs` 46 y `whatsapp-connection.mjs` 38 contra simulador de Meta; MariaDB 10.11.19 local 10 (bandeja); regresión `run.php` 69, `mysql-dialect.php` 19, `ai.php` 38, `orders` 38, `order-editing` 52, `dropi-orders` 36, `dropi-shipping` 20, `dropi-tracking` 28, `order-mail` 23, `admin` 39, `compact` 27, `legal-pages` 17. `modern.mjs` (espera `.ts-preset`) y `ai-ui.mjs` (8083) fallan igual sobre la versión ya publicada `30ff7ca`, así que no los causa esta etapa; quedan pendientes de revisar.
- **Incidente:** durante la prueba de humo en MariaDB, una URL de simulador mal escrita (`https://127.0.0.1:9/`, puerto de un dígito, que el filtro rechaza) hizo que una respuesta de prueba saliera a `graph.facebook.com` con un token falso. Meta la rechazó por token inválido (código 190); no se envió ningún mensaje. El script ahora exige el simulador local antes de correr.
- **Datos reales:** ninguno. No se desplegó.
- **Límites y siguiente paso:** el cron `whatsapp:work` debe añadirse en cPanel. Etapa 3: agente de IA con fichas aprobadas y ajustes.

### 2026-10-26 · Diagnóstico de mensajes de WhatsApp
- **Contexto:** tras desplegar la etapa 2, el propietario escribió al número de prueba y el mensaje no apareció en la bandeja. El asistente comprobó que producción tiene la versión nueva (mismo asset que el repositorio) y que el webhook responde 401 a una entrega sin firma; no tiene acceso a registros ni a la base de producción.
- **Cambio:** diagnóstico en Conexión (último evento recibido, pendientes, fallidos y aviso de firma inválida). Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local):** `whatsapp-connection.mjs` 42 y `whatsapp-inbox.mjs` 46.
- **Siguiente paso:** desplegar, volver a escribir al número de prueba y leer el diagnóstico.
- **Resultado informado por el propietario:** «Ninguno todavía», sin aviso de firma; la prueba del panel de Meta sí llega. Según la documentación oficial, falta suscribir la app a la cuenta (`/{WABA_ID}/subscribed_apps`) o la app está en modo Dev. Se añadió la revisión y el botón «Suscribir mi app» en Conexión; además, las tarjetas `webhook-current` pasan a `overflow:clip` porque el halo decorativo permitía desplazarlas de lado al enfocar un botón. Comprobado en local: `whatsapp-connection.mjs` 49, `whatsapp-inbox.mjs` 46, `webhook-card` 13, `dropi-integrations-ui` 10, `admin` 39.

### 2026-10-26 · WhatsApp: la cuenta estaba suscrita a la app de pruebas de Meta
- **Hallazgo (informado por el propietario):** con la app publicada, la revisión de suscripción mostraba «WA DevX Webhook Events 1P App», la app interna de Meta para las pruebas del panel, y no la app de la plataforma; por eso la prueba llegaba y los mensajes reales no.
- **Cambio:** Conexión lista las apps suscritas, advierte si solo está la app interna de Meta y ofrece siempre «Suscribir mi app». La prueba reproduce ese caso.
- **Comprobado (local):** `whatsapp-connection.mjs` 52 y `whatsapp-inbox.mjs` 46.
- **Resultado (informado por el propietario, 2026-10-26, no comprobado por el asistente):** tras desplegar y pulsar «Suscribir mi app», los mensajes escritos al número de prueba ya llegan a la bandeja de tinbana.com. Pendiente: confirmar una respuesta enviada desde la bandeja y sus estados de entrega.
- **Mejora pedida por el propietario:** «Probar conexión» suscribe la app automáticamente; el botón queda para reintentar. Comprobado en local: `whatsapp-connection.mjs` 52 y `whatsapp-inbox.mjs` 46.

### 2026-10-26 · Ventas por WhatsApp, etapa 3: agente de IA
- **Cambio:** agente que responde con fichas aprobadas y nunca fija precios ni crea pedidos; ajustes por tienda (tono, largo breve por defecto, motivos para pasar a un asesor, horario y mensajes); predeterminados, permiso `whatsapp_ai` y límite mensual desde el superusuario; fichas versionadas con borrador por IA; contexto del chat con producto, datos capturados y tokens. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local):** `whatsapp-agent.mjs` 50 (tres veces seguidas), `whatsapp-inbox.mjs` 43, `whatsapp-connection.mjs` 52, MariaDB 11 + humo anterior 11 + 4 + 11; regresión `npm test` 107, `ai-http.mjs` 39, `ai.php` 38, `run.php` 69, `mysql-dialect.php` 19, `admin` 39, `orders` 38, `order-editing` 52, `dropi-orders` 36, `dropi-shipping` 20, `dropi-tracking` 28, `order-mail` 23, `compact` 27, `legal-pages` 17, `webhook-card` 13, `dropi-integrations-ui` 10.
- **Datos reales:** ninguno. Ninguna llamada a Meta ni a proveedores de IA (IA simulada).
- **Límites y siguiente paso:** cotización, confirmación y pedido llegan en la etapa 5; hasta entonces el cliente listo para comprar pasa a un asesor. Etapa 4: anuncios y códigos de oferta.

### 2026-10-26 · Ventas por WhatsApp, etapa 4: anuncios y ofertas
- **Cambio:** ofertas con unidades, precio por tramos o fijo y código; anuncios de Click to WhatsApp creados con el primer mensaje o pegados antes; reconocimiento por anuncio, código firmado de la landing o código escrito; entradas por separado; el agente presenta la oferta con el precio calculado por el servidor; botón de WhatsApp de la landing con código firmado; pestaña Anuncios y origen en el contexto del chat. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local):** `whatsapp-ads.mjs` 30, `whatsapp-agent.mjs` 50, `whatsapp-inbox.mjs` 43, `whatsapp-connection.mjs` 52; MariaDB 6 + 11 + 11 + 11; regresión `landing-design` 40, `owner-edit` 12, `store-router` 20, `lead-success` 12, `product-list`, `dropi-shipping` 20, `orders` 38, `order-editing` 52, `dropi-orders` 36, `admin` 39, `legal-pages` 17, `blocks.php` 101, `run.php` 69, `mysql-dialect.php` 19, `ai.php` 38.
- **Datos reales:** ninguno.
- **Siguiente paso:** las ampliaciones pedidas (nuevo chat con plantilla, confirmación de pedidos de landings por WhatsApp y plantillas creadas desde Tinbana) y luego la etapa 5.

### 2026-10-26 · Aviso al cliente al pasar a un asesor y notificaciones
- **Cambio:** mensaje personalizable que recibe el cliente (solo ese) cuando la IA pasa el chat a un asesor; notificaciones de la tienda por campanita, sonido, navegador y correo, con ajustes de eventos, canales y correo. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local):** `whatsapp-notify.mjs` 27, `whatsapp-agent.mjs` 50, `whatsapp-ads.mjs` 30, `whatsapp-inbox.mjs` 43, `whatsapp-connection.mjs` 52, `errors-session.mjs` 15 (la campanita no renueva la sesión), `admin` 39, `orders` 38, `order-mail` 23, `landing-design` 40, `compact` 27; MariaDB 5 + 11 + 6.
- **Datos reales:** ninguno; no se envió ningún correo.

### 2026-10-27 · WhatsApp: plantillas, nuevo chat y plantilla con la ventana cerrada
- **Cambio:** pestaña Plantillas (dos sugeridas: confirmación de pedido y saludo; editor con variables `{{nombre}}`, ejemplos, pie, hasta 3 botones y vista previa); se envían a Meta para aprobación, «Actualizar estados» trae su estado e importa las creadas en Meta, y se pueden eliminar. «Nuevo chat» en la Bandeja y «Enviar plantilla» en un chat con la ventana de 24 h cerrada, con plantilla aprobada y confirmación del permiso del cliente. Los mensajes recibidos al instante se ordenan por llegada. Migración PostgreSQL 025 / MySQL 041. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local, Meta simulado):** `whatsapp-templates.mjs` 32, `whatsapp-inbox.mjs` 43, `whatsapp-agent.mjs` 50, `whatsapp-ads.mjs` 30, `whatsapp-notify.mjs` 27, `whatsapp-connection.mjs` 52, `orders` 38, `admin` 39; MariaDB 10.11.19 local: migración 041 y 3 + 11 + 11 comprobaciones.
- **Datos reales:** ninguno. No se creó ninguna plantilla en Meta ni se envió ningún mensaje. La forma exacta de la respuesta de Meta al crear una plantilla no está en la documentación; por eso Tinbana siempre puede leer el estado con «Actualizar estados».
- **Siguiente paso:** confirmación de pedidos de landings por WhatsApp (usa la plantilla `confirmacion_pedido`) y luego la etapa 5.

### 2026-10-27 · Enfoque de la página sin límite de 500 caracteres
- **Cambio:** el campo «Enfoque de la página» del generador con IA ya no tiene el límite de 500 caracteres en el panel y es más alto. El servidor conserva solo un tope de seguridad de 60 000 bytes (unos 20 000 caracteres) para evitar textos desmedidos que consuman tokens (`AiLanding.php`, `AiGenerator.tsx`).
- **Comprobado (local):** compilación y `backend/tests/ai.php` 38. No se hizo ninguna solicitud a OpenAI.
- **Datos reales:** ninguno.

### 2026-10-27 · IA de landings: más datos de Dropi, enfoque obligatorio y contenido sin fuente
- **Reporte del usuario:** al volver a generar una landing apareció «La IA no aportó fuentes para su contenido».
- **Causa (por el código; la respuesta de la IA no se guarda, así que no se pudo ver la del caso):** un solo párrafo o elemento sin fuente hacía fallar toda la propuesta, y a la IA solo llegaban el nombre, la descripción (cortada a 60 frases) y las características; el enfoque no contaba como fuente.
- **Cambio:** las fuentes incluyen categorías, atributos y variantes de Dropi (sin precios, costos, stock, SKU ni proveedor) y hasta 150 frases; el enfoque es obligatorio, entra como «Indicación del vendedor» y se guarda por landing para reutilizarlo al regenerar; el contenido sin fuente se quita con una nota en lugar de fallar todo. Migración PostgreSQL 026 / MySQL 042. Detalle en [AI-LANDINGS.md](AI-LANDINGS.md).
- **Comprobado (local):** `backend/tests/ai.php` 45, `ai-http.mjs` 41, `ai-ui.mjs` (ejecutada después de `ai-http` sobre los mismos datos, porque necesita la clave de IA que esa prueba deja guardada), `owner-edit` 12, `landing-design` 40, `admin` 39; MariaDB 10.11.19 local: migración 042 y guardado/lectura del enfoque. Ninguna solicitud a OpenAI ni a Claude.
- **Datos reales:** ninguno. Pendiente que el propietario lo pruebe con su producto real tras el despliegue.

### 2026-10-27 · Botón «Nuevo chat» reorganizado
- **Reporte del usuario:** el botón «Nuevo chat» se veía apretado junto al título de la bandeja.
- **Cambio:** «En vivo» pasa debajo de «Conversaciones» y el botón queda como píldora compacta con «+», en una sola línea, con estados de foco, hover y presión (`WhatsAppInbox.tsx`, `inbox.css`).
- **Comprobado (local):** capturas antes y después en 1440, 1024 y 390 px; `whatsapp-templates.mjs` 32 y `whatsapp-inbox.mjs` 43.
- **Datos reales:** ninguno.

### 2026-10-27 · Confirmación de pedidos de landings por WhatsApp
- **Cambio:** nueva pestaña **Confirmaciones** en Ventas WhatsApp (activar, plantilla, respuestas automáticas, «Revisión manual» por defecto o «Enviar a Dropi automáticamente», últimas 20 confirmaciones). Cada pedido nuevo de una landing se cotiza con el precio de la landing y el envío cotizado por Dropi y recibe la plantilla con un `payload` por botón. «Confirmar pedido» registra la aceptación (método `whatsapp_button`, `wamid` del toque y de la plantilla) si la cotización y la versión siguen iguales; «Cambiar algo» o un resumen vencido pasan el chat a un asesor y avisan a la tienda. Sin envío de Dropi o con variantes no se inventa nada: queda «No enviada» y se envía desde el pedido. Tarjeta «Confirmación por WhatsApp» en el detalle del pedido. Aviso «Te enviaremos la confirmación de tu pedido por WhatsApp» en el formulario cuando está activa. Notificaciones `order_confirmed` y `order_change`. Migración PostgreSQL 027 / MySQL 043–044. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local, Meta y Dropi simulados; servidor aislado en 8091 porque la demo anterior seguía ocupando 8081/8446):** `whatsapp-confirm.mjs` 41 (nueva); regresión `orders` 38, `order-editing` 52, `dropi-orders` 36, `dropi-shipping` 20, `order-mail` 23, `lead-success` 12, `whatsapp-templates` 32, `whatsapp-inbox` 43, `whatsapp-agent` 50, `whatsapp-ads` 30, `whatsapp-notify` 27; `npm test` 107 antes de cada suite; `npm run build`.
- **No comprobado:** migraciones MySQL 043–044 en la MariaDB local (el servidor arrancó, pero no estaban a mano sus credenciales de prueba y no se adivinaron). Texto libre del cliente mientras espera la confirmación en un chat con la IA (pasa a un asesor): implementado, sin prueba automática.
- **Datos reales:** ninguno. Ninguna llamada a Meta ni a Dropi.
- **Siguiente paso:** aplicar 043–044 en MariaDB local, desplegar, crear y aprobar `confirmacion_pedido` en Meta y probar un pedido real de la landing; luego la etapa 5.

### 2026-10-27 · Confirmación por WhatsApp: el cliente escribe primero (opción A)
- **Pedido del usuario:** evitar depender solo de plantillas; se eligió la opción A (botón de WhatsApp en el popup y plantilla de respaldo).
- **Cambio:** al enviar el formulario, el popup muestra «Confirmar por WhatsApp» (enlace `wa.me` al número conectado con «Hola, quiero confirmar mi pedido TV-XXXXXX») y el código. Cuando el cliente envía el código, la ventana de 24 h queda abierta y el resumen sale como mensaje interactivo con los botones «Confirmar pedido»/«Cambiar algo», sin plantilla; se responde al número que escribió. Si no escribe en el tiempo elegido (5 a 120 min, 15 por defecto) se envía la plantilla; sin plantilla no se envía nada. Un reenvío desde el pedido con el chat abierto también usa botones. El toque `interactive.button_reply` se valida con el mismo `context.id`. Ajustes: «Primero invitar al cliente a escribirte» (activo por defecto), espera y plantilla de respaldo opcional. Requiere haber pulsado «Probar conexión» para conocer el número. Migración PostgreSQL 028 / MySQL 045. Formato de botones interactivos verificado en la documentación oficial de Meta el 2026-10-27 (hasta 3 botones, título de 20 caracteres, id de 256).
- **Comprobado (local, servidor aislado en 8091):** `whatsapp-confirm.mjs` 59; regresión `orders` 38, `order-editing` 52, `dropi-orders` 36, `dropi-shipping` 20, `order-mail` 23, `lead-success` 12, `whatsapp-templates` 32, `whatsapp-inbox` 43, `whatsapp-agent` 50, `whatsapp-ads` 30, `whatsapp-notify` 27; `npm test` 107 antes de cada suite; `npm run build`.
- **No comprobado:** MySQL 043–045 en MariaDB local; enlace `wa.me` y mensaje interactivo con números reales.
- **Datos reales:** ninguno.

### 2026-10-27 · Diagnóstico de productos de Dropi (galería y variantes)
- **Reporte del usuario:** la galería de Dropi no se ve en Explorar productos y los productos con variantes (por ejemplo 2261687) aparecen como «No disponible».
- **Revisión del código (sin datos reales todavía):** `Product::map` ya toma `gallery` (principal primero) y el detalle de Explorar productos muestra miniaturas; la tarjeta usa solo la primera foto. «No disponible» es el texto de `money(null)` y del stock nulo: un producto variable suele traer `sale_price` y stock por variante, y Tinbana solo lee los del producto (la búsqueda del catálogo usa `get_stock:false`). Las variantes se muestran en bruto («Variaciones originales») y las landings no tienen selector de variante.
- **Cambio:** comando de solo lectura `dropi:product-probe email id_producto` (`DropiProductProbe`): repite la búsqueda del catálogo (`POST products/index` con el ID como palabra clave) con `get_stock` falso y verdadero y muestra claves, precio, galería, stock por bodega y cada variación (precio, stock, fotos y atributos), sin token ni datos del proveedor. En GoDaddy se ejecuta con un cron de un solo uso que guarda la salida en un archivo.
- **Comprobado (local):** sintaxis y validaciones (ID inválido, usuario inexistente). No se contactó a Dropi.
- **Siguiente paso:** el propietario lo ejecuta en producción para el producto 2261687; con la salida se corrigen precio/stock de variables, galería y luego las variantes en las landings.

### 2026-10-28 · Productos con variantes en Explorar productos
- **Diagnóstico real (ejecutado por el propietario en producción con `dropi:product-probe`, producto 2261687 «FAJA QUITA FACIL»):** tipo `VARIABLE`, `sale_price` y `suggested_price` del producto nulos, `warehouse_product` vacío y 18 variaciones con `sale_price` (23.000), `suggested_price` (50.000), `attribute_values` (COLOR y TALLA) y stock en `warehouse_product_variation` aun con `get_stock:false`. La galería del producto trae una sola foto y las variaciones no traen fotos.
- **Cambio:** `Product::variants` normaliza cada variante (nombre por opciones «Negro · L», opciones, precio, sugerido, stock y la foto principal del producto para todas, que la tienda podrá cambiar al crear la landing). En productos variables el precio sale del mínimo de las variantes (`priceMax` cuando hay rango), el sugerido del mínimo y el stock y las bodegas de la suma de las variantes. `ProductOffers::variants` usa los mismos nombres, así que los pedidos muestran «Negro · L» en lugar del SKU (también para productos guardados antes). Explorar productos: «Desde $X» en la tarjeta y el detalle, stock con separador de miles y bloque «Variantes» con las opciones como etiquetas y una tabla desplegable de precio, sugerido y stock (reemplaza el JSON de «Variaciones originales»). Los productos ya guardados actualizan precio y stock con «Actualizar desde Dropi».
- **Comprobado (local):** `backend/tests/run.php` 76 (7 nuevas con la forma real de Dropi), `dropi-block.php` 18, `ai.php` 45, `blocks.php` 101; `orders` 38, `order-editing` 52, `dropi-orders` 36, `product-list`, `builder`, `dropi-block`, `whatsapp-confirm` 59. Capturas en escritorio, móvil y modo oscuro con el catálogo simulado en el navegador (sin llamar a Dropi).
- **Datos reales:** solo la lectura del diagnóstico hecha por el propietario.
- **Siguiente paso:** variantes en las landings (selector en el formulario, precio público y foto por variante, variantes ocultas y pedido con la variante exacta).

### 2026-10-28 · Variantes en las landings
- **Pedido del usuario:** mostrar las variantes en las landings, editar su precio y su foto, que «Actualizar» también las renueve y que el diseño se adapte a los tres estilos.
- **Cambio:** editor de variantes en «Producto y página» (foto por color, precio propio, ocultar, mostrar todas, ocultar agotadas); selector de opciones en la ventana de compra para `modern`, `warm` y `bold`; el pedido llega con la variante exacta y su precio; «Actualizar desde Dropi» renueva también la copia publicada; el envío se cotiza con el precio de la variante y la bodega de las variantes. Diseño según las pautas de `ui-ux-pro-max` (leídas de sus referencias, porque su buscador necesita Python, que no está instalado). Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local, servidor aislado en 8091):** `landing-variants.mjs` 33 (nueva); `run.php` 76, `blocks.php` 101, `dropi-block.php` 18, `ai.php` 45, `shipping-hint` 9; `builder`, `dropi-shipping` 20, `lead-success` 12, `lead-phone-country` 6, `delivery-ui`, `landing-design` 40, `owner-edit` 12, `orders` 38, `order-editing` 52, `dropi-orders` 36, `product-list`, `whatsapp-confirm` 59; `builder-http` 35 (pasa sola; falla si antes corre `http.mjs`, que deja consultas en la misma landing).
- **No pasan, ajenos a este cambio:** `header.mjs` consulta un túnel de Cloudflare antiguo que ya no existe; `gallery.mjs` espera un aviso tras subir una imagen en el editor (no se comprobó si ya fallaba antes).
- **Datos reales:** ninguno. El formato de las variantes viene del diagnóstico real del producto 2261687.
- **Siguiente paso:** desplegar, «Actualizar desde Dropi» en el producto con variantes, ajustar precios y fotos en su landing y hacer un pedido de prueba.

### 2026-10-28 · Productos agotados
- **Pedido del usuario:** no vender productos agotados: botón desactivado, sin abrir el formulario y con un aviso pequeño; revisar el stock al tocar «Comprar» y al enviar el formulario (no en cada visita), y no dejar agregar productos agotados.
- **Cambio:** revisión con Dropi al tocar «Comprar» (reutilizada 10 minutos por producto) y siempre al enviar el formulario; la copia nueva actualiza el producto y sus landings; landing agotada con botones «Agotado» y aviso; Explorar productos, Mis productos y el editor marcan «Agotado». Migración PostgreSQL 029 / MySQL 046. Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local, servidor aislado en 8091, catálogo de Dropi simulado):** `landing-stock.mjs` 24 (nueva; incluye la reactivación cuando vuelve el stock), `run.php` 80; `landing-variants` 33, `whatsapp-confirm` 59, `orders` 38, `order-editing` 52, `dropi-orders` 36, `dropi-shipping` 20, `order-mail` 23, `lead-success` 12, `builder`, `landing-design` 40, `product-list`, `delivery-ui`.
- **Datos reales:** ninguno. En producción cada revisión es una búsqueda de solo lectura en el catálogo de Dropi con el token de la tienda.
- **Siguiente paso:** desplegar y aplicar `migrate` (MySQL 043 a 046).

### 2026-10-28 · Variantes y stock en el recuadro de compra; panel por secciones
- **Pedido del usuario:** variantes junto a la cantidad y el botón, con la primera elegida y el stock visible; secciones del panel en acordeones y opciones grandes en ventanas.
- **Cambio:** selector de variantes en el recuadro de compra (sincronizado con el formulario), primera variante disponible elegida por defecto, stock por variante o del producto, foto principal según la variante; panel «Producto y página» en secciones plegables y ventanas para Variantes y Estilo. Detalle en [BUILDER.md](BUILDER.md).
- **Comprobado (local, servidor aislado en 8091):** `landing-variants.mjs` 38, `landing-stock.mjs` 24, `template-design.mjs` 10, `builder`, `landing-design` 40, `owner-edit` 12, `lead-success` 12, `dropi-shipping` 20, `orders` 38, `product-list`, `whatsapp-confirm` 59, `delivery-ui`, `dropi-block`; `run.php` 80, `blocks.php` 101.
- **Datos reales:** ninguno.

### 2026-10-28 · Formulario que se reinicia y correo con WhatsApp
- **Reportes del usuario:** el formulario de las landings no se reiniciaba después de enviar (no permitía otro pedido) y pidió que el correo de pedido recibido ofrezca confirmar por WhatsApp si el cliente no lo hizo.
- **Cambio:** tras un pedido guardado, al volver a tocar «Comprar» el formulario empieza limpio (campos habilitados y vacíos, cantidad 1, identificador nuevo; la variante elegida se conserva); el pedido anterior sigue protegido contra doble envío. El correo «Recibimos tu pedido» incluye el paso de WhatsApp según el estado al enviarse (ver [WHATSAPP.md](WHATSAPP.md)).
- **Comprobado (local):** `run.php` 83 (3 nuevas del correo), `whatsapp-confirm.mjs` 62, `landing-variants.mjs` 40 (incluye un segundo pedido sin recargar), `order-mail` 23, `lead-success` 12, `lead-phone-country` 6, `delivery-ui`, `builder`, `landing-stock` 24, `dropi-shipping` 20. Correo revisado en captura.
- **Datos reales:** ninguno; no se envió ningún correo.

### 2026-10-28 · Número de pedido y consulta del comprador
- **Pedido del usuario:** un número único por pedido, que sirva para consultarlo (página y WhatsApp) sin presentarlo como código de WhatsApp, visible en la lista y el detalle; datos personales parcialmente ocultos y dirección completa.
- **Cambio:** número `TB-XXXX-XXXX` en cada pedido (también los anteriores), búsqueda en el panel, popup, correos, plantilla y nota de Dropi; página `/pedido` y respuesta por WhatsApp con el estado. Migración PostgreSQL 030 / MySQL 047. Detalle en [ORDERS.md](ORDERS.md).
- **Comprobado (local, servidor aislado en 8091):** `order-lookup.mjs` 18 (nueva), `run.php` 86, `dropi-orders.php` 29; `whatsapp-confirm` 62, `order-mail` 23, `orders` 38, `order-editing` 52, `dropi-orders` 36, `landing-variants` 40, `landing-stock` 24, `lead-success` 12, `whatsapp-inbox` 43, `whatsapp-agent` 50, `whatsapp-ads` 30, `whatsapp-notify` 27, `whatsapp-templates` 32, `dropi-shipping` 20, `builder`.
- **Datos reales:** ninguno.
- **Siguiente paso:** desplegar y aplicar `migrate` (MySQL 043 a 047).

### 2026-10-28 · La marca pasa a llamarse Tinbana
- **Pedido del usuario:** el nombre correcto es Tinbana (dominio tinbana.com); prefijo TB en números de pedido y códigos de oferta.
- **Cambio:** «Tinvana» → «Tinbana» en todos los textos visibles, correos, páginas legales, comentarios, pruebas y documentación (244 apariciones en 66 archivos). Números de pedido `TB-XXXX-XXXX`; códigos de oferta nuevos `TB-…` (los `TV-` anteriores siguen funcionando). Sin cambiar: identificadores internos en minúscula (`tinvana.css`, `brand/tinvana-*.svg`, claves guardadas), variables de entorno en mayúscula, migraciones ya aplicadas y `backend/mysql/schema.sql` (el servidor verifica que no cambien) y los PDF.
- **Pendiente:** los logos (SVG del panel y PNG del correo) aún dibujan «TINVANA»; el propietario enviará los nuevos. El nombre de remitente guardado en Correos no cambia solo.
- **Comprobado (local):** `run.php` 86, `dropi-orders.php` 29, `dropi-tracking.php` 12, `account-resend.php`, `blocks.php` 101; `landing-design` 40, `order-mail` 23, `order-lookup` 18, `whatsapp-ads` 30, `whatsapp-confirm` 62, `lead-success` 12, `dropi-orders` 36, `builder`; `tinvana-ui` pasa las comprobaciones de marca y luego se detiene al tocar el menú móvil del panel (no relacionado con el texto; no se comprobó si ya fallaba). `dropi-tracking.mjs` no se pudo validar con el servidor en otros puertos (su proceso auxiliar usa el 8445 fijo).

### 2026-10-28 · La IA pide el número de pedido; modo claro por defecto
- **Reportes del usuario:** al preguntar «quiero saber acerca de mi pedido» la IA pasaba el chat a un asesor; la consulta de pedidos (y el sitio) debía verse en modo claro por defecto.
- **Causa:** el motivo «reclamo o problema con un pedido» y «preguntas fuera de la ficha» llevaban a pasar a un asesor; el panel, las páginas legales y la consulta seguían el modo oscuro del sistema operativo.
- **Cambio:** pregunta por un pedido sin número → mensaje fijo pidiendo el número TB (sin IA ni asesor); instrucciones de la IA ajustadas; número inexistente con respuesta clara (ver [WHATSAPP.md](WHATSAPP.md)). Modo claro por defecto en el panel, la pantalla de carga, la consulta de pedidos y las páginas legales; el modo oscuro solo cuando la persona lo elige con el botón (se recuerda).
- **Comprobado (local):** `whatsapp-agent.mjs` 53, `whatsapp-confirm.mjs` 63, `whatsapp-ads` 30, `order-lookup` 18, `preload` 25, `legal-pages` 17; `errors-session` pasa las comprobaciones de modo y errores y se detiene en la de duración de la sesión, que necesita `SESSION_LIFETIME=8` (no configurado en el servidor aislado).
- **Datos reales:** ninguno; IA simulada.

### 2026-10-28 · Agente tipo chatbot: memoria, pedidos en el chat y «1 SÍ / 2 NO»; envío incluido
- **Pedido del usuario:** que la IA retome conversaciones, tenga contexto de lo hablado y de los pedidos, confirme pedidos con «1 SÍ / 2 NO» y no dependa tanto de un asesor; un pedido confirmado por chat no se actualizaba en Pedidos (hoy solo el botón confirmaba); si la landing no calcula envío, que salga del precio público.
- **Cambio:** memoria y paso pendiente por conversación (migración PostgreSQL 031 / MySQL 048), pedidos del cliente en el contexto de la IA, acción `show_order`, respuesta automática a «mi pedido», confirmación escrita «1/2» que actualiza Pedidos y sigue el camino del botón, chats de confirmación con IA. Cotización automática: si la landing no cobra envío, se usa el monto de envío que muestra la landing o se incluye en el precio ($0); si la calcula con Dropi y Dropi no responde, no se inventa. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local, IA y Meta simulados):** `whatsapp-agent.mjs` 64 (11 nuevas), `whatsapp-confirm.mjs` 64 (envío incluido y Dropi sin respuesta), `whatsapp-inbox` 43, `whatsapp-ads` 30, `whatsapp-notify` 27, `whatsapp-templates` 32, `order-lookup` 18, `orders` 38, `order-editing` 52, `landing-variants` 40, `dropi-shipping` 20, `landing-stock` 24, `run.php` 86.
- **Datos reales:** ninguno.
- **Siguiente paso:** instrucciones generales y «aprendizajes» desde superadmin; luego la etapa 5 (crear el pedido desde el chat).

### 2026-10-28 · IA de WhatsApp: instrucciones generales y aprendizajes
- **Pedido del usuario:** en superadmin, un apartado con un prompt general para que la IA sepa consultar y aprenda.
- **Cambio:** pestaña «IA de WhatsApp» en Administración (instrucciones generales y aprendizajes de la plataforma, auditados), sección «Aprendizajes» en Agente IA de cada tienda y «Guardar como aprendizaje» en los mensajes de asesor de la Bandeja. El agente recibe las instrucciones generales y los aprendizajes relacionados con lo que pregunta el cliente. Migración PostgreSQL 032 / MySQL 049. Se corrigió el título de la cabecera, que mostraba «Integraciones de IA» en `/panel/admin/ia`. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local, IA y Meta simulados):** `whatsapp-agent.mjs` 75 (11 nuevas: validación, aislamiento entre tiendas, solo superadmin, auditoría, lo que recibe la IA, selección por relevancia, pestaña, sección de la tienda y diálogo desde el chat), `admin` 39, `whatsapp-inbox` 43, `whatsapp-confirm` 64, `orders` 38, `run.php` 86.
- **Datos reales:** ninguno.
- **Siguiente paso:** etapa 5 (crear el pedido desde el chat).

### 2026-10-28 · Cierre de conversaciones, «1 SÍ» en la evidencia y borrado de mensajes
- **Pedido del usuario:** que el pedido muestre «1 SÍ» y no solo «1»; que tras confirmar la IA pregunte si hay más dudas y, si no, cierre el chat; cerrar también por falta de respuesta y borrar después para no ocupar espacio. Caso real: tras confirmar respondió «gracias» y la IA habló de otro producto.
- **Cambio:** evidencia «1 SÍ» / «2 NO»; pregunta final después de confirmar y cierre con despedida ante «no», «gracias», «listo»; cierre por 24 horas sin mensajes (no los que esperan a un asesor); reapertura con historial nuevo para la IA; borrado de mensajes 30 días después del cierre (no del mes en curso); etiqueta y aviso «Cerrada» en la Bandeja; regla de despedida en las instrucciones de la IA. Migración PostgreSQL 033 / MySQL 050. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local, IA y Meta simulados):** `whatsapp-agent.mjs` 82 (7 nuevas: evidencia, pregunta final, cierre con «gracias», reapertura, historial desde el cierre, cierre por inactividad, borrado a los 30 días con la evidencia del pedido intacta), `whatsapp-confirm` 65 (cierre tras el botón), `run.php` 100 (14 nuevas para las respuestas de cierre), `whatsapp-inbox` 43, `whatsapp-ads` 30, `whatsapp-notify` 27, `orders` 38, `order-lookup` 18. La traducción a MySQL de «24 hours» y «30 days» se revisó en el código, no contra una base MySQL.
- **Datos reales:** ninguno.
- **Siguiente paso:** etapa 5 (crear el pedido desde el chat).

### 2026-10-28 · Etapa 5: pedidos armados en el chat de WhatsApp
- **Pedido del usuario:** que el cliente pueda comprar por el chat con las recomendaciones propuestas (interruptor por tienda, precio de la oferta o de la landing publicada, si no hay se pasa a un asesor), también cuando escribe sin venir de un enlace y pregunta por los productos.
- **Cambio:** interruptor «Vender por WhatsApp», catálogo con precios para la IA, `WhatsAppChatOrder` (validación de datos, ciudad DANE, variante, cantidad, oferta o landing, creación por el camino del formulario), pedidos con `source=whatsapp` (migración PostgreSQL 034 / MySQL 051), «2 NO» en pedidos del chat sin asesor, aviso `chat_order`, etiquetas en Pedidos. La cédula no se pide porque la integración con Dropi no la envía (cambia lo recomendado antes).
- **Comprobado (local, IA, Meta y catálogo Dropi simulados):** `whatsapp-agent.mjs` 93 (11 nuevas: interruptor, catálogo con precio, falta de apellido, ciudad repetida, creación con Cali 76001 y envío incluido, sin texto de la IA y con aviso, sin duplicado, «2» sin asesor, reemplazo del borrador, «1 SÍ»), `run.php` 110 (10 nuevas de ciudad, variante y cantidad), `whatsapp-confirm` 65, `whatsapp-inbox` 43, `whatsapp-ads` 30, `whatsapp-notify` 27, `orders` 38, `order-editing` 52, `order-lookup` 18, `landing-variants` 40, `landing-stock` 24, `dropi-shipping` 20, `admin` 39.
- **Limitaciones:** el precio por oferta de anuncio o código y la elección de variante dentro del chat no tienen prueba de punta a punta (sí la variante en pruebas internas). No se probó con una IA real ni con Meta ni Dropi reales.
- **Datos reales:** ninguno.
- **Siguiente paso:** probar en el piloto con la IA real; etapas 6 y 7.

### 2026-10-28 · Enlace de la landing en el chat
- **Pedido del usuario:** que la IA pueda pasar la landing del producto si el cliente quiere verlo.
- **Cambio:** la IA recibe la dirección de la landing publicada de cada producto y la comparte solo cuando el cliente la pide.
- **Comprobado (local, IA y Meta simulados):** `whatsapp-agent.mjs` 94 (1 nueva), `whatsapp-ads` 30.
- **Datos reales:** ninguno.

### 2026-10-28 · Prueba real informada por el usuario
- **Informado por el usuario:** el despliegue y la prueba real del módulo de WhatsApp (etapas hasta la 5) «funciona ok». No se ejecutó ni se observó desde esta sesión; no hay detalle de qué casos se probaron.
- **Siguiente paso:** definir y construir la etapa 6.

### 2026-10-28 · Etapa 6A: avisos de estado del pedido por correo y WhatsApp, baja voluntaria
- **Pedido del usuario:** 6A con las recomendaciones (avisar guía, en camino, novedad y entregado; la baja no frena los avisos de pedidos) y enviar los avisos también por correo, por si WhatsApp no tiene plantilla o se prefiere el correo; correo y WhatsApp activos por defecto, cada tienda decide si los apaga.
- **Cambio:** `OrderStatusNotices` (cola de WhatsApp, textos, plantilla, novedad con asesor y aviso), cuatro correos de estado en `OrderMail`, enganche en `DropiTracking::sync`, tarjeta en Confirmaciones, plantilla sugerida, baja y reactivación por mensaje, etiqueta en la Bandeja, eventos en el pedido. Migraciones PostgreSQL 035 y MySQL 052–056. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local, Meta simulado, cambio de estado simulado con un ayudante):** `whatsapp-confirm.mjs` 77 (12 nuevas), `order-mail.mjs` 24 (vista previa «en camino» y 8 correos), `whatsapp-templates` 32, `whatsapp-agent` 94, `whatsapp-inbox` 43, `whatsapp-ads` 30, `whatsapp-notify` 27, `orders` 38, `order-editing` 52, `order-lookup` 18, `admin` 39, `run.php` 110.
- **Limitaciones:** el disparo desde una respuesta real de Dropi no se probó de punta a punta (la suite de seguimiento de Dropi usa un puerto fijo); tampoco el envío con plantilla aprobada fuera de la ventana. Nada se envió a Meta ni a Dropi reales.
- **Datos reales:** ninguno.
- **Siguiente paso:** 6B (recordatorios) y 6C (bandeja de operación).

### 2026-10-28 · Etapa 6B: recordatorios
- **Pedido del usuario:** subir 6A y seguir con 6B con las recomendaciones (un solo recordatorio, 3 horas, en horario). La baja por correo queda para después.
- **Cambio:** `WhatsAppReminders` (pedido sin confirmar con reenvío del resumen o de la plantilla, compra a medias, cierre «Respondió»/«Sin respuesta» con aviso a la tienda), tabla `whatsapp_reminders` (PostgreSQL 036 / MySQL 057), interruptores y lista en Confirmaciones, notificación `order_no_answer`, eventos en el pedido. La pausa por asesor aplica solo si un asesor tomó el chat o escribió en el último día (un chat «con asesor» solo porque no hay IA sí recibe el recordatorio).
- **Comprobado (local, Meta y IA simulados):** `whatsapp-confirm.mjs` 83 (6 nuevas: reenvío de plantilla a las 3 horas, baja respetada, sin repetición, «Sin respuesta» con aviso y evento, tarjeta), `whatsapp-agent.mjs` 97 (3 nuevas: compra a medias, una sola vez), `whatsapp-inbox` 43, `whatsapp-ads` 30, `whatsapp-notify` 27, `whatsapp-templates` 32, `orders` 38, `order-mail` 24, `order-lookup` 18, `run.php` 110.
- **Limitaciones:** el recordatorio de pedido dentro de la ventana (texto + resumen) y la espera fuera de horario no tienen prueba propia; las pruebas fijan el horario a todo el día. Nada se envió a Meta real. La base local de pruebas se reinició después de que el sistema la detuviera por falta de memoria.
- **Datos reales:** ninguno.
- **Siguiente paso:** 6C (bandeja de operación); baja por correo pendiente.

### 2026-10-28 · Etapa 6C: «Pendientes»
- **Pedido del usuario:** 6C con las recomendaciones: ítem propio en el menú, contador solo de lo urgente y «Marcar como revisado».
- **Cambio:** `Pending` (seis secciones, revisados y contador), tabla `pending_reviewed` (PostgreSQL 037 / MySQL 058), página `Pending.tsx` con el estilo de tarjetas, ítem «Pendientes» con contador en el menú, ruta permitida en el servidor. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local, Meta simulado):** `whatsapp-confirm.mjs` 90 (7 nuevas: chat esperando y novedad urgentes, resto de secciones, contador, revisado, 409 para lo que se resuelve solo, aislamiento entre tiendas, página con contador), `whatsapp-agent` 97, `whatsapp-inbox` 43 (una falla intermitente de «volver a la lista» que pasó en dos repeticiones), `orders` 38, `order-editing` 52, `order-mail` 24, `admin` 39, `run.php` 110. `tinvana-ui` sigue con su falla conocida del menú móvil (anterior a este bloque).
- **Datos reales:** ninguno.
- **Siguiente paso:** etapa 7 (copia opcional a GHL y regresión completa en MariaDB); baja por correo pendiente.

### 2026-10-28 · Guía paso a paso para conectar el número de Meta
- **Pedido del usuario:** indicar en la conexión de WhatsApp el paso a paso para configurar el número de Meta, de prueba o propio.
- **Cambio:** guía con dos pestañas en Conexión, con lo que se pega en cada campo de Tinbana y enlaces a Meta. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local):** `whatsapp-connection.mjs` 54 (2 nuevas). Antes se borraron 25 eventos de webhook de una cuenta de prueba `@example.test` del 2026-10-27 que quedaron en la base local y hacían fallar el conteo global de esa suite.
- **Limitaciones:** los pasos no se recorrieron en una cuenta real de Meta desde esta sesión.
- **Datos reales:** ninguno.

### 2026-10-28 · Paso a paso en panel lateral
- **Pedido del usuario:** un diseño más sutil para la guía, como panel a la derecha (como en Consultas recibidas) pero sin desenfocar el fondo, para pegar datos sin cerrarla.
- **Cambio:** la guía pasa a un panel lateral no modal que se abre con «Ver el paso a paso»; el contenido se corre en pantallas anchas.
- **Comprobado (local):** `whatsapp-connection.mjs` 56 (con el panel abierto se llena el formulario; Escape lo cierra) y revisión de la captura.
- **Datos reales:** ninguno.

### 2026-10-28 · Entrada al paso a paso dentro de la tarjeta
- **Pedido del usuario:** la franja y el botón no tenían buen espaciado; mejor un botón más pequeño al final de la tarjeta «Conectar tu número», separado por una línea.
- **Cambio:** se quitan la franja y el enlace del texto; queda una sola entrada al final del formulario (pregunta corta, ayuda y botón pequeño).
- **Comprobado (local):** `whatsapp-connection.mjs` 57 y revisión de la captura.
- **Datos reales:** ninguno.

### 2026-10-28 · Publicar la app también con el número de prueba
- **Pregunta del usuario:** si la app de pruebas también se debe publicar y si estaba en el manual (solo estaba en «Mi número propio»).
- **Cambio:** el paso «Publica tu app» se agrega también a la pestaña del número de prueba, porque la guía oficial de webhooks de Meta advierte que algunos webhooks no se envían en modo desarrollo (no dice cuáles).
- **Comprobado (local):** `whatsapp-connection.mjs` 57.
- **Datos reales:** ninguno.

### 2026-10-30 · Pruebas locales sobre MariaDB y corrección de un error solo de MySQL
- **Pedido del usuario:** dejar PostgreSQL y probar sobre el mismo motor del hosting.
- **Cambio:** las pruebas locales usan MariaDB 10.11.19 (`.tools`, 127.0.0.1:33307) con la base `zenzales_test` creada vacía, `backend/mysql/schema.sql` y las migraciones MySQL 013–058 aplicadas desde cero con `migrate` (todas sin error). Usuario propio limitado a esa base; contraseña aleatoria solo en `.tools/test-env.json`. Se borró la base vieja `tinvana_test` (sin usuarios, solo filas de prueba). El PHP de `.tools` carga `pdo_mysql`. La configuración de PostgreSQL quedó en `.tools/test-env.pg.json` para comparar. Las migraciones nuevas se escriben para MySQL; el código sigue aceptando PostgreSQL.
- **Error encontrado (afecta al hosting):** `MySqlDialect` solo traducía `? * interval '1 second'`. La cola de confirmación por WhatsApp de los pedidos de la landing usa `'1 minute'` y en MySQL fallaba con SQLSTATE 42000. Ahora traduce segundos, minutos, horas y días. Los helpers de prueba de WhatsApp dejaron de usar `make_interval` (solo PostgreSQL).
- **Comprobado (local, MariaDB):** `run.php` 110, `mysql-dialect.php` 20, `npm test` 107, `whatsapp-agent` 101, `whatsapp-confirm` 92, `whatsapp-inbox` 43, `whatsapp-notify` 27, `whatsapp-connection` 57, `whatsapp-templates` 32, `whatsapp-ads` 30, `orders` 37, `order-editing` 52, `order-mail` 24, `order-lookup` 18, `order-dates` 13, `dropi-orders` 36, `dropi-shipping` 20, `dropi-tracking` 28, `dropi-confirmed` 8, `admin` 39, `landing-design` 40, `landing-stock` 24, `landing-variants` 40, `builder-http` 35 (sola), `media-delete` 28, `legal-pages` 17, `profile`, `store-router` 20, `store-address` 20, `preload` 25 y otras. `gallery`, `visual`, `geography`, `modern`, `media-library`, `ai-http`, `ai-ui` y `ai-connections-ui` fallan igual con PostgreSQL (comparado hoy): no son del cambio de motor.
- **Datos reales:** ninguno. No se usó la exportación SQL de `.tools`.
- **Siguiente paso:** desplegar la corrección del dialecto; revisar las suites de pantalla que ya fallaban.

### 2026-10-30 · Copia local de producción
- **Pedido del usuario:** cargar en local la exportación de la base de producción para hacer pruebas con datos reales.
- **Cambio:** base separada `tinbana_prod_copy` en la MariaDB local (42 tablas, migraciones al día hasta la 058), con usuario propio y arranque `.tools/start-prod-copy.ps1` (puerto 8090) con todos los servicios externos apagados y la clave de cifrado de pruebas. Detalle en [VERIFICATION.md](VERIFICATION.md#ejecutor-de-suites-windows-2026-10-27).
- **Comprobado:** importación sin errores, conteos de tablas y migraciones, y que el panel responde en 8090 (login y sesión). No se envió nada a servicios externos.
- **Limitación:** las conexiones guardadas (Dropi, WhatsApp, IA) no funcionan en la copia porque sus secretos están cifrados con la clave de producción.

### 2026-10-30 · WhatsApp: «no me interesa» y baja con otras palabras
- **Pedido del usuario:** al decir que no le interesa o que no quiere más mensajes, la IA no debe volver a recordarle ni escribirle, salvo que vuelva a preguntar o sea sobre el estado de su pedido.
- **Causa:** la baja solo se reconocía con la frase exacta, y un «no» al producto no frenaba el recordatorio de compra a medias, que además podía repetirse con cada mensaje nuevo del cliente.
- **Cambio:** acciones nuevas de la IA `not_interested` (despedida breve y cierre del chat) y `opt_out` (baja, confirmación y cierre); reconocimiento de la baja dentro de mensajes más largos; recordatorio de compra a medias como máximo uno por chat hasta que se cierre y se abra; los recordatorios se omiten si el cliente dijo que no le interesa. Los avisos de estado del pedido siguen llegando. Detalle en [WHATSAPP.md](WHATSAPP.md).
- **Comprobado (local, MariaDB, Meta e IA simulados):** 6 comprobaciones nuevas (4 en `whatsapp-agent`, 2 en `whatsapp-confirm`) dentro de los totales de arriba.
- **Pendiente:** probarlo con la IA real (que elija bien `not_interested` frente a un «no» que responde otra pregunta).

### 2026-11-03 · Plan de desarrollo por fases
- **Pedido del usuario:** guardar el plan de 10 fases del equipo con la evaluación de viabilidad para irlo revisando.
- **Cambio:** solo documentación. Nuevo [PLAN-DESARROLLO.md](PLAN-DESARROLLO.md) con viabilidad, ejemplos y pendientes por fase, y respuestas a las preguntas abiertas.
- **Comprobado:** se revisó el código. No hay integración Shopify, módulo de finanzas, multiagente, UTM, píxel/API de Conversiones ni `store_id`/`currency`. Dropi está atado a sus propias clases. No se consultó a ninguna plataforma externa.
- **Siguiente paso:** decidir por qué fase se arranca y si se agregan `store_id`/`currency` antes.

### 2026-11-03 · Página de inicio pública, etapa 1
- **Pedido del usuario:** maquetar el home siguiendo [PROMPT-HOME.md](PROMPT-HOME.md).
- **Cambio:**
  - Nueva entrada de Vite `home.html`, servida en `/` del dominio principal. Antes `/` llevaba al panel.
  - Modo claro y oscuro, y precarga de marca corta (una vez por sesión).
  - Pájaro 3D, triángulos de papel, puntero propio, demo de WhatsApp, calculadora «Ejemplo», pasos, «En camino» y preguntas.
  - `OrigamiScene` acepta `area` y `tilt` (opcionales; el panel no cambia).
  - Detalle en [HOME.md](HOME.md).
- **Comprobado (local, base de pruebas):**
  - 14 comprobaciones de Playwright del home, con capturas a 1440 y 390 px en claro y oscuro, sin errores de consola.
  - Suites del panel: `npm test` 107, `preload` 25, `store-router` 20, `admin` 39 y `errors-session` 15.
- **Limitaciones:**
  - No se midió con Lighthouse.
  - Las fuentes TTF pesan.
  - Los logos dicen «TINVANA».
  - El pájaro 3D no aletea.
  - No se usó el código de 21st (`21st get`): se tomaron solo ideas de sus componentes.
  - Sin desplegar.
- **Siguiente paso:** aprobación visual; etapa 2 con SEO configurable desde el superadmin.

### 2026-11-04 · Logo con la B
- **Pedido del usuario:** cambiar en el sitio el logo por el nuevo «TINBANA» de `Iconos y logos/`. El pájaro no cambia.
- **Cambio:** se reemplazó el contenido de `backend/public/brand/tinvana-dark.svg` (letras negras), `tinvana-light.svg` (derivado, letras crema), `tinvana-original.svg` (letras grises) y `tinvana-mail.png` (680×160, letras crema, sobre transparente). Los nombres de archivo no cambiaron porque páginas guardadas, correos y el panel apuntan a ellos.
- **Comprobado (local):** el logo nuevo se ve en el home (claro, oscuro y celular), en el login y en la página de privacidad; el PNG del correo se revisó sobre fondo oscuro.
- **Limitación:** no se envió ningún correo real. `logo-white.png` no se tocó: es una imagen antigua de un loto verde, sin el nombre de la marca.

### 2026-11-07 · Productos propios, sin Dropi
- **Pedido del usuario:** crear un producto desde cero en Mis productos, con su landing, y manejar todo desde Tinbana (opción 1: la tienda lo despacha).
- **Cambio:**
  - Botón «Crear producto» y formulario con fotos, precio, costo, variantes y stock opcional.
  - La landing empieza con esos datos.
  - Los pedidos no se envían a Dropi. Al confirmar, el stock baja, y vuelve si el pedido se cancela o se devuelve.
  - Panel «Envío» del pedido para marcar preparación, despacho (transportadora y guía), en camino, novedad, entregado o devuelto. Envía los mismos avisos al cliente.
  - Nueva sección en Pendientes.
  - Migraciones PostgreSQL 038 y MySQL 059 y 060. Guía: [OWN-PRODUCTS.md](OWN-PRODUCTS.md).
  - Las direcciones `/panel/productos/nuevo` y `/panel/productos/:id/editar` se añadieron a las rutas del panel en `index.php`.
- **Comprobado (local, MariaDB `zenzales_test`):**
  - `tests/own-products.mjs`: 29 comprobaciones.
  - Siguen pasando `npm test` 107, `orders` 37, `order-editing` 52, `landing-stock` 24, `landing-variants` 40, `dropi-orders` 36, `dropi-tracking` 28, `dropi-shipping` 20, `media-delete` 28, `whatsapp-confirm` 92, `product-list`, `order-lookup` 18 y `store-router` 20.
  - Capturas del formulario, la lista y el pedido en escritorio y celular.
- **Limitaciones:**
  - `builder-http` falla igual sin estos cambios (falla antigua).
  - No se probó un aviso real por correo o WhatsApp.
  - Sin desplegar: las migraciones 059 y 060 deben correr en el hosting antes de usar la función.
- **Siguiente paso:** revisión visual del usuario y despliegue.

### 2026-11-09 · Menú «Integraciones»
- **Pedido del usuario:** juntar en un solo menú todas las integraciones (IA, Dropi, etc.) sin cambiar el diseño.
- **Cambio (solo panel):**
  - La barra lateral tiene «Integraciones» desplegable con Dropi, IA y GHL. Las rutas y los permisos no cambian.
  - Se despliega solo al estar en una de esas páginas. Con la barra contraída se ven los íconos sueltos.
  - La ruta de navegación dice «Integraciones · …».
  - Las pruebas `admin.mjs` y `ai-connections-ui.mjs` se ajustaron a los nombres nuevos del menú. Guía: [MODERN-UI.md](MODERN-UI.md).
- **Comprobado (local):**
  - En el navegador: cerrado, abierto, opción activa, carga directa, barra contraída y celular, sin errores de JavaScript.
  - Suites que pasan: `admin` 39, `dropi-integrations-ui` 10, `store-router` 20 y `npm test` 107.
- **Limitación:** `ai-connections-ui` falla al esperar un elemento, igual que sin este cambio (falla antigua). Sin desplegar.
- **Siguiente paso:** decidir si «Conexión de WhatsApp» (hoy dentro de Ventas WhatsApp) también debe aparecer en este menú.

### 2026-11-09 · Ver la contraseña en el inicio de sesión
- **Pedido del usuario:** poner el ojito en la contraseña del login para ver lo que se escribió.
- **Cambio (solo panel):**
  - Nuevo componente `src/PasswordInput.tsx` (estilos en `src/password-input.css`), con un botón de ojo dentro del campo.
  - Muestra u oculta la contraseña sin borrarla. Tiene `aria-label` «Mostrar contraseña» u «Ocultar contraseña» y `aria-pressed`.
  - Se usa en el login. Restablecer contraseña y Cambiar contraseña conservan su casilla «Mostrar contraseñas».
- **Comprobado (local):**
  - En el navegador, en escritorio y celular: muestra y oculta, conserva lo escrito, y Enter sigue iniciando sesión. Sin errores de JavaScript.
  - Suites que pasan: `admin` 39 y `dropi-integrations-ui` 10, que inician sesión por la pantalla.
- **Siguiente paso:** sin desplegar.

### 2026-11-09 · «Integraciones» al inicio y resaltado
- **Pedido del usuario:** subir «Integraciones» en el menú y que, al desplegarse, tenga un fondo que lo resalte sin hacer ruido.
- **Cambio (solo panel):** «Integraciones» es ahora la primera opción. Abierto, se ve como un panel más oscuro con un borde sutil y el ícono naranja. Guía: [MODERN-UI.md](MODERN-UI.md).
- **Comprobado (local):** en el navegador, cerrado, abierto, opción activa, carga directa y barra contraída, sin errores de JavaScript.
- **Siguiente paso:** sin desplegar.

### 2026-11-09 · Menú ordenado por función
- **Pedido del usuario:** ordenar el menú según su función, aplicando la propuesta tal cual.
- **Cambio (solo panel):**
  - Tres bloques con título:
    - **Ventas:** Pendientes, Pedidos, Consultas recibidas y Ventas WhatsApp.
    - **Productos y tienda:** Mis productos, Explorar productos, Mis archivos y Plantilla de marca.
    - **Configuración:** Integraciones, Correos de pedidos y Notificaciones.
  - «Integraciones» pasa al bloque Configuración (antes estaba arriba) y ahora incluye la conexión de WhatsApp.
  - Correos de pedidos y Notificaciones aparecen también en la barra lateral.
  - Con la barra contraída, los títulos se ven como líneas divisorias. Guía: [MODERN-UI.md](MODERN-UI.md).
  - `tests/order-mail.mjs` ahora busca «Correos de pedidos» dentro del menú de la cuenta, porque el enlace también está en la barra.
- **Comprobado (local):**
  - En el navegador: orden de los bloques, WhatsApp activo solo dentro de Integraciones, rutas de navegación, barra contraída y celular, sin errores.
  - Suites que pasan: `admin` 39, `order-mail` 24 y `whatsapp-connection` 57.
- **Limitaciones:**
  - `brand`, `motion`, `visual` y `notifications` fallan igual sin este cambio (fallas antiguas).
  - En pantallas bajas, el bloque Configuración queda abajo y se llega con el scroll del menú.
  - No se juntó «Consultas recibidas» con «Pedidos». Sin desplegar.
- **Siguiente paso:** decidir si «Consultas recibidas» pasa a ser una pestaña de Pedidos.

### 2026-11-10 · Píxeles de Meta y etiquetas de Google por tienda
- **Pedido del usuario:** poder poner en el SEO de las landings el píxel de Meta y las etiquetas de Google. Decidió: por tienda, evento Purchase al recibir el pedido y la API de Conversiones para después.
- **Cambio:**
  - En el editor, «SEO de la página» pasa a llamarse «SEO y píxeles» y agrega los campos de la tienda: píxel de Meta, GA4, Google Ads con etiqueta de conversión, GTM y verificaciones de dominio de Meta y Google.
  - Se guardan con «Guardar píxeles», aparte del borrador, y se aplican a todas las landings publicadas.
  - La landing carga los scripts oficiales y envía PageView/ViewContent, InitiateCheckout y Purchase (con `eventID`), además de `view_item`, `begin_checkout`, `purchase` y la conversión de Ads.
  - La CSP solo abre los dominios de Meta o Google cuando hay IDs. Sigue sin permitir código pegado ni scripts en línea.
  - `/p/<slug>/lead` devuelve el valor de la mercancía para Purchase.
  - Migraciones PostgreSQL 039 y MySQL 061 (`store_tracking`). Guía: [STORE-TRACKING.md](STORE-TRACKING.md).
- **Comprobado (local):**
  - `store-tracking` 16 (nueva).
  - También pasan `own-products` 29, `builder`, `lead-success` 12, `store-router` 20, `orders` 37 y `dropi-shipping` 20.
  - En el navegador, con las peticiones a Meta y Google interceptadas: los campos se guardan y normalizan, el ID inválido muestra su mensaje y salen los eventos de carga, apertura del formulario y compra (valor 50000 COP, conversión de Ads). Sin errores de CSP.
- **Limitaciones:**
  - No se probó con un píxel real.
  - Las etiquetas «HTML personalizado» de GTM no se ejecutan.
  - No hay banner de cookies.
  - `gallery` y `header` fallan igual sin este cambio.
- **Siguiente paso:** ejecutar la migración 061 en el hosting, probar con Pixel Helper y Tag Assistant, y después la API de Conversiones.

### 2026-11-11 · Visita guiada del panel
- **Pedido del usuario:** una visita guiada que explique lo más importante a los usuarios nuevos, sin cambiar el diseño. Los pasos quedaron a criterio de Claude.
- **Cambio (solo panel):**
  - Componente propio, sin librería (`src/ProductTour.tsx`), con 7 pasos: Integraciones, Explorar productos, Mis productos, Pendientes, Pedidos, Ventas WhatsApp y el botón de ayuda.
  - Se ve como un recuadro resaltado sobre el fondo oscurecido, con tarjeta del mismo estilo del panel, progreso «Paso X de N», Siguiente, Anterior y Omitir tour.
  - Arranca sola una sola vez por cuenta: el servidor lo recuerda (`users.tour_seen_at`, migraciones PostgreSQL 040 y MySQL 062), así que no vuelve a salir en otro navegador ni equipo. El botón «?» del encabezado la repite.
  - Guía: [MODERN-UI.md](MODERN-UI.md).
- **Comprobado (local):**
  - En el navegador:
    - Arranca sola la primera vez y no se repite al recargar.
    - Siguiente, Anterior, flechas, Omitir, Escape y Terminar funcionan, y el foco queda en la tarjeta.
    - Se ve bien con barra contraída, en modo oscuro y en celular; en celular abre y cierra el menú.
    - En navegador automatizado no arranca sola.
  - Se corrigió que el paso de Explorar productos resaltaba el logo, que enlaza a la misma página.
  - Suites que pasan: `admin` 39, `order-mail` 24, `whatsapp-connection` 57, `builder`, `store-tracking` 16 y `own-products` 29.
  - Por pedido del usuario, se recuerda por cuenta y no por navegador. Comprobado en el navegador: la cuenta la ve sola una vez; en un segundo navegador no aparece, ni en otras páginas, pero «?» la abre. Otra cuenta la ve su primera vez.
- **Limitaciones:** los avisos que lleguen durante la guía se muestran al cerrarla.
- **Siguiente paso:** ejecutar la migración 062 en el hosting **antes** de subir el código, porque la sesión lee la columna nueva. Sin desplegar.

### 2026-11-17 · Wompi, fase 0 (verificación)
- **Pedido del usuario:** retomar Wompi. Aprobó el plan de cinco fases (0 verificación, 1 conexión, 2 landing, 3 WhatsApp, 4 Dropi y avisos) y pidió empezar por la fase 0. Guía: [WOMPI.md](WOMPI.md).
- **Cambio:**
  - `backend/src/Wompi.php`: firma de integridad, validación de eventos, ambiente de las llaves, Web Checkout y peticiones.
  - `backend/src/WompiProbe.php` y el comando `wompi:probe selftest|sandbox|transaction <id>`, que solo acepta llaves de prueba.
- **Comprobado:**
  - `wompi:probe selftest`: 8 de 8 sin red. La firma de integridad da el hash del ejemplo oficial; los eventos alterados o con otro secreto se rechazan.
  - Sin llaves, el modo sandbox avisa y no llama a Wompi.
  - Se encontró un error en la documentación de Wompi: el hash del ejemplo de eventos no corresponde a su cadena.
- **Pendiente de la fase 0:**
  - Llaves de prueba de Wompi, cargadas por el usuario en la configuración local, para `sandbox` y un pago de prueba.
  - Ejecutar `dropi:shipping-probe` en el hosting (pago anticipado frente a contra entrega).
  - Confirmar con Dropi la aceptación de `SIN RECAUDO`, sin crear pedidos reales.
- **Avance del mismo día:**
  - `wompi:probe sandbox` funcionó con las llaves de prueba del usuario: comercio, link de pago (HTTP 201) y Web Checkout firmado.
  - `dropi:shipping-probe` en el hosting: el pago anticipado cotiza y es más barato en todas las transportadoras (la más barata, VELOCES, $14.450 frente a $16.450 contra entrega; INTERRAPIDISIMO solo cotiza sin recaudo por el mínimo de $45.000). Detalle en [WOMPI.md](WOMPI.md).
  - Pagos de prueba en el sandbox, leídos con `wompi:probe transaction`: aprobado (`APPROVED`) y rechazado (`DECLINED`), con monto y referencia iguales a los firmados.
  - Falta la confirmación de Dropi sobre crear pedidos `SIN RECAUDO` y el evento firmado real (requiere la URL pública de la fase 1).
- **Siguiente paso:** con esos resultados, decidir y empezar la fase 1.

### 2026-11-17 · Wompi, fase 1 (conexión)
- **Pedido del usuario:** subir la fase 0 y arrancar la fase 1.
- **Cambio:**
  - «Integraciones → Wompi» (`/panel/wompi`, permiso de plan `payments`): 4 llaves de la tienda, con la privada y los dos secretos cifrados.
  - Prueba de conexión de solo lectura (comercio y llave privada), URL de eventos propia de cada tienda con checksum y registro de avisos.
  - Pago de prueba de $10.000 en el sandbox, paso a paso y desconexión.
  - Migraciones PostgreSQL 041 y MySQL 063 y 064. Guía: [WOMPI.md](WOMPI.md).
- **Comprobado (local):**
  - `wompi-connection`: 29 comprobaciones con Wompi simulado. Incluyen CSRF, formatos, mezcla de ambientes, que los secretos no vuelven, aislamiento entre tiendas, avisos válidos, inválidos, duplicados y del otro ambiente, pago de prueba firmado, permiso del plan y desconexión.
  - También pasan `admin` 39, `whatsapp-connection` 57, `order-mail` 24, `own-products` 29 y `store-tracking` 16.
  - En el navegador, con las llaves de pruebas reales del usuario contra el sandbox: «Conectado», comercio «Tinbana», 11 medios de pago, ningún secreto en la página, y el pago de prueba abre el checkout de Wompi. Se vio en escritorio, celular y modo oscuro.
- **Hallazgo:** Wompi responde 403 a todo el checkout si la dirección de regreso es local (`http://127.0.0.1`). Ahora solo se envía si `APP_URL` es `https` pública.
- **Limitaciones:**
  - El aviso firmado real de Wompi solo puede llegar al hosting, que tiene URL pública.
  - Una de cinco corridas en el navegador mostró «Con error» de forma pasajera (Wompi sin respuesta); las siguientes, bien.
- **Siguiente paso:**
  - Desplegar con las migraciones 059 a 064.
  - En el hosting, conectar las llaves de pruebas, pegar la URL de eventos en Wompi y hacer el pago de prueba.
  - Después, la fase 2 (pago en la landing).

### 2026-11-17 · Wompi, fase 1 comprobada en el hosting
- **Reportado por el usuario:** desplegó el commit `9ec5527` y conectó las llaves de pruebas en «Integraciones → Wompi». Pegó la URL de eventos en Wompi e hizo el pago de prueba: el aviso apareció en «Últimos avisos» y todo quedó en verde.
- **Qué confirma:**
  - Migraciones 059 a 064 aplicadas en el hosting.
  - Checksum de eventos válido con un evento real.
  - Firma de integridad válida.
  - La URL pública de eventos funciona.
- **Siguiente paso:** fase 2, pago en la landing.

### 2026-11-17 · Wompi, fase 2 (pago en la landing)
- **Pedido del usuario:** arrancar la fase 2 con sus decisiones: la tienda elige por landing, se cobra producto + envío con pago anticipado, descuento configurable y, si no paga, queda pendiente con link de reintento y se cancela a las 48 horas.
- **Cambio:**
  - Sección «Pago» en el editor; opción de pago y totales en el formulario; pedido «pendiente de pago» con checkout firmado y reintentos.
  - El pedido pasa a «pagado» solo con el aviso firmado y monto exacto. La página de regreso consulta el estado y envía el Purchase al pagarse.
  - Vencimiento a las 48 horas con consulta previa a Wompi (en el cron `mail:work`).
  - Tarjeta de pago en el pedido y sección en Pendientes.
  - Migraciones PostgreSQL 042 y MySQL 065 y 066. Guía: [WOMPI.md](WOMPI.md).
- **Comprobado (local):**
  - `wompi-payments` 33 (nueva) y `wompi-connection` 29.
  - También pasan `orders` 37, `order-editing` 52, `order-lookup` 18, `order-mail` 24, `own-products` 29, `dropi-orders` 36, `dropi-shipping` 20, `dropi-confirmed` 8, `builder`, `lead-success` 12, `whatsapp-confirm` 92, `admin` 39 y `store-tracking` 16.
  - En el navegador, con las llaves de sandbox: totales con 10 % de descuento ($22.500), paso a checkout.wompi.co, regreso «¡Pago recibido!» y «El pago no se aprobó» con «Intentar de nuevo». Se vio en escritorio y celular.
- **Limitaciones:**
  - `builder-http` sigue fallando igual que antes («duplicate prevention retained»).
  - No se probó un pago real de punta a punta en el hosting.
  - Hasta la fase 4, un pedido pagado en línea no se puede enviar a Dropi desde Tinbana (saldría CON RECAUDO): se crea a mano en Dropi como SIN RECAUDO.
- **Siguiente paso:**
  - Desplegar (migraciones 065 y 066).
  - En el hosting, activar «Contraentrega o en línea» en una landing y hacer un pago de prueba con la tarjeta 4242.
  - Después, la fase 3 (link por WhatsApp).

### 2026-11-17 · Wompi, fase 2 comprobada en el hosting
- **Reportado por el usuario:** con el commit `9e4b7bb` desplegado, hizo la compra de prueba en el sandbox siguiendo la guía, y todo funcionó.
- **Siguiente paso:** fase 3, link de pago por WhatsApp.

### 2026-11-17 · Wompi, fase 3 (link de pago por WhatsApp)
- **Pedido del usuario:** arrancar la fase 3.
- **Cambio:**
  - Botón «Enviar link por WhatsApp» en el pedido: dentro de la ventana de 24 horas lo envía Tinbana; si no, ofrece «Abrir en mi WhatsApp» (wa.me).
  - En el chat, «mi pedido» muestra el link cuando el pedido espera el pago, y el asistente tiene la acción `payment_link` (el link lo escribe el servidor).
  - Recordatorio «Pago en línea pendiente» a las 24 horas, dentro de la ventana.
  - Los pedidos en línea sin pagar ya no se pueden confirmar por WhatsApp. Era un hueco de la fase 2: la confirmación por chat no pasaba por la protección.
  - Migraciones PostgreSQL 043 y MySQL 067 y 068. Guía: [WOMPI.md](WOMPI.md).
- **Comprobado (local):**
  - `wompi-whatsapp` 11 (nueva).
  - También pasan `whatsapp-agent` 101, `whatsapp-confirm` 92, `whatsapp-inbox` 43, `whatsapp-notify` 27, `whatsapp-templates` 32, `whatsapp-ads` 30, `wompi-payments` 33, `wompi-connection` 29, `orders` 37 y `order-mail` 24.
  - En el navegador: tarjeta del pedido con el botón y la alternativa wa.me.
- **Limitaciones:** fuera de la ventana de 24 horas no hay envío automático, porque las plantillas no tienen botones con link.
- **Siguiente paso:**
  - Desplegar (migraciones 067 y 068) y probar en el hosting con un chat real.
  - Después, la fase 4 (requiere que Dropi confirme SIN RECAUDO).

### 2026-11-17 · Wompi, fase 3 comprobada en el hosting
- **Reportado por el usuario:** con el commit `62dd8d6` desplegado, la fase 3 funcionó en el hosting.
- **Siguiente paso:** fase 4, cuando soporte de Dropi confirme que la cuenta acepta crear pedidos SIN RECAUDO por la API.

### 2026-11-17 · Dropi: la cuenta tiene pedidos SIN RECAUDO
- **Cambio:** `dropi:order-probe rates [email]`, de solo lectura, cuenta los `rate_type` de los últimos pedidos de la cuenta (commit `6a21015`).
- **Resultado (ejecutado por el usuario en el hosting):** 7 pedidos, 6 `CON RECAUDO` y 1 `SIN RECAUDO` (orden 93524042, entregada, total 50000, envío 10774). El valor exacto es `SIN RECAUDO`. Detalle en [WOMPI.md](WOMPI.md).
- **Detalle de la orden 93524042 (mismo día):**
  - `payment_method_id` 1, `total_order` 50000 y la creó la integración «CHATEA PRO» por API.
  - Dropi cobró de la billetera de la tienda el costo del proveedor más el flete (28274).
- **Siguiente paso:** fase 4, con aviso de saldo en la billetera de Dropi.

### 2026-11-17 · Wompi, fase 4 (Dropi SIN RECAUDO y avisos)
- **Pedido del usuario:** las dos opciones; por defecto, la tienda envía cada pedido pagado a Dropi (A), y el envío automático (B) con un interruptor.
- **Cambio:**
  - Al aprobarse el pago, el pedido queda confirmado solo, con correo «Recibimos tu pago», WhatsApp «¡Pago recibido!» (dentro de la ventana) y notificación.
  - Los pedidos pagados se envían a Dropi como SIN RECAUDO con el total pagado y el aviso de lo que descontará la billetera.
  - Interruptor «Enviar a Dropi automáticamente los pedidos pagados», apagado por defecto.
  - Los pedidos pagados ya no se cotizan ni se devuelven a revisión.
  - Al revisarlo en el navegador se corrigieron un pedido pagado sin envío que no se podía enviar y los textos de contraentrega en pedidos pagados.
  - Migraciones PostgreSQL 044 y MySQL 069. Guía: [WOMPI.md](WOMPI.md).
- **Comprobado (local):**
  - `wompi-payments` 39.
  - También pasan `wompi-whatsapp` 11, `wompi-connection` 29, `orders` 37, `order-editing` 52, `dropi-orders` 36, `dropi-confirmed` 8, `dropi-tracking` 28, `own-products` 29, `order-mail` 24, `whatsapp-confirm` 92, `whatsapp-notify` 27 y `whatsapp-agent` 101.
  - En el navegador: pedido pagado listo para Dropi SIN RECAUDO, con el aviso de la billetera, y el interruptor apagado.
- **Limitaciones:** el estimado de la billetera es aproximado (precio del proveedor del catálogo + el envío cobrado).
- **Siguiente paso:** desplegar (migración 069) y crear el primer pedido real SIN RECAUDO con un pedido de la tienda; si algo no cuadra, cancelarlo en Dropi antes de la guía.

### 2026-11-17 · Wompi: confianza en la landing y comprobante animado
- **Pedido del usuario:** mostrar Wompi y los iconos de tarjetas y bancos en el pago, y una pantalla de resultado más visual, con un check animado y un comprobante descargable.
- **Cambio:**
  - «Pago seguro con Wompi» con insignias de los medios que la cuenta acepta.
  - Check que se dibuja solo, X de rechazo animada e indicador de espera.
  - Comprobante con los datos del pedido y descarga en PNG. Guía: [WOMPI.md](WOMPI.md).
- **Comprobado (local):**
  - `wompi-payments` 41; también pasan `wompi-whatsapp` 11, `wompi-connection` 29 y `lead-success` 12.
  - En el navegador, con las llaves de sandbox: insignias, aprobado con comprobante, PNG descargado y rechazado.
- **Siguiente paso:** sin desplegar.

### 2026-11-18 · «Explorar productos»: Dropi rechazó el token (401)
- **Reportado por el usuario:** «Explorar productos» mostraba «Dropi devolvió HTTP 401: Access denied».
- **Revisión:** el código del catálogo (`Dropi.php`) y el descifrado (`Crypto.php`) no cambiaron desde antes del 2026-11-08. El 401 es la respuesta de Dropi a un token que ya no acepta, no un error de Tinbana.
- **Resolución (usuario):** generó un token nuevo en Dropi y lo reemplazó en «Integraciones → Dropi». Volvió a funcionar.
- **Herramienta preparada:** `dropi:order-probe tokens [email]`, de solo lectura. Prueba cada integración contra el catálogo (con la misma función de «Explorar productos») y contra pedidos, sin mostrar el token. Sin subir.

### 2026-11-18 · Fase A: ofertas por cantidad en la landing
- **Pedido del usuario** (de su equipo): ofertas por cantidad en landings y formularios para subir el ticket. Decidió: tarjetas de paquete, el descuento de Wompi se suma y la oferta manda sobre las variantes.
- **Cambio:**
  - En el editor, «Precio» muestra las ofertas del producto como paquetes, con «Más elegido» opcional.
  - La landing y el formulario tienen tarjetas de paquete conectadas a la cantidad y al total.
  - El servidor aplica el precio del tramo al pedido (`offer_snapshot`), con flete, Wompi y píxel coherentes.
  - Se corrigió un desborde que ya existía en el selector de cantidad del formulario en celular.
  - Guía: [PRODUCT-OFFERS.md](PRODUCT-OFFERS.md).
- **Comprobado (local):**
  - `quantity-offers` 11 (nueva).
  - También pasan `wompi-payments` 41, `orders` 37, `order-editing` 52, `builder`, `lead-success` 12, `dropi-shipping` 20, `own-products` 29, `whatsapp-confirm` 92, `whatsapp-agent` 101 y `store-tracking` 16.
  - En el navegador (escritorio y celular): tocar «2 unidades» deja $100.000 c/u, el + pasa a «3 unidades» a $90.000, el formulario suma $270.000, y el editor muestra los tramos y el destacado.
- **Siguiente paso:** desplegar (sin migraciones) y probar con una oferta real. Después, la Fase B («Arma tu kit»).

### 2026-11-18 · Fase B: bloque «Arma tu kit»
- **Pedido del usuario** (de su equipo): que el cliente arme su kit eligiendo el tamaño (por ejemplo, de 3 o de 6) y las piezas. Decidió: precio fijo por tamaño, piezas repetibles con máximo opcional, un kit por pedido y sin stock por pieza.
- **Cambio:**
  - Sección nueva del editor con tamaños y piezas.
  - En la landing, selector de tamaño, piezas con − / +, progreso y bloqueo de «Pedir» hasta completar el kit.
  - El servidor valida la elección y fija el precio. La composición aparece en el pedido, los correos, el seguimiento, WhatsApp y las notas de Dropi.
  - Guía: [PRODUCT-OFFERS.md](PRODUCT-OFFERS.md).
- **Comprobado (local):**
  - `kit-builder` 17 (nueva).
  - También pasan `quantity-offers` 11, `wompi-payments` 41, `builder` (cuenta ahora 21 tipos), `lead-success` 12, `orders` 37, `order-lookup` 18, `order-mail` 24, `dropi-orders` 36, `whatsapp-confirm` 92, `own-products` 29 y `order-editing` 52.
  - En el navegador (escritorio y celular): «Pedir» bloqueado hasta completar, máximo por pieza, agotadas, total de $70.000 en el formulario y editor de tamaños.
- **Limitaciones:** `builder-http` sigue con su falla antigua («duplicate prevention retained»).
- **Siguiente paso:** desplegar (sin migraciones) y probar con la landing real del kit. Después, la Fase C (chat de IA en el editor).

### 2026-11-19 · Plan de desarrollo actualizado y PDF para dirección
- **Pedido del usuario:** un PDF actualizado del plan para que la dirección vea qué es viable y qué implica un cambio grande.
- **Cambio:** solo documentación. [PLAN-DESARROLLO.md](PLAN-DESARROLLO.md) suma «Hecho desde la evaluación», estados actualizados de las fases 2, 4 y 7 y las decisiones del 17 y 18 de noviembre. Nuevo PDF `output/pdf/Tinbana-Plan-Viabilidad-2026-11-19.pdf` (portada, semáforo por fase con tamaño del cambio, cambios grandes explicados, orden recomendado y 5 decisiones para la dirección).
- **Comprobado:** PDF generado con Chromium y revisado visualmente. No se consultó a terceros; lo externo sigue sin confirmar.
- **Siguiente paso:** respuestas de la dirección a las 5 decisiones, sobre todo si habrá multi-tienda o multi-país antes del módulo de finanzas.

### 2026-11-25 · Cupones de descuento
- **Pedido del usuario:** una opción aparte para que el vendedor cree cupones, para toda la tienda o para productos específicos. Decidió:
  - porcentaje o valor fijo;
  - campo en el formulario y enlace `?cupon=`;
  - se suma a paquetes, kits y descuento en línea;
  - límites de fechas, usos máximos, compra mínima y un uso por cliente.
- **Cambio:**
  - Nuevo apartado **Ventas → Cupones** (`/panel/cupones`) para crear, editar, pausar, eliminar y copiar el enlace.
  - Campo «¿Tienes un cupón de descuento?» en el formulario de la landing.
  - El servidor aplica el cupón al precio unitario del pedido y registra el uso en la misma transacción, con bloqueo.
  - Un pedido cancelado libera su uso.
  - Migraciones: PG 045; MySQL 070 y 071.
  - Guía: [COUPONS.md](COUPONS.md).
- **Comprobado (local, MariaDB aislada):**
  - `coupons` 34 (nueva).
  - También pasan `quantity-offers` 11, `kit-builder` 17, `wompi-payments` 41, `wompi-whatsapp` 11, `orders` 37, `own-products` 29, `store-tracking` 16, `landing-variants` 40, `dropi-shipping` 20 y `lead-success` 12.
  - En el navegador:
    - el enlace `?cupon=navidad10` deja el cupón aplicado: $25.000 baja a $22.500;
    - un código inválido muestra su error;
    - la página del panel se ve bien en escritorio y en celular, sin desborde horizontal.
- **Datos reales:** ninguno. Migraciones aplicadas solo en la base local de pruebas.
- **Siguiente paso:** subir. En el hosting, el cron `migrate:auto` aplica 070 y 071. Después, probar con un cupón real.
- **Actualización 2026-11-30:** subido en el commit `8819216`. Falta probarlo en el hosting.

### 2026-12-01 · Logo de la tienda en «Plantilla de marca» y deshacer/rehacer en el editor
- **Pedido del usuario:**
  - En la configuración de diseño y colores de marca, poder subir el logo de la tienda. Así sale en el menú de las landings y toma el color de marca por defecto, sin configurarlo landing por landing.
  - En el editor de landings, poder deshacer con Ctrl+Z y tener botones para deshacer y rehacer.
- **Cambio:**
  - **Plantilla de marca**, tarjeta nueva «Logo y encabezado»:
    - logo: se sube o se elige de «Mis archivos»;
    - nombre de la tienda: es el texto alternativo del logo;
    - fondo del encabezado: debe ser oscuro, con contraste 4.5:1 para el menú blanco.
    - Se guarda en `template_settings.settings.brand` (`backend/src/StoreBrand.php`). No hay migración.
  - Una landing con el logo vacío muestra el logo de la tienda al renderizar. Por eso, si se cambia el logo en la plantilla, cambia en todas las landings que no tienen logo propio.
  - Las landings nuevas toman el color del encabezado y el nombre de la tienda. Los colores y el estilo se siguen copiando como antes.
  - El logo de la tienda es público mientras la tienda tenga una landing publicada. No se puede borrar de «Mis archivos» mientras esté en uso.
  - Botón «Aplicar a mis landings» (`POST /api/template-settings/apply`, 10 cada 10 min):
    - lleva el color principal, el color de fondo, el fondo del encabezado y el logo de la tienda a todas las landings, tanto al borrador como a la versión publicada;
    - pide confirmación antes de aplicar;
    - no toca textos, secciones ni estilos.
  - En el editor de cada landing, el encabezado muestra el logo de la tienda cuando la landing no tiene uno propio. Hay un botón «Usar el logo de la tienda».
  - **Editor de landings**, botones Deshacer y Rehacer en la barra superior:
    - atajos: Ctrl+Z, y Ctrl+Y o Ctrl+Shift+Z; en Mac funciona con Cmd;
    - historial de hasta 100 pasos;
    - los cambios con menos de 0,7 s de diferencia, como al escribir, cuentan como un solo paso;
    - dentro del editor de texto enriquecido se respeta el deshacer propio del navegador;
    - el historial se reinicia al abrir otra landing.
  - Corrección de paso: la barra «Todo guardado» de la plantilla quedaba corrida a la derecha en celular.
- **Comprobado (local, MariaDB aislada):**
  - `store-brand` 19 (nueva): validaciones, aislamiento entre tiendas, logo en la landing publicada, aplicar a landings, logo propio respetado, landing nueva, protección contra borrado y vuelta al logo de Tinbana.
  - También pasan `coupons` 34 y `media-delete` 28.
  - `builder-http` falla en «duplicate prevention retained». Falla igual sin estos cambios, así que es un fallo previo. `header` necesita el servidor de demostración (`.tools/demo-runtime.json`), que no estaba corriendo.
  - En el navegador (Edge headless):
    - subir el logo;
    - guardar;
    - en el editor, cambiar el título, deshacer con Ctrl+Z y rehacer con el botón;
    - el encabezado muestra el logo de la tienda;
    - en celular (390 px), el panel y el editor no se desbordan.
- **Incidente durante la prueba:** se levantó el servidor PHP de pruebas sin cargar `.tools/test-env.json`, así que apuntó a la base de `backend/.env` (Supabase).
  - Se hicieron unos 4 intentos de inicio de sesión fallidos con el correo de la cuenta de prueba.
  - Esos intentos solo pudieron escribir contadores de límite de intentos (`Auth::limit`), que vencen en 15 minutos.
  - No se creó ni modificó ningún dato de tiendas, landings ni pedidos.
  - Desde entonces el servidor se levanta siempre con el entorno de pruebas cargado.
- **Datos reales:** ninguno, salvo esos contadores de intentos.
- **Siguiente paso:** subir y probar en el hosting: subir el logo, revisar una landing publicada y usar deshacer en el editor.
- **Actualización:** subido en el commit `ba478ce`.

### 2026-12-01 · El color del encabezado sigue al color principal
- **Pedido del usuario:**
  - Que el encabezado tome siempre el color configurado por defecto, es decir, el color principal.
  - Que su selector esté dentro de la sección «Colores», para tener todo centralizado.
- **Cambio:**
  - **Plantilla de marca → Colores:** casilla «Encabezado del color principal», marcada por defecto. Al desmarcarla aparece un selector para elegir otro color. El selector ya no está en la tarjeta «Logo y encabezado».
  - **Color por defecto:** `brand.headerColor` vacío equivale al color principal.
  - **Color de cada landing:** si `header.backgroundColor` está vacío, sigue a la tienda. Al renderizar se usa, en este orden:
    1. el color propio de la landing;
    2. el color de encabezado de la tienda;
    3. el color principal de la landing.
  - **Colores anteriores:** los valores por defecto antiguos (`#06444a` y `#1e1e1e`) se toman como «sigue a la tienda». Las landings existentes pasan solas al color principal, sin usar «Aplicar a mis landings».
  - **Colores claros:** se quitó la regla de «solo colores oscuros». Si el color es claro (contraste con blanco menor que 4.5:1), el encabezado lleva la clase `is-light` y el menú pasa a texto oscuro (`backend/public/landing-header.css`).
  - **Editor de cada landing:** casilla «Usar el color de la tienda en el encabezado», marcada por defecto. Al desmarcarla, se elige un color solo para esa landing.
  - «Aplicar a mis landings» deja el encabezado siguiendo a la tienda.
- **Comprobado (local, MariaDB aislada):**
  - `store-brand` 23: entre las comprobaciones nuevas, el color principal por defecto, el texto oscuro con un color claro, el color propio de la landing y el valor por defecto antiguo.
  - También pasan `coupons` 34, `media-delete` 28 y `lead-success` 12.
  - `backend/tests/header.php` 15. Se actualizaron sus reglas de color y la ruta del logo por defecto, que estaba desactualizada (`logo-white.png` → `tinvana-light.svg`).
  - En el navegador: la sección «Colores» muestra la casilla y el selector. La landing publicada muestra el encabezado naranja `#ff6a00` con menú oscuro.
- **Datos reales:** ninguno.
- **Siguiente paso:** subir. Revisar en el hosting si el logo de la tienda se ve bien sobre el color principal; si no, desmarcar la casilla y elegir otro color.
- **Actualización:** subido en el commit `46c5778`.
- **Ajuste del mismo día:** el usuario pidió que la cabecera tome siempre el color por defecto de Plantilla de marca, y que solo cambie si alguien la ajusta a propósito en una landing.
  - **Cambio:** `StoreBrand::color()` usa el color de encabezado de la plantilla o, si no hay, el **color principal de la plantilla**. Ya no usa la copia del color principal que guarda cada landing. Así, cambiar la plantilla actualiza el encabezado de todas las landings que no tienen color propio.
  - **Editor:** la vista previa del encabezado usa ese mismo color.
  - **Comprobado:** `store-brand` 24, `coupons` 34 y `header.php` 15. Una prueba nueva confirma que una landing con otro color principal sigue mostrando el color de la plantilla.
  - **Limitación:** una landing que antes de este cambio ya tenía un color de encabezado propio, distinto de los valores por defecto antiguos, lo conserva. Para quitárselo hay dos caminos: marcar «Usar el color de la tienda en el encabezado» en su editor, o usar «Aplicar a mis landings».

### 2026-12-01 · Despublicar, eliminar y archivar landings; stock de Dropi al abrir la página
- **Pedido del usuario:**
  - Poder eliminar landings creadas por error.
  - Antes de eliminar, despublicar: la landing pasa a la pestaña de borradores y desde ahí se elimina por completo.
  - Que la página muestre «sin stock» o «producto no disponible» cuando Dropi ya no tiene stock.
- **Cambio:**
  - **Mis productos:**
    - Botón «Despublicar» (ojo tachado) en las landings publicadas. La landing pasa a «Borradores».
    - En «Borradores», **«Eliminar landing»** (papelera) cuando no tiene pedidos ni consultas. Se borra del todo, y sus imágenes siguen en «Mis archivos».
    - Si la landing tiene pedidos o consultas, el botón es **«Archivar»**: la landing pasa a la pestaña «Archivadas», que solo aparece cuando hay alguna, y desde ahí se puede «Restaurar».
    - Todas las acciones piden confirmación.
  - **Servidor:**
    - Rutas nuevas: `DELETE /api/landings/{id}`, `POST /api/landings/{id}/archive` y `POST /api/landings/{id}/restore` (`backend/src/LandingLifecycle.php`).
    - No se puede eliminar ni archivar una landing publicada. Una landing archivada no se puede publicar sin restaurarla antes.
    - `GET /api/products` devuelve `landing_archived_at` y `landing_leads`.
  - **Migraciones:**
    - PG `046_landing_archive.sql`.
    - MySQL `072_landing_archive.sql` (`archived_at`).
  - **Por qué no se elimina una landing con pedidos:** los pedidos y las consultas apuntan a su landing con una clave foránea. Borrarla rompería el historial, los envíos a Dropi y los pagos.
  - **Stock:**
    - La landing consulta el stock en cuanto abre, sin esperar a que alguien toque «Comprar». El servidor reutiliza la respuesta de Dropi durante 10 minutos.
    - Si no hay unidades, aparece la franja «Producto agotado» y los botones pasan a «Agotado».
    - Si Dropi ya no devuelve el producto, se guarda `unavailable` en el producto y en sus landings. La página sale directamente con «Producto no disponible», el pedido se rechaza con «Este producto ya no está disponible.» y el panel muestra la etiqueta «No disponible».
    - «Actualizar desde Dropi» también marca el producto como no disponible cuando Dropi no lo encuentra.
    - Cuando Dropi vuelve a ofrecer el producto, todo se limpia solo.
  - **Corrección de pruebas antiguas:**
    - `tests/http.mjs` todavía esperaba que se rechazara un encabezado claro, regla que se quitó en `46c5778`. Ahora comprueba que se acepta y que un color inválido se rechaza.
    - `tests/landing-stock.mjs` pasa a comprobar la verificación al abrir la página.
- **Comprobado (local, MariaDB aislada):**
  - `landing-lifecycle` 21 (nueva), `landing-stock` 31 (7 nuevas), `npm test` 108, `orders` 37, `builder-http` 35 y `store-brand` 24.
  - También pasan `coupons` 34, `own-products` 29, `landing-variants` 40, `kit-builder` 17, `quantity-offers` 11, `wompi-payments` 41, `lead-success` 12, `dropi-shipping` 20, `media-delete` 28 y `store-tracking` 16.
  - En el navegador: despublicar desde la tarjeta deja la landing en «Borradores» con la papelera disponible. En celular no hay desborde.
- **Limitación:** una landing archivada sigue contando en el límite de landings del plan.
- **Datos reales:** ninguno. La migración 072 se aplicó solo en la base local de pruebas.
- **Siguiente paso:** subir; el cron `migrate:auto` aplica la 072. Después, probar en el hosting despublicar y eliminar una landing de prueba.

### 2026-12-01 · API de Conversiones de Meta
- **Pedido del usuario:** poder agregar la API de Conversiones a las landings. Decidió:
  - contraentrega cuenta al crearse el pedido;
  - Wompi cuenta cuando el pago se aprueba.
- **Cambio:**
  - Sección nueva «API de Conversiones de Meta» en SEO y píxeles, con:
    - token cifrado, que nunca se devuelve;
    - código de eventos de prueba;
    - botón «Enviar evento de prueba»;
    - contadores y último error.
  - El servidor encola la compra con el mismo `event_id` que el píxel, así que Meta la deduplica. Los datos del cliente van cifrados con SHA-256 junto con la IP, el navegador, `_fbp` y `_fbc`.
  - El cron `mail:work` la envía con reintentos. Los datos se borran de la cola cuando Meta la acepta.
  - Migraciones: PG 047 y MySQL 073 (`meta_events`).
  - Guía: [META-CAPI.md](META-CAPI.md).
- **Comprobado (local, MariaDB aislada, Meta y Wompi simulados):**
  - `meta-capi` 29 (nueva).
  - También pasan `wompi-payments` 41, `wompi-whatsapp` 11, `orders` 37, `coupons` 34, `store-tracking` 16, `landing-stock` 31, `lead-success` 12, `quantity-offers` 11, `kit-builder` 17, `own-products` 29, `landing-lifecycle` 21 y `store-brand` 24.
  - La sección se ve bien en el editor.
- **No comprobado:** el envío a Meta real. Hace falta el token del usuario y revisar «Probar eventos» en Meta.
- **Datos reales:** ninguno.
- **Siguiente paso:** subir; el cron `migrate:auto` aplica la 073. Después, conectar el token con el código de prueba, enviar el evento de prueba y hacer un pedido contraentrega de prueba.

### 2026-12-01 · Píxeles de Meta y Google en una ventana
- **Pedido del usuario:** pasar toda la configuración de los píxeles de Meta y Google a una ventana emergente, más ordenada, con cada plataforma separada y mejor diseño.
- **Cambio (`src/StoreTracking.tsx` y `src/store-tracking.css`):**
  - En «SEO y píxeles» del editor queda solo un resumen: Meta y Google, con lo que tiene activo cada uno y un punto de estado. También está el botón «Configurar píxeles».
  - La ventana tiene dos pestañas, **Meta** y **Google**. Cada una muestra un contador y avisa si hay cambios sin guardar.
  - Cada herramienta tiene su tarjeta con ícono, para qué sirve, dónde se encuentra el ID y un estado: Activo, Incompleto, Revisa el formato o Sin configurar. Las tarjetas son:
    - en Meta: píxel, API de Conversiones y verificación de dominio;
    - en Google: Analytics 4, Ads con su etiqueta, Tag Manager y Search Console.
  - **Validación al escribir:** usa los mismos formatos que el servidor y muestra una marca verde o un aviso rojo con el formato esperado. Las etiquetas `<meta>` pegadas enteras se reducen a su código. Mientras haya un error no se puede guardar.
  - **Guardar y cerrar:** se guardan las dos pestañas a la vez. Cerrar con cambios pide confirmación.
  - La API de Conversiones conserva su propio guardado dentro de la tarjeta. Muestra sus cifras en recuadros (enviadas, en cola, esperando pago y con error).
  - No hubo cambios en el servidor.
- **Comprobado (local, MariaDB aislada, Edge headless):**
  - Un dato inválido bloquea el guardado.
  - El píxel de Meta y GA4 se guardan desde sus pestañas (`g-…` pasa a `G-…`), y el resumen los muestra.
  - En celular (390 px) la ventana no se desborda.
  - Ninguna prueba automática usaba esa pantalla.
- **Datos reales:** ninguno.
- **Siguiente paso:** subir.

### 2026-12-01 · Planes Tinbana con lo que existe hoy
- **Pedido del usuario:** crear los planes del documento «Planes Tinbana» con lo que existe hoy. Más adelante: multi tienda, multimoneda y plataformas distintas a Dropi.
- **Decisiones:**
  - Wompi, cupones y kits van desde Emprende.
  - Se agregan interruptores nuevos.
  - Los planes se crean sin predeterminado.
  - Se crean con una migración automática.
- **Cambio:**
  - Arranque (gratis), Emprende (USD 39), Escala (USD 89) y Pro (USD 199), creados por la migración PG 048 / MySQL 074 solo si el nombre no existe.
  - Interruptores nuevos: `offers`, `coupons`, `meta_capi` y `white_label`. Este último está apagado por defecto.
  - Bloqueo suave con «Disponible desde el plan …» (`access.unlock`).
  - Guía: [PLANES.md](PLANES.md).
- **Comprobado (local, MariaDB aislada):**
  - `plans` 20 (nueva).
  - También pasan `admin` 39, `coupons` 34, `quantity-offers` 11, `kit-builder` 17, `meta-capi` 29, `store-tracking` 16, `orders` 37, `wompi-payments` 41, `landing-variants` 40, `store-brand` 24, `landing-lifecycle` 21 y `landing-stock` 31.
  - `builder-http` volvió a fallar en «duplicate prevention retained», un fallo intermitente previo. `account-access` necesita su propio servidor en el puerto 8084, que no estaba corriendo.
  - En el navegador, con una cuenta en Arranque:
    - Cupones muestra «Tu plan Arranque no incluye esta función. Disponible desde el plan Emprende.»;
    - Precio muestra el bloqueo de ofertas;
    - la tarjeta «Arma tu kit» sale en gris.
- **Datos reales:** ninguno.
- **Siguiente paso:**
  1. Subir.
  2. En el superadmin, revisar los planes y asignarlos.
  3. Después, multi tienda.

### 2026-12-02 · Planes públicos, «Mi plan» y cobro con Wompi
- **Pedido del usuario:**
  - Que el público vea los planes.
  - Una página «Mi plan».
  - Cobrar los planes con la cuenta propia, configurada en el superadmin. Primero dijo Stripe y lo corrigió: es **la cuenta de Wompi de Tinbana**.
- **Decisiones:**
  - Pago mensual con aviso, sin cobro automático.
  - Precio fijo en COP por plan.
  - Wompi reemplaza a Stripe. El borrador de Stripe nunca se subió y se eliminó.
- **Cambio:**
  - Sección «Planes» en la página de inicio (datos del superadmin y comparación completa).
  - Página «Mi plan»: uso, fecha de vencimiento, renovar o cambiar de plan con Wompi Web Checkout, historial de pagos y consulta del pago al volver de Wompi.
  - Pestaña «Cobros (Wompi)» en el superadmin: las cuatro llaves, comprobadas con Wompi y con los secretos cifrados; URL de eventos y guía.
  - Los eventos firmados activan un mes de plan, o lo suman a la fecha de fin si se renueva temprano.
  - El cron avisa 5 días antes y, si el plan vence, pasa la cuenta al plan gratis sin borrar nada.
  - Los precios iniciales de los planes ahora están en COP (Emprende 159.000, Escala 359.000 y Pro 799.000), en la migración 074, que aún no se había subido.
  - Migraciones: PG 049; MySQL 075 y 076.
  - Guía: [COBROS-WOMPI.md](COBROS-WOMPI.md).
- **Comprobado (local, MariaDB aislada, Wompi simulado):**
  - `billing` 28 (nueva).
  - También pasan `plans` 20, `admin` 39, `coupons` 34, `meta-capi` 29, `orders` 37, `wompi-payments` 41, `wompi-connection` 29, `store-tracking` 16, `landing-lifecycle` 21, `store-brand` 24, `quantity-offers` 11, `kit-builder` 17 y `landing-stock` 31.
  - En el navegador: la página de inicio con precios en pesos, «Mi plan» con el aviso de vencimiento y la pestaña de Wompi.
- **No comprobado:** la cuenta real de Wompi de Tinbana.
- **Datos reales:** ninguno.
- **Siguiente paso:**
  1. Subir.
  2. Conectar las llaves de prueba y la URL de eventos, y pagar un plan con datos de prueba.
  3. Pasar a producción.

### 2026-12-14 · Multi tienda («Marca y vitrina»)
- **Pedido del usuario:** «arranquemos con multi tienda». Eligió el alcance «Marca y vitrina».
- **Cambio:**
  - Una cuenta puede tener varias tiendas, según el límite «Tiendas» del plan: Arranque 1, Emprende 1, Escala 3 y Pro 8.
  - **De cada tienda:** nombre, subdominio, plantilla de marca, píxeles y API de Conversiones, y Wompi.
  - **Pertenecen a una tienda:** las landings y sus pedidos.
  - **Siguen siendo de la cuenta:** Dropi, productos, WhatsApp, IA, cupones y avisos.
  - **Panel:**
    - selector de tienda en el menú lateral;
    - página «Mis tiendas»;
    - selector «Tienda» en el editor;
    - filtro por tienda en «Pedidos»;
    - aviso de tienda en Plantilla, Wompi y Dirección;
    - uso de tiendas en «Mi plan».
  - La tienda principal tiene el id del usuario, así que los datos existentes quedan en ella.
  - **Migraciones:** MySQL 077 a 086; PG 050.
  - **Guía:** [MULTI-TIENDA.md](MULTI-TIENDA.md).
- **Comprobado (local, MariaDB aislada, Wompi simulado):**
  - `stores` 37 (nueva).
  - Batería completa: pasan `npm test` 108, `php run` 110, `builder`, `dropi-block`, `product-list`, `delivery-ui`, `orders` 37, `store-router` 20, `store-tracking` 16, `store-brand` 24, `wompi-connection` 29, `wompi-payments` 41, `wompi-whatsapp` 11, `own-products` 29, `coupons` 34, `meta-capi` 29, `plans` 20, `billing` 28, `landing-lifecycle` 21, `quantity-offers` 11 y `kit-builder` 17.
  - Además, capturas sin ventana de «Mis tiendas», el selector, «Pedidos» y el editor.
- **Fallos que ya existían antes de este cambio** (se comprobó con el código anterior):
  - `builder-http` («duplicate prevention retained»).
  - `gallery`, `visual` y `geography` (esperas de la interfaz; geography en «Los Angeles»).
  - `header` y `brand`: dependen de `.tools/demo-runtime.json`, que apunta a un túnel que ya no existe.
- **Limitaciones:**
  - Un producto solo puede estar en una tienda, porque tiene una sola landing.
  - Las consultas recibidas, Pendientes y los eventos de Wompi del panel no se separan por tienda.
  - Las páginas legales son de Tinbana, no de cada tienda.
- **No comprobado:** el hosting.
- **Datos reales:** ninguno.
- **Siguiente paso:**
  1. Subir (cuando el usuario lo pida).
  2. Probar una segunda tienda con subdominio en el hosting.
  3. Multimoneda.
- **Subido:** `a556b40`, el 2026-12-14.

### 2026-12-16 · Consultas recibidas y Pendientes por tienda
- **Pedido del usuario:** «separa consultas y pendientes por tienda».
- **Cambio:**
  - Con más de una tienda, «Consultas recibidas» y «Pendientes» tienen el filtro «Todas las tiendas» o una sola, igual que «Pedidos». Los tres usan el mismo componente.
  - Cada consulta muestra la tienda de su landing.
  - En «Pendientes», con una tienda elegida, solo salen los pedidos de esa tienda.
  - Los chats de WhatsApp y las plantillas rechazadas son de toda la cuenta: se ven siempre, marcados «Toda la cuenta». Los mensajes de chat fallidos solo salen con «Todas las tiendas».
  - API: `?store=` en `/api/leads` y `/api/pending`, y `store` opcional en `/api/pending/review`. Una tienda ajena o inválida responde 404.
  - También se actualizó `docs/PLAN-DESARROLLO.md`: tiendas y API de Conversiones ya no figuran como pendientes.
- **Comprobado (local, MariaDB aislada):**
  - `stores` 47 (10 comprobaciones nuevas), `orders` 37 y `own-products` 29.
  - Revisión de tipos y compilación del panel.
  - `whatsapp-confirm` no se pudo correr: le falta su entorno de WhatsApp de prueba.
- **Datos reales:** ninguno.
- **Siguiente paso:** subir cuando el usuario lo pida; después, multimoneda o UTM en el pedido.
- **Subido:** `59a3e95`, el 2026-12-16.

### 2026-12-16 · Origen de las ventas (UTM)
- **Pedido del usuario:** «dale con los UTM».
- **Cambio:**
  - La landing guarda en el navegador los UTM y los clics de anuncio (`fbclid`, `gclid`, `ttclid`) durante 30 días, y los envía con el formulario.
  - El servidor los limpia (`Attribution.php`), asigna un canal y los guarda en la consulta y en el pedido.
  - «Pedidos»:
    - etiqueta «Meta · campaña» en cada pedido que vino de un anuncio;
    - filtros por origen y por campaña;
    - tarjeta «Origen de la venta» en el detalle.
  - El webhook (GHL) recibe además `utm_*`, los clics de anuncio y `ad_channel`.
  - La API de Conversiones de Meta arma `fbc` desde `fbclid` cuando falta la cookie `_fbc`.
  - **Migraciones:** MySQL 087 y 088; PG 051.
  - **Guía:** [ORIGEN-VENTAS.md](ORIGEN-VENTAS.md).
  - `PLAN-DESARROLLO.md` marca hechos los UTM en el pedido.
- **Comprobado (local, MariaDB aislada; envío de la landing simulado en el navegador):**
  - `attribution` 25 (nueva).
  - Batería completa: pasan `npm test` 108, `php run` 110, `orders` 37, `coupons` 34, `meta-capi` 29, `wompi-payments` 41, `stores` 47, `lead-success` 12 y el resto, igual que el 2026-12-14.
  - Siguen fallando las mismas suites que ya fallaban antes: `builder-http`, `gallery`, `visual`, `geography`, `header` y `brand`.
  - Capturas sin ventana de la lista de pedidos y de la tarjeta de origen.
- **No comprobado:** anuncios reales ni el hosting.
- **Datos reales:** ninguno.
- **Siguiente paso:**
  1. Subir.
  2. Agregar UTM a un anuncio real y revisar el pedido.
  3. ROAS con el gasto de Meta (fase 8.0).

### 2026-12-16 · Upsell de un clic
- **Pedido del usuario:** «dale con el upsell de un clic». Lo configura cada cliente en su landing.
- **Decisión del usuario (2026-12-16):** el upsell ofrece solo el mismo producto, porque hoy cada pedido lleva un solo producto. Ofrecer un producto distinto queda para después.
- **Cambio:**
  - Nueva sección «Upsell de un clic» en el editor, dentro de «Producto y página». Se configuran:
    - las unidades extra, de 1 a 10;
    - el precio especial;
    - el título y el texto;
    - los botones;
    - la imagen;
    - una cuenta regresiva opcional.
  - En la landing, al tocar «Enviar solicitud» aparece la oferta antes de guardar el pedido. Con «Sí», las unidades se suman al mismo pedido y al mismo envío.
  - Cálculo en el servidor (`Upsells.php`):
    - las unidades y el precio salen de la landing publicada;
    - el precio unitario pasa a ser el promedio;
    - se aplica después del paquete, el kit y el cupón, y antes del envío con Dropi y del pago en línea.
  - «Pedidos» muestra la etiqueta «Upsell» en la lista y la línea «Upsell aceptado en la landing» en el detalle.
  - Las notas para Dropi dicen qué se agregó.
  - Va dentro de la función de plan `offers` (Emprende, Escala y Pro). No se muestra con «Arma tu kit».
  - **Migraciones:** ninguna; se guarda en `content.commerce.upsell` y en `product_data.upsell`.
  - **Guía:** [UPSELL.md](UPSELL.md). También se actualizaron `PLAN-DESARROLLO.md` y `PLANES.md`.
- **Comprobado (local, MariaDB aislada, Wompi simulado):**
  - `upsell` 26 (nueva). Incluye el navegador sin ventana: aceptar, rechazar, la vista móvil y la cuenta regresiva.
  - Batería completa: pasan `npm test` 108, `php run` 110, `orders` 37, `quantity-offers` 11, `kit-builder` 17, `coupons` 34, `wompi-payments` 41, `meta-capi` 29, `plans` 20, `stores` 47, `attribution` 25, `lead-success` 12 y el resto.
  - Siguen fallando las mismas suites que ya fallaban antes: `builder-http`, `gallery`, `visual`, `geography`, `header` y `brand`.
  - Capturas sin ventana de la oferta (escritorio y móvil), del editor, de la lista de pedidos y del detalle.
- **No comprobado:** el hosting, pedidos reales y un pedido con upsell enviado a Dropi.
- **Datos reales:** ninguno.
- **Siguiente paso:**
  1. Subir.
  2. Activarlo en una landing real y hacer un pedido de prueba.
  3. Bloqueo de pedidos duplicados.

### 2026-12-29 · Control de cantidad del formulario
- **Pedido del usuario:** el campo de cantidad del formulario de la landing se veía muy alargado hacia la derecha; debía terminar justo en el «+».
- **Causa:** en el formulario, el control de cantidad tenía `flex:1 1 150px` y se estiraba para llenar la fila (~296 px en escritorio).
- **Cambio:** `src/landing-form.css`. Ahora el control mide lo de sus botones − / número / + (130 px):
  - en escritorio queda a la derecha de «¿Cuántas unidades quieres?»;
  - en móvil queda debajo de la pregunta, alineado a la izquierda.
- **Comprobado (local, MariaDB aislada):**
  - Capturas sin ventana antes y después, en escritorio y móvil.
  - Pasan `builder`, `lead-success` 12, `lead-phone-country` 6, `delivery-ui`, `quantity-offers` 11, `kit-builder` 17 y `upsell` 26.
- **No comprobado:** el hosting.
- **Siguiente paso:** subir.

### 2026-12-29 · Modo soporte del superadmin
- **Pedido del usuario:** que el superadmin pueda revisar las cuentas para darles soporte: ver los productos y hacer cambios, sin mostrar sus claves.
- **Decisiones del usuario:**
  - se puede editar desde el principio;
  - el aviso por correo al cliente queda hecho pero apagado, y se activa con un clic.
- **Cambio:**
  - En la ficha de la cuenta hay una tarjeta «Soporte». Se escribe el motivo y se toca «Entrar como soporte»; el panel pasa a la cuenta del cliente, con una barra fija y el botón «Salir del modo soporte».
  - Se bloquean (403) las conexiones y claves (Dropi, GHL, Wompi, WhatsApp, IA, token de la API de Conversiones), la contraseña, el perfil y el pago del plan.
  - Cada cambio queda en `admin_audit` con la ruta y los nombres de los campos, sin los valores.
  - La sesión de soporte dura 60 minutos. El panel de superadmin se cierra mientras dura.
  - El interruptor del correo de aviso aplica a todas las cuentas y está apagado.
  - **Código:**
    - `SupportAccess.php` (nuevo);
    - `Auth::user()` ahora devuelve la cuenta en soporte y `Auth::real()` a la persona que inició sesión;
    - los medios privados se sirven según la cuenta activa;
    - `src/SupportMode.tsx` (nuevo).
  - **Migraciones:** ninguna.
  - **Guía:** [MODO-SOPORTE.md](MODO-SOPORTE.md). También se actualizó `ADMIN.md`.
- **Comprobado (local, MariaDB aislada):**
  - `support` 35 (nueva). Incluye el navegador sin ventana.
  - `admin` 39.
  - Batería completa: pasan `npm test` 108, `php run` 110, `orders` 37, `stores` 47, `plans` 20, `billing` 28, `upsell` 26 y el resto.
  - Siguen fallando las mismas suites que ya fallaban antes: `builder-http`, `gallery`, `visual`, `geography`, `header` y `brand`.
  - En local no hay servicio de correo, así que no se envió ningún correo.
- **No comprobado:** el hosting y el correo de aviso real.
- **Pendiente legal:** que los términos digan que soporte puede entrar a la cuenta.
- **Siguiente paso:** subir y probarlo en el hosting con una cuenta de prueba.

### Plantilla para la próxima actualización

```text
AAAA-MM-DD · Nombre del cambio
- Cambio: comportamiento final y archivos/guías afectados.
- Checklist: marcar solo lo concluido; mantener dependencias pendientes.
- Comprobado: comandos, entorno y resultados reales.
- Datos reales: migraciones, despliegue o acciones externas efectuadas, si hubo.
- Límites y siguiente paso: qué falta y qué acceso/decisión lo desbloquea.
```

El historial no sustituye la actualización de los apartados de estado actual. Cuando se complete un pendiente, actualizar su casilla y su explicación además de añadir el hito.
