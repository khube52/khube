package io.khube.android

import android.content.Context
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import androidx.room.*
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import io.khube.core.puzzle
import io.khube.core.DEFAULT_ACCENT
import io.khube.core.DEFAULT_BACKGROUND
import io.khube.core.backgroundChoice
import io.khube.core.opaque
import io.khube.core.Penalty
import io.khube.core.Result
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

@Entity(tableName = "sessions")
data class SessionRow(@PrimaryKey val id: String, val name: String, val createdAt: Long)
@Entity(tableName = "solves", foreignKeys = [ForeignKey(entity = SessionRow::class, parentColumns = ["id"], childColumns = ["sessionId"], onDelete = ForeignKey.CASCADE)], indices = [Index("sessionId")])
data class SolveRow(@PrimaryKey val id: String, val sessionId: String, val date: Long, val timeMs: Long, val penalty: String, val scramble: String, val comment: String = "", val splits: String = "", val scrambleKind: String = "random-turns", val source: String = "manual", @ColumnInfo(defaultValue = "'333'") val puzzleId: String = "333") {
    fun result() = Result(timeMs, Penalty.valueOf(penalty), splits.split(',').mapNotNull { it.toLongOrNull() })
}
@Entity(tableName = "case_progress")
data class CaseProgress(@PrimaryKey val caseId: String, val learned: Boolean = false, val selected: Boolean = false, val preferred: String = "")
@Entity(tableName = "attempts", indices = [Index("caseId")])
data class AttemptRow(@PrimaryKey val id: String, val caseId: String, val date: Long, val timeMs: Long, val source: String, val success: Boolean, val algorithm: String)
@Dao
interface KhubeDao {
    @Query("SELECT * FROM sessions ORDER BY createdAt") fun sessions(): Flow<List<SessionRow>>
    @Query("SELECT * FROM solves ORDER BY date, id") fun solves(): Flow<List<SolveRow>>
    @Query("SELECT * FROM solves ORDER BY date, id") suspend fun allSolves(): List<SolveRow>
    @Query("SELECT * FROM case_progress") fun progress(): Flow<List<CaseProgress>>
    @Query("SELECT * FROM attempts ORDER BY date, id") fun attempts(): Flow<List<AttemptRow>>
    @Query("SELECT * FROM sessions ORDER BY createdAt") suspend fun allSessions():List<SessionRow>
    @Query("SELECT * FROM case_progress") suspend fun allProgress():List<CaseProgress>
    @Query("SELECT * FROM attempts ORDER BY date, id") suspend fun allAttempts():List<AttemptRow>
    @Insert(onConflict=OnConflictStrategy.IGNORE) suspend fun mergeSessions(rows:List<SessionRow>):List<Long>
    @Insert(onConflict=OnConflictStrategy.IGNORE) suspend fun mergeSolves(rows:List<SolveRow>):List<Long>
    @Insert(onConflict=OnConflictStrategy.IGNORE) suspend fun mergeProgress(rows:List<CaseProgress>):List<Long>
    @Insert(onConflict=OnConflictStrategy.IGNORE) suspend fun mergeAttempts(rows:List<AttemptRow>):List<Long>
    @Insert(onConflict = OnConflictStrategy.IGNORE) suspend fun seed(row: SessionRow)
    @Insert suspend fun insert(row: SessionRow)
    @Insert suspend fun insert(row: SolveRow)
    @Insert suspend fun insert(row: AttemptRow)
    @Upsert suspend fun upsert(row: CaseProgress)
    @Update suspend fun update(row: SolveRow)
    @Update suspend fun update(row: SessionRow)
    @Delete suspend fun delete(row: SolveRow)
    @Delete suspend fun delete(row: SessionRow)
}
@Database(entities = [SessionRow::class, SolveRow::class, CaseProgress::class, AttemptRow::class], version = 2, exportSchema = true)
abstract class KhubeDb : RoomDatabase() { abstract fun dao(): KhubeDao }
val MIGRATION_1_2=object:Migration(1,2){override fun migrate(db:SupportSQLiteDatabase){db.execSQL("ALTER TABLE solves ADD COLUMN puzzleId TEXT NOT NULL DEFAULT '333'")}}

