# Mi Sonido Yape + Panel de cobros

Dos piezas que trabajan juntas:

1. **App Android** — reemplaza el sonido de aviso al recibir un Yape por uno que el usuario
   graba o sube, y **captura cada pago** que llega por notificación.
2. **Panel web** (`panel/`) — muestra al negocio quién le paga y cuánto, en tiempo real.

```
Yape (sin tocar) ──notificación──> App Android ──HTTPS──> Panel web
                                        │
                                        └──> reproduce tu audio
```

El producto y su contexto de uso están en [`PRODUCT.md`](PRODUCT.md); el sistema visual del
panel, en [`DESIGN.md`](DESIGN.md).

## Cómo captura los pagos

La app usa el servicio estándar `NotificationListenerService`. No modifica ni ataca a Yape:
observa la notificación como cualquier lector de notificaciones.

**Formato real de la notificación de Yape** (confirmado en dispositivo, Android 16):

```
canal : default_notification_channel   ("Canal YAPE!")
título: Confirmación de Pago
texto : Cristina Qui* te envió un pago por S/ 0.1. El cód. de seguridad es: 639
```

Tres consecuencias de diseño que conviene tener presentes:

- **Yape enmascara el apellido** (`Cristina Qui*`). El nombre completo del pagador no viaja
  en la notificación; no hay forma de recuperarlo desde aquí.
- **El texto lo genera el servidor de Yape**, no la app: en el APK los strings están
  cifrados y el push transaccional solo trae `deeplink`. No hay contrato estable, así que
  el parser es heurístico y **versionado** (`PaymentParser.VERSION`, hoy en `3`).
- **Se guarda siempre el texto crudo.** Si el formato cambia, se sube la versión del parser
  y `EventReprocessor` recalcula el histórico. Un cambio de redacción de Yape no destruye
  los datos ya cobrados.

Lo mismo pasa del lado del panel: `raw_events` guarda lo que el teléfono vio y `payments`
es solo la interpretación. La ingesta es **idempotente por hash**, así que reintentar una
subida nunca duplica un cobro.

### Transferencias bancarias

Una transferencia interbancaria **no genera notificación de Yape**. La app también escucha
a Banca Móvil BCP (`com.bcp.bank.bcp`), pero en las pruebas ese paquete solo tenía
registrado un canal de marketing (`AdobeCampaign`) — evidencia de que el BCP no notifica
los abonos recibidos. Queda por confirmar con una transferencia real.

### Qué pasa si el teléfono se apaga

- Sin internet: no se pierde nada. Los eventos quedan en la base local y `UploadWorker`
  los sube cuando vuelve la red.
- Apagado: FCM retiene el push y lo entrega al reconectar, pero si Yape usa `collapse_key`
  solo llegaría el último de un grupo. Es el punto débil real del enfoque.
- Por eso el panel muestra un **latido** de cada teléfono: sin él, un teléfono caído se
  vería igual que un día sin ventas. `HeartbeatWorker` reporta cada 15 min y el panel da
  por caído a un teléfono tras 45 min sin señal.

## Estructura

