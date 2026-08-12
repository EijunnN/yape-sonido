package com.anythings.yapesonido

import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File

/**
 * Guarda y recupera el sonido personalizado del usuario.
 * El archivo se almacena en el almacenamiento interno de la app (sin extensión;
 * MediaPlayer detecta el formato automáticamente al reproducir).
 */
object SoundRepository {

    private const val FILE_NAME = "custom_sound"

    fun soundFile(context: Context): File = File(context.filesDir, FILE_NAME)

    fun hasSound(context: Context): Boolean {
        val f = soundFile(context)
        return f.exists() && f.length() > 0
    }

    /** Copia un audio elegido con el selector de archivos (content:// URI). */
    fun saveFromUri(context: Context, uri: Uri): Boolean {
        return try {
            context.contentResolver.openInputStream(uri)?.use { input ->
                soundFile(context).outputStream().use { output ->
                    input.copyTo(output)
                }
            } ?: return false
            val name = queryDisplayName(context, uri)
                ?: context.getString(R.string.sound_uploaded_name)
            Prefs.setSoundName(context, name)
            true
        } catch (e: Exception) {
            false
        }
    }

    /** Copia un audio grabado (archivo temporal en cache). */
    fun saveFromFile(context: Context, src: File): Boolean {
        return try {
            src.copyTo(soundFile(context), overwrite = true)
            Prefs.setSoundName(context, context.getString(R.string.sound_recorded_name))
            true
        } catch (e: Exception) {
            false
        }
    }

    /** Duración del sonido guardado, en milisegundos (0 si no se puede leer). */
    fun getDurationMs(context: Context): Long {
        if (!hasSound(context)) return 0L
        val mmr = MediaMetadataRetriever()
        return try {
            mmr.setDataSource(soundFile(context).absolutePath)
            mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                ?.toLongOrNull() ?: 0L
        } catch (e: Exception) {
            0L
        } finally {
            try { mmr.release() } catch (_: Exception) {}
        }
    }

    private fun queryDisplayName(context: Context, uri: Uri): String? {
        return try {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                        if (idx >= 0) cursor.getString(idx) else null
                    } else null
                }
        } catch (e: Exception) {
            null
        }
    }
}
