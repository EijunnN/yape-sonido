package com.anythings.yapesonido.data

import android.content.Context
import android.util.Log
import com.anythings.yapesonido.sync.UploadScheduler

/**
 * Vuelve a leer los eventos guardados con una versión anterior del parser.
 *
 * Es la contrapartida práctica de guardar el texto crudo: cuando se corrige una regla —o
 * Yape cambia su redacción— los pagos viejos se recalculan en vez de quedarse mal para
 * siempre. Los eventos corregidos se marcan para reenviar, así el panel también se corrige.
 */
object EventReprocessor {

    private const val TAG = "EventReprocessor"

    /** @return cuántos eventos cambiaron de resultado. */
    suspend fun run(context: Context): Int {
        val dao = AppDatabase.get(context).events()
        val stale = dao.staleParse(PaymentParser.VERSION)
        if (stale.isEmpty()) return 0

        var changed = 0
        for (event in stale) {
            val parsed = PaymentParser.parse(
                channelId = event.channelId,
                title = event.title,
                text = event.text,
                bigText = event.bigText,
            )

            val isDifferent = parsed.kind != event.kind ||
                parsed.amountCents != event.amountCents ||
                parsed.payerName != event.payerName ||
                parsed.securityCode != event.securityCode

            dao.updateParse(
                id = event.id,
                kind = parsed.kind,
                amountCents = parsed.amountCents,
                currency = parsed.currency,
                payerName = parsed.payerName,
                securityCode = parsed.securityCode,
                operationCode = parsed.operationCode,
                version = PaymentParser.VERSION,
            )

            if (isDifferent) {
                changed++
                Log.i(
                    TAG,
                    "Evento ${event.id} corregido: ${event.amountCents} -> ${parsed.amountCents} céntimos"
                )
            }
        }

        if (changed > 0) UploadScheduler.schedule(context)
        return changed
    }
}