```
app/src/main/java/com/anythings/yapesonido/
├── MainActivity.kt              # UI: permiso, grabar, subir, probar, vincular
├── OnboardingActivity.kt        # primera ejecución
├── PairingActivity.kt           # vincula el teléfono con un negocio (código de 6 dígitos)
├── YapeNotificationListener.kt  # captura las notificaciones y dispara el sonido
├── SoundPlayer.kt               # reproduce el audio elegido
├── SoundRepository.kt           # guarda y recupera el audio del usuario
├── Prefs.kt                     # preferencias: audio, deviceId, token, URL del panel
├── data/
│   ├── AppDatabase.kt           # Room
│   ├── NotificationEvent.kt     # evento crudo + resultado del parser
│   ├── NotificationEventDao.kt
│   ├── PaymentParser.kt         # extrae monto, pagador y código. VERSIONADO
│   ├── EventCapture.kt          # StatusBarNotification -> evento, con hash de dedupe
│   └── EventReprocessor.kt      # relee el histórico al mejorar el parser
└── sync/
    ├── ApiClient.kt             # HTTP contra el panel
    ├── UploadScheduler.kt       # encola la subida
    ├── UploadWorker.kt          # sube por lotes, con reintentos
    ├── HeartbeatWorker.kt       # latido cada 15 min
    └── PairingClient.kt

app/src/test/                    # PaymentParserTest.kt — casos REAL de dispositivo

panel/                           # Next.js 16 + React 19 + Tailwind 4 + Drizzle + Neon
├── db/schema.ts                 # raw_events (verdad) + payments (interpretación)
├── db/migrations/               # SQL generado por drizzle-kit
├── app/api/ingest/              # ingesta idempotente por hash
├── app/api/heartbeat/
├── app/api/pair/
├── app/page.tsx                 # cobros del día
├── app/dispositivos/            # teléfonos: generar códigos, renombrar, revocar
├── app/login/
├── components/                  # Talonario, CintaHoras, CedulaDelDia, Buscador…
├── lib/
│   ├── queries.ts               # todas filtran por tenantId
│   ├── session.ts               # JWT en cookie httpOnly
│   ├── deviceAuth.ts            # token del teléfono, guardado como SHA-256
│   └── emisiones.ts             # color estable por teléfono
└── scripts/                     # alta de negocios, códigos, diagnóstico, capturas
```

## Poner en marcha

### App

Con Android Studio: **Open** → esta carpeta → **Run ▶**.

Desde consola (sin `gradlew`, usando el JDK de Android Studio):

```bash
export JAVA_HOME="/c/Program Files/Android/Android Studio/jbr"
"$JAVA_HOME/bin/java" -classpath gradle/wrapper/gradle-wrapper.jar \
  org.gradle.wrapper.GradleWrapperMain assembleDebug testDebugUnitTest
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

### Panel

```bash
cd panel
bun install
cp .env.example .env.local     # pon la URL de Neon y un SESSION_SECRET
bun run db:migrate             # crea las tablas
bun run negocio:crear "Mi Bodega" dueno@correo.com claveSegura
bun dev
```

Luego, en el panel: **/dispositivos** → *Generar código* → escribe esos 6 dígitos en la app
(paso 4) junto con la URL del panel.

## Uso en el teléfono

1. **Paso 1** → *Activar acceso a notificaciones*.
2. **Paso 2** → *Grabar* o *Subir* un audio → *Probar*.
3. **Paso 3** → silenciar el sonido original de Yape.
   **Silenciar, no desactivar**: si se desactivan las notificaciones de Yape, la app deja de
   recibirlas y no captura nada.
4. **Paso 4** → conectar con el panel.

## Diagnóstico

Cuando el teléfono dice que subió y el panel no muestra nada, estos son los tres cortes:

```bash
# 1. ¿Qué llegó realmente al teléfono?
adb shell dumpsys notification --noredact | grep -A45 "pkg=com.bcp"

# 2. ¿Qué hay en la base? (negocios, teléfonos, últimos eventos y pagos)
cd panel && bun scripts/estado.ts

# 3. Vincular un teléfono sin pasar por el navegador
cd panel && bun scripts/codigo.ts
```

Los casos marcados `REAL` en `PaymentParserTest.kt` salen del paso 1. Si Yape cambia el
formato, ese test es el que debe fallar primero.

Para revisar el diseño con datos reales, en escritorio y celular:

```bash
cd panel
SESSION_TOKEN=$(bun scripts/sesion-token.ts) node scripts/capturar.mjs
```

Corre en Node y no en Bun a propósito: el canal de depuración de Playwright no funciona
bajo Bun en Windows. Las imágenes salen en `panel/.capturas/` y no se versionan.

## Notas

- Leer notificaciones financieras exige **política de privacidad** y declararlo en la ficha
  de Play Store si se distribuye.
- El panel nunca guarda el token de un teléfono en claro, solo su SHA-256.
- No hay registro público: los negocios se dan de alta con `negocio:crear`. Mientras los
  clientes se capten a mano, un formulario abierto solo sería superficie de ataque.
