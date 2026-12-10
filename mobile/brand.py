"""Reuse the actual Tracube launcher art in the generated Android shell."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parent
res=root/'android/app/src/main/res'
icon=Image.open(root.parent/'dist/icon-512.png').convert('RGBA')
for folder in res.glob('mipmap-*'):
    for path in folder.glob('ic_launcher*.png'):
        with Image.open(path) as old:
            size=old.size
        art=icon
        if 'foreground' in path.stem:
            layer=Image.new('RGBA',size,(0,0,0,0))
            target=(round(size[0]*.74),round(size[1]*.74))
            layer.paste(art.resize(target,Image.Resampling.LANCZOS),((size[0]-target[0])//2,(size[1]-target[1])//2))
            layer.save(path)
        else:
            art.resize(size,Image.Resampling.LANCZOS).save(path)

# Preserve the existing WebView on resume; request a redraw instead of reloading the app.
activity=root/'android/app/src/main/java/com/khube52/khube/MainActivity.java'
assert activity.exists(),activity
activity.write_text("""package com.khube52.khube;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setBackgroundDrawable(new ColorDrawable(Color.rgb(32,39,35)));
        if (getBridge() != null) getBridge().getWebView().setBackgroundColor(Color.rgb(32,39,35));
    }
    @Override public void onResume() {
        super.onResume();
        if (getBridge() != null) {
            WebView web = getBridge().getWebView();
            web.post(() -> { web.invalidate(); web.postInvalidateOnAnimation(); });
        }
    }
}
""",encoding='utf-8')
