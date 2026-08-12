package com.anythings.yapesonido

import android.content.Context

/** Acceso centralizado a SharedPreferences. */
object Prefs {
    private const val FILE = "yape_sound_prefs"
    private const val KEY_ONBOARDING = "onboarding_done"
    private const val KEY_SOUND_NAME = "sound_name"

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
}
