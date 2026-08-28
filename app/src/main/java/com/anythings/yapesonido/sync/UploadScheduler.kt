package com.anythings.yapesonido.sync

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit

/** Encola la subida de eventos y el latido del dispositivo. */
object UploadScheduler {

    private const val UPLOAD_WORK = "upload_events"
    private const val HEARTBEAT_WORK = "device_heartbeat"

    private val networkRequired = Constraints.Builder()
        .setRequiredNetworkType(NetworkType.CONNECTED)
        .build()

    /** Sube ya (en cuanto haya red). Se llama al capturar cada evento. */
    fun schedule(context: Context) {
        val request = OneTimeWorkRequestBuilder<UploadWorker>()
            .setConstraints(networkRequired)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()

        WorkManager.getInstance(context).enqueueUniqueWork(
            UPLOAD_WORK,
            // APPEND_OR_REPLACE: si ya hay una subida en curso, esta va detrás en vez de
            // pisarla. Perder un encolado significaría dejar eventos sin subir.
            ExistingWorkPolicy.APPEND_OR_REPLACE,
            request
        )
    }

    /**
     * Latido periódico: el dashboard necesita saber si el teléfono sigue vivo.
     * Sin esto, un teléfono apagado se ve igual que un día sin ventas — y eso
     * haría que el cliente confíe en un número que no existe.
     */
    fun scheduleHeartbeat(context: Context) {
        val request = PeriodicWorkRequestBuilder<HeartbeatWorker>(15, TimeUnit.MINUTES)
            .setConstraints(networkRequired)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.MINUTES)
            .build()

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            HEARTBEAT_WORK,
            ExistingPeriodicWorkPolicy.KEEP,
            request
        )
    }
}
