package com.anythings.yapesonido

import android.app.Notification
import android.os.Build
import android.os.Process
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import com.anythings.yapesonido.data.AppDatabase
import com.anythings.yapesonido.data.EventCapture
import com.anythings.yapesonido.data.EventKind
import com.anythings.yapesonido.sync.UploadScheduler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Escucha TODAS las notificaciones del sistema (con el permiso "Acceso a notificaciones"),
 * pero solo reacciona a las de Yape y las apps bancarias. Cuando llega una:
 *
 *   1. la guarda cruda en la base local (nunca se descarta nada), y
 *   2. reproduce el sonido del usuario si parece un pago recibido.
 *
 * No modifica ni ataca a Yape: solo observa la notificación como haría cualquier
 * lector de notificaciones.
 */
class YapeNotificationListener : NotificationListenerService() {

    private var lastPlayedAt = 0L
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onListenerConnected() {
        instance = this
        // Al (re)conectar, recupera lo que siga en la barra: cubre el hueco de un reinicio
        // del servicio o del teléfono, siempre que la notificación no se haya descartado.
        runCatching { activeNotifications }
            .getOrNull()
            ?.forEach { handle(it, playSound = false) }
    }

    override fun onListenerDisconnected() {
        instance = null
        // Android puede desconectar el listener; pedir el rebind evita quedarnos sordos.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            runCatching { requestRebind(componentName(this)) }
        }
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        handle(sbn, playSound = true)
    }

    private fun handle(sbn: StatusBarNotification, playSound: Boolean) {
        if (sbn.packageName !in TARGET_PACKAGES) return

        val n = sbn.notification ?: return

        // Ignora notificaciones persistentes y resúmenes de grupo: no son el aviso de pago.
        if (n.flags and Notification.FLAG_ONGOING_EVENT != 0) return
        if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return

        val event = EventCapture.from(sbn)
        if (event.title.isBlank() && event.text.isBlank()) return

        // Guardar va primero y siempre: el sonido es un extra, el dato es el producto.
        scope.launch {
            try {
                val id = AppDatabase.get(applicationContext).events().insert(event)
                if (id > 0) UploadScheduler.schedule(applicationContext)
            } catch (e: Exception) {
                Log.e(TAG, "No se pudo guardar el evento", e)
            }
        }

        if (!playSound) return
        if (event.kind != EventKind.PAYMENT_RECEIVED && event.kind != EventKind.PAYMENT_UNPARSED) return

        // Anti-rebote: Yape puede actualizar la misma notificación varias veces seguidas.
        val now = SystemClock.elapsedRealtime()
        if (now - lastPlayedAt < DEBOUNCE_MS) return
        lastPlayedAt = now

        SoundPlayer.play(applicationContext)
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        // No se necesita hacer nada.
    }

    /**
     * Lee los canales de notificación de Yape para saber si su sonido está silenciado.
     * @return true = silenciado, false = aún suena, null = no se pudo determinar.
     */
    fun isYapeSilenced(): Boolean? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null
        return try {
            val channels = getNotificationChannels(YAPE_PACKAGE, Process.myUserHandle())
            if (channels.isNullOrEmpty()) return null
            val ch = channels.firstOrNull { it.id == YAPE_CHANNEL_ID } ?: channels.first()
            ch.sound == null
        } catch (e: Exception) {
            null
        }
    }

    companion object {
        private const val TAG = "YapeListener"

        const val YAPE_PACKAGE = "com.bcp.innovacxion.yapeapp"
        const val BCP_PACKAGE = "com.bcp.bank.bcp"

        /** Canal de Yape para avisos de pago ("Canal YAPE!"), confirmado en dispositivo real. */
        const val YAPE_CHANNEL_ID = "default_notification_channel"

        // Referencia a la instancia conectada, para que la UI pueda consultar el estado.
        @Volatile
        var instance: YapeNotificationListener? = null

        /**
         * Paquetes que se capturan. Yape es la fuente principal; las apps de banco se
         * escuchan para cazar transferencias, aunque en las pruebas el BCP solo tenía
         * registrado un canal de marketing (`AdobeCampaign`).
         *
         * Para PROBAR el listener sin esperar un yape real, agrega temporalmente
         * "com.android.shell" y lanza una notificación con adb:
         *   adb shell cmd notification post -t 'Yape' Prueba 'Te yapearon S/ 10'
         */
        val TARGET_PACKAGES = setOf(YAPE_PACKAGE, BCP_PACKAGE)

        private const val DEBOUNCE_MS = 3000L

        private fun componentName(service: NotificationListenerService) =
            android.content.ComponentName(service, YapeNotificationListener::class.java)
    }
}
