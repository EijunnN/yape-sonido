package com.anythings.yapesonido

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.widget.TextViewCompat
import androidx.lifecycle.lifecycleScope
import com.anythings.yapesonido.data.EventReprocessor
import com.anythings.yapesonido.databinding.ActivityMainBinding
import com.anythings.yapesonido.sync.UploadScheduler
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.File

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding

    private var recorder: MediaRecorder? = null
    private var isRecording = false
    private var tempRecordFile: File? = null

    private val requestAudioPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) startRecording()
            else toast(getString(R.string.perm_audio_denied))
        }

    private val pickAudio =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
            if (uri != null) {
                val ok = SoundRepository.saveFromUri(this, uri)
                toast(if (ok) getString(R.string.sound_saved) else getString(R.string.sound_error))
                refreshSoundStatus()
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        // Onboarding solo la primera vez.
        if (!Prefs.isOnboardingDone(this)) {
            startActivity(Intent(this, OnboardingActivity::class.java))
        }

        binding.btnPermission.setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
        binding.btnRecord.setOnClickListener { onRecordClicked() }
        binding.btnUpload.setOnClickListener { pickAudio.launch(arrayOf("audio/*")) }
        binding.btnTest.setOnClickListener {
            if (SoundRepository.hasSound(this)) SoundPlayer.play(applicationContext)
            else toast(getString(R.string.no_sound_yet))
        }
        binding.llSoundInfo.setOnClickListener {
            if (SoundRepository.hasSound(this)) SoundPlayer.play(applicationContext)
        }
        binding.btnYapeSettings.setOnClickListener { openYapeNotificationSettings() }
        binding.btnPanel.setOnClickListener {
            startActivity(Intent(this, PairingActivity::class.java))
        }

        // Si ya está vinculado, asegura que el latido siga programado tras reinstalar o
        // actualizar: WorkManager no conserva trabajos entre instalaciones.
        if (Prefs.isPaired(this)) UploadScheduler.scheduleHeartbeat(this)

        // Tras actualizar la app, releer con el parser nuevo lo que se guardó con el viejo.
        lifecycleScope.launch(Dispatchers.IO) {
            runCatching { EventReprocessor.run(applicationContext) }
        }

        updateRecordButton()
    }

    override fun onResume() {
        super.onResume()
        refreshPermissionStatus()
        refreshSoundStatus()
        refreshYapeStatus()
        refreshPanelStatus()
    }

    // ---------- Grabación ----------

    private fun onRecordClicked() {
        if (isRecording) {
            stopRecording()
        } else {
            val granted = ContextCompat.checkSelfPermission(
                this, Manifest.permission.RECORD_AUDIO
            ) == PackageManager.PERMISSION_GRANTED
            if (granted) startRecording()
            else requestAudioPermission.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    private fun startRecording() {
        try {
            val out = File(cacheDir, "rec_temp.m4a")
            if (out.exists()) out.delete()
            tempRecordFile = out

            val rec = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(this)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }
            rec.setAudioSource(MediaRecorder.AudioSource.MIC)
            rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            rec.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            rec.setAudioEncodingBitRate(128000)
            rec.setAudioSamplingRate(44100)
            rec.setOutputFile(out.absolutePath)
            rec.prepare()
            rec.start()

            recorder = rec
            isRecording = true
            updateRecordButton()
            toast(getString(R.string.recording_started))
        } catch (e: Exception) {
            toast(getString(R.string.recording_error))
            cleanupRecorder()
            isRecording = false
            updateRecordButton()
        }
    }

    private fun stopRecording() {
        try {
            recorder?.stop()
        } catch (e: Exception) {
            // Grabación demasiado corta o error al finalizar: se descarta.
        }
        cleanupRecorder()
        isRecording = false
        updateRecordButton()

        val temp = tempRecordFile
        if (temp != null && temp.exists() && temp.length() > 0) {
            val ok = SoundRepository.saveFromFile(this, temp)
            toast(if (ok) getString(R.string.sound_saved) else getString(R.string.sound_error))
        }
        refreshSoundStatus()
    }

    private fun cleanupRecorder() {
        try { recorder?.reset() } catch (_: Exception) {}
        try { recorder?.release() } catch (_: Exception) {}
        recorder = null
    }

    // ---------- Estado / UI ----------

    private fun updateRecordButton() {
        if (isRecording) {
            binding.btnRecord.text = getString(R.string.stop_recording)
            binding.btnRecord.setIconResource(R.drawable.ic_stop)
            binding.btnRecord.backgroundTintList =
                ColorStateList.valueOf(ContextCompat.getColor(this, R.color.recording))
        } else {
            binding.btnRecord.text = getString(R.string.record)
            binding.btnRecord.setIconResource(R.drawable.ic_mic)
            binding.btnRecord.backgroundTintList =
                ColorStateList.valueOf(ContextCompat.getColor(this, R.color.yape_purple))
        }
    }

    private fun refreshPermissionStatus() {
        val granted = NotificationManagerCompat
            .getEnabledListenerPackages(this)
            .contains(packageName)
        setChip(
            binding.tvPermissionStatus,
            granted,
            getString(R.string.perm_granted),
            getString(R.string.perm_missing)
        )
        binding.btnPermission.text =
            if (granted) getString(R.string.perm_open_settings_ok)
            else getString(R.string.perm_open_settings)
    }

    private fun refreshSoundStatus() {
        val has = SoundRepository.hasSound(this)
        setChip(
            binding.tvSoundStatus,
            has,
            getString(R.string.sound_ready),
            getString(R.string.sound_none)
        )
        if (has) {
            binding.llSoundInfo.visibility = View.VISIBLE
            binding.tvSoundName.text = Prefs.getSoundName(this)
            binding.tvSoundDuration.text = formatDuration(SoundRepository.getDurationMs(this))
        } else {
            binding.llSoundInfo.visibility = View.GONE
        }
    }

    private fun refreshYapeStatus() {
        when (YapeNotificationListener.instance?.isYapeSilenced()) {
            true -> setChip(binding.tvYapeStatus, true, getString(R.string.yape_silenced), "")
            false -> setChip(binding.tvYapeStatus, false, "", getString(R.string.yape_sounding))
            null -> setChip(binding.tvYapeStatus, false, "", getString(R.string.yape_unknown))
        }
    }

    private fun refreshPanelStatus() {
        val paired = Prefs.isPaired(this)
        val business = Prefs.getBusinessName(this)
        setChip(
            binding.tvPanelStatus,
            paired,
            getString(R.string.panel_linked, business ?: getString(R.string.pairing_ok_generic)),
            getString(R.string.panel_not_linked)
        )
        // El botón lleva a la misma pantalla siempre; solo cambia cómo se anuncia.
        binding.btnPanel.text =
            if (paired) getString(R.string.panel_manage) else getString(R.string.panel_link)
    }

    /** Chip de estado: verde con check si está hecho, ámbar con círculo si está pendiente. */
    private fun setChip(tv: TextView, done: Boolean, doneText: String, pendingText: String) {
        val color = ContextCompat.getColor(this, if (done) R.color.success else R.color.pending)
        val bg = ContextCompat.getColor(this, if (done) R.color.success_bg else R.color.pending_bg)
        val icon = if (done) R.drawable.ic_check else R.drawable.ic_pending
        tv.text = if (done) doneText else pendingText
        tv.setTextColor(color)
        tv.backgroundTintList = ColorStateList.valueOf(bg)
        tv.setCompoundDrawablesRelativeWithIntrinsicBounds(icon, 0, 0, 0)
        TextViewCompat.setCompoundDrawableTintList(tv, ColorStateList.valueOf(color))
    }

    private fun formatDuration(ms: Long): String {
        val totalSec = (ms + 500) / 1000
        val m = totalSec / 60
        val s = totalSec % 60
        return "%d:%02d".format(m, s)
    }

    private fun openYapeNotificationSettings() {
        try {
            val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, YapeNotificationListener.YAPE_PACKAGE)
            startActivity(intent)
        } catch (e: Exception) {
            try {
                startActivity(
                    Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + YapeNotificationListener.YAPE_PACKAGE)
                    )
                )
            } catch (_: Exception) {
                toast(getString(R.string.sound_error))
            }
        }
    }

    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
}
