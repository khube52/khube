package io.khube.android

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.drawable.AnimatedImageDrawable
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.widget.ImageView
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID
import kotlin.math.max

internal object WallpaperFiles {
    private fun file(context:Context,name:String):File?=name.takeIf{it.matches(Regex("wallpaper-[a-f0-9-]{36}\\.img"))}?.let{File(context.filesDir,it)}
    fun remove(context:Context,name:String){file(context,name)?.delete()}
    fun load(context:Context,name:String):Drawable? {
        val f=file(context,name)?.takeIf{it.isFile}?:return null
        if(Build.VERSION.SDK_INT>=28){return ImageDecoder.decodeDrawable(ImageDecoder.createSource(f)){decoder,info,_->
            val w=info.size.width;val h=info.size.height
            require(w in 1..8192&&h in 1..8192){"Dimensions trop grandes"}
            val ratio=max(w,h)/1600.0
            if(ratio>1)decoder.setTargetSize((w/ratio).toInt().coerceAtLeast(1),(h/ratio).toInt().coerceAtLeast(1))
        }}
        val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true};BitmapFactory.decodeFile(f.path,bounds)
        require(bounds.outWidth in 1..8192&&bounds.outHeight in 1..8192){"Image non prise en charge"}
        var sample=1;while(max(bounds.outWidth,bounds.outHeight)/sample>1600)sample*=2
        val bitmap=BitmapFactory.decodeFile(f.path,BitmapFactory.Options().apply{inSampleSize=sample})?:error("Image non prise en charge")
        return BitmapDrawable(context.resources,bitmap)
    }
    fun importImage(context:Context,uri:Uri):String {
        val name="wallpaper-${UUID.randomUUID()}.img";val dest=file(context,name)!!
        try{val input=requireNotNull(context.contentResolver.openInputStream(uri));input.use{src->dest.outputStream().use{out->val buf=ByteArray(8192);var total=0L;while(true){val n=src.read(buf);if(n<0)break;total+=n;require(total<=20L*1024*1024){"Image limitée à 20 Mo"};out.write(buf,0,n)}}};requireNotNull(load(context,name)){"Image invalide"};return name}catch(e:Exception){dest.delete();throw e}
    }
}
@Composable internal fun WallpaperLayer(s:Settings){
    if(s.wallpaper.isBlank()||s.wallpaperOpacity==0)return
    val context=LocalContext.current;val owner=LocalLifecycleOwner.current
    val image by produceState<Drawable?>(null,s.wallpaper){value=null;value=withContext(Dispatchers.IO){runCatching{WallpaperFiles.load(context,s.wallpaper)}.getOrNull()}}
    val drawable=image?:return
    // Keep an opaque theme tint over the image so foreground text remains legible.
    val opacity=(s.wallpaperOpacity/100f)*.65f
    AndroidView(factory={ImageView(it).apply{scaleType=ImageView.ScaleType.CENTER_CROP;importantForAccessibility=android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO}},modifier=Modifier.fillMaxSize(),update={v->if(v.drawable!==drawable)v.setImageDrawable(drawable);v.alpha=opacity})
    DisposableEffect(drawable,owner){
        fun running(on:Boolean){if(Build.VERSION.SDK_INT>=28&&drawable is AnimatedImageDrawable){if(on)drawable.start()else drawable.stop()}}
        val observer=LifecycleEventObserver{_,event->if(event==Lifecycle.Event.ON_START)running(true)else if(event==Lifecycle.Event.ON_STOP)running(false)}
        owner.lifecycle.addObserver(observer);running(owner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED));onDispose{owner.lifecycle.removeObserver(observer);running(false)}
    }
}
@Composable internal fun WallpaperControls(model:KhubeModel,s:Settings){
    val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri:Uri?->if(uri!=null)model.importWallpaper(uri)}
    Text("Image de fond",style=MaterialTheme.typography.titleMedium)
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
        OutlinedButton(onClick={picker.launch(arrayOf("image/*"))},modifier=Modifier.weight(1f)){Text("Choisir une image")}
        if(s.wallpaper.isNotEmpty())TextButton(onClick={model.removeWallpaper()}){Text("Retirer")}
    }
    Text("PNG, JPEG, WebP, GIF · 20 Mo max. Les GIF/WebP animés sont lus sur Android 9+ ; image fixe sur Android 8.",style=MaterialTheme.typography.bodySmall)
    if(s.wallpaper.isNotEmpty()){Text("Intensité de l’image : ${s.wallpaperOpacity} %");Slider(s.wallpaperOpacity.toFloat(),{model.updateSettings(s.copy(wallpaperOpacity=it.toInt()))},valueRange=0f..100f)}
}
