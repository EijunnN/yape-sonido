package com.anythings.yapesonido.data

import java.math.BigDecimal
import java.math.RoundingMode

/**
 * Extrae monto y pagador del texto de una notificación.
 *
 * El texto lo genera el servidor de Yape (en el APK los strings están cifrados y el push
 * transaccional solo trae `deeplink`), así que aquí no hay contrato: hay heurística. Por eso
 * el parser es *versionado*: cuando se descubra un formato nuevo se sube [VERSION] y se
 * reprocesan los eventos crudos ya guardados.
 *
 * Si algo no se entiende, se devuelve [EventKind.PAYMENT_UNPARSED] en vez de descartar:
 * un pago no entendido es un bug a corregir, no un evento a perder.
 */
object PaymentParser {

    /**
     * Subir al cambiar cualquier regla de abajo: [EventReprocessor] usa este número para
     * detectar los eventos parseados con una versión anterior y volver a leerlos.
     *
     * v3 — corrige que el punto final de la frase se colara en el monto (S/ 0.1 se guardaba
     *      como 100 céntimos en vez de 10) y ancla el nombre del pagador al inicio del texto.
     */
    const val VERSION = 3

    data class Result(
        val kind: String,
        val amountCents: Long?,
        val currency: String?,
        val payerName: String?,
        val operationCode: String?,
        val securityCode: String? = null,
    )

    /**
     * Formato confirmado en dispositivo real (Yape, canal `default_notification_channel`):
     *
     *   title = "Confirmación de Pago"
     *   text  = "Cristina Qui* te envió un pago por S/ 0.1. El cód. de seguridad es: 639"
     *
     * Yape enmascara el apellido del pagador ("Cristina Qui*"): el nombre completo no viaja
     * en la notificación y no hay forma de recuperarlo desde aquí.
     */
    private val YAPE_PAYMENT_RE = Regex(
        """^(.+?)\s+te\s+envió\s+un\s+pago\s+por\s+S/\.?\s*([\d.,]+)""",
        RegexOption.IGNORE_CASE
    )

    /** "El cód. de seguridad es: 639" */
    private val SECURITY_CODE_RE = Regex(
        """c[óo]d(?:\.|igo)?\s+de\s+seguridad\s+es:?\s*(\d{3,6})""",
        RegexOption.IGNORE_CASE
    )

    /** Títulos que Yape usa para avisos de dinero recibido. */
    private val PAYMENT_TITLES = listOf("confirmación de pago", "confirmacion de pago")

    /** Canales de Yape que nunca traen dinero (vistos en el dispositivo real). */
    private val NOISE_CHANNELS = setOf(
        "qualtrics_notification_channel",
    )

    /** Monto en soles: "S/ 20", "S/20.00", "S/ 1,234.56". También acepta "PEN". */
    private val AMOUNT_RE = Regex(
        """(?:S/\.?|PEN)\s*([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{1,2})?|[0-9]+(?:[.,][0-9]{1,2})?)""",
        RegexOption.IGNORE_CASE
    )

    /**
     * Nombre del pagador. Cada patrón captura el nombre en el grupo 1.
     *
     * OJO: sin una notificación real capturada, estos patrones son una apuesta razonable
     * sobre las redacciones habituales. Se confirman/corrigen con la primera muestra real;
     * mientras tanto, el monto sí se extrae igual y el evento nunca se pierde.
     */
    private val PAYER_PATTERNS = listOf(
        // Anclado al inicio: sin el ancla se tragaba el título ("Confirmación de Pago Juan P*").
        Regex("""^(.+?)\s+te\s+(?:envió|envio|yapeó|yapeo)""", RegexOption.IGNORE_CASE),
        Regex("""(?:de|desde)\s+([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ.]*(?:\s+[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ.]*){0,3})"""),
        Regex("""recibiste.+?de\s+(.+?)(?:\s+por|\s*[.!]|$)""", RegexOption.IGNORE_CASE),
    )

    /** Código de operación, si la notificación lo trae. */
    private val OPERATION_RE = Regex(
        """(?:operaci[óo]n|c[óo]digo|n[°º.]?)\s*[:#]?\s*([A-Z0-9]{6,})""",
        RegexOption.IGNORE_CASE
    )

    /** Palabras que indican dinero entrante (no un cobro que TÚ hiciste). */
    private val INCOMING_HINTS = listOf(
        "te envió", "te envio", "te yapeó", "te yapeo", "recibiste", "recibido",
        "te transfirió", "te transfirio", "abono", "depósito", "deposito",
    )

