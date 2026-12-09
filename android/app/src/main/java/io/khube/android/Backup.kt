package io.khube.android

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.khube.core.Penalty
import io.khube.core.parseAlg
import io.khube.core.validPuzzleScramble
import org.json.JSONArray
import org.json.JSONObject
import java.io.InputStream
import java.time.Instant

/** Versioned, non-destructive Android backup; no media or external permissions. */
internal data class Backup(val sessions:List<SessionRow>,val solves:List<SolveRow>,val progress:List<CaseProgress>,val attempts:List<AttemptRow>){
    fun json():String {
        fun <T> array(rows:List<T>,encode:(T)->JSONObject)=JSONArray().apply{rows.forEach{put(encode(it))}}
        return JSONObject().put("format","khube-android-data").put("version",1)
            .put("sessions",array(sessions){JSONObject().put("id",it.id).put("name",it.name).put("createdAt",it.createdAt)})
            .put("solves",array(solves){JSONObject().put("id",it.id).put("sessionId",it.sessionId).put("date",it.date).put("timeMs",it.timeMs).put("penalty",it.penalty).put("scramble",it.scramble).put("comment",it.comment).put("splits",it.splits).put("scrambleKind",it.scrambleKind).put("source",it.source).put("puzzleId",it.puzzleId)})
            .put("progress",array(progress){JSONObject().put("caseId",it.caseId).put("learned",it.learned).put("selected",it.selected).put("preferred",it.preferred)})
            .put("attempts",array(attempts){JSONObject().put("id",it.id).put("caseId",it.caseId).put("date",it.date).put("timeMs",it.timeMs).put("source",it.source).put("success",it.success).put("algorithm",it.algorithm)})
            .toString()
    }
    fun csv():String {
        fun quote(v:String)="\""+(if(v.firstOrNull() in listOf('=','+','-','@','\t','\r'))"'"+v else v).replace("\"","\"\"")+"\""
        val names=sessions.associate{it.id to it.name}
        return buildString{append("id,session_id,session,puzzle,date,time_ms,penalty,scramble,source,scramble_kind,splits,comment\r\n");solves.forEach{r->append(listOf(r.id,r.sessionId,names[r.sessionId].orEmpty(),r.puzzleId,Instant.ofEpochMilli(r.date).toString(),r.timeMs.toString(),r.penalty,r.scramble,r.source,r.scrambleKind,r.splits,r.comment).joinToString(",",transform=::quote));append("\r\n")}}
    }
    companion object {
        fun read(input:InputStream):Backup {
            val out=java.io.ByteArrayOutputStream();val buffer=ByteArray(8192);var total=0
            while(true){val n=input.read(buffer);if(n<0)break;total+=n;require(total<=20*1024*1024){"Fichier trop volumineux (20 Mo maximum)"};out.write(buffer,0,n)}
            val root=JSONObject(out.toString("UTF-8"));require(root.optString("format")=="khube-android-data"&&root.optInt("version")==1){"Format incompatible : choisir une sauvegarde JSON Khûbe Android"}
            fun <T> rows(key:String,decode:(JSONObject)->T):List<T>{val a=root.getJSONArray(key);require(a.length()<=100000){"Trop de lignes"};return List(a.length()){decode(a.getJSONObject(it))}}
            fun JSONObject.str(key:String,max:Int,nonempty:Boolean=false)=get(key).let{require(it is String&&it.length<=max&&(!nonempty||it.isNotBlank())){"Champ invalide : $key"};it}
            fun JSONObject.id(key:String)=str(key,128,true)
            fun JSONObject.num(key:String)=get(key).let{require(it is Number&&it.toDouble().isFinite()&&it.toDouble()==it.toLong().toDouble()&&it.toLong()>=0){"Nombre invalide : $key"};it.toLong()}
            fun JSONObject.bool(key:String)=get(key).let{require(it is Boolean){"Booléen invalide : $key"};it}
            fun <T> unique(rows:List<T>,key:(T)->String){require(rows.map(key).toSet().size==rows.size){"Identifiants dupliqués"}}
            fun source(s:String)=s.also{require(it in listOf("manual","virtual","gan")){"Source invalide"}}
            val sessions=rows("sessions"){SessionRow(it.id("id"),it.str("name",60,true),it.num("createdAt"))};unique(sessions){it.id};val ids=sessions.map{it.id}.toSet()
            val solves=rows("solves"){j->val row=SolveRow(j.id("id"),j.id("sessionId"),j.num("date"),j.num("timeMs"),Penalty.valueOf(j.str("penalty",20)).name,j.str("scramble",4096),j.str("comment",2000),j.str("splits",256),j.str("scrambleKind",30),source(j.str("source",20)),j.optString("puzzleId","333"));require(row.sessionId in ids&&row.timeMs<=86_400_000&&row.scrambleKind in listOf("random-turns","random-state"));require(validPuzzleScramble(row.puzzleId,row.scramble)){"Mélange ou catégorie invalide"};require(row.splits.isEmpty()||row.splits.split(',').all{it.toLongOrNull()!=null});row.result();row};unique(solves){it.id}
            val progress=rows("progress"){j->CaseProgress(j.id("caseId"),j.bool("learned"),j.bool("selected"),j.str("preferred",4096).also{if(it.isNotBlank())parseAlg(it)})};unique(progress){it.caseId}
            val attempts=rows("attempts"){j->AttemptRow(j.id("id"),j.id("caseId"),j.num("date"),j.num("timeMs").also{require(it<=86_400_000)},source(j.str("source",20)),j.bool("success"),j.str("algorithm",4096).also{parseAlg(it)})};unique(attempts){it.id}
            return Backup(sessions,solves,progress,attempts)
        }
    }
}
@Composable internal fun BackupControls(model:KhubeModel){
    val json=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")){uri:Uri?->if(uri!=null)model.exportBackup(uri,false)}
    val csv=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")){uri:Uri?->if(uri!=null)model.exportBackup(uri,true)}
    val load=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri:Uri?->if(uri!=null)model.importBackup(uri)}
    Text("Données",style=MaterialTheme.typography.titleLarge)
    Text("Sauvegarde des sessions, résolutions et progrès CFOP. La fusion JSON conserve les données déjà présentes ; les identifiants existants ne sont pas écrasés.",style=MaterialTheme.typography.bodySmall)
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){OutlinedButton(onClick={json.launch("khube-android.json")},modifier=Modifier.weight(1f)){Text("Exporter JSON")};OutlinedButton(onClick={csv.launch("khube-solves.csv")},modifier=Modifier.weight(1f)){Text("Exporter CSV")}}
    OutlinedButton(onClick={load.launch(arrayOf("application/json","text/plain","application/octet-stream"))},modifier=Modifier.fillMaxWidth()){Text("Fusionner une sauvegarde Android JSON")}
    Text("Import Web, import CSV et restauration des réglages : prévus ultérieurement.",style=MaterialTheme.typography.bodySmall)
}
