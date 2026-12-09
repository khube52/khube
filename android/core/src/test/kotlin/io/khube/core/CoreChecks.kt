package io.khube.core

import java.io.File
import kotlin.random.Random

/** Same checks can run on a plain JVM or in Gradle's test task. */
object CoreChecks {
    fun run(catalogue: String): Int {
        var checks=0
        fun verify(value:Boolean,message:String){check(value){message};checks++}
        val engine=TimerEngine()
        engine.press(100);engine.release(649);verify(engine.phase==Phase.IDLE,"Early release")
        engine.press(1000);engine.tick(1549);verify(engine.phase==Phase.HOLDING,"Not armed prematurely");engine.tick(1550);verify(engine.phase==Phase.ARMED,"Hold threshold")
        engine.release(1551);verify(engine.phase==Phase.RUNNING,"Release starts solve");engine.press(11553);verify(engine.result?.timeMs==10002L,"Monotonic stop");engine.release(12000);verify(engine.phase==Phase.FINISHED,"Stop release cannot restart")
        for((elapsed,expected) in listOf(14999L to Penalty.NONE,15000L to Penalty.PLUS_TWO,16999L to Penalty.PLUS_TWO,17000L to Penalty.DNF,20000L to Penalty.DNF)){
            val t=TimerEngine(TimerConfig(inspection=true,holdMs=0));t.press(0);t.release(0);verify(t.phase==Phase.INSPECTION,"Inspection start")
            verify(t.tick(7999).isEmpty(),"Alert before threshold");verify(t.tick(8000)==listOf(8),"8 sec alert");verify(t.tick(8001).isEmpty(),"No duplicate alert");verify(t.tick(12000)==listOf(12),"12 sec alert")
            t.press(elapsed);t.release(elapsed);if(expected!=Penalty.DNF){verify(t.phase==Phase.RUNNING,"Inspection to running");t.press(elapsed+4321);verify(t.result?.timeMs==4321L,"Inspection excluded")}
            verify(t.result?.penalty==expected,"Penalty boundary $elapsed")
        }
        val t=TimerEngine(TimerConfig(holdMs=0,splits=3));t.press(0);t.release(0);t.press(1000);t.release(1001);verify(t.phase==Phase.RUNNING,"First split not stop");t.press(2000);t.release(2001);t.press(3000);verify(t.result?.splits==listOf(1000L,2000L,3000L),"Multiphase")
        t.reset();t.press(4000);t.cancelGesture();verify(t.phase==Phase.IDLE,"Cancelled gesture");t.press(5000);t.release(5000);t.reset();verify(t.result==null&&t.phase==Phase.IDLE,"Cancelled attempt")
        val r=listOf(10000L,12000L,14000L,16000L).map{Result(it,Penalty.NONE)}+Result(18000,Penalty.DNF)
        verify(average(r,5)==14000.0,"Trim a DNF");verify(average(r.dropLast(1)+listOf(Result(0,Penalty.DNF),Result(0,Penalty.DNF)),5)?.isInfinite()==true,"Two DNFs")
        verify(Result(1000,Penalty.PLUS_TWO).effective==3000.0,"Plus two")
        verify(!isNewRecord(emptyList(),Result(1000,Penalty.NONE)),"First solve not record");verify(!isNewRecord(r,Result(8000,Penalty.PLUS_TWO)),"Tie not PB");verify(isNewRecord(r,Result(9999,Penalty.NONE)),"Strict PB");verify(!isNewRecord(r,Result(0,Penalty.DNF)),"DNF not PB")
        verify(formatTime(62349,2)=="1:02.34"&&formatTime(62349,3)=="1:02.349","Display truncation")
        val samples=Random(1701);val sampleResults=List(1300){Result(samples.nextLong(1000,90000),Penalty.entries[samples.nextInt(10).let{if(it<8)0 else if(it==8)1 else 2}])}
        for(n in listOf(3,5,12,50,100,1000)){
            val series=rollingAverages(sampleResults,n)
            for(i in series.indices)verify(series[i]==average(sampleResults.take(i+1),n),"Rolling average $n at $i")
            verify(bestAverage(sampleResults,n)==series.filterNotNull().minOrNull(),"Best average $n")
        }
        verify(bestAverage(List(12){Result((it+1)*1000L,Penalty.NONE)},5)==3000.0,"Historical best")
        verify(rollingAverages(emptyList(),5).isEmpty(),"Empty series")
        verify(backgroundChoice("missing").id==DEFAULT_BACKGROUND,"Invalid background fallback")
        verify(accents.first().rgb==DEFAULT_ACCENT,"Default accent")
        verify(backgrounds.map{it.id}.distinct().size==backgrounds.size,"Background IDs unique")
        for (dark in listOf(false,true)) for (bg in backgrounds) for (a in accents.map{it.rgb}+listOf(0xFF000000L,0xFFFFFFFFL,bg.color(dark))) {
            val theme=themeColors(dark,bg.id,a)
            verify(theme.background==bg.color(dark),"Solid background")
            verify(contrast(theme.ink,theme.background)>=4.5 && contrast(theme.ink,theme.surface)>=4.5,"Text contrast")
            verify(contrast(theme.primary,theme.background)>=4.5 && contrast(theme.primary,theme.surface)>=4.5,"Accent contrast")
            verify(contrast(theme.primary,theme.onPrimary)>=4.5,"Button contrast")
            verify(contrast(theme.secondaryInk,theme.background)>=4.5 && contrast(theme.secondaryInk,theme.surface)>=4.5,"Secondary ink contrast")
            verify(contrast(theme.container,theme.onContainer)>=4.5,"Container contrast")
        }
        val solved=Cube.solved();val signature=solved.signature();for(m in listOf("U","R","F","D","L","B","M","E","S","x","y","z","Rw","Lw","Uw","Dw","Fw","Bw")){
            verify(solved.apply(List(4){m}).signature()==signature,"Four turns $m");verify(solved.apply(listOf(m)+inverse(listOf(m))).signature()==signature,"Inverse $m")
        }
        val random=Random(42);repeat(50){val a=randomTurns(random=random);val c=solved.apply(a);verify(c.stickers.size==54&&c.stickers.map{it.p to it.n}.distinct().size==54,"Sticker geometry");verify(c.apply(inverse(a)).exact(),"Scramble inversion")}
        val cases=readCatalog(catalogue);verify(cases.groupingBy{it.family}.eachCount()==mapOf("F2L" to 164,"OLL" to 57,"PLL" to 21,"2-look OLL" to 10,"2-look PLL" to 6),"Catalogue families")
        for(c in cases){verify(c.initial().signature()==c.expected,"Ported state ${c.id}");verify(!c.reached(c.initial()),"Case begins unsolved ${c.id}");for(a in c.algorithms)verify(c.valid(a),"Algorithm ${c.id}: $a")}
        verify(puzzles.map{it.id}.distinct().size==8,"Unique puzzle IDs")
        for(p in puzzles)repeat(100){val mix=puzzleScramble(p.id,random);verify(validPuzzleScramble(p.id,mix),"Puzzle scramble ${p.id}");verify(mix.split(' ').size==p.length,"Puzzle length ${p.id}")}
        verify(!validPuzzleScramble("222","Rw U"),"2x2 rejects wide moves")
        verify(!validPuzzleScramble("444","3Rw U"),"4x4 rejects invalid width")
        verify(!validPuzzleScramble("unknown","R U"),"Unknown puzzle rejected")
        verify(personalBestIndices(listOf(Result(10000,Penalty.NONE),Result(0,Penalty.DNF),Result(9000,Penalty.PLUS_TWO),Result(9000,Penalty.NONE),Result(9000,Penalty.NONE),Result(8500,Penalty.NONE)))==setOf(3,5),"Historical PBs only strict improvements")
        // F2L reference digest from v0.4.12 web SVG generator: polygon order, colors,
        // target markers, face/row/column across all 164 configurations.
        val canonical=cases.filter{it.family=="F2L"}.sortedBy{it.id}.joinToString("\n"){c->c.id+"|"+caseTiles(c).joinToString(";"){t->listOf(t.face?.name?:"",t.row,t.col,(t.color and 0xffffffL).toString(16).padStart(6,'0'),t.target).joinToString(",")}}
        val digest=java.security.MessageDigest.getInstance("SHA-256").digest(canonical.toByteArray()).joinToString(""){"%02x".format(it)}
        verify(digest=="5c147adbd369bf8672193e71ed6734525f674e0c110347c2e0756d1507e84ee5","Web F2L diagram parity: $digest")
        for(c in cases){val tiles=caseTiles(c);verify(tiles.all{it.corners.size==4&&it.corners.all{p->p.x in 0f..170f&&p.y in 0f..174f}},"Diagram bounds ${c.id}");verify(tiles.count{it.target}==(if(c.family=="F2L")5 else 0),"Target stickers ${c.id}");if(c.family!="F2L"){verify(tiles.count{it.face==Face.U}==9,"Top face ${c.id}");for(f in listOf(Face.B,Face.L))verify(tiles.count{it.face==f}==3,"Hidden edge $f ${c.id}")}}
        for(p in puzzles){val n=p.order;val start=PuzzleDiagram.solved(n);val sig=start.signature();verify(sig.length==6*n*n,"Facelet count ${p.id}");val turns=if(n>=4)listOf("R","U","F","D","L","B","Rw","Uw","Fw")+(if(n>=6)listOf("3Rw","3Uw")else emptyList())else listOf("R","U","F","D","L","B");for(m in turns){verify((1..4).fold(start){c,_->c.turn(m)}.signature()==sig,"Four turns ${p.id} $m");verify(start.turn(m).turn(m+"'").signature()==sig,"Inverse ${p.id} $m")};repeat(8){val mix=puzzleScramble(p.id,random);val state=PuzzleDiagram.fromScramble(p.id,mix);val signatureN=state.signature();verify(signatureN.groupingBy{it}.eachCount().values.all{it==n*n}&&signatureN.length==6*n*n,"Color conservation ${p.id}");val reversed=mix.split(' ').asReversed().map{if(it.endsWith("2"))it else if(it.endsWith("'"))it.dropLast(1)else it+"'"};verify(reversed.fold(state){c,m->c.turn(m)}.signature()==sig,"Scramble inverse ${p.id}");if(n==3)verify(signatureN==Cube.solved().apply(parseAlg(mix)).signature(),"3x3 preview matches trainer")}}
        println("PASS: $checks checks, ${cases.size} catalogue cases, ${cases.sumOf{it.algorithms.size}} algorithms")
        return checks
    }
}
fun main(args:Array<String>){CoreChecks.run(File(args.single()).readText())}
