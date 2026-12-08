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
        val solved=Cube.solved();val signature=solved.signature();for(m in listOf("U","R","F","D","L","B","M","E","S","x","y","z","Rw","Lw","Uw","Dw","Fw","Bw")){
            verify(solved.apply(List(4){m}).signature()==signature,"Four turns $m");verify(solved.apply(listOf(m)+inverse(listOf(m))).signature()==signature,"Inverse $m")
        }
        val random=Random(42);repeat(50){val a=randomTurns(random=random);val c=solved.apply(a);verify(c.stickers.size==54&&c.stickers.map{it.p to it.n}.distinct().size==54,"Sticker geometry");verify(c.apply(inverse(a)).exact(),"Scramble inversion")}
        val cases=readCatalog(catalogue);verify(cases.groupingBy{it.family}.eachCount()==mapOf("F2L" to 164,"OLL" to 57,"PLL" to 21,"2-look OLL" to 10,"2-look PLL" to 6),"Catalogue families")
        for(c in cases){verify(c.initial().signature()==c.expected,"Ported state ${c.id}");verify(!c.reached(c.initial()),"Case begins unsolved ${c.id}");for(a in c.algorithms)verify(c.valid(a),"Algorithm ${c.id}: $a")}
        println("PASS: $checks checks, ${cases.size} catalogue cases, ${cases.sumOf{it.algorithms.size}} algorithms")
        return checks
    }
}
fun main(args:Array<String>){CoreChecks.run(File(args.single()).readText())}
