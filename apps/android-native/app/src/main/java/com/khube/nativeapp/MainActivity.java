package com.khube.nativeapp;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.util.*;
import java.io.*;

/** Native UI. Timing and storage are independent of views; no WebView or Twisty Timer. */
public final class MainActivity extends Activity {
 private Store store;private android.content.SharedPreferences prefs;private final Random random=new Random();
 private int bg,surface,ink,muted,accent,line,soft;private LinearLayout shell,content,nav,header;
 private String page="Chrono",session="Session 1",scramble="",family="F2L",slot="FR";
 private int filter=0,penalty=0;private long lastId=-1,lastMs=-1,previousBest=-1;private boolean memory=true,priority=false,revealed=false,drillDone=false;
 private final Set<String> selected=new HashSet<>();private Set<String> learned=new HashSet<>();private final ArrayList<Case> catalogue=new ArrayList<>();private List<Case> pool=new ArrayList<>();private Case drill;
 private String activeAlg="";private final Core.Timer timer=new Core.Timer();private final Handler handler=new Handler(Looper.getMainLooper());
 private TextView clock,status,record,algText;private LinearLayout actions,statsRow;private CubeView preview;private FrameLayout touch;private ScrollView mainScroll;private boolean consumeStopGesture;
 private final Runnable ticker=new Runnable(){public void run(){timer.tick(now());refreshClock();handler.postDelayed(this,32);}};
 private static final class Case{
  final String id,name,family,slot,setup,facelets;final List<String> algs=new ArrayList<>();final double prob;
  Case(JSONObject j)throws JSONException{id=j.getString("id");name=j.getString("name");family=j.getString("family");slot=j.optString("slot");setup=j.getString("setup");facelets=j.getString("facelets");prob=j.isNull("probability")?Double.NaN:j.getDouble("probability");JSONArray a=j.getJSONArray("algorithms");for(int i=0;i<a.length();i++)algs.add(a.getString(i));}
 }
 private long now(){return SystemClock.elapsedRealtime();}
 @Override public void onCreate(Bundle b){
  prefs=getSharedPreferences("appearance",MODE_PRIVATE);if(!prefs.getBoolean("dark",true))setTheme(android.R.style.Theme_Material_Light_NoActionBar);super.onCreate(b);
  store=new Store(this);session=prefs.getString("session","Session 1");if(!store.sessions().contains(session))session=store.sessions().get(0);
  selected.addAll(prefs.getStringSet("selected",Collections.emptySet()));learned=store.learned();
  if(b!=null){page=b.getString("page","Chrono");if(page.equals("Drill"))page="Entraînement";scramble=b.getString("scramble","");family=b.getString("family","F2L");slot=b.getString("slot","FR");lastId=b.getLong("lastId",-1);lastMs=b.getLong("lastMs",-1);penalty=b.getInt("penalty",0);}
  if(scramble.isEmpty())scramble=Core.scramble(random);
  try(InputStream in=getAssets().open("catalogue.json")){ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buffer=new byte[8192];int n;while((n=in.read(buffer))!=-1)out.write(buffer,0,n);JSONArray data=new JSONArray(out.toString("UTF-8"));for(int i=0;i<data.length();i++){Case c=new Case(data.getJSONObject(i));if(!Core.facelets(c.setup).equals(c.facelets))throw new IllegalStateException("Cube frame "+c.id);catalogue.add(c);}}catch(Exception e){android.util.Log.e("Khube","Catalogue indisponible",e);catalogue.clear();}
  palette();render();
 }
 @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);b.putString("page",page);b.putString("scramble",scramble);b.putString("family",family);b.putString("slot",slot);b.putLong("lastId",lastId);b.putLong("lastMs",lastMs);b.putInt("penalty",penalty);}
 @Override protected void onResume(){super.onResume();handler.removeCallbacks(ticker);handler.post(ticker);}
 @Override protected void onPause(){handler.removeCallbacks(ticker);if(active()){timer.reset();if(status!=null)status.setText("Essai interrompu");}super.onPause();}
 @Override protected void onDestroy(){handler.removeCallbacksAndMessages(null);store.close();super.onDestroy();}
 private boolean active(){return timer.phase==Core.Timer.Phase.HOLD||timer.phase==Core.Timer.Phase.READY||timer.phase==Core.Timer.Phase.RUNNING;}
 private void palette(){boolean dark=prefs.getBoolean("dark",true);bg=dark?0xff202723:0xfff7f6f1;surface=dark?0xff29322c:0xfffffefa;ink=dark?0xffeef1e8:0xff252c29;muted=dark?0xffa9b5aa:0xff707872;accent=dark?0xffa5c9ad:0xff376b58;line=dark?0xff3a463d:0xffe4e6de;soft=dark?0xff35463a:0xffe3ece4;
  getWindow().setStatusBarColor(bg);getWindow().setNavigationBarColor(bg);getWindow().getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
 }
 private int dp(float x){return Math.round(x*getResources().getDisplayMetrics().density);}
 private LinearLayout col(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
 private LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
 private TextView text(String s,int size,int color){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);t.setFontFeatureSettings("tnum");t.setTypeface(Typeface.create(prefs.getString("uiFont","sans-serif"),Typeface.NORMAL));return t;}
 private GradientDrawable shape(int color,int border,int radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));if(border!=0)d.setStroke(dp(1),border);return d;}
 private TextView button(String s,boolean chosen,Runnable action){TextView t=text(s,14,chosen?accent:ink);t.setGravity(Gravity.CENTER);t.setMinHeight(dp(44));t.setPadding(dp(9),dp(6),dp(9),dp(6));t.setBackground(shape(chosen?soft:surface,line,9));t.setOnClickListener(v->action.run());t.setFocusable(true);return t;}
 private void add(LinearLayout p,View v,int h){p.addView(v,new LinearLayout.LayoutParams(-1,h<0?h:dp(h)));}
 private void weight(LinearLayout r,View v){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,-2,1);p.setMargins(dp(3),0,dp(3),0);r.addView(v,p);}
 private void space(LinearLayout l,int n){add(l,new View(this),n);}
 private void divider(LinearLayout l){View v=new View(this);v.setBackgroundColor(line);add(l,v,1);}
 private void heading(LinearLayout l,String s){TextView t=text(s,25,ink);t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);add(l,t,-2);space(l,12);}
 private void render(){
  clock=status=record=algText=null;actions=statsRow=null;touch=null;preview=null;
  shell=col();shell.setBackgroundColor(bg);setContentView(shell);header=row();header.setPadding(dp(16),dp(4),dp(16),dp(4));add(shell,header,56);
  TextView brand=text(page.equals("Drill")?"‹": "khûbe.",24,ink);brand.setTypeface(Typeface.DEFAULT,Typeface.BOLD);header.addView(brand,new LinearLayout.LayoutParams(0,-2,1));if(page.equals("Drill"))brand.setOnClickListener(v->leaveDrill());
  TextView settings=button("Réglages",false,()->{if(!active())settings();});header.addView(settings,new LinearLayout.LayoutParams(-2,-2));
  divider(shell);
  ScrollView scroll=new ScrollView(this);mainScroll=scroll;scroll.setFillViewport(true);shell.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));content=col();content.setPadding(dp(16),dp(14),dp(16),dp(16));scroll.addView(content,new ScrollView.LayoutParams(-1,-2));
  if(page.equals("Chrono"))timerPage(scroll);else if(page.equals("Historique"))history();else if(page.equals("Stats"))statistics();else if(page.equals("Drill"))drillPage(scroll);else training();
  divider(shell);nav=row();nav.setPadding(dp(5),dp(5),dp(5),dp(5));add(shell,nav,62);
  for(String p:new String[]{"Chrono","Historique","Stats","Entraînement"}){boolean chosen=p.equals(page)||(p.equals("Entraînement")&&page.equals("Drill"));LinearLayout item=col();item.setGravity(Gravity.CENTER);item.setPadding(0,dp(4),0,dp(4));item.setBackground(shape(chosen?soft:bg,0,9));NavIcon icon=new NavIcon(p,chosen?accent:muted);item.addView(icon,new LinearLayout.LayoutParams(dp(23),dp(23)));TextView label=text(p,10,chosen?accent:muted);label.setGravity(Gravity.CENTER);add(item,label,-2);item.setContentDescription(p);item.setFocusable(true);item.setOnClickListener(v->navigate(p));weight(nav,item);}
  if(page.equals("Chrono")||page.equals("Drill"))getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);refreshClock();
 }
 private final class NavIcon extends View{
  final String type;final Paint p=new Paint(3);NavIcon(String type,int color){super(MainActivity.this);this.type=type;p.setColor(color);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(1.7f);p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeJoin(Paint.Join.ROUND);}
  @Override protected void onDraw(Canvas c){c.save();c.scale(getWidth()/24f,getHeight()/24f);switch(type){case "Chrono":c.drawCircle(12,13,8,p);c.drawLine(12,5,12,2,p);c.drawLine(9,2,15,2,p);c.drawLine(12,13,15,9,p);break;case "Historique":c.drawArc(4,4,20,20,-90,300,false,p);c.drawLine(12,12,12,7,p);c.drawLine(12,12,16,14,p);c.drawLine(4,5,4,10,p);c.drawLine(4,10,9,10,p);break;case "Stats":c.drawLine(4,20,20,20,p);c.drawLine(7,16,7,10,p);c.drawLine(12,16,12,6,p);c.drawLine(17,16,17,3,p);break;default:Path path=new Path();path.moveTo(3,8);path.lineTo(12,3);path.lineTo(21,8);path.lineTo(12,13);path.close();c.drawPath(path,p);c.drawLine(6,10,6,17,p);c.drawLine(6,17,12,20,p);c.drawLine(12,20,18,17,p);c.drawLine(18,17,18,10,p);}c.restore();}
 }
 private void refreshCatalogue(){int y=mainScroll==null?0:mainScroll.getScrollY();render();ScrollView target=mainScroll;target.post(()->target.scrollTo(0,y));}
 private void navigate(String p){if(active())return;timer.reset();page=p;drill=null;render();}
 private void sessionSelector(){List<String> names=store.sessions();names.add("+ Nouvelle session");new AlertDialog.Builder(this).setTitle("Sessions").setItems(names.toArray(new String[0]),(d,n)->{if(n==names.size()-1){EditText input=new EditText(this);input.setSingleLine();new AlertDialog.Builder(this).setTitle("Nom de la session").setView(input).setPositiveButton("Créer",(a,b)->{String name=input.getText().toString().trim();if(!name.isEmpty()&&name.length()<=80){store.addSession(name);switchSession(name);}}).setNegativeButton("Annuler",null).show();}else switchSession(names.get(n));}).show();}
 private void switchSession(String name){session=name;prefs.edit().putString("session",name).apply();lastId=lastMs=-1;penalty=0;previousBest=-1;timer.reset();scramble=Core.scramble(random);render();}
 private void timerPage(ScrollView scroll){
  LinearLayout selectors=row();TextView puzzle=text("3 × 3",15,ink);puzzle.setPadding(dp(7),0,0,0);selectors.addView(puzzle,new LinearLayout.LayoutParams(0,-2,1));selectors.addView(button(session+"  ▾",false,()->{if(!active())sessionSelector();}));add(content,selectors,-2);space(content,12);divider(content);space(content,12);
  TextView mixing=text(scramble,17,ink);mixing.setGravity(Gravity.CENTER);mixing.setLineSpacing(dp(2),1);add(content,mixing,-2);
  TextView newMix=button("Nouveau mélange  ↻",false,()->{if(!active()){scramble=Core.scramble(random);render();}});LinearLayout mixRow=row();mixRow.setGravity(Gravity.CENTER);mixRow.addView(newMix);add(content,mixRow,-2);
  space(content,8);record=text("",15,accent);record.setGravity(Gravity.CENTER);add(content,record,28);
  timerArea(scroll,Math.max(112,Math.min(180,getResources().getConfiguration().screenHeightDp/4)));
  actions=row();for(String p:new String[]{"+2","DNF","↶"})weight(actions,button(p,(p.equals("+2")&&penalty==1)||(p.equals("DNF")&&penalty==2),()->setPenalty(p.equals("+2")?1:p.equals("DNF")?2:0)));add(content,actions,48);actions.setVisibility(lastId>0?View.VISIBLE:View.INVISIBLE);
  space(content,8);preview=new CubeView(this,Core.facelets(scramble),false,"",false);add(content,preview,104);space(content,12);
  statsRow=row();add(content,statsRow,-2);updateStats();space(content,6);
  TextView info=text("Mélanges aléatoires par mouvements · 3×3",11,muted);info.setGravity(Gravity.CENTER);add(content,info,-2);
 }
 private void updateStats(){if(statsRow==null)return;statsRow.removeAllViews();List<Long> t=store.times(session);metric(statsRow,"Best",Core.time(Core.best(t)));metric(statsRow,"Ao5",Core.time(Core.average(t,5)));metric(statsRow,"Ao12",Core.time(Core.average(t,12)));}
 private void metric(LinearLayout r,String name,String value){LinearLayout c=col();c.setGravity(Gravity.CENTER);c.setPadding(dp(3),dp(8),dp(3),dp(8));TextView a=text(name,12,muted),b=text(value,22,ink);b.setGravity(Gravity.CENTER);add(c,a,-2);add(c,b,-2);weight(r,c);}
 private void timerArea(ScrollView scroll,int height){
  touch=new FrameLayout(this);clock=text("0.00",76,ink);clock.setGravity(Gravity.CENTER);clock.setTypeface(Typeface.create(prefs.getString("clockFont","sans-serif-light"),Typeface.NORMAL));clock.setSingleLine();clock.setAutoSizeTextTypeUniformWithConfiguration(32,90,1,android.util.TypedValue.COMPLEX_UNIT_SP);touch.addView(clock,new FrameLayout.LayoutParams(-1,-1));add(content,touch,height);
  status=text("",12,muted);status.setGravity(Gravity.CENTER);add(content,status,26);
  touch.setContentDescription("Maintenir puis relâcher pour démarrer, toucher pour arrêter");
  touch.setOnTouchListener((v,e)->{if(page.equals("Drill")&&drillDone)return false;switch(e.getActionMasked()){
   case MotionEvent.ACTION_DOWN:v.getParent().requestDisallowInterceptTouchEvent(true);pulse(e);if(timer.down(now()))complete();else refreshClock();return true;
   case MotionEvent.ACTION_UP:v.getParent().requestDisallowInterceptTouchEvent(false);if(timer.up(now())){if(record!=null)record.setText("");if(page.equals("Drill")&&memory){revealed=false;algText.setVisibility(View.GONE);}refreshClock();}v.performClick();return true;
   case MotionEvent.ACTION_CANCEL:v.getParent().requestDisallowInterceptTouchEvent(false);if(timer.phase==Core.Timer.Phase.HOLD||timer.phase==Core.Timer.Phase.READY)timer.reset();refreshClock();return true;
   default:return true;}});
 }
 @Override public boolean dispatchTouchEvent(MotionEvent event){
  if(consumeStopGesture){if(event.getActionMasked()==MotionEvent.ACTION_UP||event.getActionMasked()==MotionEvent.ACTION_CANCEL)consumeStopGesture=false;return true;}
  if(event.getActionMasked()==MotionEvent.ACTION_DOWN&&timer.phase==Core.Timer.Phase.RUNNING){consumeStopGesture=true;timer.down(now());complete();return true;}
  return super.dispatchTouchEvent(event);
 }
 private void pulse(MotionEvent e){if(!prefs.getBoolean("touch",true)||touch==null)return;FrameLayout target=touch;GradientDrawable d=new GradientDrawable();d.setShape(GradientDrawable.OVAL);d.setColor(ink);d.setAlpha(48);int x=(int)e.getX(),y=(int)e.getY(),r=dp(21);d.setBounds(x-r,y-r,x+r,y+r);target.getOverlay().add(d);android.animation.ValueAnimator a=android.animation.ValueAnimator.ofInt(48,0);a.setDuration(240);a.addUpdateListener(v->d.setAlpha((Integer)v.getAnimatedValue()));a.addListener(new android.animation.AnimatorListenerAdapter(){@Override public void onAnimationEnd(android.animation.Animator a){target.getOverlay().remove(d);}});a.start();}
 private void refreshClock(){if(clock==null)return;boolean running=timer.phase==Core.Timer.Phase.RUNNING;boolean preparing=timer.phase==Core.Timer.Phase.HOLD||timer.phase==Core.Timer.Phase.READY;
  if(running)clock.setText(Core.time(timer.elapsed(now())));else if(preparing)clock.setText("0.00");else if(page.equals("Drill")){clock.setText(drillDone?Core.time(timer.elapsed(now())):"0.00");}else clock.setText(lastMs<0?"0.00":Core.time(Core.effective(lastMs,penalty)));
  clock.setTextColor(timer.phase==Core.Timer.Phase.READY||running?accent:ink);
  status.setText(running?"Toucher l’écran pour arrêter":timer.phase==Core.Timer.Phase.HOLD?"Maintenir…":timer.phase==Core.Timer.Phase.READY?"Relâcher":page.equals("Drill")&&drillDone?"Essai enregistré":"Maintenir pour démarrer");
  if(nav!=null)nav.setVisibility(running?View.INVISIBLE:View.VISIBLE);if(header!=null)header.setVisibility(running?View.INVISIBLE:View.VISIBLE);if(actions!=null)actions.setVisibility(lastId>0&&!running&&!preparing?View.VISIBLE:View.INVISIBLE);
 }
 private void complete(){long ms=timer.elapsed(now());if(page.equals("Drill")){store.attempt(drill.id,ms,true,activeAlg);drillDone=true;revealed=true;render();return;}
  previousBest=store.globalBest();lastId=store.addSolve(session,ms,scramble);lastMs=ms;penalty=0;boolean pb=previousBest>=0&&ms<previousBest;scramble=Core.scramble(random);render();
  if(pb&&prefs.getBoolean("pb",true)&&record!=null){record.setText("Nouveau PB  ·  −"+Core.time(previousBest-ms)+" s");record.setAlpha(0f);record.animate().alpha(1).setDuration(250).start();}
 }
 private void setPenalty(int p){if(lastId<0||active())return;store.penalty(lastId,p);penalty=p;render();if(record!=null&&previousBest>=0&&Core.effective(lastMs,p)<previousBest&&prefs.getBoolean("pb",true))record.setText("Nouveau PB  ·  −"+Core.time(previousBest-Core.effective(lastMs,p))+" s");}
 private void history(){heading(content,"Historique");add(content,button(session+"  ▾",false,this::sessionSelector),44);space(content,12);List<Store.Solve> list=store.solves(session);Collections.reverse(list);if(list.isEmpty())add(content,text("Aucune résolution.",15,muted),-2);
  for(Store.Solve s:list){LinearLayout r=row();TextView time=text(Core.time(Core.effective(s.ms,s.penalty)),24,ink);r.addView(time,new LinearLayout.LayoutParams(0,-2,1));TextView date=text(new java.text.SimpleDateFormat("dd/MM HH:mm",Locale.getDefault()).format(new Date(s.date)),13,muted);r.addView(date);r.setPadding(dp(3),dp(12),dp(3),dp(12));r.setOnClickListener(v->solveDetails(s));add(content,r,-2);divider(content);}
 }
 private void solveDetails(Store.Solve s){new AlertDialog.Builder(this).setTitle(Core.time(Core.effective(s.ms,s.penalty))+" · "+s.scramble).setItems(new String[]{"Sans pénalité","+2","DNF","Supprimer"},(d,i)->{if(i<3){store.penalty(s.id,i);if(s.id==lastId)penalty=i;render();}else new AlertDialog.Builder(this).setMessage("Supprimer cette résolution ?").setPositiveButton("Supprimer",(a,b)->{store.delete(s.id);if(s.id==lastId)lastId=lastMs=-1;render();}).setNegativeButton("Annuler",null).show();}).show();}
 private void statistics(){heading(content,"Statistiques");add(content,button(session+"  ▾",false,this::sessionSelector),44);List<Long> t=store.times(session);space(content,14);LinearLayout a=row();metric(a,"Best",Core.time(Core.best(t)));metric(a,"Moyenne",Core.time(Core.mean(t)));metric(a,"Solves",""+t.size());add(content,a,-2);divider(content);LinearLayout b=row();metric(b,"Ao5",Core.time(Core.average(t,5)));metric(b,"Ao12",Core.time(Core.average(t,12)));metric(b,"Ao100",Core.time(Core.average(t,100)));add(content,b,-2);space(content,15);heading(content,"Évolution");add(content,new View(this){Paint p=new Paint(3);@Override protected void onDraw(Canvas c){List<Long> v=new ArrayList<>();for(long n:t)if(n!=Core.DNF)v.add(n);if(v.size()<2)return;long min=Collections.min(v),max=Collections.max(v);p.setColor(accent);p.setStrokeWidth(dp(2));for(int i=1;i<v.size();i++){float x=(i-1)*getWidth()/(float)(v.size()-1),xx=i*getWidth()/(float)(v.size()-1),y=getHeight()-dp(8)-(getHeight()-dp(16))*(v.get(i-1)-min)/(float)Math.max(1,max-min),yy=getHeight()-dp(8)-(getHeight()-dp(16))*(v.get(i)-min)/(float)Math.max(1,max-min);c.drawLine(x,y,xx,yy,p);}}},150);if(t.size()<2)add(content,text("Chronomètre quelques résolutions pour afficher ton évolution.",13,muted),-2);}
 private List<Case> familyCases(){List<Case> out=new ArrayList<>();for(Case c:catalogue)if(c.family.equals(family)&&(!family.equals("F2L")||c.slot.equals(slot)))out.add(c);return out;}
 private List<Case> visible(){List<Case> out=new ArrayList<>();for(Case c:familyCases())if(filter==0||filter==1&&!learned.contains(c.id)||filter==2&&learned.contains(c.id))out.add(c);return out;}
 private void training(){heading(content,"Entraînement");if(catalogue.isEmpty()){add(content,text("Catalogue indisponible. Consulter le journal de compilation.",15,muted),-2);return;}
  LinearLayout families=row();for(String f:new String[]{"F2L","OLL","PLL"})weight(families,button(f,f.equals(family),()->{family=f;filter=0;render();}));add(content,families,-2);
  LinearLayout two=row();for(String f:new String[]{"2-look OLL","2-look PLL"})weight(two,button(f,f.equals(family),()->{family=f;filter=0;render();}));add(content,two,-2);
  if(family.equals("F2L")){space(content,6);LinearLayout slots=row();for(String sl:new String[]{"FR","FL","BL","BR"})weight(slots,button(sl,slot.equals(sl),()->{slot=sl;render();}));add(content,slots,-2);}
  space(content,14);List<Case> all=familyCases();int done=0,picked=0;for(Case c:all){if(learned.contains(c.id))done++;if(selected.contains(c.id))picked++;}
  add(content,text(done+" / "+all.size()+" appris",15,ink),-2);ProgressBar progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setProgressTintList(android.content.res.ColorStateList.valueOf(accent));progress.setMax(Math.max(1,all.size()));progress.setProgress(done);add(content,progress,7);space(content,10);
  LinearLayout filters=row();String[] labels={"Tous","Non appris","Appris"};for(int i=0;i<3;i++){final int index=i;weight(filters,button(labels[i],i==filter,()->{filter=index;render();}));}add(content,filters,-2);space(content,8);
  LinearLayout train=row();weight(train,button(picked>0?"Sélection ("+picked+")":"Entraîner",true,()->launch(false)));weight(train,button("Réviser",false,()->launch(true)));add(content,train,-2);space(content,12);
  List<Case> cases=visible();int cols=getResources().getConfiguration().screenWidthDp>=600?5:3;for(int i=0;i<cases.size();i+=cols){LinearLayout r=row();for(int j=0;j<cols;j++){if(i+j<cases.size())weight(r,card(cases.get(i+j)));else weight(r,new View(this));}add(content,r,-2);space(content,7);}
  if(cases.isEmpty())add(content,text("Aucun cas dans ce filtre.",14,muted),-2);
  if(family.equals("OLL")||family.equals("PLL"))add(content,text("Fréquence théorique de la dernière couche, skip inclus.",12,muted),-2);
 }
 private void setLearned(Case c,boolean v){store.setLearned(c.id,v);if(v)learned.add(c.id);else learned.remove(c.id);}
 private View card(Case c){boolean done=learned.contains(c.id);LinearLayout card=col();card.setPadding(dp(5),dp(4),dp(5),dp(5));card.setBackground(shape(done?soft:surface,line,10));TextView name=text(c.name,12,done?accent:ink);name.setGravity(Gravity.CENTER);name.setSingleLine();add(card,name,24);add(card,new CubeView(this,c.facelets,true,c.family,true),86);TextView p=text(Double.isNaN(c.prob)?" ":String.format(Locale.FRANCE,"≈ %.2f %%",100*c.prob),11,muted);p.setGravity(Gravity.CENTER);add(card,p,20);
  LinearLayout flags=row();CheckBox cb=new CheckBox(this);cb.setButtonTintList(android.content.res.ColorStateList.valueOf(accent));cb.setChecked(done);cb.setContentDescription(c.name+" appris");cb.setOnCheckedChangeListener((b,v)->{setLearned(c,v);refreshCatalogue();});flags.addView(cb,new LinearLayout.LayoutParams(0,dp(44),1));
  TextView pick=button(selected.contains(c.id)?"✓":"＋",selected.contains(c.id),()->{if(!selected.add(c.id))selected.remove(c.id);prefs.edit().putStringSet("selected",new HashSet<>(selected)).apply();refreshCatalogue();});pick.setContentDescription("Sélection d'entraînement "+c.name);flags.addView(pick,new LinearLayout.LayoutParams(0,dp(44),1));add(card,flags,-2);card.setOnClickListener(v->caseDetail(c));return card;
 }
 private void caseDetail(Case c){LinearLayout l=col();l.setPadding(dp(18),0,dp(18),dp(12));add(l,new CubeView(this,c.facelets,true,c.family,true),140);for(String a:c.algs){TextView t=text(a,17,ink);t.setTextIsSelectable(true);t.setPadding(0,dp(8),0,dp(8));add(l,t,-2);divider(l);}Store.Drill s=store.drill(c.id);add(l,text("PB "+Core.time(s.best)+"  ·  Moy. "+Core.time(s.avg)+"  ·  "+s.count+" essais",13,muted),-2);CheckBox learnedBox=new CheckBox(this);learnedBox.setText("Appris");learnedBox.setChecked(learned.contains(c.id));learnedBox.setOnCheckedChangeListener((b,v)->setLearned(c,v));add(l,learnedBox,44);
  ScrollView sc=new ScrollView(this);sc.addView(l);AlertDialog dialog=new AlertDialog.Builder(this).setTitle(c.name).setView(sc).setNegativeButton("Fermer",null).setPositiveButton("Entraîner",(d,w)->{pool=Collections.singletonList(c);priority=false;nextDrill();}).create();dialog.setOnDismissListener(d->{if(page.equals("Entraînement"))render();});dialog.show();}
 private void launch(boolean weighted){List<Case> all=familyCases(),chosen=new ArrayList<>();for(Case c:all)if(selected.contains(c.id))chosen.add(c);pool=weighted?all:chosen.isEmpty()?visible():chosen;priority=weighted;if(pool.isEmpty()){Toast.makeText(this,"Aucun cas à entraîner",Toast.LENGTH_SHORT).show();return;}nextDrill();}
 private void nextDrill(){timer.reset();drillDone=false;revealed=false;Case previous=drill;List<Case> candidates=new ArrayList<>(pool);if(candidates.size()>1)candidates.remove(previous);if(priority){Map<String,Double> scores=new HashMap<>();for(Case c:candidates){Store.Drill d=store.drill(c.id);scores.put(c.id,(d.count==0?20:Math.min(20,(System.currentTimeMillis()-d.last)/86400000.0))+d.fail*2+Math.max(0,d.avg)/1000.0);}Collections.shuffle(candidates,random);candidates.sort((a,b)->Double.compare(scores.get(b.id),scores.get(a.id)));drill=candidates.get(random.nextInt(Math.min(3,candidates.size())));}else drill=candidates.get(random.nextInt(candidates.size()));activeAlg=drill.algs.get(0);page="Drill";render();}
 private void drillPage(ScrollView scroll){heading(content,drill.name);TextView setup=text(drill.setup,17,ink);setup.setGravity(Gravity.CENTER);add(content,text("Mélange · jaune dessus, vert devant",12,muted),-2);add(content,setup,-2);space(content,10);add(content,new CubeView(this,drill.facelets,true,drill.family,true),120);timerArea(scroll,112);
  LinearLayout opts=row();weight(opts,button(memory?"Mémoire":"Guidé",memory,()->{if(!active()){memory=!memory;revealed=!memory;render();}}));weight(opts,button("Afficher l’algorithme",false,()->{if(!active()){revealed=true;algText.setVisibility(View.VISIBLE);}}));add(content,opts,-2);algText=text(activeAlg,18,ink);algText.setGravity(Gravity.CENTER);algText.setTextIsSelectable(true);add(content,algText,-2);algText.setVisibility(!memory||revealed||drillDone?View.VISIBLE:View.GONE);
  if(drill.algs.size()>1)add(content,button("Variante d’algorithme",false,()->{if(!active()&&!drillDone)new AlertDialog.Builder(this).setItems(drill.algs.toArray(new String[0]),(d,i)->{activeAlg=drill.algs.get(i);revealed=true;render();}).show();}),44);
  LinearLayout controls=row();weight(controls,button("Échec",false,()->{if(!drillDone){timer.reset();store.attempt(drill.id,0,false,activeAlg);nextDrill();}}));weight(controls,button("Cas suivant",true,()->{if(!active())nextDrill();}));add(content,controls,-2);Store.Drill d=store.drill(drill.id);add(content,text("PB "+Core.time(d.best)+" · Moy. "+Core.time(d.avg)+" · "+(d.count-d.fail)+"/"+d.count+" réussis",13,muted),-2);
 }
 private void leaveDrill(){if(active()){new AlertDialog.Builder(this).setMessage("Interrompre cet essai ?").setPositiveButton("Quitter",(d,w)->{timer.reset();navigate("Entraînement");}).setNegativeButton("Continuer",null).show();}else navigate("Entraînement");}
 @Override public void onBackPressed(){if(page.equals("Drill"))leaveDrill();else if(active()){timer.reset();render();}else if(!page.equals("Chrono"))navigate("Chrono");else super.onBackPressed();}
 private void settings(){LinearLayout l=col();l.setPadding(dp(20),dp(8),dp(20),dp(8));CheckBox dark=new CheckBox(this);dark.setText("Mode sombre");dark.setChecked(prefs.getBoolean("dark",true));add(l,dark,48);CheckBox indicator=new CheckBox(this);indicator.setText("Indicateur tactile");indicator.setChecked(prefs.getBoolean("touch",true));add(l,indicator,48);CheckBox pb=new CheckBox(this);pb.setText("Célébration PB");pb.setChecked(prefs.getBoolean("pb",true));add(l,pb,48);String[] fonts={"sans-serif-light","sans-serif","monospace","serif","sans-serif-medium"};String[] names={"Fine","Système","Monospace","Classique","Épaisse"};add(l,text("Police du chrono",14,muted),-2);Spinner clockFont=new Spinner(this);ArrayAdapter<String> a=new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,names);clockFont.setAdapter(a);clockFont.setSelection(Math.max(0,Arrays.asList(fonts).indexOf(prefs.getString("clockFont","sans-serif-light"))));add(l,clockFont,48);add(l,text("Police de l’interface",14,muted),-2);Spinner uiFont=new Spinner(this);uiFont.setAdapter(a);uiFont.setSelection(Math.max(0,Arrays.asList(fonts).indexOf(prefs.getString("uiFont","sans-serif"))));add(l,uiFont,48);new AlertDialog.Builder(this).setTitle("Personnalisation").setView(l).setNegativeButton("Annuler",null).setPositiveButton("Appliquer",(d,w)->{prefs.edit().putBoolean("dark",dark.isChecked()).putBoolean("touch",indicator.isChecked()).putBoolean("pb",pb.isChecked()).putString("clockFont",fonts[clockFont.getSelectedItemPosition()]).putString("uiFont",fonts[uiFont.getSelectedItemPosition()]).apply();recreate();}).show();}
}
