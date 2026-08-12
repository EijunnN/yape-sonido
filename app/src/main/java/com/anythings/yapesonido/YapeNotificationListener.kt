package com.anythings.yapesonido

import android.app.Notification
import android.os.Build
import android.os.Process
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Escucha TODAS las notificaciones del sistema (con el permiso "Acceso a notificaciones"),
 * pero solo reacciona a las de Yape. Cuando llega una, reproduce el sonido del usuario.
 *
 * No modifica ni ataca a Yape: solo observa la notificación como haría cualquier
 * lector de notificaciones.
 */
class YapeNotificationListener : NotificationListenerService() {

    private var lastPlayedAt = 0L

    override fun onListenerConnected() {
        instance = this
    }

    override fun onListenerDisconnected() {
        instance = null
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName !in TARGET_PACKAGES) return

        val n = sbn.notification ?: return

        // Ignora notificaciones persistentes y resúmenes de grupo: no son el aviso de pago.
        if (n.flags and Notification.FLAG_ONGOING_EVENT != 0) return
        if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return

        // Anti-rebote: Yape puede actualizar la misma notificación varias veces seguidas.
        val now = SystemClock.elapsedRealtime()
        if (now - lastPlayedAt < DEBOUNCE_MS) return

        val extras = n.extras
        val title = extras?.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val text = extras?.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
        if (title.isBlank() && text.isBlank()) return

        // (Opcional) Endurecer: reproducir solo si el texto parece un pago recibido.
        // Descomenta esta línea tras calibrar con una notificación real de Yape:
        // if (!looksLikePayment(title, text)) return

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

    /** Heurística opcional para filtrar promos u otras notificaciones de Yape. */
    @Suppress("unused")
    private fun looksLikePayment(title: String, text: String): Boolean {
        val hay = "$title $text".lowercase()
        return hay.contains("yape") || hay.contains("s/") ||
            hay.contains("recib") || hay.contains("pag")
    }

    companion object {
        const val YAPE_PACKAGE = "com.bcp.innovacxion.yapeapp"
        const val YAPE_CHANNEL_ID = "default_notification_channel"

        // Referencia a la instancia conectada, para que la UI pueda consultar el estado.
        @Volatile
        var instance: YapeNotificationListener? = null

        // Paquetes que disparan el sonido.
        // Para PROBAR el listener sin esperar un yape real, agrega temporalmente
        // "com.android.shell" a este set y lanza una notificación de prueba con adb:
        //   adb shell cmd notification post -t 'Yape' Prueba 'Te yapearon S/ 10'
        val TARGET_PACKAGES = setOf(YAPE_PACKAGE)

        private const val DEBOUNCE_MS = 3000L
    }
}
