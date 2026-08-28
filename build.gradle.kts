// Configuración raíz del proyecto (nivel superior)
plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
    // Genera el código de Room. La versión va atada a la de Kotlin.
    id("com.google.devtools.ksp") version "1.9.24-1.0.20" apply false
}
