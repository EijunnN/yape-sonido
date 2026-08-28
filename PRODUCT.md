# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Dueños y encargados de negocios peruanos que cobran por Yape, en **cualquier rubro** — el
producto no asume bodega, restaurante ni delivery. Un mismo negocio puede tener varios
teléfonos cobrando a la vez, cada uno con su nombre ("Caja principal", "Delivery", "Local 2").

Tres momentos de uso confirmados, en orden de frecuencia:

1. **Verificación puntual, en el celular**: acaba de entrar un yape y el encargado confirma en
   segundos que llegó y por cuánto. Es el uso más repetido del día y ocurre de pie, con una mano.
2. **Consulta a lo largo del día, en el celular**: "¿cómo vamos?" — total acumulado y ritmo.
3. **Cuadre al cerrar, en PC o laptop**: sentado, con calma, revisando totales por teléfono y
   buscando pagos concretos.

## Product Purpose

Convertir las notificaciones de pago que llegan a uno o varios teléfonos en un registro
ordenado y consultable: cuánto entró, quién pagó, a qué hora y por qué teléfono. Sustituye el
cuaderno y el "déjame revisar mi celular". Éxito es que el dueño confíe en el número del panel
lo suficiente como para dejar de revisar la app de Yape.

## Positioning

Captura los cobros **sin cambiar cómo cobra el negocio**: no exige pasarela, QR nuevo, comisión
ni cuenta empresarial. El negocio sigue usando su Yape de siempre; la app solo escucha las
notificaciones que ya recibe. Ningún competidor que exija migrar de método de cobro puede
ofrecer eso.

Corolario que el diseño debe respetar: el sistema depende de teléfonos ajenos que pueden
apagarse, quedarse sin batería o sin internet. La honestidad sobre ese estado es parte del
producto, no un detalle técnico.

## Operating Context

- **Volumen esperado: más de 150 pagos al día** por negocio. Las listas son largas y el detalle
  individual compite con los totales.
- Los teléfonos capturadores están en el mostrador, en manos de repartidores o en otro local.
- El panel se abre en móvil muchas veces al día y en escritorio una vez, al cierre.
- Zona horaria de referencia: America/Lima (UTC-5, sin horario de verano). El "día" del negocio
  es el día de Lima.
- Moneda: soles peruanos (PEN), formato `S/ 1,250.50`.

## Capabilities and Constraints

Confirmado, verificado en dispositivo real:

- Se capturan **solo pagos recibidos**. Los yapes enviados no generan notificación: no existen
  para el sistema y el diseño no puede prometerlos.
- **Yape enmascara el apellido** del pagador: llega "Cristina Qui*", nunca el nombre completo.
  Dos personas con mismo nombre e inicial son indistinguibles.
- La notificación **no contiene número de teléfono ni número de operación**. Sí trae un código
  de seguridad de 3 dígitos, que no identifica la operación de forma única.
- Las transferencias interbancarias no generan notificación de Yape; la app del BCP solo tiene
  registrado un canal de marketing. Registrar salidas y transferencias exigiría otra fuente
  (correo del banco), aún no construida.
- Cada pago sabe de qué teléfono vino. Los teléfonos se nombran al vincularlos y se pueden
  renombrar y desconectar.
- Un teléfono reporta un latido cada 15 minutos; se considera caído tras 45 sin señal.
- El texto de la notificación lo define el servidor de Yape y puede cambiar sin aviso. Cuando
  eso pasa, los avisos afectados quedan marcados como no leídos y se recuperan al actualizar
  el parser: el dato crudo nunca se pierde.
- Multi-negocio desde el día 1: cada negocio ve solo lo suyo.

Stack existente: Next.js (App Router) + Drizzle + Neon Postgres; app Android en Kotlin.

## Brand Commitments

Nombre en uso: "Panel de Yapes". Yape es una marca ajena: se la nombra porque es la fuente real
de los datos, pero el producto no la imita ni se presenta como oficial suyo.

Idioma: español peruano, tuteo, sin jerga técnica. El usuario administra teléfonos y cobros,
no "dispositivos", "eventos" ni "parsers".

## Evidence on Hand

Datos reales de prueba capturados en un Samsung SM-A165M con Android 16: dos pagos de S/ 0.10
("Cristina Qui*" y "Walter Viv*"). No hay clientes, testimonios, métricas de uso ni volúmenes
reales todavía: no deben inventarse.

## Product Principles

1. **El número tiene que ser confiable o no sirve de nada.** Si un teléfono está caído, decirlo
   antes de mostrar un total que parece completo y no lo es.
2. **El celular es el escenario principal.** Escritorio es el momento de cierre, no el de diario.
3. **A 150 pagos al día, el detalle individual es ruido salvo cuando se busca uno concreto.**
   Totales y ritmo primero; el pago individual, localizable al instante.
4. **No prometer lo que la fuente no da.** Sin nombre completo, sin teléfono, sin pagos
   enviados: el diseño lo dice en lugar de simularlo.
5. **Cualquier rubro.** Nada en la interfaz debe asumir bodega, restaurante ni delivery.

## Accessibility & Inclusion

Uso a una mano en móvil y lectura rápida bajo luz variable (mostrador junto a la calle). El
estado de un teléfono nunca puede depender solo del color.
