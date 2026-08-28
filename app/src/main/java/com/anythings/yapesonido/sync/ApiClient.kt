package com.anythings.yapesonido.sync

import android.util.Log
import org.json.JSONObject
import java.io.BufferedReader
import java.net.HttpURLConnection
import java.net.URL
import javax.net.ssl.HttpsURLConnection

/**
 * Cliente HTTP mínimo. Se usa `HttpURLConnection` a propósito: la app solo hace dos POST
 * y no vale la pena arrastrar OkHttp/Retrofit por eso.
 */
object ApiClient {

    private const val TAG = "ApiClient"
    private const val TIMEOUT_MS = 20_000

    /**
     * Hosts que pueden ir sin cifrar. Son locales al dispositivo (`adb reverse` en
     * desarrollo, o el anfitrión del emulador): el tráfico no llega a ninguna red, así que
     * no hay nada que interceptar. Cualquier otro destino exige HTTPS.
     */
    private val LOCAL_HOSTS = setOf("localhost", "127.0.0.1", "10.0.2.2")

    fun isLocalHost(url: String): Boolean =
        runCatching { URL(url).host in LOCAL_HOSTS }.getOrDefault(false)

    /** Resultado de una llamada. [retryable] distingue "reintenta luego" de "no insistas". */
    data class Response(val code: Int, val body: String?) {
        val isSuccess: Boolean get() = code in 200..299
        /** 5xx y fallos de red se reintentan; 4xx no (el token o el payload están mal). */
        val retryable: Boolean get() = code == 0 || code == 408 || code == 429 || code >= 500
    }

    fun postJson(url: String, token: String, payload: JSONObject): Response {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = TIMEOUT_MS
                readTimeout = TIMEOUT_MS
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setRequestProperty("Authorization", "Bearer $token")
                setRequestProperty("Accept", "application/json")
            }

            // Datos financieros: no se envían en claro por la red. Solo se exceptúa localhost.
            if (conn !is HttpsURLConnection && !isLocalHost(url)) {
                Log.e(TAG, "Se rechazó una URL sin HTTPS")
                return Response(0, "https requerido")
            }

            conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }

            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use(BufferedReader::readText)
            Response(code, body)
        } catch (e: Exception) {
            Log.w(TAG, "Fallo de red: ${e.message}")
            Response(0, e.message)
        } finally {
            conn?.disconnect()
        }
    }
}
