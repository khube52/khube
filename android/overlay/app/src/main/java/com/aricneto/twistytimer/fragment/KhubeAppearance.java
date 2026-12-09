package com.aricneto.twistytimer.fragment;

import android.app.Activity;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.Uri;
import android.os.Build;
import android.view.*;
import android.widget.*;
import androidx.appcompat.app.AlertDialog;
import com.aricneto.twistify.R;
import com.aricneto.twistytimer.activity.MainActivity;
import com.aricneto.twistytimer.utils.ThemeUtils;
import java.io.InputStream;

/** Local appearance preferences, independent of solve data. */
public final class KhubeAppearance {
    public static final int WALLPAPER_REQUEST=3801, ADVANCED_REQUEST=3802;
    private static final String[] FONT_NAMES={"Système","Fine","Monospace","Classique","Arrondie"};
    private static final String[] FONTS={"","sans-serif-light","monospace","serif","sans-serif-medium"};
    private static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("khube_appearance",Context.MODE_PRIVATE);}
    private static int dp(Context c,int v){return Math.round(v*c.getResources().getDisplayMetrics().density);}
    private static TextView label(Context c,String s){TextView v=new TextView(c);v.setText(s);v.setPadding(0,dp(c,10),0,dp(c,5));v.setTextSize(14);return v;}
    private static Spinner spinner(Context c,String[] items,int selected){Spinner s=new Spinner(c);ArrayAdapter<String> a=new ArrayAdapter<>(c,android.R.layout.simple_spinner_item,items);a.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);s.setAdapter(a);s.setSelection(Math.max(0,Math.min(items.length-1,selected)));return s;}
    private static Button button(Context c,String label){Button b=new Button(c);b.setAllCaps(false);b.setText(label);return b;}
    public static void show(TimerFragmentMain fragment){
        Context c=fragment.requireContext();android.content.SharedPreferences p=prefs(c);
        LinearLayout panel=new LinearLayout(c);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(dp(c,22),dp(c,8),dp(c,22),dp(c,10));
        ScrollView scroll=new ScrollView(c);scroll.addView(panel);
        panel.addView(label(c,"Thème"));
        com.aricneto.twistytimer.items.Theme[] themes=ThemeUtils.getAllThemes();
        String current=com.aricneto.twistytimer.utils.Prefs.getString(R.string.pk_theme,"khube_sage");
        String[] names=new String[themes.length];int themeIndex=0;
        for(int i=0;i<themes.length;i++){names[i]=themes[i].getName();if(themes[i].getPrefName().equals(current))themeIndex=i;}
        Spinner theme=spinner(c,names,themeIndex);panel.addView(theme);
        panel.addView(label(c,"Fond d’écran"));
        Button choose=button(c,"Choisir une image ou un GIF");panel.addView(choose);
        Button clear=button(c,"Retirer le fond personnalisé");panel.addView(clear);
        panel.addView(label(c,"Opacité du fond (maximum 40 %)"));
        SeekBar opacity=new SeekBar(c);opacity.setMax(40);opacity.setProgress(p.getInt("opacity",20));panel.addView(opacity);
        panel.addView(label(c,"Police du chronomètre"));
        Spinner clock=spinner(c,FONT_NAMES,p.getInt("clock_font",0));panel.addView(clock);
        panel.addView(label(c,"Police de l’interface"));
        Spinner ui=spinner(c,FONT_NAMES,p.getInt("ui_font",0));panel.addView(ui);
        CheckBox touch=new CheckBox(c);touch.setText("Indicateur tactile");touch.setChecked(p.getBoolean("touch",true));panel.addView(touch);
        CheckBox celebration=new CheckBox(c);celebration.setText("Célébrer les records personnels");celebration.setChecked(p.getBoolean("pb",true));panel.addView(celebration);
        Button advanced=button(c,"Réglages du chronométrage");panel.addView(advanced);
        Button tools=button(c,"Outils, sauvegardes et données");panel.addView(tools);
        Runnable save=()->{com.aricneto.twistytimer.utils.Prefs.edit().putString(R.string.pk_theme,themes[theme.getSelectedItemPosition()].getPrefName()).apply();p.edit().putInt("opacity",opacity.getProgress()).putInt("clock_font",clock.getSelectedItemPosition()).putInt("ui_font",ui.getSelectedItemPosition()).putBoolean("touch",touch.isChecked()).putBoolean("pb",celebration.isChecked()).apply();};
        AlertDialog dialog=new AlertDialog.Builder(c).setTitle("Personnalisation").setView(scroll).setPositiveButton("Appliquer",(d,w)->{save.run();((MainActivity)fragment.requireActivity()).onRecreateRequired();}).setNegativeButton(android.R.string.cancel,null).create();
        choose.setOnClickListener(v->{save.run();dialog.dismiss();Intent i=new Intent(Build.VERSION.SDK_INT>=19?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_GET_CONTENT);i.setType("image/*");i.addCategory(Intent.CATEGORY_OPENABLE);i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);if(Build.VERSION.SDK_INT>=19)i.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);try{fragment.startActivityForResult(i,WALLPAPER_REQUEST);}catch(ActivityNotFoundException e){Toast.makeText(c,"Sélecteur indisponible",Toast.LENGTH_SHORT).show();}});
        clear.setOnClickListener(v->{save.run();p.edit().remove("wallpaper").apply();dialog.dismiss();((MainActivity)fragment.requireActivity()).onRecreateRequired();});
        advanced.setOnClickListener(v->{save.run();dialog.dismiss();fragment.startActivityForResult(new Intent(c,com.aricneto.twistytimer.activity.SettingsActivity.class),ADVANCED_REQUEST);});
        tools.setOnClickListener(v->{dialog.dismiss();((MainActivity)fragment.requireActivity()).openDrawer();});
        dialog.show();
    }
    public static void accept(TimerFragmentMain f,int result,Intent data){
        if(result!=Activity.RESULT_OK||data==null||data.getData()==null)return;
        Context c=f.requireContext();Uri uri=data.getData();
        if(Build.VERSION.SDK_INT>=19)try{c.getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(SecurityException ignored){}
        prefs(c).edit().putString("wallpaper",uri.toString()).apply();
        ((MainActivity)f.requireActivity()).onRecreateRequired();
    }
    public static Drawable background(Context c){
        Drawable base=ThemeUtils.fetchBackgroundGradient(c,ThemeUtils.getPreferredTheme());
        String value=prefs(c).getString("wallpaper",null);if(value==null)return base;
        try{
            Uri uri=Uri.parse(value);Drawable image;
            if(Build.VERSION.SDK_INT>=28){
                image=ImageDecoder.decodeDrawable(ImageDecoder.createSource(c.getContentResolver(),uri),(decoder,info,source)->{
                    int w=info.getSize().getWidth(),h=info.getSize().getHeight();float scale=Math.min(1f,1600f/Math.max(w,h));
                    decoder.setTargetSize(Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)));
                });
            }else{
                BitmapFactory.Options opts=new BitmapFactory.Options();opts.inJustDecodeBounds=true;
                try(InputStream in=c.getContentResolver().openInputStream(uri)){BitmapFactory.decodeStream(in,null,opts);}
                opts.inJustDecodeBounds=false;opts.inSampleSize=Math.max(1,Math.max(opts.outWidth,opts.outHeight)/1200);
                Bitmap bitmap;try(InputStream in=c.getContentResolver().openInputStream(uri)){bitmap=BitmapFactory.decodeStream(in,null,opts);}
                if(bitmap==null)return base;image=new BitmapDrawable(c.getResources(),bitmap);
            }
            image.setAlpha(Math.min(102,Math.max(0,prefs(c).getInt("opacity",20)*255/100)));
            return new LayerDrawable(new Drawable[]{base,image});
        }catch(Exception e){android.util.Log.w("KhubeAppearance","Wallpaper unavailable",e);return base;}
    }
    public static void animateWallpaper(View root,boolean run){
        if(root==null)return;Drawable d=root.getBackground();
        if(d instanceof LayerDrawable){LayerDrawable layers=(LayerDrawable)d;for(int i=0;i<layers.getNumberOfLayers();i++){Drawable child=layers.getDrawable(i);if(child instanceof Animatable){if(run)((Animatable)child).start();else ((Animatable)child).stop();}}}
    }
    public static void font(TextView view,boolean clock){
        int index=prefs(view.getContext()).getInt(clock?"clock_font":"ui_font",0);
        if(index>0&&index<FONTS.length){int style=view.getTypeface()==null?Typeface.NORMAL:view.getTypeface().getStyle();view.setTypeface(Typeface.create(FONTS[index],style));}
    }
    public static void fonts(View view){if(view instanceof TextView)font((TextView)view,false);else if(view instanceof ViewGroup){ViewGroup g=(ViewGroup)view;for(int i=0;i<g.getChildCount();i++)fonts(g.getChildAt(i));}}
    public static boolean touch(Context c){return prefs(c).getBoolean("touch",true);}
    public static boolean celebrate(Context c){return prefs(c).getBoolean("pb",true);}
    public static void touchPulse(View root,View target,MotionEvent event,int color){
        if(Build.VERSION.SDK_INT<18||!touch(root.getContext())||event.getActionMasked()!=MotionEvent.ACTION_DOWN)return;
        int[] a=new int[2],b=new int[2];root.getLocationOnScreen(a);target.getLocationOnScreen(b);
        int x=Math.round(event.getX())+b[0]-a[0],y=Math.round(event.getY())+b[1]-a[1];
        int radius=dp(root.getContext(),22);
        GradientDrawable dot=new GradientDrawable();dot.setShape(GradientDrawable.OVAL);dot.setColor(color);dot.setAlpha(55);dot.setBounds(x-radius,y-radius,x+radius,y+radius);
        root.getOverlay().add(dot);
        android.animation.ValueAnimator anim=android.animation.ValueAnimator.ofInt(55,0);anim.setDuration(240);
        anim.addUpdateListener(v->dot.setAlpha((Integer)v.getAnimatedValue()));
        anim.addListener(new android.animation.AnimatorListenerAdapter(){@Override public void onAnimationEnd(android.animation.Animator a){root.getOverlay().remove(dot);}});
        anim.start();
    }
}
