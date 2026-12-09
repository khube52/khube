package io.khube.core

import kotlin.math.pow
import kotlin.math.roundToInt

/** Persist stable IDs for backgrounds; accents are stored as unmodified RGB values. */
data class AccentChoice(val name: String, val rgb: Long)
data class BackgroundChoice(val id: String, val name: String, val light: Long, val dark: Long) {
    fun color(darkMode: Boolean): Long = if (darkMode) dark else light
}
const val DEFAULT_ACCENT = 0xFF315F87L
const val DEFAULT_BACKGROUND = "paper"
val accents = listOf(
    AccentChoice("Ardoise", DEFAULT_ACCENT), AccentChoice("Océan", 0xFF287BBA),
    AccentChoice("Sauge", 0xFF338569), AccentChoice("Émeraude", 0xFF12836D),
    AccentChoice("Lavande", 0xFF8555A9), AccentChoice("Ambre", 0xFFB36B24),
    AccentChoice("Rose", 0xFFB45178), AccentChoice("Graphite", 0xFF656D78)
)
val backgrounds = listOf(
    BackgroundChoice("paper", "Papier", 0xFFF5F2EB, 0xFF1D1C1A),
    BackgroundChoice("graphite", "Graphite", 0xFFE7E8EA, 0xFF181A1D),
    BackgroundChoice("slate", "Ardoise", 0xFFE4ECF2, 0xFF1A2532),
    BackgroundChoice("ocean", "Océan", 0xFFDCEFF4, 0xFF142B36),
    BackgroundChoice("sage", "Sauge", 0xFFE1EDE3, 0xFF1C2C25),
    BackgroundChoice("sand", "Sable", 0xFFF0E0CC, 0xFF30271F),
    BackgroundChoice("lavender", "Lavande", 0xFFEAE3F3, 0xFF292239),
    BackgroundChoice("blush", "Rose poudré", 0xFFF5E2E5, 0xFF36242C)
)
fun backgroundChoice(id: String): BackgroundChoice = backgrounds.firstOrNull { it.id == id } ?: backgrounds.first()
fun opaque(color: Long): Long = (color and 0xFFFFFF) or 0xFF000000
private fun channel(color: Long, shift: Int): Int = ((color shr shift) and 255).toInt()
fun blendColor(from: Long, to: Long, amount: Double): Long {
    val a = amount.coerceIn(0.0, 1.0)
    return listOf(16, 8, 0).fold(0xFF000000L) { acc, shift ->
        acc or ((channel(from, shift) * (1-a) + channel(to, shift) * a).roundToInt().toLong() shl shift)
    }
}
fun relativeLuminance(color: Long): Double {
    fun linear(shift: Int): Double { val x = channel(color, shift) / 255.0; return if (x <= 0.04045) x / 12.92 else ((x + 0.055) / 1.055).pow(2.4) }
    return .2126 * linear(16) + .7152 * linear(8) + .0722 * linear(0)
}
fun contrast(a: Long, b: Long): Double { val x=relativeLuminance(a); val y=relativeLuminance(b); return (maxOf(x,y)+.05)/(minOf(x,y)+.05) }
fun readableInk(background: Long): Long = if (contrast(0xFF000000, background) >= contrast(0xFFFFFFFF, background)) 0xFF000000 else 0xFFFFFFFF
/** Preserve chosen color unless it is too close to the backdrop. */
fun readableAccent(rgb: Long, background: Long, surface: Long): Long {
    val raw=opaque(rgb)
    val toward=readableInk(background)
    for (i in 0..100) {
        val candidate=blendColor(raw,toward,i/100.0)
        if (contrast(candidate,background)>=4.5 && contrast(candidate,surface)>=4.5) return candidate
    }
    return toward
}
data class ThemeColors(val background:Long,val surface:Long,val primary:Long,val onPrimary:Long,val ink:Long,val secondaryInk:Long,val container:Long,val onContainer:Long,val outline:Long)
fun themeColors(dark: Boolean, id: String, rgb: Long): ThemeColors {
    val background=backgroundChoice(id).color(dark)
    val surface=blendColor(background,if(dark)0xFFFFFFFF else 0xFF000000,if(dark).055 else .035)
    val ink=if(dark)0xFFF4F3F0 else 0xFF22262B
    val secondaryInk=readableAccent(blendColor(ink,background,.28),background,surface)
    val primary=readableAccent(rgb,background,surface)
    val container=blendColor(surface,primary,.15)
    return ThemeColors(background,surface,primary,readableInk(primary),ink,secondaryInk,container,readableInk(container),blendColor(ink,background,.55))
}