    /** Palabras que descartan: dinero saliente o publicidad. */
    private val OUTGOING_HINTS = listOf(
        "yapeaste", "enviaste", "pagaste", "tu pago", "compraste", "retiraste",
        "descuento", "promoción", "promocion", "sorteo", "gana ", "aprovecha",
    )

    fun parse(
        channelId: String?,
        title: String,
        text: String,
        bigText: String?,
    ): Result {
        val body = listOfNotNull(text.takeIf { it.isNotBlank() }, bigText)
            .maxByOrNull { it.length }
            .orEmpty()
        val hay = listOf(title, body).filter { it.isNotBlank() }.joinToString(" ").trim()
        val lower = hay.lowercase()

        if (channelId in NOISE_CHANNELS) return noise()
        if (OUTGOING_HINTS.any { lower.contains(it) }) return noise()

        val securityCode = SECURITY_CODE_RE.find(hay)?.groupValues?.get(1)

        // Camino rápido: el formato exacto que Yape usa hoy.
        YAPE_PAYMENT_RE.find(body)?.let { m ->
            val cents = toCents(m.groupValues[2])
            if (cents != null) {
                return Result(
                    kind = EventKind.PAYMENT_RECEIVED,
                    amountCents = cents,
                    currency = "PEN",
                    payerName = m.groupValues[1].trim().takeIf { it.isValidName() },
                    operationCode = null,
                    securityCode = securityCode,
                )
            }
        }

        // Camino tolerante: el formato cambió o es otra app (banco). Se rescata lo que se pueda.
        val amountCents = AMOUNT_RE.find(hay)?.groupValues?.get(1)?.let(::toCents)
        val looksIncoming = INCOMING_HINTS.any { lower.contains(it) } ||
            PAYMENT_TITLES.any { title.lowercase().contains(it) }

        // Sin monto y sin pistas de ingreso: no es un pago.
        if (amountCents == null && !looksIncoming) return unknown()

        // El nombre se busca en el cuerpo, no en título+cuerpo: el pagador siempre abre la frase.
        val payer = PAYER_PATTERNS.firstNotNullOfOrNull { re ->
            re.find(body)?.groupValues?.get(1)?.trim()?.takeIf { it.isValidName() }
        }

        return Result(
            kind = if (amountCents != null) EventKind.PAYMENT_RECEIVED else EventKind.PAYMENT_UNPARSED,
            amountCents = amountCents,
            currency = if (amountCents != null) "PEN" else null,
            payerName = payer,
            operationCode = OPERATION_RE.find(hay)?.groupValues?.get(1),
            securityCode = securityCode,
        )
    }

    /**
     * Convierte "1,234.56" / "20" / "20,50" a céntimos.
     *
     * Perú escribe 1,234.56 (coma de miles, punto decimal), pero algunos textos usan coma
     * decimal. Se decide por la posición del último separador, no por suposición.
     */
    internal fun toCents(raw: String): Long? {
        // El punto que cierra la frase ("...por S/ 0.1.") se cuela en la captura. Sin recortarlo,
        // "0.1." se leía como "01" = S/ 1.00: el monto quedaba multiplicado por diez.
        val s = raw.trim().trim('.', ',')
        val lastComma = s.lastIndexOf(',')
        val lastDot = s.lastIndexOf('.')

        val normalized = when {
            // Ambos presentes: el último es el decimal, el otro es separador de miles.
            lastComma >= 0 && lastDot >= 0 ->
                if (lastDot > lastComma) s.replace(",", "")
                else s.replace(".", "").replace(',', '.')

            // Solo coma: es decimal si le siguen 1-2 dígitos ("20,50"); si no, es de miles ("1,500").
            lastComma >= 0 ->
                if (s.length - lastComma - 1 in 1..2) s.replace(',', '.') else s.replace(",", "")

            // Solo punto: mismo criterio ("1.500" son mil quinientos).
            lastDot >= 0 ->
                if (s.length - lastDot - 1 in 1..2) s else s.replace(".", "")

            else -> s
        }

        return try {
            BigDecimal(normalized)
                .movePointRight(2)
                .setScale(0, RoundingMode.HALF_UP)
                .longValueExact()
                .takeIf { it > 0 }
        } catch (e: Exception) {
            null
        }
    }

    /** Descarta capturas basura: strings vacíos, solo símbolos o frases larguísimas. */
    private fun String.isValidName(): Boolean =
        length in 2..60 && any { it.isLetter() } && !contains("S/")

    private fun noise() = Result(EventKind.NOISE, null, null, null, null)
    private fun unknown() = Result(EventKind.UNKNOWN, null, null, null, null)
}
