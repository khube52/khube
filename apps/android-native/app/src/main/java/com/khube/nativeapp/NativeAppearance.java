package com.khube.nativeapp;
import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.util.*;

/** Local native implementation of the ordinary Khûbe Web appearance controls. */
final class NativeAppearance {
 static final int WALL=8101,PB=8102,DONE=8103,MUSIC=8104;
 static final String[] FONT={"sans-serif","sans-serif-light","monospace","sans-serif-medium","sans-serif-condensed","serif","serif-monospace","casual","digital","sans-serif-normal","serif","sans-serif-expanded"};
 static final String[] FONT_LABEL={"Moderne","Fine","Monospace","Humaniste","Condensée","Serif","Terminal","Arrondie","Digitale · segments","Classique (équivalent Android)","Georgia (serif Android)","Large"};
 static final String[] BACK={"Ivoire / charbon","Papier","Bleu brume","Sable","Ardoise","Menthe","Lagon","Lilas","Pêche","Rose quartz","Citron","Aurore","Personnalisé"};
 static final int[] LIGHT={0xfff7f6f1,0xfffafafa,0xffe7edf1,0xfff1e7d8,0xffdce1e5,0xffd4f5df,0xffc9f1f5,0xffe8dcff,0xffffdfcc,0xffffdfed,0xfffff1b7,0xffe7edf1};
 static final int[] DARK={0xff202723,0xff191919,0xff202b36,0xff332c26,0xff252a32,0xff193d30,0xff173b46,0xff34234e,0xff4a2d24,0xff46273c,0xff40391c,0xff202723};
 static final String[] PALETTES={"Sauge","Océan","Lavande","Terracotta","Graphite","Rose","Émeraude","Cobalt","Violet","Corail","Ambre","Turquoise","Personnalisé"};
 static final int[] COLORS={0xffa5c9ad,0xff568cae,0xffa88ad1,0xffc17b62,0xff85898e,0xffe34492,0xff00bf83,0xff345dff,0xff9439fa,0xffff525d,0xffffb000,0xff00b8c5};
 static final String[] KEYS={"dark","background","customBg","palette","customAccent","panelColor","panelOpacity","wallpaper","wallOpacity","wallBlur","uiFont","clockFont","cubeScale","timerScale","motion","cubeMotion","touch","pb","focus","cube3d","pbSound","doneSound","music"};
 private final MainActivity a;private final SharedPreferences p;private MediaPlayer sound,music;private Drawable wall;private View aurora;
 NativeAppearance(MainActivity a,SharedPreferences p){this.a=a;this.p=p;}
 static int mix(int a,int b,float f){return Color.rgb(Math.round(Color.red(a)*(1-f)+Color.red(b)*f),Math.round(Color.green(a)*(1-f)+Color.green(b)*f),Math.round(Color.blue(a)*(1-f)+Color.blue(b)*f));}
 static double lum(int x){double[] c={Color.red(x)/255.,Color.green(x)/255.,Color.blue(x)/255.};for(int i=0;i<3;i++)c[i]=c[i]<=.04045?c[i]/12.92:Math.pow((c[i]+.055)/1.055,2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];}
 static int contrast(int fg,int bg){int target=lum(bg)>.4?Color.BLACK:Color.WHITE;for(int i=0;i<=20;i++){int c=mix(fg,target,i/20f);double x=lum(c),y=lum(bg);if((Math.max(x,y)+.05)/(Math.min(x,y)+.05)>=4.5)return c;}return target;}
 int bg(){int i=Math.max(0,Math.min(12,p.getInt("background",0)));return i==12?p.getInt("customBg",0xff202723):(p.getBoolean("dark",true)?DARK:LIGHT)[i];}
 int accent(int bg){int i=Math.max(0,Math.min(12,p.getInt("palette",0)));return contrast(i==12?p.getInt("customAccent",0xffa5c9ad):COLORS[i],bg);}
 int panel(int fallback){int color=p.getInt("panelColor",0);return color==0?fallback:color;}
 int panelAlpha(){return p.getInt("panelOpacity",85)*255/100;}
 boolean motion(){String m=p.getString("motion","on");return m.equals("on")||m.equals("auto")&&android.animation.ValueAnimator.areAnimatorsEnabled();}
 int dp(int n){return Math.round(n*a.getResources().getDisplayMetrics().density);}
 void attach(LinearLayout shell,int bg){
  FrameLayout root=new FrameLayout(a);root.setBackgroundColor(bg);wall=null;aurora=null;
  if(p.getInt("background",0)==11){
   View glow=new View(a){Paint paint=new Paint(3);@Override protected void onDraw(Canvas c){float w=getWidth(),h=getHeight();if(w==0||h==0)return;float t=motion()?((android.os.SystemClock.elapsedRealtime()%12000)/12000f):0;float x=w*(.5f+.35f*(float)Math.sin(t*2*Math.PI));paint.setShader(new RadialGradient(x,h*.35f,Math.max(w,h)*.8f,new int[]{0xff49bdac,0xff7668cf,0x00000000},null,Shader.TileMode.CLAMP));c.drawRect(0,0,w,h,paint);if(motion()&&isShown()&&!a.timingActive())postInvalidateDelayed(80);}};
   glow.setAlpha(p.getInt("wallOpacity",20)/100f);root.addView(glow,new FrameLayout.LayoutParams(-1,-1));aurora=glow;
  }
  String uri=p.getString("wallpaper","");
  if(!uri.isEmpty())try{
   Uri u=Uri.parse(uri);Drawable d;
   if(Build.VERSION.SDK_INT>=28)d=ImageDecoder.decodeDrawable(ImageDecoder.createSource(a.getContentResolver(),u),(decoder,info,source)->{int w=info.getSize().getWidth(),h=info.getSize().getHeight();float s=Math.min(1f,1600f/Math.max(w,h));decoder.setTargetSize(Math.max(1,(int)(w*s)),Math.max(1,(int)(h*s)));});
   else{BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;try(java.io.InputStream in=a.getContentResolver().openInputStream(u)){BitmapFactory.decodeStream(in,null,o);}o.inJustDecodeBounds=false;o.inSampleSize=Math.max(1,Math.max(o.outWidth,o.outHeight)/1000);try(java.io.InputStream in=a.getContentResolver().openInputStream(u)){d=new BitmapDrawable(a.getResources(),BitmapFactory.decodeStream(in,null,o));}}
   ImageView iv=new ImageView(a);iv.setScaleType(ImageView.ScaleType.CENTER_CROP);iv.setImageDrawable(d);iv.setAlpha(p.getInt("wallOpacity",20)/100f);int blur=p.getInt("wallBlur",0);if(Build.VERSION.SDK_INT>=31&&blur>0)iv.setRenderEffect(RenderEffect.createBlurEffect(blur*.4f,blur*.4f,Shader.TileMode.CLAMP));root.addView(iv,new FrameLayout.LayoutParams(-1,-1));wall=d;
  }catch(Exception e){android.util.Log.w("Khube","Wallpaper unavailable",e);}
  // Preserve readable text on any user image with a theme-coloured scrim.
  View scrim=new View(a);scrim.setBackgroundColor(bg);scrim.setAlpha(.32f);root.addView(scrim,new FrameLayout.LayoutParams(-1,-1));shell.setBackgroundColor(Color.TRANSPARENT);root.addView(shell,new FrameLayout.LayoutParams(-1,-1));a.setContentView(root);animate(true);
 }
 void animate(boolean on){if(wall instanceof Animatable){if(on&&motion())((Animatable)wall).start();else ((Animatable)wall).stop();}if(on&&aurora!=null)aurora.invalidate();}
 private LinearLayout list(){LinearLayout l=new LinearLayout(a);l.setOrientation(1);l.setPadding(dp(20),dp(8),dp(20),dp(10));return l;}
 private void label(LinearLayout l,String text){TextView t=new TextView(a);t.setText(text);t.setPadding(0,dp(9),0,dp(5));l.addView(t);}
 private Button button(LinearLayout l,String label,Runnable run){Button b=new Button(a);b.setAllCaps(false);b.setText(label);l.addView(b);b.setOnClickListener(v->run.run());return b;}
 private Spinner select(LinearLayout l,String label,String[] values,int index){label(l,label);Spinner s=new Spinner(a);ArrayAdapter<String> adapter=new ArrayAdapter<>(a,android.R.layout.simple_spinner_item,values);adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);s.setAdapter(adapter);s.setSelection(Math.max(0,Math.min(values.length-1,index)));l.addView(s,new LinearLayout.LayoutParams(-1,dp(44)));return s;}
 private CheckBox check(LinearLayout l,String label,String key,boolean fallback){CheckBox b=new CheckBox(a);b.setText(label);b.setChecked(p.getBoolean(key,fallback));l.addView(b);return b;}
 private SeekBar slider(LinearLayout l,String label,int value,int min,int max){TextView t=new TextView(a);l.addView(t);SeekBar b=new SeekBar(a);b.setMax(max-min);b.setProgress(Math.max(0,Math.min(max-min,value-min)));t.setText(label+" · "+(b.getProgress()+min)+" %");b.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){public void onProgressChanged(SeekBar s,int v,boolean u){t.setText(label+" · "+(v+min)+" %");}public void onStartTrackingTouch(SeekBar s){}public void onStopTrackingTouch(SeekBar s){}});l.addView(b);return b;}
 private EditText color(LinearLayout l,String label,int value,boolean blank){label(l,label);EditText e=new EditText(a);e.setSingleLine(true);e.setText(value==0&&blank?"":String.format(Locale.ROOT,"#%06X",value&0xffffff));e.setHint(blank?"Couleur du thème":"#A5C9AD");l.addView(e);return e;}
 private int parse(EditText e,boolean blank){String s=e.getText().toString().trim();if(blank&&s.isEmpty())return 0;if(!s.matches("#[0-9a-fA-F]{6}"))throw new IllegalArgumentException("Couleur : format #RRGGBB attendu");return Color.parseColor(s);}
 void show(){
  LinearLayout l=list();ScrollView scroll=new ScrollView(a);scroll.addView(l);
  label(l,"THÈME ET COULEURS");CheckBox dark=check(l,"Mode sombre","dark",true);
  Spinner back=select(l,"Fond d’écran",BACK,p.getInt("background",0));EditText customBg=color(l,"Couleur de fond personnalisée",p.getInt("customBg",0xff202723),false);
  Spinner palette=select(l,"Palette d’accent",PALETTES,p.getInt("palette",0));EditText customAccent=color(l,"Accent personnalisé",p.getInt("customAccent",0xffa5c9ad),false);
  EditText panel=color(l,"Couleur des panneaux",p.getInt("panelColor",0),true);
  SeekBar panelOpacity=slider(l,"Opacité des panneaux",p.getInt("panelOpacity",85),0,100);
  label(l,"TYPOGRAPHIE ET DIMENSIONS");Spinner ui=select(l,"Police de l’interface",FONT_LABEL,Arrays.asList(FONT).indexOf(p.getString("uiFont","sans-serif")));Spinner clock=select(l,"Police du chrono",FONT_LABEL,Arrays.asList(FONT).indexOf(p.getString("clockFont","sans-serif-light")));
  SeekBar cubeScale=slider(l,"Taille du cube",p.getInt("cubeScale",100),75,125),timerScale=slider(l,"Taille du chrono",p.getInt("timerScale",100),75,125);
  SegmentClock sample=new SegmentClock(a,false);sample.setGravity(Gravity.CENTER);sample.setText("12.48");sample.setTextSize(48);l.addView(sample,new LinearLayout.LayoutParams(-1,dp(72)));clock.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){public void onNothingSelected(android.widget.AdapterView<?> v){}public void onItemSelected(android.widget.AdapterView<?> v,View child,int i,long id){sample.setDigital(FONT[i].equals("digital"));sample.setTypeface(Typeface.create(FONT[i],Typeface.NORMAL));}});
  label(l,"IMAGE ET ANIMATIONS");SeekBar opacity=slider(l,"Opacité de l’image / aurore",p.getInt("wallOpacity",20),0,100),blur=slider(l,"Flou du fond (Android 12+)",p.getInt("wallBlur",0),0,100);
  String[] modes={"on","off","auto"};Spinner motion=select(l,"Animations de l’interface",new String[]{"Activées","Désactivées","Automatiques"},Arrays.asList(modes).indexOf(p.getString("motion","on")));
  CheckBox cubeMotion=check(l,"Animations du cube","cubeMotion",true),touch=check(l,"Indicateur tactile","touch",true),pb=check(l,"Célébration PB","pb",true),focus=check(l,"Mode focus","focus",true);
  Runnable save=()->{int b=parse(customBg,false),c=parse(customAccent,false),pa=parse(panel,true);p.edit().putBoolean("dark",dark.isChecked()).putInt("background",back.getSelectedItemPosition()).putInt("customBg",b).putInt("palette",palette.getSelectedItemPosition()).putInt("customAccent",c).putInt("panelColor",pa).putInt("panelOpacity",panelOpacity.getProgress()).putString("uiFont",FONT[ui.getSelectedItemPosition()]).putString("clockFont",FONT[clock.getSelectedItemPosition()]).putInt("cubeScale",cubeScale.getProgress()+75).putInt("timerScale",timerScale.getProgress()+75).putInt("wallOpacity",opacity.getProgress()).putInt("wallBlur",blur.getProgress()).putString("motion",modes[motion.getSelectedItemPosition()]).putBoolean("cubeMotion",cubeMotion.isChecked()).putBoolean("touch",touch.isChecked()).putBoolean("pb",pb.isChecked()).putBoolean("focus",focus.isChecked()).apply();};
  AlertDialog d=new AlertDialog.Builder(a).setTitle("Personnalisation").setView(scroll).setNegativeButton("Annuler",null).setPositiveButton("Appliquer",null).create();
  button(l,"Importer une image ou un GIF",()->action(d,save,()->pick(WALL,"image/*")));
  button(l,"Retirer l’image",()->action(d,save,()->{p.edit().remove("wallpaper").apply();a.recreate();}));
  label(l,"SONS ET PRESETS");button(l,"Son de record personnel",()->action(d,save,()->pick(PB,"audio/*")));
  button(l,"Son de fin de résolution",()->action(d,save,()->pick(DONE,"audio/*")));
  button(l,"Tester le son PB",()->play(true));button(l,"Tester le son de fin",()->play(false));
  button(l,"Réinitialiser les sons",()->action(d,save,()->{p.edit().remove("pbSound").remove("doneSound").apply();a.recreate();}));
  button(l,"Choisir une musique de preset",()->action(d,save,()->pick(MUSIC,"audio/*")));
  button(l,"Couper la musique",()->{p.edit().remove("music").apply();stopMusic();});
  button(l,"Enregistrer / gérer les presets",()->action(d,save,this::presets));
  button(l,"Réinitialiser l’apparence",()->{d.dismiss();SharedPreferences.Editor e=p.edit();for(String k:KEYS)e.remove(k);e.apply();a.recreate();});
  d.show();d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->action(d,save,a::recreate));
 }
 private void action(AlertDialog d,Runnable save,Runnable next){try{save.run();d.dismiss();next.run();}catch(IllegalArgumentException ex){Toast.makeText(a,ex.getMessage(),Toast.LENGTH_LONG).show();}}
 void pick(int request,String mime){Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.setType(mime);i.addCategory(Intent.CATEGORY_OPENABLE);i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);try{a.startActivityForResult(i,request);}catch(ActivityNotFoundException e){Toast.makeText(a,"Sélecteur indisponible",Toast.LENGTH_SHORT).show();}}
 void accept(int request,int result,Intent data){if(result!=Activity.RESULT_OK||data==null||data.getData()==null){a.recreate();return;}Uri u=data.getData();try{a.getContentResolver().takePersistableUriPermission(u,Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(SecurityException ex){Toast.makeText(a,"Fichier non persistant",Toast.LENGTH_LONG).show();return;}String key=request==WALL?"wallpaper":request==PB?"pbSound":request==DONE?"doneSound":"music";p.edit().putString(key,u.toString()).apply();a.recreate();}
 private JSONObject snapshot(){JSONObject obj=new JSONObject();try{Map<String,?> all=p.getAll();for(String k:KEYS)if(all.containsKey(k))obj.put(k,all.get(k));}catch(JSONException ignored){}return obj;}
 private JSONObject loadPresets(){try{return new JSONObject(p.getString("presets","{}"));}catch(JSONException e){return new JSONObject();}}
 private void presets(){JSONObject presets=loadPresets();ArrayList<String> names=new ArrayList<>();presets.keys().forEachRemaining(names::add);names.add("+ Nouveau preset");new AlertDialog.Builder(a).setTitle("Presets d’apparence").setItems(names.toArray(new String[0]),(d,n)->{
  if(n==names.size()-1){EditText input=new EditText(a);input.setSingleLine();new AlertDialog.Builder(a).setTitle("Nom du preset").setView(input).setPositiveButton("Enregistrer",(x,y)->{String name=input.getText().toString().trim();if(!name.isEmpty()&&name.length()<=60){try{presets.put(name,snapshot());p.edit().putString("presets",presets.toString()).apply();}catch(JSONException ignored){}}a.recreate();}).setNegativeButton("Annuler",(x,y)->a.recreate()).show();}
  else{String name=names.get(n);new AlertDialog.Builder(a).setTitle(name).setItems(new String[]{"Appliquer","Actualiser","Supprimer"},(x,y)->{try{if(y==0){JSONObject obj=presets.getJSONObject(name);SharedPreferences.Editor e=p.edit();for(String k:KEYS){e.remove(k);Object v=obj.opt(k);if(v instanceof Boolean)e.putBoolean(k,(Boolean)v);else if(v instanceof Number)e.putInt(k,((Number)v).intValue());else if(v instanceof String)e.putString(k,(String)v);}e.apply();}else{if(y==1)presets.put(name,snapshot());else presets.remove(name);p.edit().putString("presets",presets.toString()).apply();}}catch(JSONException ignored){}a.recreate();}).show();}
 }).setNegativeButton("Fermer",(d,w)->a.recreate()).show();}
 void play(boolean pb){String key=p.getString(pb?"pbSound":"doneSound","");if(sound!=null){sound.release();sound=null;}try{if(!key.isEmpty()){sound=new MediaPlayer();sound.setDataSource(a,Uri.parse(key));sound.setOnPreparedListener(MediaPlayer::start);sound.prepareAsync();}else if(pb){android.media.ToneGenerator tone=new android.media.ToneGenerator(android.media.AudioManager.STREAM_MUSIC,35);tone.startTone(android.media.ToneGenerator.TONE_PROP_ACK,180);new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(tone::release,250);}}catch(Exception e){android.util.Log.w("Khube","Sound unavailable",e);}}
 void startMusic(){stopMusic();String value=p.getString("music","");if(value.isEmpty())return;try{music=new MediaPlayer();music.setDataSource(a,Uri.parse(value));music.setLooping(true);music.setOnPreparedListener(MediaPlayer::start);music.prepareAsync();}catch(Exception e){stopMusic();}}
 void stopMusic(){if(music!=null){music.release();music=null;}}
 void dispose(){animate(false);if(sound!=null){sound.release();sound=null;}if(music!=null){music.release();music=null;}}
}
