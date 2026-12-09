package com.aricneto.twistytimer.fragment;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.widget.*;
import androidx.appcompat.app.AlertDialog;
import java.util.*;

/** Manual targeted practice; measured attempts never enter normal solve history. */
final class KhubeDrills {
    static SharedPreferences data(Context c){return c.getSharedPreferences("khube_drills_v1",Context.MODE_PRIVATE);}
    static long best(Context c,String id){return data(c).getLong(id+".best",0);}
    static long average(Context c,String id){SharedPreferences p=data(c);int n=p.getInt(id+".count",0);return n==0?0:p.getLong(id+".sum",0)/n;}
    static int count(Context c,String id){return data(c).getInt(id+".count",0);}
    static int failures(Context c,String id){return data(c).getInt(id+".fail",0);}
    static String time(long millis){return millis<=0?"—":String.format(Locale.getDefault(),"%.2f",millis/1000.0)+" s";}
    static void record(Context c,String id,long millis){
        SharedPreferences p=data(c);SharedPreferences.Editor edit=p.edit();
        if(millis<=0){edit.putInt(id+".fail",failures(c,id)+1);}
        else{long old=best(c,id);edit.putLong(id+".best",old==0?millis:Math.min(old,millis)).putLong(id+".sum",p.getLong(id+".sum",0)+millis).putInt(id+".count",count(c,id)+1).putLong(id+".last",millis);}
        edit.putLong(id+".review",System.currentTimeMillis());edit.apply();
    }
    static void show(Context c,List<KhubeTrainingFragment.Case> input,boolean prioritized,Runnable changed){
        if(input.isEmpty()){Toast.makeText(c,"Aucun cas à entraîner",Toast.LENGTH_SHORT).show();return;}
        new Session(c,input,prioritized,changed).show();
    }
    private static final class Session {
        final Context c;final List<KhubeTrainingFragment.Case> pool;final boolean priority;final Runnable changed;final Random random=new Random();
        final Handler handler=new Handler(Looper.getMainLooper());
        KhubeTrainingFragment.Case item;
        long start=0;boolean running=false,finished=false;int completed=0;boolean memory=true;
        TextView title,setup,algorithm,clock,stats;Button action,next,fail,reveal;LinearLayout panel;AlertDialog dialog;
        Session(Context c,List<KhubeTrainingFragment.Case> pool,boolean priority,Runnable changed){this.c=c;this.pool=new ArrayList<>(pool);this.priority=priority;this.changed=changed;}
        int dp(int n){return Math.round(n*c.getResources().getDisplayMetrics().density);}
        TextView text(String value,int sp){TextView t=new TextView(c);t.setText(value);t.setTextSize(sp);t.setGravity(Gravity.CENTER);t.setPadding(0,dp(6),0,dp(6));return t;}
        Button button(String text){Button b=new Button(c);b.setAllCaps(false);b.setText(text);return b;}
        void show(){
            panel=new LinearLayout(c);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(dp(20),dp(10),dp(20),dp(10));
            ScrollView scroll=new ScrollView(c);scroll.addView(panel);
            title=text("",21);title.setTypeface(Typeface.DEFAULT,Typeface.BOLD);panel.addView(title);
            setup=text("",15);setup.setTextIsSelectable(true);panel.addView(setup);
            clock=text("0.00",48);clock.setTypeface(Typeface.MONOSPACE);panel.addView(clock);
            algorithm=text("",16);algorithm.setTypeface(Typeface.MONOSPACE);panel.addView(algorithm);
            CheckBox box=new CheckBox(c);box.setText("Mode mémoire");box.setChecked(true);box.setOnCheckedChangeListener((b,v)->{memory=v;algorithm.setVisibility(v?android.view.View.GONE:android.view.View.VISIBLE);});panel.addView(box);
            reveal=button("Afficher l’algorithme");panel.addView(reveal);reveal.setOnClickListener(v->{algorithm.setVisibility(android.view.View.VISIBLE);});
            stats=text("",13);panel.addView(stats);
            action=button("Démarrer");panel.addView(action);action.setOnClickListener(v->{if(running)stop(true);else if(!finished)start();});
            LinearLayout row=new LinearLayout(c);row.setOrientation(LinearLayout.HORIZONTAL);
            fail=button("Échec");next=button("Cas suivant");row.addView(fail,new LinearLayout.LayoutParams(0,-2,1));row.addView(next,new LinearLayout.LayoutParams(0,-2,1));panel.addView(row);
            fail.setOnClickListener(v->{if(!finished)stop(false);});
            next.setOnClickListener(v->choose());
            dialog=new AlertDialog.Builder(c).setTitle("Entraînement ciblé").setView(scroll).setNegativeButton("Terminer",null).create();
            dialog.setOnDismissListener(d->{running=false;handler.removeCallbacksAndMessages(null);changed.run();});choose();dialog.show();
        }
        void choose(){
            running=false;finished=false;handler.removeCallbacksAndMessages(null);
            if(priority){List<KhubeTrainingFragment.Case> sorted=new ArrayList<>(pool);Collections.shuffle(sorted,random);
                Collections.sort(sorted,(a,b)->Double.compare(score(b),score(a)));item=sorted.get(random.nextInt(Math.min(3,sorted.size())));
            }else{List<KhubeTrainingFragment.Case> choices=new ArrayList<>(pool);if(choices.size()>1)choices.remove(item);item=choices.get(random.nextInt(choices.size()));}
            title.setText(item.name);setup.setText("Depuis le cube résolu, jaune dessus · vert devant\n"+item.setup);
            algorithm.setText(item.algorithm);algorithm.setVisibility(memory?android.view.View.GONE:android.view.View.VISIBLE);
            clock.setText("0.00");action.setText("Démarrer");action.setEnabled(true);fail.setEnabled(true);next.setEnabled(true);reveal.setEnabled(true);refresh();
        }
        double score(KhubeTrainingFragment.Case x){long last=data(c).getLong(x.id+".review",0);double days=last==0?30:Math.min(30,(System.currentTimeMillis()-last)/86400000.0);return (count(c,x.id)==0?10:0)+days+Math.min(10,average(c,x.id)/1000.0)+Math.min(5,failures(c,x.id));}
        void refresh(){stats.setText("PB "+time(best(c,item.id))+"  ·  Moy. "+time(average(c,item.id))+"\n"+count(c,item.id)+" réussis · "+failures(c,item.id)+" échecs · "+completed+" cette session");}
        void start(){running=true;start=SystemClock.elapsedRealtime();action.setText("Arrêter");next.setEnabled(false);reveal.setEnabled(false);if(memory)algorithm.setVisibility(android.view.View.GONE);handler.post(tick);}
        final Runnable tick=new Runnable(){@Override public void run(){if(!running)return;clock.setText(String.format(Locale.getDefault(),"%.2f",(SystemClock.elapsedRealtime()-start)/1000.0));handler.postDelayed(this,33);}};
        void stop(boolean success){
            long elapsed=running?Math.max(1,SystemClock.elapsedRealtime()-start):0;
            if(success&&!running)return;running=false;finished=true;handler.removeCallbacksAndMessages(null);
            record(c,item.id,success?elapsed:0);completed++;clock.setText(success?time(elapsed):"DNF");algorithm.setVisibility(android.view.View.VISIBLE);
            action.setEnabled(false);fail.setEnabled(false);next.setEnabled(true);reveal.setEnabled(true);refresh();changed.run();
        }
    }
}
