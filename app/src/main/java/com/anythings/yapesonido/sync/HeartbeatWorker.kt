package com.anythings.yapesonido.sync

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.anythings.yapesonido.Prefs
import com.anythings.yapesonido.YapeNotificationListener
import com.anythings.yapesonido.data.AppDatabase
import org.json.JSONObject

/**
 * Avisa al backend que el teléfono sigue capturando.
 *
 * Manda además dos señales que explican un silencio sospechoso: si el permiso de acceso a
 * notificaciones sigue concedido y cuántos eventos hay sin subir. Así el dashboard puede
 * decir "el teléfono está apagado" en vez de "hoy no hubo ventas".
 */
class HeartbeatWorker(
    context: Context,
    params: WorkerParameters,
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val baseUrl = Prefs.getBackendUrl(applicationContext)
        val token = Prefs.getDeviceToken(applicationContext)
        if (baseUrl.isNullOrBlank() || token.isNullOrBlank()) return Result.success()

        val dao = AppDatabase.get(applicationContext).events()

        val payload = JSONObject().apply {
            put("deviceId", Prefs.getDeviceId(applicationContext))
            put("at", System.currentTimeMillis())
            put("listenerConnected", YapeNotificationListener.instance != null)
            put("pendingEvents", dao.pendingUpload(limit = 1000).size)
            put("appVersion", com.anythings.yapesonido.BuildConfig.VERSION_NAME)
        }

        val response = ApiClient.postJson("${baseUrl.trimEnd('/')}/api/heartbeat", token, payload)
        return when {
            response.isSuccess -> Result.success()
            response.retryable -> Result.retry()
            else -> Result.failure()
        }
    }
}
