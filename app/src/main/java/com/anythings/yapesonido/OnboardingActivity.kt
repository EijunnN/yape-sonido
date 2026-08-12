package com.anythings.yapesonido

import android.os.Bundle
import android.widget.Button
import androidx.appcompat.app.AppCompatActivity

/**
 * Pantalla de bienvenida que se muestra una sola vez (la primera vez que se abre la app).
 */
class OnboardingActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_onboarding)

        findViewById<Button>(R.id.btnStart).setOnClickListener {
            Prefs.setOnboardingDone(this, true)
            finish()
        }
    }
}
