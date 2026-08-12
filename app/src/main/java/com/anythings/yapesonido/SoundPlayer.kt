package com.anythings.yapesonido

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer

/**
 * Reproduce el sonido personalizado. Se llama tanto desde el botón "Probar"
 * como desde el servicio que escucha las notificaciones de Yape.
 */
object SoundPlayer {

    private var player: MediaPlayer? = null

    @Synchronized
    fun play(context: Context) {
        if (!SoundRepository.hasSound(context)) return
        release()
        try {
            player = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        // USAGE_MEDIA => usa el volumen multimedia (más fuerte, ideal para un negocio).
                        // Si prefieres que respete el volumen de notificaciones, usa
                        // USAGE_NOTIFICATION_EVENT en su lugar.
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                setDataSource(SoundRepository.soundFile(context).absolutePath)
                setOnCompletionListener { release() }
                setOnErrorListener { _, _, _ -> release(); true }
                prepare()
                start()
            }
        } catch (e: Exception) {
            release()
        }
    }

    @Synchronized
    fun release() {
        try {
            player?.release()
        } catch (_: Exception) {
        }
        player = null
    }
}
