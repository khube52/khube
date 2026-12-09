package io.khube.android

import android.app.Application
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.room.Room
import androidx.room.withTransaction
import android.net.Uri
import io.khube.core.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import java.util.UUID

// A single owner for timing events. The frame loop observes time but never determines solve duration.
class KhubeModel(app: Application) : AndroidViewModel(app) {
    private val db = Room.databaseBuilder(app, KhubeDb::class.java, "khube.db").addMigrations(MIGRATION_1_2).build()
    private val dao = db.dao()
    private val preferences = Preferences(app)
    private val engine = TimerEngine()
    val settings = preferences.flow.stateIn(viewModelScope, SharingStarted.Eagerly, Settings())
    val sessions = dao.sessions().stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())
    val solves = dao.solves().stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())
    val progress = dao.progress().stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())
    val attempts = dao.attempts().stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())
    val catalogue = MutableStateFlow<List<AlgCase>>(emptyList())
    val scramble = MutableStateFlow(puzzleScramble("333"))
    val lastSaved=MutableStateFlow<SolveRow?>(null)
    private var scramblePuzzle="333"
    private var activePuzzle="333"
    val frame = MutableStateFlow(Frame())
    val notice = MutableStateFlow("")
    val record = MutableStateFlow<Long?>(null)
    val inspectionAlert = MutableSharedFlow<Int>(extraBufferCapacity = 8)
    private var nextScramble: Pair<String,String>? = null
    private var recorded = false
    private var training: AlgCase? = null
    private var trainingAlg = ""
    private var activeSession = "main"
    private var writePending = false
    val trainingCase = MutableStateFlow<AlgCase?>(null)
    val error = MutableStateFlow<String?>(null)
    data class Frame(val phase: Phase = Phase.IDLE, val elapsed: Long = 0, val remaining: Long? = null, val result: io.khube.core.Result? = null, val pending: Boolean = false)
    init {
        viewModelScope.launch {
            runCatching { dao.seed(SessionRow("main", "Session principale", 0)) }.onFailure { error.value = "Stockage indisponible : ${it.message}" }
        }
        viewModelScope.launch(Dispatchers.IO) { runCatching { readCatalog(app.assets.open("cfop.tsv").bufferedReader().use { it.readText() }) }.onSuccess { catalogue.value=it }.onFailure { error.value="Catalogue indisponible : ${it.message}" } }
        viewModelScope.launch { settings.map{it.puzzleId}.distinctUntilChanged().collect{id->if(scramblePuzzle!=id){scramblePuzzle=id;nextScramble=null;lastSaved.value=null;cancel();advanceScramble()}} }
        prepareNext()
    }
    private fun config() = settings.value.let { TimerConfig(if (training != null) false else it.inspection, it.inspectionMs, it.holdMs, if (training != null) 1 else it.splits) }
    private fun uuid() = UUID.randomUUID().toString()
    private fun now() = SystemClock.elapsedRealtime()
    private fun paint(t: Long = now()) { frame.value = Frame(engine.phase,engine.elapsed(t),engine.inspectionRemaining(t),engine.result,writePending) }
    fun pulse() { val t=now(); engine.tick(t).forEach { inspectionAlert.tryEmit(it) }; paint(t) }
    fun press() {
        if (writePending || sessions.value.isEmpty() || (training==null && settings.value.puzzleId!=scramblePuzzle)) return
        if (engine.phase == Phase.FINISHED) { engine.reset(); recorded=false }; if(engine.phase==Phase.IDLE)lastSaved.value=null
        if (engine.phase == Phase.IDLE) { engine.config=config(); activeSession=selectedSessionId();activePuzzle=scramblePuzzle }
        engine.press(now()); finish(); paint()
    }
    fun release() { if (writePending) return; engine.release(now()); finish();paint() }
    fun cancelGesture() { engine.cancelGesture();paint() }
    fun cancel() { if (!writePending) { engine.reset(); recorded=false; paint() } }
    fun interrupt() { if (engine.phase !in listOf(Phase.IDLE,Phase.FINISHED)) { cancel();notice.value="Tentative interrompue (application en arrière-plan)." } }
    private fun selectedSessionId() = settings.value.sessionId.takeIf { id -> sessions.value.any { it.id==id } } ?: "main"
    private fun prepareNext() { val id=scramblePuzzle;viewModelScope.launch { val value=withContext(Dispatchers.Default){puzzleScramble(id)};if(id==scramblePuzzle)nextScramble=id to value } }
    private fun advanceScramble() { scramble.value=nextScramble?.takeIf{it.first==scramblePuzzle}?.second ?: puzzleScramble(scramblePuzzle); nextScramble=null;prepareNext() }
    fun newScramble() { if (!writePending && engine.phase in listOf(Phase.IDLE,Phase.FINISHED)) { lastSaved.value=null;cancel();advanceScramble() } }
    private fun saveResult(r: io.khube.core.Result, mix: String, case: AlgCase?, alg: String, sessionId: String, puzzleId:String) {
        writePending=true;paint()
        viewModelScope.launch {
            try {
                if (case != null) dao.insert(AttemptRow(uuid(),case.id,System.currentTimeMillis(),r.timeMs,"manual",r.penalty!=Penalty.DNF,alg))
                else {
                    val previous=dao.allSolves().filter{it.puzzleId==puzzleId}.map(SolveRow::result)
                    val row=SolveRow(uuid(),sessionId,System.currentTimeMillis(),r.timeMs,r.penalty.name,mix,splits=r.splits.joinToString(","),puzzleId=puzzleId)
                    dao.insert(row);lastSaved.value=row
                    if (isNewRecord(previous,r)) record.value=System.currentTimeMillis()
                }
            } catch (e: Exception) { error.value="Enregistrement impossible : ${e.message}" }
            finally { writePending=false;paint() }
        }
    }
    private fun finish() { val r=engine.result ?: return; if (engine.phase!=Phase.FINISHED || recorded) return; recorded=true; saveResult(r,scramble.value,training,trainingAlg,activeSession,activePuzzle); if(training==null) advanceScramble() }
    fun addManual(ms: Long) { if (settings.value.puzzleId!=scramblePuzzle || ms <= 0 || ms > 86_400_000 || writePending || training!=null || engine.phase !in listOf(Phase.IDLE,Phase.FINISHED)) return;engine.reset(); recorded=false; saveResult(io.khube.core.Result(ms,Penalty.NONE),scramble.value,null,"",selectedSessionId(),scramblePuzzle);advanceScramble() }
    fun updateSettings(s: Settings) { if (engine.phase in listOf(Phase.IDLE,Phase.FINISHED) && !writePending) viewModelScope.launch { preferences.update(s) } }
    fun createSession(name:String) { if (name.isBlank() || name.length>60 || writePending) return; viewModelScope.launch { val row=SessionRow(uuid(),name.trim(),System.currentTimeMillis());dao.insert(row);preferences.update(settings.value.copy(sessionId=row.id));cancel() } }
    fun renameSession(row:SessionRow,name:String) { if (name.isNotBlank()&&name.length<=60) viewModelScope.launch { dao.update(row.copy(name=name.trim())) } }
    fun removeSession(row:SessionRow) { if(row.id=="main"||writePending)return;viewModelScope.launch { if(settings.value.sessionId==row.id)preferences.update(settings.value.copy(sessionId="main"));dao.delete(row);cancel() } }
    fun setPenalty(row:SolveRow,p:Penalty) { viewModelScope.launch { val updated=row.copy(penalty=p.name);dao.update(updated);if(lastSaved.value?.id==row.id)lastSaved.value=updated } }
    fun comment(row:SolveRow,text:String) { viewModelScope.launch { dao.update(row.copy(comment=text.take(2000))) } }
    fun remove(row:SolveRow) { viewModelScope.launch { dao.delete(row);if(lastSaved.value?.id==row.id){lastSaved.value=null;cancel();dismissRecord()} } }
    fun mark(row:CaseProgress) { viewModelScope.launch { dao.upsert(row) } }
    fun train(c:AlgCase,alg:String=c.algorithms.first()) { if(writePending)return;lastSaved.value=null;cancel();training=c;trainingAlg=alg;trainingCase.value=c }
    fun stopTraining() { if(writePending)return;cancel();training=null;trainingCase.value=null }
    private fun backupTask(block:suspend ()->String){
        if(writePending||engine.phase !in listOf(Phase.IDLE,Phase.FINISHED))return
        writePending=true;paint()
        viewModelScope.launch{try{notice.value=withContext(Dispatchers.IO){block()}}catch(e:CancellationException){throw e}catch(e:Exception){error.value="Sauvegarde : ${e.message}"}finally{writePending=false;paint()}}
    }
    fun exportBackup(uri:Uri,csv:Boolean)=backupTask{
        val backup=db.withTransaction{Backup(dao.allSessions(),dao.allSolves(),dao.allProgress(),dao.allAttempts())}
        val text=if(csv)backup.csv() else backup.json()
        val resolver=getApplication<Application>().contentResolver
        requireNotNull(resolver.openOutputStream(uri,"wt")){"Impossible d’ouvrir le fichier"}.bufferedWriter(Charsets.UTF_8).use{it.write(text)}
        "Export terminé · ${backup.solves.size} résolutions"
    }
    fun importBackup(uri:Uri)=backupTask{
        val resolver=getApplication<Application>().contentResolver
        val backup=requireNotNull(resolver.openInputStream(uri)){"Impossible de lire le fichier"}.use{Backup.read(it)}
        val count=db.withTransaction{dao.mergeSessions(backup.sessions);val solves=dao.mergeSolves(backup.solves).count{it!=-1L};dao.mergeProgress(backup.progress);val attempts=dao.mergeAttempts(backup.attempts).count{it!=-1L};solves to attempts}
        "Import terminé · ${count.first} résolutions et ${count.second} essais ajoutés"
    }
    fun importWallpaper(uri:Uri)=backupTask{
        val name=WallpaperFiles.importImage(getApplication<Application>(),uri)
        val old=settings.value.wallpaper
        preferences.update(settings.value.copy(wallpaper=name))
        WallpaperFiles.remove(getApplication<Application>(),old)
        "Fond d’écran importé"
    }
    fun removeWallpaper() { viewModelScope.launch { val old=settings.value.wallpaper;preferences.update(settings.value.copy(wallpaper=""));WallpaperFiles.remove(getApplication<Application>(),old) } }
    fun dismissMessage(){ error.value=null;notice.value="" }
    fun dismissRecord() { record.value=null }
}
