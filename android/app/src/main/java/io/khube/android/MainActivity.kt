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
import androidx.compose.ui.text.TextStyle
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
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
            val colors=remember(s.dark,s.backgroundId,s.accent){themeColors(s.dark,s.backgroundId,s.accent)}
            val primary=Color(colors.primary.toInt())
            val onPrimary=Color(colors.onPrimary.toInt())
            val background=Color(colors.background.toInt())
            val surface=Color(colors.surface.toInt())
            val ink=Color(colors.ink.toInt())
            val secondaryInk=Color(colors.secondaryInk.toInt())
            val container=Color(colors.container.toInt())
            val onContainer=Color(colors.onContainer.toInt())
            val outline=Color(colors.outline.toInt())
            val scheme=if(s.dark) darkColorScheme(primary=primary,onPrimary=onPrimary,primaryContainer=container,onPrimaryContainer=onContainer,secondary=primary,onSecondary=onPrimary,secondaryContainer=container,onSecondaryContainer=onContainer,background=background,surface=surface,onBackground=ink,onSurface=ink,onSurfaceVariant=secondaryInk,surfaceVariant=surface,surfaceContainer=surface,outline=outline) else lightColorScheme(primary=primary,onPrimary=onPrimary,primaryContainer=container,onPrimaryContainer=onContainer,secondary=primary,onSecondary=onPrimary,secondaryContainer=container,onSecondaryContainer=onContainer,background=background,surface=surface,onBackground=ink,onSurface=ink,onSurfaceVariant=secondaryInk,surfaceVariant=surface,surfaceContainer=surface,outline=outline)
            val typography=Typography()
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
            BoxWithConstraints(Modifier.fillMaxWidth().height(56.dp).padding(horizontal=12.dp),contentAlignment=Alignment.Center){
                if(!focus){
                    val side=(maxWidth*.25f).coerceAtMost(100.dp)
                    Text("khûbe",Modifier.align(Alignment.CenterStart).width(side),fontWeight=FontWeight.SemiBold,fontSize=21.sp,color=MaterialTheme.colorScheme.onBackground,maxLines=1)
                    Text(if(tab==Tab.TIMER)active?.name?:"…" else tab.label,Modifier.padding(horizontal=side+4.dp).fillMaxWidth(),style=MaterialTheme.typography.titleMedium,textAlign=TextAlign.Center,maxLines=1,overflow=androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                }
            }
            Box(Modifier.weight(1f).fillMaxWidth()){
                when(tab){
                    Tab.TIMER->TimerScreen(model,s,frame,history,solves,focus)
                    Tab.HISTORY->HistoryScreen(model,history,s)
                    Tab.STATS->StatisticsScreen(history,solves,s,sessions)
                    Tab.TRAINING->TrainingScreen(model,s,frame,focus)
                    Tab.SETTINGS->SettingsScreen(model,s,sessions,active)
                }
                val message=error?:notice.takeIf{it.isNotBlank()}
                if(message!=null&&!focus)Surface(Modifier.align(Alignment.TopCenter).padding(8.dp).clickable{model.dismissMessage()},shape=RoundedCornerShape(12.dp),tonalElevation=5.dp){Text(message,Modifier.padding(10.dp),textAlign=TextAlign.Center,style=MaterialTheme.typography.bodySmall,color=if(error!=null)MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface)}
            }
        }}
        if(record!=null) key(record){ RecordOverlay{model.dismissRecord()} }
    }
}
@Composable
private fun TimerTouch(model:KhubeModel,frame:KhubeModel.Frame,s:Settings,modifier:Modifier=Modifier){
    val haptic=LocalHapticFeedback.current
    val currentSettings by rememberUpdatedState(s)
    var touching by remember { mutableStateOf(false) }
    val color=when(frame.phase){Phase.HOLDING->Color(0xFFFF5555);Phase.ARMED->Color(0xFF42C977);else->MaterialTheme.colorScheme.onBackground}
    val display=when{
        frame.remaining!=null -> when{frame.remaining<=-2000->"DNF";frame.remaining<=0->"+2";else->ceil(frame.remaining/1000.0).toInt().toString()}
        frame.phase==Phase.RUNNING&&s.hideTime->"•••"
        frame.result!=null&&frame.phase==Phase.FINISHED->formatResult(frame.result,s.digits)
        else->formatTime(frame.elapsed,s.digits)
    }
    BoxWithConstraints(modifier.fillMaxWidth().semantics{contentDescription="Chronomètre, ${status(frame)}, $display"}.pointerInput(model){
        awaitEachGesture{
            val down=awaitFirstDown(requireUnconsumed=false);down.consume();touching=true
            try {
                model.press()
                val up=waitForUpOrCancellation()
                if(up!=null){up.consume();model.release();if(currentSettings.vibration)haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)}else model.cancelGesture()
            } finally { touching=false }
        }
    },contentAlignment=Alignment.Center){
        val digitsWidth=max(if(s.digits==3) 9 else 8,display.length)
        val size=min(maxWidth.value/(digitsWidth*.57f),maxHeight.value*.50f).coerceIn(22f,88f)
        Text(display,Modifier.fillMaxWidth(),style=TextStyle(fontFamily=FontFamily.SansSerif,fontFeatureSettings="tnum",fontWeight=FontWeight.Light,fontSize=size.sp,textAlign=TextAlign.Center),color=color,maxLines=1,softWrap=false)
        if(maxHeight.value>=size*1.55f+14f)Text(status(frame),Modifier.align(Alignment.Center).offset(y=(size*.73f).dp).fillMaxWidth(),style=MaterialTheme.typography.bodySmall,color=MaterialTheme.colorScheme.onSurfaceVariant,textAlign=TextAlign.Center,maxLines=1)
        if(s.touchIndicator && touching){
            val contact=if(frame.phase==Phase.ARMED)Color(0xFF42C977) else MaterialTheme.colorScheme.primary
            Box(Modifier.matchParentSize().border(2.dp,contact.copy(alpha=.85f),RoundedCornerShape(20.dp)).clearAndSetSemantics {})
            if(maxHeight>=100.dp) Row(Modifier.align(Alignment.TopCenter).padding(top=7.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(6.dp)){
                Box(Modifier.size(7.dp).background(contact,RoundedCornerShape(50)))
                Text("Contact",style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.onBackground)
            }
        }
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
        val band=minOf(maxHeight*.32f,if(s.cube&&!compact)206.dp else 156.dp)
        val timerHeight=(maxHeight-band*2).coerceAtLeast(1.dp)
        val actionHeight=if(tiny)34.dp else 48.dp
        Box(Modifier.fillMaxSize()){
            Box(Modifier.align(Alignment.TopCenter).height(band).fillMaxWidth(),contentAlignment=Alignment.Center){if(!focus)Column(horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center){Text("MÉLANGE D’ENTRAÎNEMENT · 3×3",style=MaterialTheme.typography.labelSmall,textAlign=TextAlign.Center);Text(scramble,fontSize=if(compact)12.sp else 15.sp,textAlign=TextAlign.Center,maxLines=if(tiny)2 else 4);if(!compact)Text("Mouvements aléatoires — non WCA",style=MaterialTheme.typography.labelSmall,textAlign=TextAlign.Center);if(s.cube&&!compact)CubeNet(cube,Modifier.width(140.dp).height(minOf(90.dp,band*.42f)))}}
            TimerTouch(model,frame,s,Modifier.align(Alignment.Center).height(timerHeight))
            Column(Modifier.align(Alignment.BottomCenter).height(band).fillMaxWidth(),horizontalAlignment=Alignment.CenterHorizontally){
                Box(Modifier.weight(1f).fillMaxWidth(),contentAlignment=Alignment.Center){if(!focus&&s.showStats)Column(horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center){
                    MetricRow(listOf("PB" to formatTime(bestSingle(all.map{it.result()}),s.digits),"ao5" to avgText(results,5,s.digits),"ao12" to avgText(results,12,s.digits)))
                    if(!compact&&band>=140.dp){Spacer(Modifier.height(6.dp));MetricRow(listOf("ao50" to avgText(results,50,s.digits),"ao100" to avgText(results,100,s.digits),"Essais" to results.size.toString()))}
                }}
                Box(Modifier.height(actionHeight).fillMaxWidth(),contentAlignment=Alignment.Center){if(!focus)Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.Center,verticalAlignment=Alignment.CenterVertically){if(canChange){TextButton(onClick={model.newScramble()},contentPadding=PaddingValues(horizontal=8.dp)){Text("Mélange ↻")};TextButton(onClick={input="";manual=true},contentPadding=PaddingValues(horizontal=8.dp)){Text("Saisir")};history.lastOrNull()?.let{r->TextButton(onClick={model.setPenalty(r,if(r.penalty==Penalty.PLUS_TWO.name)Penalty.NONE else Penalty.PLUS_TWO)},contentPadding=PaddingValues(horizontal=4.dp)){Text("+2")};TextButton(onClick={model.setPenalty(r,if(r.penalty==Penalty.DNF.name)Penalty.NONE else Penalty.DNF)},contentPadding=PaddingValues(horizontal=4.dp)){Text("DNF")}}}else TextButton(onClick={model.cancel()},enabled=!frame.pending){Text("Annuler")}}}
            }
        }
    }
    if(manual){val ms=input.replace(',','.').toDoubleOrNull()?.takeIf{it.isFinite()&&it>0&&it<=86400}?.let{(it*1000).roundToLong()};AlertDialog(onDismissRequest={manual=false},title={Text("Saisie manuelle")},text={OutlinedTextField(input,{input=it},label={Text("Temps en secondes")},keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Decimal),singleLine=true)},confirmButton={TextButton(enabled=ms!=null,onClick={ms?.let(model::addManual);manual=false}){Text("Enregistrer")}},dismissButton={TextButton(onClick={manual=false}){Text("Annuler")}})}
}
@Composable internal fun Metric(name:String,value:String,modifier:Modifier=Modifier){Column(modifier,horizontalAlignment=Alignment.CenterHorizontally){Text(name,Modifier.fillMaxWidth(),style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.onSurfaceVariant,textAlign=TextAlign.Center,maxLines=1);Text(value,Modifier.fillMaxWidth(),style=TextStyle(fontFamily=FontFamily.SansSerif,fontFeatureSettings="tnum",fontSize=19.sp,fontWeight=FontWeight.Medium,textAlign=TextAlign.Center),maxLines=1)}}
@Composable internal fun MetricRow(values:List<Pair<String,String>>){Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(4.dp)){values.forEach{(n,v)->Metric(n,v,Modifier.weight(1f))}}}
private val faceColors=mapOf(Face.U to Color.White,Face.D to Color(0xFFFFD83D),Face.F to Color(0xFF00C85F),Face.B to Color(0xFF2E6BFF),Face.R to Color(0xFFFF4D4F),Face.L to Color(0xFFFF8A2A))
@Composable private fun CubeNet(cube:Cube,modifier:Modifier=Modifier){
    Canvas(modifier.semantics{contentDescription="Cube 2D"}){val cell=min(size.width/12f,size.height/9f);val x=(size.width-12*cell)/2;val y=(size.height-9*cell)/2;val places=mapOf(Face.U to (3 to 0),Face.L to (0 to 3),Face.F to (3 to 3),Face.R to (6 to 3),Face.B to (9 to 3),Face.D to (3 to 6));for((f,p) in places){for(i in 0..8){val left=x+(p.first+i%3)*cell;val top=y+(p.second+i/3)*cell;drawRect(Color(0xFF151716),Offset(left,top),Size(cell,cell));val gap=cell*.07f;drawRoundRect(faceColors.getValue(cube.faceColor(f,i/3,i%3)),Offset(left+gap,top+gap),Size(cell-2*gap,cell-2*gap),cornerRadius=androidx.compose.ui.geometry.CornerRadius(cell*.12f))}}}
}
@Composable private fun HistoryScreen(model:KhubeModel,history:List<SolveRow>,s:Settings){
    var selected by remember{mutableStateOf<SolveRow?>(null)};var remove by remember{mutableStateOf<SolveRow?>(null)};var comment by rememberSaveable{mutableStateOf("")};var sort by rememberSaveable{mutableStateOf(false)};var filter by rememberSaveable{mutableStateOf("Tous")};var search by rememberSaveable{mutableStateOf("")};val visible=remember(history,sort,filter,search){history.filter{r->(filter=="Tous"||r.penalty==(if(filter=="Valides")Penalty.NONE.name else if(filter=="+2")Penalty.PLUS_TWO.name else Penalty.DNF.name))&&(search.isBlank()||r.scramble.contains(search,true)||r.comment.contains(search,true)||formatResult(r.result(),s.digits).contains(search))}.let{if(sort)it.sortedBy{r->r.result().effective}else it.asReversed()}}
    Column(Modifier.fillMaxSize().padding(horizontal=16.dp)){
        Row(verticalAlignment=Alignment.CenterVertically){Text("${history.size} résolutions",style=MaterialTheme.typography.titleMedium);Spacer(Modifier.weight(1f));TextButton(onClick={sort=!sort}){Text(if(sort)"Meilleurs" else "Récents")}}
        OutlinedTextField(search,{search=it},Modifier.fillMaxWidth(),label={Text("Rechercher un temps, mélange ou commentaire")},singleLine=true)
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(4.dp)){listOf("Tous","Valides","+2","DNF").forEach{f->FilterChip(filter==f,{filter=f},{Text(f,fontSize=11.sp)},modifier=Modifier.weight(1f))}}
        if(visible.isEmpty())Box(Modifier.fillMaxWidth().padding(24.dp),contentAlignment=Alignment.Center){Text(if(history.isEmpty())"Aucune résolution enregistrée." else "Aucun résultat.",textAlign=TextAlign.Center)}
        LazyColumn(Modifier.weight(1f)){items(visible,key={it.id}){r->Row(Modifier.fillMaxWidth().clickable{selected=r;comment=r.comment}.padding(vertical=13.dp),verticalAlignment=Alignment.CenterVertically){Text(formatResult(r.result(),s.digits),fontFamily=FontFamily.SansSerif,fontWeight=FontWeight.Medium,fontSize=21.sp,modifier=Modifier.width(100.dp),textAlign=TextAlign.Center);Column(Modifier.weight(1f)){Text(r.scramble,maxLines=2,fontSize=12.sp);if(r.comment.isNotBlank())Text(r.comment,maxLines=1,style=MaterialTheme.typography.labelSmall)};Text("›",Modifier.padding(start=8.dp))};HorizontalDivider()}}
    }
    selected?.let{r->AlertDialog(onDismissRequest={selected=null},title={Text(formatResult(r.result(),s.digits))},text={Column(verticalArrangement=Arrangement.spacedBy(12.dp)){Text(r.scramble,fontFamily=FontFamily.Monospace);Text(java.text.DateFormat.getDateTimeInstance().format(java.util.Date(r.date)));if(r.splits.isNotEmpty())Text("Étapes : "+r.result().splits.joinToString(" · "){formatTime(it,s.digits)});OutlinedTextField(comment,{comment=it},label={Text("Commentaire")});Row{Penalty.entries.forEach{p->TextButton(onClick={model.setPenalty(r,p);selected=null}){Text(when(p){Penalty.NONE->"OK";Penalty.PLUS_TWO->"+2";Penalty.DNF->"DNF"})}}};TextButton(onClick={selected=null;remove=r}){Text("Supprimer",color=MaterialTheme.colorScheme.error)}}},confirmButton={TextButton(onClick={model.comment(r,comment);selected=null}){Text("Enregistrer")}},dismissButton={TextButton(onClick={selected=null}){Text("Fermer")}})}
    remove?.let{r->AlertDialog(onDismissRequest={remove=null},title={Text("Supprimer cette résolution ?")},confirmButton={TextButton(onClick={model.remove(r);remove=null}){Text("Supprimer")}},dismissButton={TextButton(onClick={remove=null}){Text("Annuler")}})}
}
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
        LazyVerticalGrid(columns=GridCells.Adaptive(116.dp),modifier=Modifier.weight(1f),contentPadding=PaddingValues(vertical=10.dp),horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){items(cases,key={it.id}){c->val p=prefs[c.id]?:CaseProgress(c.id);Card(colors=CardDefaults.cardColors(containerColor=if(p.learned)Color(0xFF254D37)else MaterialTheme.colorScheme.surface)){Column(Modifier.clickable{model.train(c,p.preferred.takeIf{it in c.algorithms}?:c.algorithms.first())}.fillMaxWidth().padding(8.dp),horizontalAlignment=Alignment.CenterHorizontally){Text(c.name,fontSize=12.sp,fontWeight=FontWeight.Medium,maxLines=1);val cube=remember(c.id){c.initial().turn("z2")};CubeNet(cube,Modifier.fillMaxWidth().height(62.dp));Row(verticalAlignment=Alignment.CenterVertically){Checkbox(p.selected,{model.mark(p.copy(selected=it))},modifier=Modifier.size(36.dp));Text("Sélect.",fontSize=10.sp)}}}}}
    };return}
    val c=selected!!;val pref=prefs[c.id]?:CaseProgress(c.id);var algorithm by rememberSaveable(c.id){mutableStateOf(pref.preferred.takeIf{it in c.algorithms}?:c.algorithms.first())};var show by rememberSaveable(c.id){mutableStateOf(false)};var memory by rememberSaveable(c.id){mutableStateOf(false)};val canChange=frame.phase in listOf(Phase.IDLE,Phase.FINISHED)&&!frame.pending
    BoxWithConstraints(Modifier.fillMaxSize()) {
    val short=maxHeight<380.dp
    val band=minOf(maxHeight*.32f,170.dp)
    val timerHeight=(maxHeight-band*2).coerceAtLeast(1.dp)
    Box(Modifier.fillMaxSize().padding(horizontal=14.dp)){
    Column(Modifier.align(Alignment.TopCenter).fillMaxWidth().height(band),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center){
        Box(Modifier.fillMaxWidth().height(minOf(band*.57f,if(short)54.dp else 110.dp))){if(!focus)Row(Modifier.fillMaxSize(),verticalAlignment=Alignment.CenterVertically){Column(Modifier.weight(1f)){TextButton(enabled=canChange,onClick={model.stopTraining()}){Text("← Catalogue")};Text(c.name,fontWeight=FontWeight.Bold);Text("${c.family} ${c.slot}",fontSize=12.sp);Text("Manuel · non vérifié",fontSize=11.sp)};CubeNet(remember(c.id){c.initial().turn("z2")},Modifier.width(130.dp).height(90.dp))}}
        Box(Modifier.fillMaxWidth().height(minOf(band*.40f,if(short)42.dp else 60.dp)),contentAlignment=Alignment.Center){if(!focus)Text("Mise en position · blanc dessus\n"+c.setup.joinToString(" "),fontFamily=FontFamily.Monospace,fontSize=11.sp,textAlign=TextAlign.Center)}
    }
        TimerTouch(model,frame,s,Modifier.align(Alignment.Center).height(timerHeight))
        Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(band)){if(!focus)Column(Modifier.verticalScroll(rememberScrollState())){Row(verticalAlignment=Alignment.CenterVertically){Checkbox(pref.learned,{model.mark(pref.copy(learned=it))});Text("Appris",fontSize=12.sp);Spacer(Modifier.weight(1f));TextButton(onClick={memory=!memory}){Text(if(memory)"Mémoire" else "Guidé")};TextButton(onClick={show=true},enabled=canChange){Text("▶ Aperçu")}};if(!memory||canChange)c.algorithms.forEachIndexed{i,a->Text((if(i==0)"★ " else "")+a,Modifier.fillMaxWidth().clickable(enabled=canChange){algorithm=a;model.mark(pref.copy(preferred=a));model.train(c,a)}.background(if(a==algorithm)MaterialTheme.colorScheme.primary.copy(alpha=.14f)else Color.Transparent).padding(5.dp),fontFamily=FontFamily.Monospace,fontSize=12.sp)};val a=attempts.filter{it.caseId==c.id};Text("${a.size} essais · PB ${formatTime(a.filter{it.success}.minOfOrNull{it.timeMs})}",fontSize=12.sp)}}
    }
    }
    if(show)AlgorithmPreview(c,algorithm){show=false}
}
@Composable private fun AlgorithmPreview(c:AlgCase,alg:String,close:()->Unit){val turns=remember(alg){physicalNotation(alg)};var step by rememberSaveable(alg){mutableIntStateOf(0)};var play by rememberSaveable(alg){mutableStateOf(false)};val cube=remember(c.id,alg,step){c.initial().apply(turns.take(step)).turn("z2")};LaunchedEffect(play,step){if(play&&step<turns.size){delay(320);step++}else if(step==turns.size)play=false};AlertDialog(onDismissRequest=close,title={Text("Aperçu · ${c.name}")},text={Column(horizontalAlignment=Alignment.CenterHorizontally){Text(alg,fontFamily=FontFamily.Monospace,fontSize=14.sp);CubeNet(cube,Modifier.fillMaxWidth().height(170.dp));Text("$step / ${turns.size} · mouvements physiques",style=MaterialTheme.typography.bodySmall);Slider(step.toFloat(),{step=it.roundToInt();play=false},valueRange=0f..turns.size.toFloat(),steps=(turns.size-1).coerceAtLeast(0));Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.Center){TextButton(onClick={step=0;play=false}){Text("↺")};TextButton(onClick={step=(step-1).coerceAtLeast(0);play=false}){Text("◀")};TextButton(onClick={if(step==turns.size)step=0;play=!play}){Text(if(play)"Pause" else "Lire")};TextButton(onClick={step=(step+1).coerceAtMost(turns.size);play=false}){Text("▶")}}}},confirmButton={TextButton(onClick=close){Text("Fermer")}})}
@Composable private fun SettingsScreen(model:KhubeModel,s:Settings,sessions:List<SessionRow>,active:SessionRow?){
    var name by rememberSaveable{mutableStateOf("")};var rename by remember{mutableStateOf<SessionRow?>(null)};var delete by remember{mutableStateOf<SessionRow?>(null)};var editName by rememberSaveable{mutableStateOf("")};var rgb by rememberSaveable(s.accent){mutableStateOf("%06X".format(s.accent and 0xffffff))}
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
        Text("Sessions",style=MaterialTheme.typography.titleLarge);OutlinedTextField(name,{name=it.take(60)},label={Text("Nom de session")},singleLine=true,modifier=Modifier.fillMaxWidth());Button(enabled=name.isNotBlank(),onClick={model.createSession(name);name=""}){Text("Créer une session")}
        sessions.forEach{r->Row(verticalAlignment=Alignment.CenterVertically){RadioButton(selected=r.id==active?.id,onClick={model.updateSettings(s.copy(sessionId=r.id))});Text(r.name,Modifier.weight(1f),maxLines=1);TextButton(onClick={rename=r;editName=r.name}){Text("Renommer")};if(r.id!="main")TextButton(onClick={delete=r}){Text("Suppr.")}}}
        HorizontalDivider();BackupControls(model);HorizontalDivider();Text("Chronomètre",style=MaterialTheme.typography.titleLarge)
        Toggle("Inspection 15 s",s.inspection){model.updateSettings(s.copy(inspection=it))};if(s.inspection){Text("Durée : ${s.inspectionMs/1000} s",style=MaterialTheme.typography.bodySmall);Slider(s.inspectionMs/1000f,{model.updateSettings(s.copy(inspectionMs=it.roundToInt()*1000L))},valueRange=5f..30f,steps=24);Toggle("Vibrations à 8 et 12 s",s.vibration){model.updateSettings(s.copy(vibration=it))}}
        Text("Maintien : ${s.holdMs} ms",style=MaterialTheme.typography.bodySmall);Slider(s.holdMs.toFloat(),{model.updateSettings(s.copy(holdMs=(it/50).roundToInt()*50L))},valueRange=0f..1000f,steps=19)
        Text("Étapes manuelles : ${s.splits}",style=MaterialTheme.typography.bodySmall);Slider(s.splits.toFloat(),{model.updateSettings(s.copy(splits=it.roundToInt()))},valueRange=1f..8f,steps=6)
        Toggle("Afficher les millièmes",s.digits==3){model.updateSettings(s.copy(digits=if(it)3 else 2))};Toggle("Masquer le temps en cours",s.hideTime){model.updateSettings(s.copy(hideTime=it))};Toggle("Mode focus",s.focus){model.updateSettings(s.copy(focus=it))};Toggle("Indicateur de contact",s.touchIndicator){model.updateSettings(s.copy(touchIndicator=it))};Toggle("Garder l’écran allumé",s.keepAwake){model.updateSettings(s.copy(keepAwake=it))};Toggle("Cube mélangé 2D",s.cube){model.updateSettings(s.copy(cube=it))};Toggle("Statistiques rapides",s.showStats){model.updateSettings(s.copy(showStats=it))}
        HorizontalDivider();Text("Apparence",style=MaterialTheme.typography.titleLarge)
        Toggle("Thème sombre",s.dark){model.updateSettings(s.copy(dark=it))}
        Text("Palette de couleurs",style=MaterialTheme.typography.titleMedium)
        ChoiceSwatches(accents.map{Swatch(it.name,it.rgb,s.accent==it.rgb){model.updateSettings(s.copy(accent=it.rgb))}})
        OutlinedTextField(rgb,{rgb=it.take(6)},label={Text("Accent hexadécimal (RRGGBB)")},singleLine=true,modifier=Modifier.fillMaxWidth())
        TextButton(enabled=rgb.matches(Regex("[0-9a-fA-F]{6}")),onClick={model.updateSettings(s.copy(accent=0xff000000L or rgb.toLong(16)))}){Text("Appliquer")}
        Text("Fond uni",style=MaterialTheme.typography.titleMedium)
        ChoiceSwatches(backgrounds.map{Swatch(it.name,it.color(s.dark),s.backgroundId==it.id){model.updateSettings(s.copy(backgroundId=it.id))}})
        Text("Le fond et la palette sont indépendants. Les couleurs d’accent s’adaptent au contraste du thème.",style=MaterialTheme.typography.bodySmall)
        TextButton(onClick={model.updateSettings(s.copy(accent=DEFAULT_ACCENT,backgroundId=DEFAULT_BACKGROUND))}){Text("Restaurer les couleurs par défaut")}
        HorizontalDivider();Text("Khûbe 0.5.0-alpha02",style=MaterialTheme.typography.titleMedium);Text("Android 8+. Historique et statistiques avancées. Bluetooth, 3D et mélanges à état aléatoire : à venir.",style=MaterialTheme.typography.bodySmall)
    }
    rename?.let{r->AlertDialog(onDismissRequest={rename=null},title={Text("Renommer")},text={OutlinedTextField(editName,{editName=it.take(60)},singleLine=true)},confirmButton={TextButton(onClick={model.renameSession(r,editName);rename=null},enabled=editName.isNotBlank()){Text("Enregistrer")}},dismissButton={TextButton(onClick={rename=null}){Text("Annuler")}})}
    delete?.let{r->AlertDialog(onDismissRequest={delete=null},title={Text("Supprimer ${r.name} et ses résolutions ?")},confirmButton={TextButton(onClick={model.removeSession(r);delete=null}){Text("Supprimer")}},dismissButton={TextButton(onClick={delete=null}){Text("Annuler")}})}
}
@Composable private fun Toggle(label:String,checked:Boolean,change:(Boolean)->Unit){Row(Modifier.fillMaxWidth().heightIn(min=48.dp),verticalAlignment=Alignment.CenterVertically){Text(label,Modifier.weight(1f));Switch(checked,onCheckedChange=change)}}
@Composable private fun RecordOverlay(close:()->Unit){val t=remember{Animatable(0f)};val particles=remember{List(48){Random.nextFloat() to Random.nextFloat()}};val primary=MaterialTheme.colorScheme.primary;LaunchedEffect(Unit){t.animateTo(1f,tween(2300));delay(1100);close()};Box(Modifier.fillMaxSize()){Canvas(Modifier.fillMaxSize()){particles.forEachIndexed{i,(a,b)->val x=(.5f+(a-.5f)*t.value*1.5f)*size.width;val y=(.25f-.3f*sin(t.value*PI).toFloat()+t.value*t.value*(.65f+b*.35f))*size.height;drawRect(listOf(primary,Color(0xFFFFD83D),Color(0xFF48BE8C),Color(0xFF86A5FF))[i%4].copy(alpha=(1-t.value).coerceIn(0f,1f)),Offset(x,y),Size(7.dp.toPx(),10.dp.toPx()))}};Surface(Modifier.align(Alignment.TopCenter).padding(start=20.dp,top=80.dp,end=20.dp),shape=RoundedCornerShape(18.dp),tonalElevation=8.dp){Text("✦ Nouveau record personnel !",Modifier.padding(14.dp),fontWeight=FontWeight.Bold)}}}

private data class Swatch(val label:String,val color:Long,val selected:Boolean,val select:()->Unit)
@Composable private fun ChoiceSwatches(choices:List<Swatch>){
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(8.dp)){
        choices.chunked(2).forEach { pair ->
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                pair.forEach { choice ->
                    FilterChip(selected=choice.selected,onClick=choice.select,label={Text(choice.label,maxLines=1)},leadingIcon={Box(Modifier.size(18.dp).background(Color(choice.color.toInt()),RoundedCornerShape(6.dp)).border(1.dp,MaterialTheme.colorScheme.outline,RoundedCornerShape(6.dp)))},modifier=Modifier.weight(1f).heightIn(min=48.dp))
                }
                if(pair.size==1)Spacer(Modifier.weight(1f))
            }
        }
    }
}
