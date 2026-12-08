package io.khube.core

import kotlin.math.ceil
import kotlin.math.sqrt

enum class Penalty { NONE, PLUS_TWO, DNF }
enum class Phase { IDLE, INSPECTION, HOLDING, ARMED, RUNNING, FINISHED }
data class TimerConfig(val inspection: Boolean = false, val inspectionMs: Long = 15_000, val holdMs: Long = 550, val splits: Int = 1) {
    init { require(inspectionMs in 1_000..60_000 && holdMs in 0..3_000 && splits in 1..8) }
}
data class Result(val timeMs: Long, val penalty: Penalty, val splits: List<Long> = emptyList()) {
    init { require(timeMs >= 0 && splits.zipWithNext().all { (a,b) -> a <= b } && splits.all { it in 0..timeMs }) }
    val effective: Double get() = if (penalty == Penalty.DNF) Double.POSITIVE_INFINITY else timeMs.toDouble() + if (penalty == Penalty.PLUS_TWO) 2000 else 0
}

/** All event times use the same monotonic clock. Inspection starts on release, never on a frame tick. */
class TimerEngine(var config: TimerConfig = TimerConfig()) {
    var phase = Phase.IDLE; private set
    var result: Result? = null; private set
    private var inspectionAt: Long? = null
    private var downAt = 0L
    private var startAt = 0L
    private var stopGesture = false
    private var penalty = Penalty.NONE
    private val splits = mutableListOf<Long>()
    private var alerts = 0
    fun tick(now: Long): List<Int> {
        if (phase == Phase.HOLDING && now - downAt >= config.holdMs) phase = Phase.ARMED
        val at = inspectionAt ?: return emptyList()
        if (phase !in listOf(Phase.INSPECTION, Phase.HOLDING, Phase.ARMED)) return emptyList()
        val elapsed = now - at
        return listOf(8,12).filter { it * 1000L < config.inspectionMs && elapsed >= it * 1000L && alerts and (1 shl it) == 0 }.onEach { alerts = alerts or (1 shl it) }
    }
    fun press(now: Long) {
        when (phase) {
            Phase.RUNNING -> {
                val elapsed = (now - startAt).coerceAtLeast(0)
                splits.add(elapsed)
                if (splits.size >= config.splits) { result = Result(elapsed, penalty, splits.toList()); phase = Phase.FINISHED }
                stopGesture = true
            }
            Phase.IDLE, Phase.FINISHED, Phase.INSPECTION -> {
                if (phase == Phase.FINISHED) reset()
                downAt = now
                phase = if (config.holdMs == 0L) Phase.ARMED else Phase.HOLDING
            }
            else -> Unit
        }
    }
    fun release(now: Long) {
        if (stopGesture) { stopGesture = false; return }
        tick(now)
        if (phase == Phase.HOLDING) { phase = if (inspectionAt != null) Phase.INSPECTION else Phase.IDLE; return }
        if (phase != Phase.ARMED) return
        if (config.inspection && inspectionAt == null) { inspectionAt = now; alerts = 0; phase = Phase.INSPECTION; return }
        val elapsed = inspectionAt?.let { now - it } ?: 0
        penalty = when { elapsed >= config.inspectionMs + 2000 -> Penalty.DNF; elapsed >= config.inspectionMs -> Penalty.PLUS_TWO; else -> Penalty.NONE }
        if (penalty == Penalty.DNF) { result = Result(0, penalty); phase = Phase.FINISHED; return }
        startAt = now; splits.clear(); phase = Phase.RUNNING
    }
    fun cancelGesture() {
        stopGesture = false
        if (phase == Phase.HOLDING || phase == Phase.ARMED) phase = if (inspectionAt != null) Phase.INSPECTION else Phase.IDLE
    }
    fun elapsed(now: Long): Long = when (phase) { Phase.RUNNING -> (now - startAt).coerceAtLeast(0); Phase.FINISHED -> result?.timeMs ?: 0; else -> 0 }
    fun inspectionRemaining(now: Long): Long? = inspectionAt?.takeIf { phase in listOf(Phase.INSPECTION, Phase.HOLDING, Phase.ARMED) }?.let { config.inspectionMs - (now - it) }
    fun reset() { phase = Phase.IDLE; result = null; inspectionAt = null; stopGesture = false; alerts = 0; splits.clear(); penalty = Penalty.NONE }
}
fun formatTime(ms: Long?, digits: Int = 2): String {
    if (ms == null) return "—"
    require(digits in 2..3)
    val seconds = ms / 1000; val fraction = (ms % 1000 / if (digits == 2) 10 else 1).toString().padStart(digits, '0')
    return (if (seconds >= 60) "${seconds / 60}:${(seconds % 60).toString().padStart(2, '0')}" else seconds.toString()) + ".$fraction"
}
fun formatResult(r: Result, digits: Int = 2) = if (r.penalty == Penalty.DNF) "DNF" else formatTime(r.effective.toLong(), digits) + if (r.penalty == Penalty.PLUS_TWO) "+" else ""
fun average(history: List<Result>, n: Int): Double? {
    require(n >= 3)
    if (history.size < n) return null
    val trim = if (n >= 5) ceil(n * .05).toInt() else 0
    return history.takeLast(n).map { it.effective }.sorted().drop(trim).dropLast(trim).average()
}
fun bestSingle(history: List<Result>): Long? = history.map { it.effective }.filter { it.isFinite() }.minOrNull()?.toLong()
fun isNewRecord(history: List<Result>, candidate: Result) = bestSingle(history)?.let { candidate.effective < it } ?: false
fun standardDeviation(history: List<Result>): Double? {
    val x = history.map { it.effective }.filter { it.isFinite() }; if (x.isEmpty()) return null
    val mean = x.average(); return sqrt(x.sumOf { (it - mean) * (it - mean) } / x.size)
}
