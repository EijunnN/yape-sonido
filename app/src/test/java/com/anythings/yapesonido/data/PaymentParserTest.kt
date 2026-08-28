package com.anythings.yapesonido.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * Los casos marcados como REAL vienen de una notificación capturada del dispositivo
 * (`adb shell dumpsys notification --noredact`). Son el contrato de verdad: si Yape cambia
 * el formato, este test es el que debe fallar primero.
 */
class PaymentParserTest {

    @Test
    fun `REAL - yape recibido con codigo de seguridad`() {
        val r = PaymentParser.parse(
            channelId = "default_notification_channel",
            title = "Confirmación de Pago",
            text = "Cristina Qui* te envió un pago por S/ 0.1. El cód. de seguridad es: 639",
            bigText = "Cristina Qui* te envió un pago por S/ 0.1. El cód. de seguridad es: 639",
        )

        assertEquals(EventKind.PAYMENT_RECEIVED, r.kind)
        assertEquals(10L, r.amountCents)          // S/ 0.1 = 10 céntimos
        assertEquals("PEN", r.currency)
        assertEquals("Cristina Qui*", r.payerName) // Yape enmascara el apellido
        assertEquals("639", r.securityCode)
    }

    @Test
    fun `monto con miles y decimales`() {
        val r = PaymentParser.parse(
            channelId = "default_notification_channel",
            title = "Confirmación de Pago",
            text = "Juan P* te envió un pago por S/ 1,250.50. El cód. de seguridad es: 111",
            bigText = null,
        )
        assertEquals(125_050L, r.amountCents)
        assertEquals("Juan P*", r.payerName)
    }

    @Test
    fun `monto entero sin decimales`() {
        val r = PaymentParser.parse(
            channelId = "default_notification_channel",
            title = "Confirmación de Pago",
            text = "Maria L* te envió un pago por S/ 20. El cód. de seguridad es: 042",
            bigText = null,
        )
        assertEquals(2_000L, r.amountCents)
    }

    @Test
    fun `dinero que sale no cuenta como ingreso`() {
        val r = PaymentParser.parse(
            channelId = "default_notification_channel",
            title = "Yape enviado",
            text = "Yapeaste S/ 50.00 a Carlos M*",
            bigText = null,
        )
        assertEquals(EventKind.NOISE, r.kind)
        assertNull(r.amountCents)
    }

    @Test
    fun `promociones se descartan`() {
        val r = PaymentParser.parse(
            channelId = "general_notification_channel",
            title = "¡Aprovecha!",
            text = "Gana S/ 100 en tu próxima compra con nuestra promoción",
            bigText = null,
        )
        assertEquals(EventKind.NOISE, r.kind)
    }

    @Test
    fun `encuestas de qualtrics se descartan por canal`() {
        val r = PaymentParser.parse(
            channelId = "qualtrics_notification_channel",
            title = "Cuéntanos",
            text = "¿Cómo fue tu experiencia?",
            bigText = null,
        )
        assertEquals(EventKind.NOISE, r.kind)
    }

    /**
     * El caso que justifica todo el diseño: si Yape cambia la redacción, el evento NO se
     * pierde — se marca para revisar y el monto se rescata igual.
     */
    @Test
    fun `formato desconocido con monto se marca como pago`() {
        val r = PaymentParser.parse(
            channelId = "default_notification_channel",
            title = "Confirmación de Pago",
            text = "Recibiste S/ 35.00 de un cliente",
            bigText = null,
        )
        assertEquals(EventKind.PAYMENT_RECEIVED, r.kind)
        assertEquals(3_500L, r.amountCents)
    }

    @Test
    fun `texto sin monto ni pistas no es pago`() {
        val r = PaymentParser.parse(
            channelId = "default_notification_channel",
            title = "Actualiza tu app",
            text = "Hay una nueva versión disponible",
            bigText = null,
        )
        assertEquals(EventKind.UNKNOWN, r.kind)
    }

    /** Regresión: el punto final de la frase hacía que S/ 0.1 se leyera como S/ 1.00. */
    @Test
    fun `el punto final de la frase no infla el monto`() {
        assertEquals(10L, PaymentParser.toCents("0.1."))
        assertEquals(125_050L, PaymentParser.toCents("1,250.50."))
        assertEquals(2_000L, PaymentParser.toCents("20,"))
    }

    @Test
    fun `conversion de montos a centimos`() {
        assertEquals(10L, PaymentParser.toCents("0.1"))
        assertEquals(2_000L, PaymentParser.toCents("20"))
        assertEquals(2_050L, PaymentParser.toCents("20.50"))
        assertEquals(2_050L, PaymentParser.toCents("20,50"))      // coma decimal
        assertEquals(150_000L, PaymentParser.toCents("1,500"))    // coma de miles
        assertEquals(150_000L, PaymentParser.toCents("1.500"))    // punto de miles
        assertEquals(125_050L, PaymentParser.toCents("1,250.50"))
        assertNull(PaymentParser.toCents("abc"))
        assertNull(PaymentParser.toCents("0"))                    // un pago de 0 no existe
    }
}
