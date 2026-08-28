package com.anythings.yapesonido.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query

@Dao
interface NotificationEventDao {

    /**
     * Inserta ignorando duplicados (choca con el índice único de `dedupeHash`).
     * @return id insertado, o -1 si era duplicado.
     */
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(event: NotificationEvent): Long

    @Query("SELECT * FROM notification_events WHERE uploaded = 0 ORDER BY postTime ASC LIMIT :limit")
    suspend fun pendingUpload(limit: Int = 100): List<NotificationEvent>

    @Query("UPDATE notification_events SET uploaded = 1 WHERE id IN (:ids)")
    suspend fun markUploaded(ids: List<Long>)

    @Query("UPDATE notification_events SET uploadAttempts = uploadAttempts + 1 WHERE id IN (:ids)")
    suspend fun bumpAttempts(ids: List<Long>)

    @Query("SELECT * FROM notification_events ORDER BY postTime DESC LIMIT :limit")
    suspend fun recent(limit: Int = 200): List<NotificationEvent>

    /** Total cobrado desde un instante dado, solo lo que el parser entendió. */
    @Query(
        """
        SELECT COALESCE(SUM(amountCents), 0) FROM notification_events
        WHERE kind = 'PAYMENT_RECEIVED' AND postTime >= :since
        """
    )
    suspend fun totalCentsSince(since: Long): Long

    @Query("SELECT COUNT(*) FROM notification_events WHERE kind = 'PAYMENT_RECEIVED' AND postTime >= :since")
    suspend fun countSince(since: Long): Int

    /** Eventos que parecían pago pero el parser no entendió: la cola de calibración. */
    @Query("SELECT * FROM notification_events WHERE kind = :kind ORDER BY postTime DESC LIMIT :limit")
    suspend fun byKind(kind: String, limit: Int = 100): List<NotificationEvent>

    @Query("SELECT COUNT(*) FROM notification_events")
    suspend fun count(): Int

    /** Eventos leídos con una versión antigua del parser: candidatos a reprocesar. */
    @Query("SELECT * FROM notification_events WHERE parserVersion < :version ORDER BY id ASC LIMIT :limit")
    suspend fun staleParse(version: Int, limit: Int = 500): List<NotificationEvent>

    /**
     * Reescribe el resultado del parser sobre un evento ya guardado y lo marca para reenviar.
     * El texto crudo no se toca nunca: es la fuente desde la que se reprocesa.
     */
    @Query(
        """
        UPDATE notification_events
        SET kind = :kind,
            amountCents = :amountCents,
            currency = :currency,
            payerName = :payerName,
            securityCode = :securityCode,
            operationCode = :operationCode,
            parserVersion = :version,
            uploaded = 0
        WHERE id = :id
        """
    )
    suspend fun updateParse(
        id: Long,
        kind: String,
        amountCents: Long?,
        currency: String?,
        payerName: String?,
        securityCode: String?,
        operationCode: String?,
        version: Int,
    )
}
