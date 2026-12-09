package io.khube.core

/** Facelets for the exact scramble, using doubled integer coordinates for even orders. */
class PuzzleDiagram(val order:Int,private val stickers:List<Sticker>){
    init { require(order in 2..7) }
    fun color(face:Face,row:Int,col:Int)=stickers.first{it.n==face.normal&&it.p==position(face,row,col,order)}.color
    fun signature()=Face.entries.joinToString(""){f->(0 until order*order).joinToString(""){i->color(f,i/order,i%order).name}}
    fun turn(token:String):PuzzleDiagram {
        val raw=token.replace('’','\'')
        if(order==3){val t=turnSpec(raw);return rotate(t.axis,t.layers.map{it*2},t.dir,t.count)}
        val m=Regex("([3-7]?)([URFDLB])(w?)(2|')?").matchEntire(raw)?:error("Invalid turn: $raw")
        val face=Face.valueOf(m.groupValues[2]);val wide=m.groupValues[3].isNotEmpty()
        require(wide||m.groupValues[1].isEmpty())
        val width=if(wide)m.groupValues[1].toIntOrNull()?:2 else 1
        require(width in 1..order/2)
        val t=turnSpec(face.name);val sign=t.layers.single();val layers=List(width){sign*(order-1-2*it)}
        return rotate(t.axis,layers,t.dir*if(raw.endsWith("'"))-1 else 1,if(raw.endsWith("2"))2 else 1)
    }
    private fun rotate(axis:Int,layers:List<Int>,dir:Int,count:Int)=PuzzleDiagram(order,stickers.map{s->if(s.p[axis] !in layers)s else {var p=s.p;var n=s.n;repeat(count){p=p.rotate(axis,dir);n=n.rotate(axis,dir)};s.copy(p=p,n=n)}})
    companion object {
        private fun position(f:Face,r:Int,c:Int,n:Int):Vec {val a=2*c-(n-1);val b=n-1-2*r;val e=n-1;return when(f){Face.U->Vec(a,e,-b);Face.D->Vec(a,-e,b);Face.F->Vec(a,b,e);Face.B->Vec(-a,b,-e);Face.R->Vec(e,b,-a);Face.L->Vec(-e,b,a)}}
        fun solved(n:Int)=PuzzleDiagram(n,Face.entries.flatMap{f->(0 until n*n).map{i->Sticker(position(f,i/n,i%n,n),f.normal,f)}})
        fun fromScramble(id:String,text:String):PuzzleDiagram {val n=puzzle(id).order;return text.trim().split(Regex("\\s+")).filter{it.isNotEmpty()}.fold(solved(n)){c,t->c.turn(t)}}
    }
}

/** Perspective geometry ported from Khûbe Web v0.4.12 case-diagram.ts.
 * F2L keeps the web target highlighting and hidden tabs. Last layer adds a perspective
 * view with both rear edges visible, without concealing orientation/permutation clues.
 */
data class DiagramPoint(val x:Float,val y:Float){fun add(p:DiagramPoint,t:Float=1f)=DiagramPoint(x+p.x*t,y+p.y*t)}
data class DiagramTile(val corners:List<DiagramPoint>,val color:Long,val face:Face?=null,val row:Int=-1,val col:Int=-1,val target:Boolean=false)
private val palette=mapOf(Face.U to 0xFFFFFFFFL,Face.D to 0xFFFFD83DL,Face.F to 0xFF00C85FL,Face.B to 0xFF2E6BFFL,Face.R to 0xFFFF4D4FL,Face.L to 0xFFFF8A2AL)
fun caseTiles(c:AlgCase):List<DiagramTile>{
    val f2l=c.family=="F2L";val rotated=c.initial().turn("z2");val s=if(f2l)when(c.slot){"FL"->rotated.turn("y'");"BL"->rotated.turn("y2");"BR"->rotated.turn("y");else->rotated} else rotated
    val pair=mapOf("FR" to "FL","FL" to "FR","BL" to "BR","BR" to "BL")[c.slot]
    val targets=if(f2l)s.stickers.groupBy{it.p}.filterValues{ss->ss.map{it.color.name}.sorted().joinToString("").let{it==pair||it==pair+"U"}}.keys else emptySet()
    val o=DiagramPoint(22f,53f);val u=DiagramPoint(21f,9f);val v=DiagramPoint(21f,-9f);val d=DiagramPoint(0f,24f);val rear=o.add(v,3f);val right=o.add(u,3f);val toward=DiagramPoint(-21f,9f)
    val out=mutableListOf<DiagramTile>();val plastic=0xFF171B1DL
    fun tile(a:DiagramPoint,h:DiagramPoint,k:DiagramPoint,w:Float,hh:Float,color:Long,f:Face?=null,r:Int=-1,col:Int=-1,target:Boolean=false){out+=DiagramTile(listOf(a,a.add(h,w),a.add(h,w).add(k,hh),a.add(k,hh)),color,f,r,col,target)}
    fun ink(f:Face,r:Int,col:Int):Long{val color=s.faceColor(f,r,col);return if(f2l){if(f.position(r,col) in targets||r==1&&col==1||f!=Face.U&&r>0&&color==s.faceColor(f,1,1))palette.getValue(color) else 0xFF788085L}else if(c.family.contains("OLL")){if(color==Face.D)palette.getValue(color)else 0xFF646B70L}else palette.getValue(color)}
    for((face,axes) in listOf(Face.U to Triple(rear,u,toward),Face.F to Triple(o,u,d),Face.R to Triple(right,v,d))){
        val (a,horizontal,vertical)=axes
        tile(a,horizontal,vertical,3f,3f,plastic)
        for(r in 0..2)for(col in 0..2)tile(a.add(horizontal,col+.055f).add(vertical,r+.055f),horizontal,vertical,.89f,.89f,ink(face,r,col),face,r,col,face.position(r,col) in targets)
    }
    for((face,base,h) in listOf(Triple(Face.B,rear,u),Triple(Face.L,o,v))){val offset=if(face==Face.B)DiagramPoint(0f,-11f) else DiagramPoint(-11f,-5f);for(i in 0..2){val col=2-i;val target=face.position(0,col) in targets;if(!f2l||target)tile(base.add(h,i+.075f).add(offset),h,DiagramPoint(0f,8f),.85f,1f,ink(face,0,col),face,0,col,target)}}
    if(f2l)for(r in 0..2)for(col in 0..2)if(Face.D.position(r,col) in targets)tile(o.add(d,3f).add(u,col+.08f).add(DiagramPoint(0f,5f)),u,DiagramPoint(0f,8f),.84f,1f,ink(Face.D,r,col),Face.D,r,col,true)
    return out
}
