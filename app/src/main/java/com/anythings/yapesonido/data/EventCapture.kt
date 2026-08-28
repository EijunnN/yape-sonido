package com.anythings.yapesonido.data

import android.app.Notification
import android.os.Bundle
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.security.MessageDigest

/**
 * Convierte una [StatusBarNotification] en un [NotificationEvent] listo para guardar.
 */
object EventCapture {

    /** Extras que ocupan memoria y no aportan nada al análisis (iconos, bitmaps, personas). */
    private val SKIPPED_EXTRAS = setOf(
        Notification.EXTRA_LARGE_ICON,
        Notification.EXTRA_LARGE_ICON_BIG,
        Notification.EXTRA_PICTURE,
        Notification.EXTRA_PEOPLE_LIST,
        "android.appIcon",
        "android.mediaSession",
        "android.messages",
    )

    fun from(sbn: StatusBarNotification, parse: Boolean = true): NotificationEvent {
        val n = sbn.notification
        val extras: Bundle? = n?.extras

        fun str(key: String): String? =
            extras?.getCharSequence(key)?.toString()?.trim()?.takeIf { it.isNotEmpty() }

        val title = str(Notification.EXTRA_TITLE).orEmpty()
        val text = str(Notification.EXTRA_TEXT).orEmpty()
        val bigText = str(Notification.EXTRA_BIG_TEXT)
        val channelId = n?.channelId

        // `when` es el instante que la app declaró; si viene en 0, vale el del sistema.
        val postTime = n?.`when`?.takeIf { it > 0 } ?: sbn.postTime

        val parsed = if (parse) {
            PaymentParser.parse(channelId, title, text, bigText)
        } else {
            PaymentParser.Result(EventKind.UNKNOWN, null, null, null, null)
        }

        return NotificationEvent(
            dedupeHash = dedupeHash(sbn.packageName, title, text, bigText, postTime),
            packageName = sbn.packageName,
            channelId = channelId,
            notificationKey = sbn.key,
            flags = n?.flags ?: 0,
            title = title,
            text = text,
            bigText = bigText,
            subText = str(Notification.EXTRA_SUB_TEXT),
            infoText = str(Notification.EXTRA_INFO_TEXT),
            ticker = n?.tickerText?.toString(),
            extrasJson = dumpExtras(extras),
            postTime = postTime,
            capturedAt = System.currentTimeMillis(),
            parserVersion = PaymentParser.VERSION,
            amountCents = parsed.amountCents,
            currency = parsed.currency,
            payerName = parsed.payerName,
            kind = parsed.kind,
            operationCode = parsed.operationCode,
            securityCode = parsed.securityCode,
        )
    }

    /**
     * Huella del evento. Incluye `postTime` a propósito: dos pagos idénticos del mismo monto
     * en momentos distintos son dos pagos, no un duplicado. Lo que sí colapsa es la misma
     * notificación reposteada por la app (mismo contenido y mismo instante).
     */
    private fun dedupeHash(
        pkg: String,
        title: String,
        text: String,
        bigText: String?,
        postTime: Long,
    ): String {
        val raw = "$pkg|$title|$text|${bigText.orEmpty()}|$postTime"
        val digest = MessageDigest.getInstance("SHA-256").digest(raw.toByteArray())
        return digest.joinToString("") { "%02x".format(it) }
    }

    /** Vuelca los extras a JSON, saltando los pesados y recortando lo muy largo. */
    private fun dumpExtras(extras: Bundle?): String {
        if (extras == null) return "{}"
        val json = JSONObject()
        for (key in extras.keySet()) {
            if (key in SKIPPED_EXTRAS) continue
            try {
                val value = extras.get(key) ?: continue
                val rendered = when (value) {
                    is CharSequence, is Number, is Boolean -> value.toString()
                    is Array<*> -> value.joinToString(" | ") { it?.toString().orEmpty() }
                    else -> continue // objetos binarios: no aportan
                }
                json.put(key, rendered.take(500))
            } catch (e: Exception) {
                // Un extra ilegible no puede tumbar la captura del evento.
            }
        }
        return json.toString()
    }
}