private val Context.settingsStore by preferencesDataStore("khube_settings")
data class Settings(val dark: Boolean = true, val inspection: Boolean = false, val holdMs: Long = 550, val inspectionMs: Long = 15000, val splits: Int = 1, val digits: Int = 2, val hideTime: Boolean = false, val cube: Boolean = true, val showStats: Boolean = true, val keepAwake: Boolean = true, val vibration: Boolean = true, val focus: Boolean = true, val accent: Long = DEFAULT_ACCENT, val sessionId: String = "main", val backgroundId: String = DEFAULT_BACKGROUND, val touchIndicator: Boolean = true, val puzzleId: String = "333", val vignette: Boolean = true, val wallpaper: String = "", val wallpaperOpacity: Int = 35, val tabMotion: Boolean = true, val uiFont:String="sans", val timerFont:String="sans")
class Preferences(private val context: Context) {
    private val store = context.settingsStore
    private val dark = booleanPreferencesKey("dark"); private val inspection = booleanPreferencesKey("inspection")
    private val hold = longPreferencesKey("hold"); private val duration = longPreferencesKey("inspection_ms")
    private val splits = intPreferencesKey("splits"); private val digits = intPreferencesKey("digits")
    private val hide = booleanPreferencesKey("hide"); private val cube = booleanPreferencesKey("cube")
    private val stats = booleanPreferencesKey("stats"); private val awake = booleanPreferencesKey("awake")
    private val vibration = booleanPreferencesKey("vibration"); private val focus = booleanPreferencesKey("focus")
    private val accent = longPreferencesKey("accent"); private val session = stringPreferencesKey("session"); private val accentMigrated=booleanPreferencesKey("accent_v2")
    private val event=stringPreferencesKey("puzzle_id");private val vignette=booleanPreferencesKey("focus_vignette");private val wallpaper=stringPreferencesKey("wallpaper");private val opacity=intPreferencesKey("wallpaper_opacity");private val motion=booleanPreferencesKey("tab_motion")
    private val previewMigrated=booleanPreferencesKey("preview_v4")
    private val uiFont=stringPreferencesKey("ui_font");private val timerFont=stringPreferencesKey("timer_font")
    private val background = stringPreferencesKey("background_id"); private val touch = booleanPreferencesKey("touch_indicator")
    val flow = store.data.map { p -> Settings(p[dark] ?: true, p[inspection] ?: false, (p[hold] ?: 550L).coerceIn(0L,3000L), (p[duration] ?: 15000L).coerceIn(1000L,60000L), (p[splits] ?: 1).coerceIn(1,8), (p[digits] ?: 2).coerceIn(2,3), p[hide] ?: false, if(p[previewMigrated]==true) p[cube] ?: true else true, p[stats] ?: true, p[awake] ?: true, p[vibration] ?: true, p[focus] ?: true, if(p[accentMigrated]!=true&&p[accent]==0xFFFF0000L) DEFAULT_ACCENT else opaque(p[accent] ?: DEFAULT_ACCENT), p[session] ?: "main", backgroundChoice(p[background] ?: DEFAULT_BACKGROUND).id, p[touch] ?: true, puzzle(p[event] ?: "333").id, p[vignette] ?: true, p[wallpaper] ?: "", (p[opacity] ?: 35).coerceIn(0,100), p[motion] ?: true, p[uiFont] ?: "sans", p[timerFont] ?: "sans") }
    suspend fun update(s: Settings) { store.edit { p -> p[dark]=s.dark;p[inspection]=s.inspection;p[hold]=s.holdMs;p[duration]=s.inspectionMs;p[splits]=s.splits;p[digits]=s.digits;p[hide]=s.hideTime;p[cube]=s.cube;p[previewMigrated]=true;p[stats]=s.showStats;p[awake]=s.keepAwake;p[vibration]=s.vibration;p[focus]=s.focus;p[accent]=opaque(s.accent);p[accentMigrated]=true;p[session]=s.sessionId;p[background]=backgroundChoice(s.backgroundId).id;p[touch]=s.touchIndicator;p[event]=puzzle(s.puzzleId).id;p[vignette]=s.vignette;p[wallpaper]=s.wallpaper;p[opacity]=s.wallpaperOpacity.coerceIn(0,100);p[motion]=s.tabMotion;p[uiFont]=s.uiFont;p[timerFont]=s.timerFont } }
}
