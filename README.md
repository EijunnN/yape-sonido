# Mi Sonido Yape

App Android que **reemplaza el sonido de aviso al recibir un Yape** por uno que el
usuario graba o sube — sin modificar la app de Yape.

## Cómo funciona

No se toca ni se modifica Yape (eso es imposible sin romper su firma y bloquear la
cuenta). En su lugar, esta app usa el servicio estándar de Android
`NotificationListenerService`:

```
Yape (sin tocar) ──notificación "te yapearon"──> Mi Sonido Yape ──reproduce──> tu audio
```

1. El usuario concede el permiso **"Acceso a notificaciones"**.
2. El servicio detecta cuando llega una notificación del paquete
   `com.bcp.innovacxion.yapeapp`.
3. Reproduce el sonido personalizado con `MediaPlayer`.
4. Para que no suene doble, el usuario pone en **silencio** el canal de notificación
   de Yape (Ajustes → Yape → Notificaciones → Sonido → Silencio).

> Solo Android. En iOS Apple no permite leer notificaciones de otras apps.

## Estructura

```
app/src/main/
├── AndroidManifest.xml            # permisos + activity + service listener
├── java/com/anythings/yapesonido/
│   ├── MainActivity.kt            # UI: permiso, grabar, subir, probar
│   ├── YapeNotificationListener.kt# detecta la notificación de Yape
│   ├── SoundRepository.kt         # guarda/lee el sonido del usuario
│   └── SoundPlayer.kt             # reproduce el sonido
└── res/                           # layout, strings, tema, icono
```

## Compilar y ejecutar

### Opción rápida (Android Studio) — recomendada
1. Abre Android Studio → **Open** → selecciona esta carpeta (`yape-sonido`).
2. Espera el *Gradle sync* (descarga dependencias la primera vez).
3. Conecta el teléfono por USB con **depuración USB** activada.
4. Pulsa **Run ▶**. Se instala y abre en el teléfono.

### Desde consola (si tienes el Android SDK + Gradle)
```bash
# genera el wrapper si hace falta:
gradle wrapper
./gradlew installDebug   # instala en el dispositivo conectado
```

## Uso en el teléfono
1. Abre **Mi Sonido Yape**.
2. **Paso 1** → *Activar acceso a notificaciones* → activa el interruptor de la app.
3. **Paso 2** → *Grabar* o *Subir* un audio → *Probar* para escucharlo.
4. **Paso 3** → silencia el sonido original de Yape.
5. Pide que te hagan un yape de prueba: sonará tu audio.

## Probar el listener sin esperar un yape real
En `YapeNotificationListener.kt`, agrega temporalmente `"com.android.shell"` a
`TARGET_PACKAGES` y lanza una notificación falsa por ADB:
```bash
adb shell cmd notification post -t 'Yape' Prueba 'Te yapearon S/ 10'
```
Debería reproducirse tu sonido. Quita `com.android.shell` antes de publicar.

## Notas
- El texto de la notificación de Yape puede variar; si quieres filtrar promos,
  activa `looksLikePayment()` en el listener tras calibrar con un yape real.
- Si distribuyes la app: leer notificaciones financieras exige una
  **política de privacidad** y declararlo en la ficha de Play Store.
