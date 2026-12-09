package io.khube.android

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import io.khube.core.*
import kotlin.math.min

private val diagramColors=mapOf(Face.U to Color.White,Face.D to Color(0xFFFFD83D),Face.F to Color(0xFF00C85F),Face.B to Color(0xFF2E6BFF),Face.R to Color(0xFFFF4D4F),Face.L to Color(0xFFFF8A2A))
@Composable internal fun ScrambleDiagram(state:PuzzleDiagram,modifier:Modifier=Modifier){
    val n=state.order
    val faces=remember(state){Face.entries.associateWith{f->List(n*n){i->state.color(f,i/n,i%n)}}}
    Canvas(modifier.semantics{contentDescription="Aperçu 2D du mélange ${n}×${n}"}){
        val cell=min(size.width/(4*n),size.height/(3*n));val x=(size.width-4*n*cell)/2;val y=(size.height-3*n*cell)/2
        val places=mapOf(Face.U to (1 to 0),Face.L to (0 to 1),Face.F to (1 to 1),Face.R to (2 to 1),Face.B to (3 to 1),Face.D to (1 to 2))
        for((f,p) in places)for(i in 0 until n*n){val a=Offset(x+(p.first*n+i%n)*cell,y+(p.second*n+i/n)*cell);drawRect(Color(0xFF151716),a,Size(cell,cell));val gap=cell*.07f;drawRoundRect(diagramColors.getValue(faces.getValue(f)[i]),Offset(a.x+gap,a.y+gap),Size(cell-2*gap,cell-2*gap),CornerRadius(cell*.12f))}
    }
}
@Composable internal fun CasePerspective(c:AlgCase,modifier:Modifier=Modifier){
    val tiles=remember(c.id,c.expected){caseTiles(c)}
    Canvas(modifier.semantics{contentDescription="${c.name}, vue en perspective, jaune dessus"}){
        val scale=min(size.width/170f,size.height/174f);val ox=(size.width-170*scale)/2;val oy=(size.height-174*scale)/2
        for(tile in tiles){val path=Path().apply{tile.corners.forEachIndexed{i,p->if(i==0)moveTo(ox+p.x*scale,oy+p.y*scale)else lineTo(ox+p.x*scale,oy+p.y*scale)};close()};drawPath(path,Color(tile.color.toInt()));drawPath(path,Color(0xFF171B1D),style=Stroke(width=1.5f*scale,join=StrokeJoin.Round))}
    }
}
