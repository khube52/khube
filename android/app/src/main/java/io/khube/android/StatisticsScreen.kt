package io.khube.android

import androidx.compose.foundation.Canvas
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
    var scope by rememberSaveable{mutableStateOf("Session")};var curve by rememberSaveable{mutableIntStateOf(5)}
    val day=LocalDate.now();val zone=ZoneId.systemDefault()
    val rows=remember(history,all,scope,day){when(scope){"Aujourd’hui"->all.filter{Instant.ofEpochMilli(it.date).atZone(zone).toLocalDate()==day};"Toutes"->all;else->history}}
    val data by produceState<StatsData?>(null,rows){value=null;value=withContext(Dispatchers.Default){val results=rows.map{it.result()};StatsData(results,windows.associateWith{rollingAverages(results,it)})}}
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(14.dp),horizontalAlignment=Alignment.CenterHorizontally){
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(6.dp)){listOf("Session","Aujourd’hui","Toutes").forEach{f->FilterChip(scope==f,{scope=f},{Text(f)},modifier=Modifier.weight(1f))}}
        val stats=data
        if(stats==null){CircularProgressIndicator(Modifier.size(28.dp));return@Column}
        val results=stats.results;val valid=results.map{it.effective}.filter{it.isFinite()};val med=valid.sorted().let{if(it.isEmpty())null else (it[(it.size-1)/2]+it[it.size/2])/2}
        MetricRow(listOf("PB" to formatTime(bestSingle(results),s.digits),"Moyenne" to statText(valid.takeIf{it.isNotEmpty()}?.average(),s.digits),"Médiane" to statText(med,s.digits)))
        MetricRow(listOf("Résolutions" to results.size.toString(),"DNF" to results.count{it.penalty==Penalty.DNF}.toString(),"Écart-type" to statText(standardDeviation(results),s.digits)))
        HorizontalDivider();Text("Moyennes",style=MaterialTheme.typography.titleMedium,modifier=Modifier.fillMaxWidth())
        Row(Modifier.fillMaxWidth()){Text("Fenêtre",Modifier.weight(1f));Text("Actuelle",Modifier.weight(1f),textAlign=TextAlign.Center);Text("Meilleure",Modifier.weight(1f),textAlign=TextAlign.Center)}
        windows.forEach{n->val a=stats.series.getValue(n);Row(Modifier.fillMaxWidth()){Text(if(n==3)"mo3" else "ao$n",Modifier.weight(1f));Text(statText(a.lastOrNull(),s.digits),Modifier.weight(1f),textAlign=TextAlign.Center);Text(statText(a.filterNotNull().minOrNull(),s.digits),Modifier.weight(1f),textAlign=TextAlign.Center)}}
        HorizontalDivider();Text("Évolution · 150 derniers essais",style=MaterialTheme.typography.titleMedium,modifier=Modifier.fillMaxWidth())
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(4.dp)){listOf(0,5,12,50).forEach{n->FilterChip(curve==n,{curve=n},{Text(if(n==0)"Temps" else "ao$n")},modifier=Modifier.weight(1f))}}
        Trend(results,if(curve==0)null else stats.series[curve],s.digits)
        Text("Répartition",style=MaterialTheme.typography.titleMedium,modifier=Modifier.fillMaxWidth());Histogram(valid,s.digits)
        if(scope=="Toutes"&&sessions.size>1){HorizontalDivider();Text("Comparaison des sessions",style=MaterialTheme.typography.titleMedium,modifier=Modifier.fillMaxWidth());val grouped=remember(all){all.groupBy{it.sessionId}};sessions.forEach{session->val r=grouped[session.id].orEmpty().map{it.result()};Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){Text(session.name,Modifier.weight(1f),maxLines=1);Text("${r.size} · ${formatTime(bestSingle(r),s.digits)}")}}}
        Text("Les DNF sont exclus de la moyenne simple et conservés dans les moyennes tronquées. Les séries « Toutes » et « Aujourd’hui » peuvent réunir plusieurs sessions.",style=MaterialTheme.typography.bodySmall,textAlign=TextAlign.Center)
    }
}
@Composable private fun Trend(results:List<SolveResult>,averages:List<Double?>?,digits:Int){
    val values=results.takeLast(150).map{it.effective.takeIf(Double::isFinite)};val avg=averages?.takeLast(150)?.map{it?.takeIf(Double::isFinite)};val color=MaterialTheme.colorScheme.primary;val ink=MaterialTheme.colorScheme.onSurfaceVariant
    val valid=values.filterNotNull()+avg.orEmpty().filterNotNull();if(valid.isEmpty()){Text("Pas encore de données.",textAlign=TextAlign.Center);return}
    val min=valid.minOrNull()!!;val max=valid.maxOrNull()!!;val range=(max-min).coerceAtLeast(1.0);var pick by remember(values,avg){mutableIntStateOf(values.lastIndex)}
    Canvas(Modifier.fillMaxWidth().height(190.dp).pointerInput(values,avg){awaitEachGesture{val d=awaitFirstDown();pick=((d.position.x-12)/(size.width-24).coerceAtLeast(1)*(values.size-1)).roundToInt().coerceIn(0,values.lastIndex);d.consume();waitForUpOrCancellation()}}){
        val w=(size.width-24).coerceAtLeast(1f);val h=(size.height-24).coerceAtLeast(1f)
        fun x(i:Int)=if(values.size==1)size.width/2 else 12+w*i/(values.size-1)
        fun p(i:Int,v:Double)=Offset(x(i),if(max==min)size.height/2 else 12+h*(1-(v-min)/range).toFloat())
        for(i in 0..4)drawLine(ink.copy(alpha=.18f),Offset(12f,12+h*i/4),Offset(size.width-12,12+h*i/4))
        drawLine(ink.copy(alpha=.35f),Offset(x(pick),12f),Offset(x(pick),size.height-12))
        fun line(data:List<Double?>,c:Color,width:Float){for(i in 1 until data.size){val a=data[i-1];val b=data[i];if(a!=null&&b!=null)drawLine(c,p(i-1,a),p(i,b),width)};data.forEachIndexed{i,v->if(v!=null)drawCircle(c,if(i==pick)5f else 2f,p(i,v))}}
        line(values,if(avg==null)color else ink.copy(alpha=.45f),2f);if(avg!=null)line(avg,color,4f)
    }
    val num=results.size-values.size+pick+1;Text("#$num · ${values[pick]?.let{formatTime(it.toLong(),digits)}?:"DNF"}"+(averages?.let{" · Moyenne ${statText(it.getOrNull(num-1),digits)}"}?:""),style=MaterialTheme.typography.labelMedium,textAlign=TextAlign.Center)
    Text("${formatTime(min.toLong(),digits)} – ${formatTime(max.toLong(),digits)}",style=MaterialTheme.typography.labelSmall,textAlign=TextAlign.Center)
}
@Composable private fun Histogram(values:List<Double>,digits:Int){if(values.isEmpty()){Text("Pas encore de données.");return};val min=values.minOrNull()!!;val max=values.maxOrNull()!!;val span=((max-min)/10).coerceAtLeast(1.0);val bins=IntArray(10);values.forEach{bins[((it-min)/span).toInt().coerceIn(0,9)]++};val color=MaterialTheme.colorScheme.primary;Canvas(Modifier.fillMaxWidth().height(120.dp)){val w=size.width/10;bins.forEachIndexed{i,n->val h=size.height*n/(bins.maxOrNull()?:1).coerceAtLeast(1);drawRect(color.copy(alpha=.8f),Offset(i*w+2,size.height-h),Size((w-4).coerceAtLeast(0f),h))}};Text("${formatTime(min.toLong(),digits)} – ${formatTime(max.toLong(),digits)}",style=MaterialTheme.typography.labelSmall,textAlign=TextAlign.Center)}
