package io.khube.core

import kotlin.random.Random
import kotlin.math.abs

data class Vec(val x: Int, val y: Int, val z: Int) {
    operator fun get(i: Int) = when(i) { 0 -> x; 1 -> y; else -> z }
    fun rotate(axis: Int, dir: Int) = when(axis) { 0 -> Vec(x,-dir*z,dir*y); 1 -> Vec(dir*z,y,-dir*x); else -> Vec(-dir*y,dir*x,z) }
}
enum class Face(val normal: Vec) {
    U(Vec(0,1,0)), R(Vec(1,0,0)), F(Vec(0,0,1)), D(Vec(0,-1,0)), L(Vec(-1,0,0)), B(Vec(0,0,-1));
    fun position(row: Int, col: Int): Vec { val a=col-1; val b=1-row; return when(this) { U->Vec(a,1,-b); D->Vec(a,-1,b); F->Vec(a,b,1); B->Vec(-a,b,-1); R->Vec(1,b,-a); L->Vec(-1,b,a) } }
}
data class Sticker(val p: Vec, val n: Vec, val color: Face)
data class Turn(val axis: Int, val layers: List<Int>, val dir: Int, val count: Int)
private val specs = mapOf("U" to Triple(1,listOf(1),-1),"D" to Triple(1,listOf(-1),1),"R" to Triple(0,listOf(1),-1),"L" to Triple(0,listOf(-1),1),"F" to Triple(2,listOf(1),-1),"B" to Triple(2,listOf(-1),1),"M" to Triple(0,listOf(0),1),"E" to Triple(1,listOf(0),1),"S" to Triple(2,listOf(0),-1),"x" to Triple(0,listOf(-1,0,1),-1),"y" to Triple(1,listOf(-1,0,1),-1),"z" to Triple(2,listOf(-1,0,1),-1),"Rw" to Triple(0,listOf(0,1),-1),"Lw" to Triple(0,listOf(-1,0),1),"Uw" to Triple(1,listOf(0,1),-1),"Dw" to Triple(1,listOf(-1,0),1),"Fw" to Triple(2,listOf(0,1),-1),"Bw" to Triple(2,listOf(-1,0),1))
fun normalizeMove(raw: String): String {
    val m=Regex("^([URFDLB]w?|[urfdlbMESxyz])(2'?|'?)$").matchEntire(raw.replace('’','\'')) ?: error("Invalid move: $raw")
    val (b,s)=m.destructured; return (if (b in listOf("u","r","f","d","l","b")) b.uppercase()+"w" else b)+(if(s=="2'") "2" else s)
}
fun parseAlg(text: String) = text.trim().takeIf { it.isNotEmpty() }?.split(Regex("\\s+"))?.map(::normalizeMove) ?: emptyList()
fun inverse(moves: List<String>) = moves.asReversed().map { val m=normalizeMove(it); if(m.endsWith('2')) m else if(m.endsWith('\'')) m.dropLast(1) else "$m'" }
fun turnSpec(raw: String): Turn { val m=normalizeMove(raw); val b=m.trimEnd('2','\''); val (a,l,d)=specs.getValue(b);return Turn(a,l,d*if(m.endsWith('\'')) -1 else 1,if(m.endsWith('2')) 2 else 1) }
class Cube(val stickers: List<Sticker>) {
    fun faceColor(face: Face,row:Int,col:Int)=stickers.first { it.p==face.position(row,col)&&it.n==face.normal }.color
    fun signature()=Face.entries.joinToString(""){f->(0..8).joinToString(""){i->faceColor(f,i/3,i%3).name}}
    fun exact()=stickers.all{it.n==it.color.normal}
    fun solved()=Face.entries.all{f->(0..8).all{i->faceColor(f,i/3,i%3)==faceColor(f,1,1)}}
    fun turn(raw:String):Cube { val t=turnSpec(raw);return Cube(stickers.map { if(it.p[t.axis] !in t.layers) it else { var p=it.p;var n=it.n;repeat(t.count){p=p.rotate(t.axis,t.dir);n=n.rotate(t.axis,t.dir)};it.copy(p=p,n=n) } }) }
    fun apply(moves:List<String>)=moves.fold(this){c,m->c.turn(m)}
    companion object { fun solved()=Cube(Face.entries.flatMap{f->(0..8).map{i->Sticker(f.position(i/3,i%3),f.normal,f)}}) }
}
/** Provisional training scramble only. Uniform random state generation is a separate milestone. */
fun randomTurns(count:Int=25,random:Random=Random.Default): List<String> { require(count>0);var axis=-1;return List(count){ val f=Face.entries.filter{turnSpec(it.name).axis!=axis}.random(random);axis=turnSpec(f.name).axis;f.name+listOf("","'","2").random(random) } }
fun physicalNotation(text:String):List<String>{var frame=Cube.solved().turn("z2");val out=mutableListOf<String>();val opposite=mapOf("U" to "D","D" to "U","R" to "L","L" to "R","F" to "B","B" to "F");for(m in parseAlg(text)){val b=m.trimEnd('2','\'');val s=m.drop(b.length);val neg=if(s=="2") "2" else if(s=="'") "" else "'";fun put(f:String,suffix:String=s){out+=frame.faceColor(Face.valueOf(f),1,1).name+suffix};when{b.endsWith("w")->put(opposite.getValue(b.take(1)));b=="M"->{put("R");put("L",neg)};b=="E"->{put("U");put("D",neg)};b=="S"->{put("F",neg);put("B")};b in opposite->put(b)};frame=frame.turn(m)};return out}
data class AlgCase(val id:String,val name:String,val family:String,val goal:String,val slot:String,val group:String,val setup:List<String>,val algorithms:List<String>,val expected:String) {
    fun initial()=Cube.solved().apply(setup)
    fun reached(c:Cube):Boolean { if(goal=="permutation")return c.exact();if(!c.stickers.filter{it.p.y>=0}.all{it.n==it.color.normal})return false;if(goal=="pair")return true;val yellow=(0..8).all{c.faceColor(Face.D,it/3,it%3)==Face.D};return when(goal){"orientation"->yellow;"edges"->listOf(1,3,5,7).all{c.faceColor(Face.D,it/3,it%3)==Face.D};"corners"->yellow&&listOf("","D","D2","D'").any{m->(if(m.isEmpty())c else c.turn(m)).stickers.filter{it.p.y==-1&&abs(it.p.x)==1&&abs(it.p.z)==1}.all{it.n==it.color.normal}};else->false} }
    fun valid(text:String)=runCatching{text.isNotBlank()&&reached(initial().apply(physicalNotation(text)))}.getOrDefault(false)
}
fun readCatalog(text:String):List<AlgCase> = text.lineSequence().filter { it.isNotBlank()&&!it.startsWith("#") }.map { line->val a=line.split('\t');require(a.size==9);AlgCase(a[0],a[1],a[2],a[3],a[4],a[5],parseAlg(a[6]),a[7].split('|'),a[8]) }.toList().also { require(it.size==258&&it.map(AlgCase::id).distinct().size==it.size) }
