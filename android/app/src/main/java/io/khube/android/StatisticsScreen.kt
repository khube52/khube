package io.khube.android

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.background
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import io.khube.core.*
import io.khube.core.Result as SolveResult
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.roundToInt

private val windows=listOf(3,5,12,50,100,1000)
private data class StatsData(val results:List<SolveResult>,val series:Map<Int,List<Double?>>)
private fun statText(value:Double?,digits:Int)=value?.let{if(it.isFinite())formatTime(it.toLong(),digits)else "DNF"}?:"—"
@Composable internal fun StatisticsScreen(history:List<SolveRow>,all:List<SolveRow>,s:Settings,sessions:List<SessionRow>){
    var scope by rememberSaveable{mutableStateOf("Session")};var range by rememberSaveable{mutableIntStateOf(150)};var showTimes by rememberSaveable{mutableStateOf(true)};var showPb by rememberSaveable{mutableStateOf(true)};var selectedCurves by rememberSaveable{mutableStateOf("5,12")}
    val day=LocalDate.now();val zone=ZoneId.systemDefault()
    val rows=remember(history,all,scope,day){when(scope){"Aujourd’hui"->all.filter{Instant.ofEpochMilli(it.date).atZone(zone).toLocalDate()==day};"Toutes"->all;else->history}}
    val data by produceState<StatsData?>(null,rows){value=null;value=withContext(Dispatchers.Default){val results=rows.map{it.result()};StatsData(results,windows.associateWith{rollingAverages(results,it)})}}
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(14.dp),horizontalAlignment=Alignment.CenterHorizontally){
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(6.dp)){listOf("Session","Aujourd’hui","Toutes").forEach{f->FilterChip(scope==f,{scope=f},{Text(f)},modifier=Modifier.weight(1f))}}
        val stats=data
        if(stats==null){CircularProgressIndicator(Modifier.size(28.dp));return@Column}
        val results=stats.results;val valid=results.map{it.effective}.filter{it.isFinite()};val med=valid.sorted().let{if(it.isEmpty())null else (it[(it.size-1)/2]+it[it.size/2])/2}
        Surface(Modifier.fillMaxWidth(),shape=RoundedCornerShape(20.dp),color=MaterialTheme.colorScheme.surface.copy(alpha=.95f)){
            Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
                Text("Évolution des performances",style=MaterialTheme.typography.titleLarge)
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(6.dp)){listOf(50,150,500,0).forEach{n->FilterChip(range==n,{range=n},{Text(if(n==0)"Tout" else "$n",style=MaterialTheme.typography.labelSmall)},modifier=Modifier.weight(1f))}}
                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
                    FilterChip(showTimes,{showTimes=!showTimes},{Text("Temps")});FilterChip(showPb,{showPb=!showPb},{Text("PB")})
                    windows.forEach{n->val current=selectedCurves.split(',').mapNotNull{it.toIntOrNull()}.toSet();FilterChip(n in current,{selectedCurves=(if(n in current)current-n else current+n).sorted().joinToString(",")},{Text(if(n==3)"mo3" else "ao$n")})}
                }
                Trend(results,stats.series.filterKeys{it in selectedCurves.split(',').mapNotNull{v->v.toIntOrNull()}},s.digits,range,showTimes,showPb)
            }
        }
        MetricRow(listOf("PB" to formatTime(bestSingle(results),s.digits),"Moyenne" to statText(valid.takeIf{it.isNotEmpty()}?.average(),s.digits),"Médiane" to statText(med,s.digits)))
        MetricRow(listOf("Résolutions" to results.size.toString(),"DNF" to results.count{it.penalty==Penalty.DNF}.toString(),"Écart-type" to statText(standardDeviation(results),s.digits)))
        HorizontalDivider();Text("Moyennes",style=MaterialTheme.typography.titleMedium,modifier=Modifier.fillMaxWidth())
        Row(Modifier.fillMaxWidth()){Text("Fenêtre",Modifier.weight(1f));Text("Actuelle",Modifier.weight(1f),textAlign=TextAlign.Center);Text("Meilleure",Modifier.weight(1f),textAlign=TextAlign.Center)}
        windows.forEach{n->val a=stats.series.getValue(n);Row(Modifier.fillMaxWidth()){Text(if(n==3)"mo3" else "ao$n",Modifier.weight(1f));Text(statText(a.lastOrNull(),s.digits),Modifier.weight(1f),textAlign=TextAlign.Center);Text(statText(a.filterNotNull().minOrNull(),s.digits),Modifier.weight(1f),textAlign=TextAlign.Center)}}
        Text("Répartition",style=MaterialTheme.typography.titleMedium,modifier=Modifier.fillMaxWidth());Histogram(valid,s.digits)
        if(scope=="Toutes"&&sessions.size>1){HorizontalDivider();Text("Comparaison des sessions",style=MaterialTheme.typography.titleMedium,modifier=Modifier.fillMaxWidth());val grouped=remember(all){all.groupBy{it.sessionId}};sessions.forEach{session->val r=grouped[session.id].orEmpty().map{it.result()};Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){Text(session.name,Modifier.weight(1f),maxLines=1);Text("${r.size} · ${formatTime(bestSingle(r),s.digits)}")}}}
        Text("Les DNF sont exclus de la moyenne simple et conservés dans les moyennes tronquées. Les séries « Toutes » et « Aujourd’hui » peuvent réunir plusieurs sessions.",style=MaterialTheme.typography.bodySmall,textAlign=TextAlign.Center)
    }
}
@Composable private fun Trend(results:List<SolveResult>,averages:Map<Int,List<Double?>>,digits:Int,range:Int,showTimes:Boolean,showPb:Boolean){
    val count=if(range==0)results.size else minOf(range,results.size)
    val values=remember(results,count){results.takeLast(count).map{it.effective.takeIf(Double::isFinite)}}
    val pb=remember(results,count){var best=Double.POSITIVE_INFINITY;results.map{r->best=minOf(best,r.effective);best.takeIf(Double::isFinite)}.takeLast(count)}
    val curves=averages.mapValues{(_,v)->v.takeLast(count).map{it?.takeIf(Double::isFinite)}}
    val ink=MaterialTheme.colorScheme.onSurfaceVariant;val primary=MaterialTheme.colorScheme.primary
    val palette=listOf(Color(0xFF3DAA87),primary,Color(0xFFB88A49),Color(0xFFAC83CE),Color(0xFF628EC6),Color(0xFFBE6A8B))
    val data=buildList<Triple<String,List<Double?>,Color>>{if(showTimes)add(Triple("Temps",values,ink.copy(alpha=.65f)));curves.forEach{(n,v)->add(Triple(if(n==3)"mo3" else "ao$n",v,palette[windows.indexOf(n)]))};if(showPb)add(Triple("PB",pb,primary.copy(alpha=.65f)))}
    val visible=data.flatMap{it.second.filterNotNull()};if(visible.isEmpty()){Text(if(results.isEmpty())"Pas encore de données." else "Aucune donnée valide sur les courbes sélectionnées.",Modifier.fillMaxWidth().padding(24.dp),textAlign=TextAlign.Center);return}
    val low=visible.minOrNull()!!;val high=visible.maxOrNull()!!;val pad=((high-low)*.08).coerceAtLeast(250.0);val min=(low-pad).coerceAtLeast(0.0);val max=high+pad
    var pick by remember(values){mutableIntStateOf(values.lastIndex)}
    Row(Modifier.fillMaxWidth().height(220.dp),verticalAlignment=Alignment.CenterVertically){
        Column(Modifier.width(58.dp).fillMaxHeight().padding(vertical=4.dp),verticalArrangement=Arrangement.SpaceBetween){for(i in 0..4)Text(formatTime((max-(max-min)*i/4).toLong(),digits),style=MaterialTheme.typography.labelSmall,color=ink,maxLines=1)}
        Canvas(Modifier.weight(1f).fillMaxHeight().pointerInput(values){awaitEachGesture{
            val down=awaitFirstDown();fun choose(x:Float){pick=((x-8)/(size.width-16).coerceAtLeast(1)*(values.size-1)).roundToInt().coerceIn(0,values.lastIndex)};choose(down.position.x);down.consume()
            while(true){val event=awaitPointerEvent();val change=event.changes.firstOrNull{it.id==down.id}?:break;choose(change.position.x);change.consume();if(!change.pressed)break}
        }}){
            val w=(size.width-16).coerceAtLeast(1f);val h=(size.height-16).coerceAtLeast(1f)
            fun x(i:Int)=if(values.size==1)size.width/2 else 8+w*i/(values.size-1)
            fun p(i:Int,v:Double)=Offset(x(i),8+h*(1-(v-min)/(max-min)).toFloat())
            for(i in 0..4)drawLine(ink.copy(alpha=.16f),Offset(8f,8+h*i/4),Offset(size.width-8,8+h*i/4))
            drawLine(ink.copy(alpha=.5f),Offset(x(pick),8f),Offset(x(pick),size.height-8))
            data.forEach{(name,series,c)->
                // Bound rendering cost even with a very long history; exact selected values remain available.
                val stride=(series.size/700).coerceAtLeast(1);var last:Int?=null
                for(i in series.indices){val v=series[i];if(v==null){last=null;continue};if(i%stride!=0&&i!=series.lastIndex)continue;val prev=last;if(prev!=null)drawLine(c,p(prev,series[prev]!!),p(i,v),if(name=="Temps")1.4.dp.toPx() else 2.dp.toPx(),cap=StrokeCap.Round);if(series.size<=100)drawCircle(c,2.dp.toPx(),p(i,v));last=i}
                series.getOrNull(pick)?.let{drawCircle(c,4.5.dp.toPx(),p(pick,it))}
            }
        }
    }
    Row(Modifier.fillMaxWidth().padding(start=58.dp),horizontalArrangement=Arrangement.SpaceBetween){Text("#${results.size-count+1}",style=MaterialTheme.typography.labelSmall);Text("#${results.size}",style=MaterialTheme.typography.labelSmall)}
    Text("Résolution #${results.size-count+pick+1} · ${values[pick]?.let{formatTime(it.toLong(),digits)}?:"DNF"}",style=MaterialTheme.typography.titleSmall,modifier=Modifier.fillMaxWidth(),textAlign=TextAlign.Center)
    data.chunked(2).forEach{pair->Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){pair.forEach{(name,series,c)->Row(Modifier.weight(1f),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(6.dp)){Box(Modifier.size(8.dp).background(c,RoundedCornerShape(50)));Text("$name · ${statText(series.getOrNull(pick),digits)}",style=MaterialTheme.typography.labelSmall,maxLines=1)}};if(pair.size==1)Spacer(Modifier.weight(1f))}}
}
@Composable private fun Histogram(values:List<Double>,digits:Int){if(values.isEmpty()){Text("Pas encore de données.");return};val min=values.minOrNull()!!;val max=values.maxOrNull()!!;val span=((max-min)/10).coerceAtLeast(1.0);val bins=IntArray(10);values.forEach{bins[((it-min)/span).toInt().coerceIn(0,9)]++};val color=MaterialTheme.colorScheme.primary;Canvas(Modifier.fillMaxWidth().height(120.dp)){val w=size.width/10;bins.forEachIndexed{i,n->val h=size.height*n/(bins.maxOrNull()?:1).coerceAtLeast(1);drawRect(color.copy(alpha=.8f),Offset(i*w+2,size.height-h),Size((w-4).coerceAtLeast(0f),h))}};Text("${formatTime(min.toLong(),digits)} – ${formatTime(max.toLong(),digits)}",style=MaterialTheme.typography.labelSmall,textAlign=TextAlign.Center)}
