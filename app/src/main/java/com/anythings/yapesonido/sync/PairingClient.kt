package com.anythings.yapesonido.sync

import android.content.Context
import com.anythings.yapesonido.Prefs
import org.json.JSONObject

/**
 * Vincula este teléfono con un negocio usando el código de 6 dígitos que el dueño ve
 * en el panel web.
 */
object PairingClient {

    sealed interface Result {
        data class Success(val businessName: String?) : Result
        data class Failure(val message: String) : Result
    }

    /**
     * @param backendUrl URL del panel (https://...). Se guarda si el emparejamiento funciona.
     * @param code código de 6 dígitos.
     */
    suspend fun pair(context: Context, backendUrl: String, code: String): Result {
        val url = backendUrl.trim().trimEnd('/')
        // localhost queda exento para poder probar contra el servidor de desarrollo.
        if (!url.startsWith("https://") && !ApiClient.isLocalHost(url)) {
            return Result.Failure("La dirección del panel debe empezar con https://")
        }
        if (!code.matches(Regex("^\\d{6}$"))) {
            return Result.Failure("El código son 6 dígitos")
        }

        val payload = JSONObject().apply {
            put("code", code)
            put("deviceId", Prefs.getDeviceId(context))
            put("label", android.os.Build.MODEL)
        }

        // El endpoint de emparejamiento es el único que no lleva token: es el que lo entrega.
        val response = ApiClient.postJson("$url/api/pair", token = "", payload = payload)

        if (!response.isSuccess) {
            val message = runCatching {
                JSONObject(response.body ?: "{}").optString("error")
            }.getOrNull()

            return Result.Failure(
                when {
                    !message.isNullOrBlank() -> message
                    response.code == 0 -> "No se pudo conectar. Revisa tu internet."
                    else -> "El panel respondió con un error (${response.code})"
                }
            )
        }

        val json = runCatching { JSONObject(response.body ?: "") }.getOrNull()
            ?: return Result.Failure("Respuesta inesperada del panel")

        val token = json.optString("token").takeIf { it.isNotBlank() }
            ?: return Result.Failure("El panel no devolvió el token de acceso")

        val businessName = json.optString("businessName").takeIf { it.isNotBlank() }
        Prefs.savePairing(context, url, token, businessName)

        // Sube de inmediato lo que ya se hubiera capturado antes de vincular.
        UploadScheduler.schedule(context)
        UploadScheduler.scheduleHeartbeat(context)

        return Result.Success(businessName)
    }
}
