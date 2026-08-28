package com.anythings.yapesonido

import android.os.Bundle
import android.view.View
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.anythings.yapesonido.databinding.ActivityPairingBinding
import com.anythings.yapesonido.sync.PairingClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Pantalla para conectar este teléfono con el panel web del negocio. */
class PairingActivity : AppCompatActivity() {

    private lateinit var binding: ActivityPairingBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityPairingBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.etUrl.setText(Prefs.getBackendUrl(this).orEmpty())
        binding.btnPair.setOnClickListener { pair() }
        binding.btnUnpair.setOnClickListener { unpair() }

        refreshState()
    }

    private fun pair() {
        val url = binding.etUrl.text?.toString()?.trim().orEmpty()
        val code = binding.etCode.text?.toString()?.trim().orEmpty()

        binding.btnPair.isEnabled = false
        showResult(getString(R.string.pairing_working), success = null)

        lifecycleScope.launch {
            val result = withContext(Dispatchers.IO) {
                PairingClient.pair(applicationContext, url, code)
            }

            binding.btnPair.isEnabled = true
            when (result) {
                is PairingClient.Result.Success -> {
                    showResult(
                        getString(R.string.pairing_ok, result.businessName ?: getString(R.string.pairing_ok_generic)),
                        success = true
                    )
                    binding.etCode.setText("")
                    refreshState()
                }
                is PairingClient.Result.Failure -> showResult(result.message, success = false)
            }
        }
    }

    private fun unpair() {
        Prefs.clearPairing(this)
        showResult(getString(R.string.pairing_unlinked), success = null)
        refreshState()
    }

    private fun refreshState() {
        val paired = Prefs.isPaired(this)
        binding.btnUnpair.visibility = if (paired) View.VISIBLE else View.GONE
        if (paired) {
            showResult(
                getString(R.string.pairing_current, Prefs.getBusinessName(this) ?: "—"),
                success = true
            )
        }
    }

    private fun showResult(message: String, success: Boolean?) {
        binding.tvPairingResult.visibility = View.VISIBLE
        binding.tvPairingResult.text = message
        val color = when (success) {
            true -> R.color.success
            false -> R.color.recording
            null -> R.color.pending
        }
        binding.tvPairingResult.setTextColor(ContextCompat.getColor(this, color))
    }
}
