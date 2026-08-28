package com.anythings.yapesonido.data

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/**
 * Un evento de notificación capturado, tal cual llegó.
 *
 * La regla de oro: se guarda SIEMPRE el texto crudo (y el volcado de extras), aunque el
 * parser no haya entendido nada. El formato de las notificaciones de Yape lo decide su
 * servidor y puede cambiar sin aviso; si solo guardáramos el monto parseado, un cambio de
 * formato nos dejaría sin datos y sin forma de recuperarlos. Con el crudo guardado, basta
 * subir la versión del parser y reprocesar el histórico.
 */
@Entity(
    tableName = "notification_events",
    indices = [
        Index(value = ["dedupeHash"], unique = true),
        Index(value = ["uploaded"]),
        Index(value = ["postTime"]),
    ]
)
data class NotificationEvent(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,

    /** Huella del contenido: evita duplicar cuando Yape reposta la misma notificación. */
    val dedupeHash: String,

    // --- Origen ---
    val packageName: String,
    val channelId: String?,
    val notificationKey: String?,
    val flags: Int,

    // --- Contenido crudo ---
    val title: String,
    val text: String,
    val bigText: String?,
    val subText: String?,
    val infoText: String?,
    val ticker: String?,
    /** Volcado de todos los extras, por si el dato que falta está en un campo inesperado. */
    val extrasJson: String,

    // --- Tiempos ---
    /** `Notification.when` o el postTime del sistema: cuándo ocurrió. */
    val postTime: Long,
    /** Cuándo lo vio nuestra app. Si difiere mucho de postTime, hubo un hueco de entrega. */
    val capturedAt: Long,

    // --- Resultado del parser (todo nullable: parsear puede fallar sin perder el evento) ---
    val parserVersion: Int,
    /** Monto en céntimos. Jamás usar coma flotante para dinero. */
    val amountCents: Long?,
    val currency: String?,
    val payerName: String?,
    /** Ver [EventKind]. */
    val kind: String,
    val operationCode: String?,
    /**
     * "El cód. de seguridad es: 639". Sirve para que el cliente concilie un pago concreto,
     * pero son 3 dígitos: NO identifica la operación de forma única.
     */
    val securityCode: String?,

    // --- Estado de subida ---
    val uploaded: Boolean = false,
    val uploadAttempts: Int = 0,
)

/** Clasificación del evento. Se guarda como texto para no romper la BD al añadir tipos. */
object EventKind {
    /** Dinero recibido y con monto entendido. */
    const val PAYMENT_RECEIVED = "PAYMENT_RECEIVED"
    /** Parece un pago pero no se pudo extraer el monto: hay que revisarlo a mano. */
    const val PAYMENT_UNPARSED = "PAYMENT_UNPARSED"
    /** Promoción, encuesta u otro ruido de la app. */
    const val NOISE = "NOISE"
    /** Ni idea: se guarda igual para poder analizarlo después. */
    const val UNKNOWN = "UNKNOWN"
}
