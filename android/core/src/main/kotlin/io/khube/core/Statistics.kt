package io.khube.core
import kotlin.math.ceil
/** Null until full window, infinity for DNF. Sorted bounded window. */
fun rollingAverages(history:List<Result>,n:Int):List<Double?> {
    require(n>=3);val trim=if(n>=5)ceil(n*.05).toInt() else 0
    val sorted=ArrayList<Double>();var sum=0.0;var dnfs=0;val values=history.map{it.effective}
    return values.mapIndexed{i,v->
        if(i>=n){val old=values[i-n];sorted.removeAt(sorted.binarySearch(old));if(old.isFinite())sum-=old else dnfs--}
        val index=sorted.binarySearch(v);sorted.add(if(index<0)-index-1 else index,v);if(v.isFinite())sum+=v else dnfs++
        if(i+1<n)null else if(dnfs>trim)Double.POSITIVE_INFINITY else {
            var trimmed=sum;for(j in 0 until trim)trimmed-=sorted[j];for(j in 0 until trim-dnfs)trimmed-=sorted[n-dnfs-1-j];trimmed/(n-2*trim)
        }
    }
}
fun bestAverage(history:List<Result>,n:Int)=rollingAverages(history,n).filterNotNull().minOrNull()
