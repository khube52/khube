package io.khube.core

import kotlin.random.Random

/** Separate event IDs keep results and records comparable. Training scrambles, not WCA-certified. */
data class Puzzle(val id:String,val label:String,val order:Int,val length:Int)
val puzzles=listOf(Puzzle("333","3×3",3,25),Puzzle("222","2×2",2,11),Puzzle("444","4×4",4,40),Puzzle("555","5×5",5,60),Puzzle("666","6×6",6,80),Puzzle("777","7×7",7,100),Puzzle("333oh","3×3 · une main",3,25),Puzzle("333bf","3×3 · à l’aveugle",3,25))
fun puzzle(id:String)=puzzles.firstOrNull{it.id==id}?:puzzles.first()
private fun axis(face:Char)=when(face){'R','L'->0;'U','D'->1;else->2}
fun puzzleScramble(id:String,random:Random=Random.Default):String {
    val p=puzzle(id);var last=-1
    val faces=if(p.order==2)"URF" else "URFDLB"
    return List(p.length){
        val f=faces.filter{axis(it)!=last}.random(random);last=axis(f)
        val width=if(p.order>=4)random.nextInt(1,p.order/2+1) else 1
        (when(width){1->f.toString();2->"${f}w";else->"$width${f}w"})+listOf("","'","2").random(random)
    }.joinToString(" ")
}
fun validPuzzleScramble(id:String,text:String):Boolean {
    val p=puzzles.firstOrNull{it.id==id}?:return false
    if(p.order==3)return runCatching{parseAlg(text);true}.getOrDefault(false)
    if(text.isBlank())return false
    return text.trim().split(Regex("\\s+")).all{ token->
        val m=Regex("([3-9]?)([URFDLB])(w?)(2|')?").matchEntire(token)?:return@all false
        val prefix=m.groupValues[1];val wide=m.groupValues[3].isNotEmpty()
        if(!wide)prefix.isEmpty() else p.order>=4 && (prefix.toIntOrNull()?:2) in 2..p.order/2
    }
}
/** Strict historical records, excluding DNF; first valid result establishes a baseline. */
fun personalBestIndices(results:List<Result>):Set<Int>{
    var best:Double?=null;val indices=mutableSetOf<Int>()
    results.forEachIndexed{i,r->if(r.effective.isFinite()&&(best==null||r.effective<best!!)){if(best!=null)indices.add(i);best=r.effective}}
    return indices
}
