package com.anythings.yapesonido

import android.content.Context
import java.util.UUID

/** Acceso centralizado a SharedPreferences. */
object Prefs {
    private const val FILE = "yape_sound_prefs"
    private const val KEY_ONBOARDING = "onboarding_done"
    private const val KEY_SOUND_NAME = "sound_name"
    private const val KEY_BACKEND_URL = "backend_url"
    private const val KEY_DEVICE_TOKEN = "device_token"
    private const val KEY_DEVICE_ID = "device_id"
    private const val KEY_BUSINESS_NAME = "business_name"

    private fun prefs(context: Context) =
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    fun isOnboardingDone(context: Context): Boolean =
        prefs(context).getBoolean(KEY_ONBOARDING, false)

    fun setOnboardingDone(context: Context, done: Boolean) =
        prefs(context).edit().putBoolean(KEY_ONBOARDING, done).apply()

    fun getSoundName(context: Context): String =
        prefs(context).getString(KEY_SOUND_NAME, null)
            ?: context.getString(R.string.sound_default_name)

    fun setSoundName(context: Context, name: String) =
        prefs(context).edit().putString(KEY_SOUND_NAME, name).apply()

    // --- Vinculación con el panel web ---

    /**
     * Identificador estable de este teléfono. Se genera aquí (y no con ANDROID_ID) para no
     * depender de identificadores del sistema que Play restringe y que además cambian
     * al reinstalar de todos modos.
     */
    fun getDeviceId(context: Context): String {
        val existing = prefs(context).getString(KEY_DEVICE_ID, null)
        if (existing != null) return existing
        val generated = UUID.randomUUID().toString()
        prefs(context).edit().putString(KEY_DEVICE_ID, generated).apply()
        return generated
    }

    fun getBackendUrl(context: Context): String? =
        prefs(context).getString(KEY_BACKEND_URL, BuildConfig.DEFAULT_BACKEND_URL)
            ?.takeIf { it.isNotBlank() }

    fun getDeviceToken(context: Context): String? =
        prefs(context).getString(KEY_DEVICE_TOKEN, null)?.takeIf { it.isNotBlank() }

    fun getBusinessName(context: Context): String? =
        prefs(context).getString(KEY_BUSINESS_NAME, null)

    /** Guarda las credenciales devueltas al emparejar con un negocio. */
    fun savePairing(context: Context, backendUrl: String, token: String, businessName: String?) =
        prefs(context).edit()
            .putString(KEY_BACKEND_URL, backendUrl)
            .putString(KEY_DEVICE_TOKEN, token)
            .putString(KEY_BUSINESS_NAME, businessName)
            .apply()

    fun clearPairing(context: Context) =
        prefs(context).edit()
            .remove(KEY_DEVICE_TOKEN)
            .remove(KEY_BUSINESS_NAME)
            .apply()

    fun isPaired(context: Context): Boolean = getDeviceToken(context) != null
}
