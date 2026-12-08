package io.khube.android

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.khube.core.*
import io.khube.core.Result as SolveResult
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collect
import kotlin.math.*
import kotlin.random.Random

class MainActivity : ComponentActivity() {
    private val model: KhubeModel by viewModels()
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val s by model.settings.collectAsStateWithLifecycle()
            SideEffect { if(s.keepAwake) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
            val primary=Color(s.accent.toInt())
            val scheme=if(s.dark) darkColorScheme(primary=primary,background=Color(0xFF1D1C1A),surface=Color(0xFF272622),onBackground=Color(0xFFF4F1E9),onSurface=Color(0xFFF4F1E9)) else lightColorScheme(primary=primary,background=Color(0xFFF5F2EB),surface=Color(0xFFFFFCF5),onBackground=Color(0xFF24211D),onSurface=Color(0xFF24211D))
            val base = Typography()
            val mono = FontFamily.Monospace
            val typography = Typography(displayLarge=base.displayLarge.copy(fontFamily=mono), displayMedium=base.displayMedium.copy(fontFamily=mono), displaySmall=base.displaySmall.copy(fontFamily=mono), headlineLarge=base.headlineLarge.copy(fontFamily=mono), headlineMedium=base.headlineMedium.copy(fontFamily=mono), headlineSmall=base.headlineSmall.copy(fontFamily=mono), titleLarge=base.titleLarge.copy(fontFamily=mono), titleMedium=base.titleMedium.copy(fontFamily=mono), titleSmall=base.titleSmall.copy(fontFamily=mono), bodyLarge=base.bodyLarge.copy(fontFamily=mono), bodyMedium=base.bodyMedium.copy(fontFamily=mono), bodySmall=base.bodySmall.copy(fontFamily=mono), labelLarge=base.labelLarge.copy(fontFamily=mono), labelMedium=base.labelMedium.copy(fontFamily=mono), labelSmall=base.labelSmall.copy(fontFamily=mono))
            MaterialTheme(colorScheme=scheme,typography=typography){ KhubeApp(model,s) }
        }
    }
    override fun onStop(){ super.onStop(); if(!isChangingConfigurations) model.interrupt() }
}
private enum class Tab(val label:String,val glyph:String){ TIMER("Chrono","◷"),HISTORY("Historique","≡"),STATS("Stats","▥"),TRAINING("CFOP","▦"),SETTINGS("Réglages","⚙") }
private fun avgText(results:List<SolveResult>,n:Int,digits:Int=2):String=average(results,n)?.let{if(it.isFinite())formatTime(it.toLong(),digits)else "DNF"}?:"—"
private fun status(f:KhubeModel.Frame):String=when(f.phase){Phase.IDLE->"Maintiens puis relâche";Phase.HOLDING->"Maintiens";Phase.ARMED->"Prêt";Phase.INSPECTION->"Inspection";Phase.RUNNING->"Touche pour arrêter / étape";Phase.FINISHED->if(f.pending)"Enregistrement…" else "Terminé"}
@Composable
private fun KhubeApp(model:KhubeModel,s:Settings){
    var tab by rememberSaveable{mutableStateOf(Tab.TIMER)}
    val frame by model.frame.collectAsStateWithLifecycle()
    val sessions by model.sessions.collectAsStateWithLifecycle()
    val solves by model.solves.collectAsStateWithLifecycle()
    val active=sessions.firstOrNull{it.id==s.sessionId}?:sessions.firstOrNull()
    val history=solves.filter{it.sessionId==active?.id}
    val training by model.trainingCase.collectAsStateWithLifecycle()
    val record by model.record.collectAsStateWithLifecycle()
    val error by model.error.collectAsStateWithLifecycle()
    val notice by model.notice.collectAsStateWithLifecycle()
    val busy=frame.phase !in listOf(Phase.IDLE,Phase.FINISHED)||frame.pending
    val focus=s.focus && (tab==Tab.TIMER||tab==Tab.TRAINING) && frame.phase in listOf(Phase.ARMED,Phase.RUNNING)
    val haptic=LocalHapticFeedback.current
    LaunchedEffect(model){while(true){withFrameNanos{model.pulse()}}}
    LaunchedEffect(s.vibration){model.inspectionAlert.collect{if(s.vibration)haptic.performHapticFeedback(HapticFeedbackType.LongPress)}}
    BackHandler(busy||training!=null||tab!=Tab.TIMER){if(busy)model.cancel()else if(training!=null)model.stopTraining()else tab=Tab.TIMER}
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)){
        Scaffold(containerColor=MaterialTheme.colorScheme.background,bottomBar={
            // Reserve the navigation height so the timer never jumps when focus starts.
            NavigationBar(modifier=if(focus) Modifier.alpha(0f).clearAndSetSemantics {} else Modifier) {
                Tab.entries.forEach{t->NavigationBarItem(selected=tab==t,onClick={if(!busy){if(t!=Tab.TRAINING)model.stopTraining();tab=t}},icon={Text(t.glyph,fontSize=22.sp)},label={Text(t.label,fontSize=10.sp)},enabled=!busy&&!focus)}
            }
        }){padding->Column(Modifier.fillMaxSize().padding(padding)){
            if(!focus) Row(Modifier.fillMaxWidth().height(56.dp).padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){Text("khûbe",fontWeight=FontWeight.Bold,fontFamily=FontFamily.Monospace,fontSize=22.sp,color=MaterialTheme.colorScheme.primary);Spacer(Modifier.weight(1f));Text(if(tab==Tab.TIMER)active?.name?:"…" else tab.label,style=MaterialTheme.typography.labelLarge,maxLines=1)} else Spacer(Modifier.height(56.dp))
            if(error!=null) Text(error!!,Modifier.padding(8.dp),color=MaterialTheme.colorScheme.error)
            if(notice.isNotEmpty()&&!focus)Text(notice,Modifier.padding(horizontal=16.dp),style=MaterialTheme.typography.bodySmall)
            Box(Modifier.weight(1f).fillMaxWidth()){
                when(tab){
                    Tab.TIMER->TimerScreen(model,s,frame,history,solves,focus)
                    Tab.HISTORY->HistoryScreen(model,history,s)
                    Tab.STATS->StatisticsScreen(history.map{it.result()},s)
                    Tab.TRAINING->TrainingScreen(model,s,frame,focus)
                    Tab.SETTINGS->SettingsScreen(model,s,sessions,active)
                }
            }
        }}
        if(record!=null) key(record){ RecordOverlay{model.dismissRecord()} }
    }
}
@Composable
private fun TimerTouch(model:KhubeModel,frame:KhubeModel.Frame,s:Settings,modifier:Modifier=Modifier){
    val haptic=LocalHapticFeedback.current
    val currentSettings by rememberUpdatedState(s)
    val color=when(frame.phase){Phase.HOLDING->Color(0xFFFF5555);Phase.ARMED->Color(0xFF42C977);else->MaterialTheme.colorScheme.onBackground}
    val display=when{
        frame.remaining!=null -> when{frame.remaining<=-2000->"DNF";frame.remaining<=0->"+2";else->ceil(frame.remaining/1000.0).toInt().toString()}
        frame.phase==Phase.RUNNING&&s.hideTime->"•••"
        frame.result!=null&&frame.phase==Phase.FINISHED->formatResult(frame.result,s.digits)
        else->formatTime(frame.elapsed,s.digits)
    }
    BoxWithConstraints(modifier.fillMaxWidth().semantics{contentDescription="Chronomètre, ${status(frame)}, $display"}.pointerInput(model){
        awaitEachGesture{
            val down=awaitFirstDown(requireUnconsumed=false);down.consume();model.press()
            val up=waitForUpOrCancellation();if(up!=null){up.consume();model.release();if(currentSettings.vibration)haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)}else model.cancelGesture()
        }
    },contentAlignment=Alignment.Center){
        val size=(maxWidth.value/(max(5,display.length)*.65f)).coerceIn(34f,82f)
        Column(horizontalAlignment=Alignment.CenterHorizontally){Text(display,fontFamily=FontFamily.Monospace,fontSize=size.sp,fontWeight=FontWeight.Medium,color=color,maxLines=1);Text(status(frame),style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant,textAlign=TextAlign.Center)}
    }
}
@Composable
private fun TimerScreen(model:KhubeModel,s:Settings,frame:KhubeModel.Frame,history:List<SolveRow>,all:List<SolveRow>,focus:Boolean){
    val scramble by model.scramble.collectAsStateWithLifecycle()
    val cube=remember(scramble){Cube.solved().apply(parseAlg(scramble))}
    val canChange=frame.phase in listOf(Phase.IDLE,Phase.FINISHED)&&!frame.pending
    var manual by rememberSaveable{mutableStateOf(false)};var input by rememberSaveable{mutableStateOf("")}
    val results=history.map{it.result()}
    BoxWithConstraints(Modifier.fillMaxSize().padding(horizontal=14.dp)){
        val compact=maxHeight<430.dp
        val tiny=maxHeight<320.dp
        Column(Modifier.fillMaxSize(),horizontalAlignment=Alignment.CenterHorizontally){
            Box(Modifier.fillMaxWidth().height(if(tiny)48.dp else if(compact)70.dp else 104.dp),contentAlignment=Alignment.Center){if(!focus)Column(horizontalAlignment=Alignment.CenterHorizontally){Text("MÉLANGE D’ENTRAÎNEMENT · 3×3",style=MaterialTheme.typography.labelSmall);Text(scramble,fontFamily=FontFamily.Monospace,fontSize=if(compact)13.sp else 16.sp,textAlign=TextAlign.Center);if(!compact)Text("Mouvements aléatoires — non WCA",style=MaterialTheme.typography.labelSmall)}}
            if(s.cube&&!compact){Box(Modifier.height(102.dp).fillMaxWidth(),contentAlignment=Alignment.Center){if(!focus)CubeNet(cube,Modifier.width(150.dp).height(98.dp))}}
            TimerTouch(model,frame,s,Modifier.weight(1f))
            Box(Modifier.fillMaxWidth().height(if(tiny)46.dp else if(compact)78.dp else 150.dp),contentAlignment=Alignment.Center){if(!focus)Column(horizontalAlignment=Alignment.CenterHorizontally){
                if(s.showStats){Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){Metric("PB",formatTime(bestSingle(all.map{it.result()}),s.digits));Metric("ao5",avgText(results,5,s.digits));Metric("ao12",avgText(results,12,s.digits))};if(!compact){Spacer(Modifier.height(8.dp));Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){Metric("ao50",avgText(results,50,s.digits));Metric("ao100",avgText(results,100,s.digits));Metric("Essais",results.size.toString())}}}
                if(!compact&&history.isNotEmpty())Text(history.takeLast(5).joinToString("   "){formatResult(it.result(),s.digits)},style=MaterialTheme.typography.labelMedium,maxLines=1)
            }}
            Box(Modifier.height(if(tiny)36.dp else 48.dp).fillMaxWidth(),contentAlignment=Alignment.Center){if(!focus)Row(horizontalArrangement=Arrangement.Center,verticalAlignment=Alignment.CenterVertically){if(canChange){TextButton(onClick={model.newScramble()}){Text("Mélange ↻")};TextButton(onClick={input="";manual=true}){Text("Saisir")};history.lastOrNull()?.let{r->TextButton(onClick={model.setPenalty(r,if(r.penalty==Penalty.PLUS_TWO.name)Penalty.NONE else Penalty.PLUS_TWO)}){Text("+2")};TextButton(onClick={model.setPenalty(r,if(r.penalty==Penalty.DNF.name)Penalty.NONE else Penalty.DNF)}){Text("DNF")}}}else TextButton(onClick={model.cancel()},enabled=!frame.pending){Text("Annuler")}}}
        }
    }
    if(manual){val ms=input.replace(',','.').toDoubleOrNull()?.takeIf{it.isFinite()&&it>0&&it<=86400}?.let{(it*1000).roundToLong()};AlertDialog(onDismissRequest={manual=false},title={Text("Saisie manuelle")},text={OutlinedTextField(input,{input=it},label={Text("Temps en secondes")},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Decimal),singleLine=true)},confirmButton={TextButton(enabled=ms!=null,onClick={ms?.let(model::addManual);manual=false}){Text("Enregistrer")}},dismissButton={TextButton(onClick={manual=false}){Text("Annuler")}})}
}
@Composable private fun Metric(name:String,value:String){Column(horizontalAlignment=Alignment.CenterHorizontally){Text(name,style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.onSurfaceVariant);Text(value,fontFamily=FontFamily.Monospace,fontSize=19.sp,fontWeight=FontWeight.Medium)}}
private val faceColors=mapOf(Face.U to Color.White,Face.D to Color(0xFFFFD83D),Face.F to Color(0xFF00C85F),Face.B to Color(0xFF2E6BFF),Face.R to Color(0xFFFF4D4F),Face.L to Color(0xFFFF8A2A))
@Composable private fun CubeNet(cube:Cube,modifier:Modifier=Modifier){
    Canvas(modifier.semantics{contentDescription="Cube 2D"}){val cell=min(size.width/12f,size.height/9f);val x=(size.width-12*cell)/2;val y=(size.height-9*cell)/2;val places=mapOf(Face.U to (3 to 0),Face.L to (0 to 3),Face.F to (3 to 3),Face.R to (6 to 3),Face.B to (9 to 3),Face.D to (3 to 6));for((f,p) in places){for(i in 0..8){val left=x+(p.first+i%3)*cell;val top=y+(p.second+i/3)*cell;drawRect(Color(0xFF151716),Offset(left,top),Size(cell,cell));val gap=cell*.07f;drawRoundRect(faceColors.getValue(cube.faceColor(f,i/3,i%3)),Offset(left+gap,top+gap),Size(cell-2*gap,cell-2*gap),cornerRadius=androidx.compose.ui.geometry.CornerRadius(cell*.12f))}}}
}
@Composable private fun HistoryScreen(model:KhubeModel,history:List<SolveRow>,s:Settings){
    var selected by remember{mutableStateOf<SolveRow?>(null)};var remove by remember{mutableStateOf<SolveRow?>(null)};var comment by rememberSaveable{mutableStateOf("")};var sort by rememberSaveable{mutableStateOf(false)}
    Column(Modifier.fillMaxSize().padding(horizontal=16.dp)){
        Row(verticalAlignment=Alignment.CenterVertically){Text("${history.size} résolutions",style=MaterialTheme.typography.titleMedium);Spacer(Modifier.weight(1f));TextButton(onClick={sort=!sort}){Text(if(sort)"Meilleurs" else "Récents")}}
        if(history.isEmpty())Text("Aucune résolution enregistrée.",Modifier.padding(top=24.dp))
        LazyColumn{items(if(sort)history.sortedBy{it.result().effective}else history.asReversed(),key={it.id}){r->Row(Modifier.fillMaxWidth().clickable{selected=r;comment=r.comment}.padding(vertical=13.dp),verticalAlignment=Alignment.CenterVertically){Text(formatResult(r.result(),s.digits),fontFamily=FontFamily.Monospace,fontWeight=FontWeight.Bold,fontSize=21.sp,modifier=Modifier.width(94.dp));Column(Modifier.weight(1f)){Text(r.scramble,maxLines=2,fontSize=12.sp);if(r.comment.isNotBlank())Text(r.comment,maxLines=1,style=MaterialTheme.typography.labelSmall)};Text("›",Modifier.padding(start=8.dp))};HorizontalDivider()}}
    }
    selected?.let{r->AlertDialog(onDismissRequest={selected=null},title={Text(formatResult(r.result(),s.digits))},text={Column(verticalArrangement=Arrangement.spacedBy(12.dp)){Text(r.scramble,fontFamily=FontFamily.Monospace);Text(java.text.DateFormat.getDateTimeInstance().format(java.util.Date(r.date)));if(r.splits.isNotEmpty())Text("Étapes : "+r.result().splits.joinToString(" · "){formatTime(it,s.digits)});OutlinedTextField(comment,{comment=it},label={Text("Commentaire")});Row{Penalty.entries.forEach{p->TextButton(onClick={model.setPenalty(r,p);selected=null}){Text(when(p){Penalty.NONE->"OK";Penalty.PLUS_TWO->"+2";Penalty.DNF->"DNF"})}}};TextButton(onClick={selected=null;remove=r}){Text("Supprimer",color=MaterialTheme.colorScheme.error)}}},confirmButton={TextButton(onClick={model.comment(r,comment);selected=null}){Text("Enregistrer")}},dismissButton={TextButton(onClick={selected=null}){Text("Fermer")}})}
    remove?.let{r->AlertDialog(onDismissRequest={remove=null},title={Text("Supprimer cette résolution ?")},confirmButton={TextButton(onClick={model.remove(r);remove=null}){Text("Supprimer")}},dismissButton={TextButton(onClick={remove=null}){Text("Annuler")}})}
}
@Composable private fun StatisticsScreen(history:List<SolveResult>,s:Settings){
    val valid=history.map{it.effective}.filter{it.isFinite()};val med=valid.sorted().let{if(it.isEmpty())null else (it[(it.size-1)/2]+it[it.size/2])/2}
    fun fmt(x:Double?)=x?.let{if(it.isFinite())formatTime(it.toLong(),s.digits)else "DNF"}?:"—"
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(18.dp)){
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){Metric("PB",formatTime(bestSingle(history),s.digits));Metric("Moyenne",fmt(valid.takeIf{it.isNotEmpty()}?.average()));Metric("Médiane",fmt(med))}
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){Metric("Résolutions",history.size.toString());Metric("DNF",history.count{it.penalty==Penalty.DNF}.toString());Metric("Écart-type",fmt(standardDeviation(history)))}
        for(group in listOf(listOf(3,5,12),listOf(50,100,1000)))Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){group.forEach{Metric(if(it==3)"mo3" else "ao$it",avgText(history,it,s.digits))}}
        HorizontalDivider();Text("Évolution",style=MaterialTheme.typography.titleMedium);LineChart(history)
        Text("Répartition",style=MaterialTheme.typography.titleMedium);Histogram(valid)
        Text("Les DNF sont exclus de la moyenne simple et conservés dans les moyennes tronquées.",style=MaterialTheme.typography.bodySmall)
    }
}
@Composable private fun LineChart(history:List<SolveResult>){
    val values=history.takeLast(100).map{it.effective.takeIf(Double::isFinite)};val color=MaterialTheme.colorScheme.primary;val ink=MaterialTheme.colorScheme.onSurfaceVariant
    if(values.none{it!=null}){Text("Pas encore de données.");return}
    val valid=values.filterNotNull();val min=valid.minOrNull()!!;val max=valid.maxOrNull()!!;var pick by remember(values){mutableIntStateOf(values.indexOfLast{it!=null})}
    val range=(max-min).coerceAtLeast(1.0)
    Canvas(Modifier.fillMaxWidth().height(170.dp).pointerInput(values){awaitEachGesture{val d=awaitFirstDown();pick=((d.position.x-12)/(size.width-24).coerceAtLeast(1)*(values.size-1)).roundToInt().coerceIn(0,values.lastIndex);d.consume();waitForUpOrCancellation()}}){val w=(size.width-24).coerceAtLeast(1f);val h=(size.height-24).coerceAtLeast(1f);fun p(i:Int,v:Double):Offset { return Offset(12+w*i/(values.size-1).coerceAtLeast(1),12+h*(1-(v-min)/range).toFloat()) };for(i in 0..4)drawLine(ink.copy(alpha=.18f),Offset(12f,12+h*i/4),Offset(size.width-12,12+h*i/4));for(i in 1 until values.size){val a=values[i-1];val b=values[i];if(a!=null&&b!=null)drawLine(color,p(i-1,a),p(i,b),3f)};values.forEachIndexed{i,v->if(v!=null)drawCircle(color,if(i==pick)6f else 2.5f,p(i,v))}}
    Text("${formatTime(min.toLong())} – ${formatTime(max.toLong())}  ·  Sélection : ${values.getOrNull(pick)?.let{formatTime(it.toLong())}?:"DNF"}",style=MaterialTheme.typography.labelMedium)
}
@Composable private fun Histogram(values:List<Double>){if(values.isEmpty()){Text("Pas encore de données.");return};val min=values.minOrNull()!!;val span=((values.maxOrNull()!!-min)/10).coerceAtLeast(1.0);val bins=IntArray(10);values.forEach{bins[((it-min)/span).toInt().coerceIn(0,9)]++};val color=MaterialTheme.colorScheme.primary;Canvas(Modifier.fillMaxWidth().height(120.dp)){val w=size.width/10;bins.forEachIndexed{i,n->val h=size.height*n/(bins.maxOrNull()?:1).coerceAtLeast(1);drawRect(color.copy(alpha=.8f),Offset(i*w+2,size.height-h),Size((w-4).coerceAtLeast(0f),h))}};Text("${formatTime(min.toLong())} – ${formatTime(values.maxOrNull()!!.toLong())}",style=MaterialTheme.typography.labelSmall)}
@Composable private fun TrainingScreen(model:KhubeModel,s:Settings,frame:KhubeModel.Frame,focus:Boolean){
    val catalogue by model.catalogue.collectAsStateWithLifecycle();val progress by model.progress.collectAsStateWithLifecycle();val attempts by model.attempts.collectAsStateWithLifecycle();val selected by model.trainingCase.collectAsStateWithLifecycle()
    var family by rememberSaveable{mutableStateOf("F2L")};var slot by rememberSaveable{mutableStateOf("FR")};var onlySelected by rememberSaveable{mutableStateOf(false)};var onlyUnlearned by rememberSaveable{mutableStateOf(false)}
    val prefs=progress.associateBy{it.caseId};val pool=catalogue.filter{prefs[it.id]?.selected==true}
    if(selected==null){Column(Modifier.fillMaxSize().padding(horizontal=12.dp)){
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){listOf("F2L","OLL","PLL","2-look OLL","2-look PLL").forEach{f->TextButton(onClick={family=f},contentPadding=PaddingValues(3.dp)){Text(if(f.startsWith("2-look"))f.replace("2-look ","2 ")else f,color=if(f==family)MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,fontSize=11.sp)}}}
        if(family=="F2L")Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){listOf("FR","FL","BL","BR").forEach{t->FilterChip(selected=t==slot,onClick={slot=t},label={Text(t)})}}
        val cases=catalogue.filter{it.family==family&&(family!="F2L"||it.slot==slot)&&(!onlySelected||prefs[it.id]?.selected==true)&&(!onlyUnlearned||prefs[it.id]?.learned!=true)}
        Row(verticalAlignment=Alignment.CenterVertically){FilterChip(onlySelected,{onlySelected=!onlySelected},{Text("Sélection")});Spacer(Modifier.width(8.dp));FilterChip(onlyUnlearned,{onlyUnlearned=!onlyUnlearned},{Text("À apprendre")});Spacer(Modifier.weight(1f));Text("${cases.count{prefs[it.id]?.learned==true}}/${cases.size}",fontSize=12.sp)}
        Button(onClick={if(pool.isNotEmpty()){val c=pool.random();model.train(c,prefs[c.id]?.preferred?.takeIf{it in c.algorithms}?:c.algorithms.first())}},enabled=pool.isNotEmpty(),modifier=Modifier.fillMaxWidth()){Text("Entraîner ma sélection (${pool.size})")}
        LazyVerticalGrid(columns=GridCells.Adaptive(116.dp),modifier=Modifier.weight(1f),contentPadding=PaddingValues(vertical=10.dp),horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){items(cases,key={it.id}){c->val p=prefs[c.id]?:CaseProgress(c.id);Card(colors=CardDefaults.cardColors(containerColor=if(p.learned)Color(0xFF254D37)else MaterialTheme.colorScheme.surface)){Column(Modifier.clickable{model.train(c,p.preferred.takeIf{it in c.algorithms}?:c.algorithms.first())}.padding(8.dp),horizontalAlignment=Alignment.CenterHorizontally){Text(c.name,fontSize=12.sp,fontWeight=FontWeight.Medium,maxLines=1);val cube=remember(c.id){c.initial().turn("z2")};CubeNet(cube,Modifier.fillMaxWidth().height(62.dp));Row(verticalAlignment=Alignment.CenterVertically){Checkbox(p.selected,{model.mark(p.copy(selected=it))},modifier=Modifier.size(36.dp));Text("Sélect.",fontSize=10.sp)}}}}}
    };return}
    val c=selected!!;val pref=prefs[c.id]?:CaseProgress(c.id);var algorithm by rememberSaveable(c.id){mutableStateOf(pref.preferred.takeIf{it in c.algorithms}?:c.algorithms.first())};var show by rememberSaveable(c.id){mutableStateOf(false)};var memory by rememberSaveable(c.id){mutableStateOf(false)};val canChange=frame.phase in listOf(Phase.IDLE,Phase.FINISHED)&&!frame.pending
    BoxWithConstraints(Modifier.fillMaxSize()) {
    val short=maxHeight<380.dp
    Column(Modifier.fillMaxSize().padding(horizontal=14.dp),horizontalAlignment=Alignment.CenterHorizontally){
        Box(Modifier.fillMaxWidth().height(if(short)54.dp else 110.dp)){if(!focus)Row(Modifier.fillMaxSize(),verticalAlignment=Alignment.CenterVertically){Column(Modifier.weight(1f)){TextButton(enabled=canChange,onClick={model.stopTraining()}){Text("← Catalogue")};Text(c.name,fontWeight=FontWeight.Bold);Text("${c.family} ${c.slot}",fontSize=12.sp);Text("Manuel · non vérifié",fontSize=11.sp)};CubeNet(remember(c.id){c.initial().turn("z2")},Modifier.width(130.dp).height(90.dp))}}
        Box(Modifier.fillMaxWidth().height(if(short)42.dp else 60.dp),contentAlignment=Alignment.Center){if(!focus)Text("Mise en position · blanc dessus\n"+c.setup.joinToString(" "),fontFamily=FontFamily.Monospace,fontSize=11.sp,textAlign=TextAlign.Center)}
        TimerTouch(model,frame,s,Modifier.weight(1f))
        Box(Modifier.fillMaxWidth().height(if(short)70.dp else 170.dp)){if(!focus)Column(Modifier.verticalScroll(rememberScrollState())){Row(verticalAlignment=Alignment.CenterVertically){Checkbox(pref.learned,{model.mark(pref.copy(learned=it))});Text("Appris",fontSize=12.sp);Spacer(Modifier.weight(1f));TextButton(onClick={memory=!memory}){Text(if(memory)"Mémoire" else "Guidé")};TextButton(onClick={show=true},enabled=canChange){Text("▶ Aperçu")}};if(!memory||canChange)c.algorithms.forEachIndexed{i,a->Text((if(i==0)"★ " else "")+a,Modifier.fillMaxWidth().clickable(enabled=canChange){algorithm=a;model.mark(pref.copy(preferred=a));model.train(c,a)}.background(if(a==algorithm)MaterialTheme.colorScheme.primary.copy(alpha=.14f)else Color.Transparent).padding(5.dp),fontFamily=FontFamily.Monospace,fontSize=12.sp)};val a=attempts.filter{it.caseId==c.id};Text("${a.size} essais · PB ${formatTime(a.filter{it.success}.minOfOrNull{it.timeMs})}",fontSize=12.sp)}}
    }
    }
    if(show)AlgorithmPreview(c,algorithm){show=false}
}
@Composable private fun AlgorithmPreview(c:AlgCase,alg:String,close:()->Unit){val turns=remember(alg){physicalNotation(alg)};var step by rememberSaveable(alg){mutableIntStateOf(0)};var play by rememberSaveable(alg){mutableStateOf(false)};val cube=remember(c.id,alg,step){c.initial().apply(turns.take(step)).turn("z2")};LaunchedEffect(play,step){if(play&&step<turns.size){delay(320);step++}else if(step==turns.size)play=false};AlertDialog(onDismissRequest=close,title={Text("Aperçu · ${c.name}")},text={Column(horizontalAlignment=Alignment.CenterHorizontally){Text(alg,fontFamily=FontFamily.Monospace,fontSize=14.sp);CubeNet(cube,Modifier.fillMaxWidth().height(170.dp));Text("$step / ${turns.size} · mouvements physiques",style=MaterialTheme.typography.bodySmall);Slider(step.toFloat(),{step=it.roundToInt();play=false},valueRange=0f..turns.size.toFloat(),steps=(turns.size-1).coerceAtLeast(0));Row{TextButton(onClick={step=0;play=false}){Text("↺")};TextButton(onClick={step=(step-1).coerceAtLeast(0);play=false}){Text("◀")};TextButton(onClick={if(step==turns.size)step=0;play=!play}){Text(if(play)"Pause" else "Lire")};TextButton(onClick={step=(step+1).coerceAtMost(turns.size);play=false}){Text("▶")}}}},confirmButton={TextButton(onClick=close){Text("Fermer")}})}
@Composable private fun SettingsScreen(model:KhubeModel,s:Settings,sessions:List<SessionRow>,active:SessionRow?){
    var name by rememberSaveable{mutableStateOf("")};var rename by remember{mutableStateOf<SessionRow?>(null)};var delete by remember{mutableStateOf<SessionRow?>(null)};var editName by rememberSaveable{mutableStateOf("")};var rgb by rememberSaveable(s.accent){mutableStateOf("%06X".format(s.accent and 0xffffff))}
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
        Text("Sessions",style=MaterialTheme.typography.titleLarge);OutlinedTextField(name,{name=it.take(60)},label={Text("Nom de session")},singleLine=true,modifier=Modifier.fillMaxWidth());Button(enabled=name.isNotBlank(),onClick={model.createSession(name);name=""}){Text("Créer une session")}
        sessions.forEach{r->Row(verticalAlignment=Alignment.CenterVertically){RadioButton(selected=r.id==active?.id,onClick={model.updateSettings(s.copy(sessionId=r.id))});Text(r.name,Modifier.weight(1f),maxLines=1);TextButton(onClick={rename=r;editName=r.name}){Text("Renommer")};if(r.id!="main")TextButton(onClick={delete=r}){Text("Suppr.")}}}
        HorizontalDivider();Text("Chronomètre",style=MaterialTheme.typography.titleLarge)
        Toggle("Inspection 15 s",s.inspection){model.updateSettings(s.copy(inspection=it))};if(s.inspection){Text("Durée : ${s.inspectionMs/1000} s",style=MaterialTheme.typography.bodySmall);Slider(s.inspectionMs/1000f,{model.updateSettings(s.copy(inspectionMs=it.roundToInt()*1000L))},valueRange=5f..30f,steps=24);Toggle("Vibrations à 8 et 12 s",s.vibration){model.updateSettings(s.copy(vibration=it))}}
        Text("Maintien : ${s.holdMs} ms",style=MaterialTheme.typography.bodySmall);Slider(s.holdMs.toFloat(),{model.updateSettings(s.copy(holdMs=(it/50).roundToInt()*50L))},valueRange=0f..1000f,steps=19)
        Text("Étapes manuelles : ${s.splits}",style=MaterialTheme.typography.bodySmall);Slider(s.splits.toFloat(),{model.updateSettings(s.copy(splits=it.roundToInt()))},valueRange=1f..8f,steps=6)
        Toggle("Afficher les millièmes",s.digits==3){model.updateSettings(s.copy(digits=if(it)3 else 2))};Toggle("Masquer le temps en cours",s.hideTime){model.updateSettings(s.copy(hideTime=it))};Toggle("Mode focus",s.focus){model.updateSettings(s.copy(focus=it))};Toggle("Garder l’écran allumé",s.keepAwake){model.updateSettings(s.copy(keepAwake=it))};Toggle("Cube mélangé 2D",s.cube){model.updateSettings(s.copy(cube=it))};Toggle("Statistiques rapides",s.showStats){model.updateSettings(s.copy(showStats=it))}
        HorizontalDivider();Text("Apparence",style=MaterialTheme.typography.titleLarge);Toggle("Thème sombre",s.dark){model.updateSettings(s.copy(dark=it))};Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){listOf(0xffff0000,0xff55c891,0xff6088ff,0xffad74ef,0xffffa442).forEach{c->Box(Modifier.size(36.dp).background(Color(c.toInt()),RoundedCornerShape(18.dp)).border(if(s.accent==c)3.dp else 0.dp,MaterialTheme.colorScheme.onSurface,RoundedCornerShape(18.dp)).clickable{model.updateSettings(s.copy(accent=c))})}}
        OutlinedTextField(rgb,{rgb=it.take(6)},label={Text("Accent hexadécimal (RRGGBB)")},singleLine=true);TextButton(enabled=rgb.matches(Regex("[0-9a-fA-F]{6}")),onClick={model.updateSettings(s.copy(accent=0xff000000L or rgb.toLong(16)))}){Text("Appliquer")}
        HorizontalDivider();Text("Khûbe 0.5.0-alpha01",style=MaterialTheme.typography.titleMedium);Text("Première base native · Android 8+. Bluetooth, 3D et mélanges à état aléatoire : non disponibles dans cette livraison.",style=MaterialTheme.typography.bodySmall)
    }
    rename?.let{r->AlertDialog(onDismissRequest={rename=null},title={Text("Renommer")},text={OutlinedTextField(editName,{editName=it.take(60)},singleLine=true)},confirmButton={TextButton(onClick={model.renameSession(r,editName);rename=null},enabled=editName.isNotBlank()){Text("Enregistrer")}},dismissButton={TextButton(onClick={rename=null}){Text("Annuler")}})}
    delete?.let{r->AlertDialog(onDismissRequest={delete=null},title={Text("Supprimer ${r.name} et ses résolutions ?")},confirmButton={TextButton(onClick={model.removeSession(r);delete=null}){Text("Supprimer")}},dismissButton={TextButton(onClick={delete=null}){Text("Annuler")}})}
}
@Composable private fun Toggle(label:String,checked:Boolean,change:(Boolean)->Unit){Row(Modifier.fillMaxWidth().heightIn(min=48.dp),verticalAlignment=Alignment.CenterVertically){Text(label,Modifier.weight(1f));Switch(checked,onCheckedChange=change)}}
@Composable private fun RecordOverlay(close:()->Unit){val t=remember{Animatable(0f)};val particles=remember{List(48){Random.nextFloat() to Random.nextFloat()}};val primary=MaterialTheme.colorScheme.primary;LaunchedEffect(Unit){t.animateTo(1f,tween(2300));delay(1100);close()};Box(Modifier.fillMaxSize()){Canvas(Modifier.fillMaxSize()){particles.forEachIndexed{i,(a,b)->val x=(.5f+(a-.5f)*t.value*1.5f)*size.width;val y=(.25f-.3f*sin(t.value*PI).toFloat()+t.value*t.value*(.65f+b*.35f))*size.height;drawRect(listOf(primary,Color(0xFFFFD83D),Color(0xFF48BE8C),Color(0xFF86A5FF))[i%4].copy(alpha=(1-t.value).coerceIn(0f,1f)),Offset(x,y),Size(7.dp.toPx(),10.dp.toPx()))}};Surface(Modifier.align(Alignment.TopCenter).padding(start=20.dp,top=80.dp,end=20.dp),shape=RoundedCornerShape(18.dp),tonalElevation=8.dp){Text("✦ Nouveau record personnel !",Modifier.padding(14.dp),fontWeight=FontWeight.Bold)}}}
