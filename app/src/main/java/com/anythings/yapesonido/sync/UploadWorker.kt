package com.anythings.yapesonido.sync

import android.content.Context
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.anythings.yapesonido.Prefs
import com.anythings.yapesonido.YapeNotificationListener
import com.anythings.yapesonido.data.AppDatabase
import com.anythings.yapesonido.data.NotificationEvent
import org.json.JSONArray
import org.json.JSONObject

/**
 * Sube los eventos pendientes al backend.
 *
 * Trabaja por lotes y solo marca como subido lo que el servidor confirmó. Si no hay red o el
 * servidor falla, WorkManager reintenta con backoff: por eso un teléfono sin internet no
 * pierde ni un yape, solo los entrega tarde.
 */
class UploadWorker(
    context: Context,
    params: WorkerParameters,
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val baseUrl = Prefs.getBackendUrl(applicationContext)
        val token = Prefs.getDeviceToken(applicationContext)
        if (baseUrl.isNullOrBlank() || token.isNullOrBlank()) {
            // Todavía no está vinculado a ningún negocio: no es un error, no hay que reintentar.
            return Result.success()
        }

        val dao = AppDatabase.get(applicationContext).events()
        val pending = dao.pendingUpload(BATCH_SIZE)
        if (pending.isEmpty()) return Result.success()

        val payload = JSONObject().apply {
            put("deviceId", Prefs.getDeviceId(applicationContext))
            put("sentAt", System.currentTimeMillis())
            put("parserVersion", com.anythings.yapesonido.data.PaymentParser.VERSION)
            put("events", JSONArray(pending.map(::toJson)))
        }

        val response = ApiClient.postJson("${baseUrl.trimEnd('/')}/api/ingest", token, payload)

        if (!response.isSuccess) {
            dao.bumpAttempts(pending.map { it.id })
            Log.w(TAG, "Ingesta falló: HTTP ${response.code}")
            return if (response.retryable) Result.retry() else Result.failure()
        }

        // El servidor confirma por hash. Los duplicados también se dan por subidos:
        // ya están del otro lado, insistir solo gastaría batería.
        val confirmed = parseConfirmedHashes(response.body)
        val done = if (confirmed == null) pending else pending.filter { it.dedupeHash in confirmed }
        dao.markUploaded(done.map { it.id })

        // Si quedaban más de un lote, sigue de inmediato.
        return if (pending.size == BATCH_SIZE) {
            UploadScheduler.schedule(applicationContext)
            Result.success()
        } else {
            Result.success()
        }
    }

    private fun toJson(e: NotificationEvent) = JSONObject().apply {
        put("hash", e.dedupeHash)
        put("source", sourceOf(e.packageName))
        put("packageName", e.packageName)
        put("channelId", e.channelId)
        put("title", e.title)
        put("text", e.text)
        put("bigText", e.bigText)
        put("postTime", e.postTime)
        put("capturedAt", e.capturedAt)
        put("parserVersion", e.parserVersion)
        put("kind", e.kind)
        put("amountCents", e.amountCents)
        put("currency", e.currency)
        put("payerName", e.payerName)
        put("securityCode", e.securityCode)
        put("operationCode", e.operationCode)
        put("extras", e.extrasJson)
    }

    /** Etiqueta legible de la fuente, para no obligar al backend a conocer nombres de paquete. */
    private fun sourceOf(pkg: String): String = when (pkg) {
        YapeNotificationListener.YAPE_PACKAGE -> "yape"
        YapeNotificationListener.BCP_PACKAGE -> "bcp"
        else -> "other"
    }

    /** @return hashes que el servidor dio por recibidos, o null si no los detalló. */
    private fun parseConfirmedHashes(body: String?): Set<String>? {
        if (body.isNullOrBlank()) return null
        return try {
            val json = JSONObject(body)
            val out = mutableSetOf<String>()
            for (key in listOf("accepted", "duplicates")) {
                val arr = json.optJSONArray(key) ?: continue
                for (i in 0 until arr.length()) out.add(arr.getString(i))
            }
            out.ifEmpty { null }
        } catch (e: Exception) {
            null
        }
    }

    companion object {
        private const val TAG = "UploadWorker"
        private const val BATCH_SIZE = 100
    }
}
