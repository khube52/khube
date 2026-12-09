package com.aricneto.twistytimer.fragment;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;
import com.aricneto.twistify.R;
import com.aricneto.twistytimer.puzzle.TrainerScrambler;
import com.aricneto.twistytimer.utils.ThemeUtils;
import org.json.*;
import java.io.*;
import java.util.*;

public final class KhubeTrainingFragment extends Fragment {
    private static final String[] FAMILIES={"F2L","OLL","PLL"};
    private final List<Case> cases=new ArrayList<>();
    private String family="F2L";
    private int filter=0;
    private SharedPreferences learned;
    private final Set<String> selected=new HashSet<>();
    private LinearLayout body;
    private ScrollView scroll;
    private int fg,secondary,accent,surface,background;
    static final class Case {
        final String id,family,name,algorithm,facelets,setup;
        final double probability;
        Case(JSONObject j) throws JSONException {
            id=j.getString("id"); family=j.getString("family"); name=j.getString("name");
            algorithm=j.getString("algorithm"); facelets=j.getString("facelets"); setup=j.getString("setup");
            probability=j.optDouble("probability",Double.NaN);
        }
    }
    @Override public View onCreateView(@NonNull LayoutInflater inflater,@Nullable ViewGroup container,@Nullable Bundle state){
        Context c=requireContext();
        learned=c.getSharedPreferences("khube_learned_v1",Context.MODE_PRIVATE);
        fg=ThemeUtils.fetchAttrColor(c,R.attr.colorTimerText);
        background=ThemeUtils.fetchAttrColor(c,R.attr.colorMainGradientStart);
        secondary=blend(background,fg,.72f);
        surface=blend(background,fg,.065f);
        accent=luminance(background)>.45?Color.rgb(40,100,66):Color.rgb(145,181,162);
        if(state!=null){family=state.getString("family","F2L");if(family.isEmpty())family="F2L";filter=state.getInt("filter",state.getBoolean("unlearned")?1:0);}
        scroll=new ScrollView(c);
        scroll.setFillViewport(true); scroll.setClipToPadding(false);
        scroll.setPadding(dp(14),dp(104),dp(14),dp(76));
        body=new LinearLayout(c); body.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(body,new ScrollView.LayoutParams(-1,-2));
        cases.clear(); selected.clear(); selected.addAll(learned.getStringSet("_selected",Collections.emptySet()));
        try(InputStream input=c.getAssets().open("khube_catalogue.json");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[4096];int n;while((n=input.read(buf))!=-1)out.write(buf,0,n);
            JSONArray arr=new JSONArray(out.toString("UTF-8"));
            for(int i=0;i<arr.length();i++)cases.add(new Case(arr.getJSONObject(i)));
            render(false);
        }catch(Exception e){android.util.Log.e("KhubeTraining","Catalogue load failed",e);body.addView(text("Catalogue indisponible",20,fg));}
        return scroll;
    }
    @Override public void onSaveInstanceState(@NonNull Bundle out){super.onSaveInstanceState(out);out.putString("family",family);out.putInt("filter",filter);}
    @Override public void onDestroyView(){super.onDestroyView();body=null;scroll=null;}
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private static double luminance(int c){return (.2126*Color.red(c)+.7152*Color.green(c)+.0722*Color.blue(c))/255;}
    private static int blend(int a,int b,float f){return Color.rgb((int)(Color.red(a)*(1-f)+Color.red(b)*f),(int)(Color.green(a)*(1-f)+Color.green(b)*f),(int)(Color.blue(a)*(1-f)+Color.blue(b)*f));}
    private GradientDrawable rounded(int c,boolean selected){GradientDrawable d=new GradientDrawable();d.setColor(c);d.setCornerRadius(dp(12));d.setStroke(dp(1),blend(c,selected?accent:fg,selected?.45f:.10f));return d;}
    private TextView text(String value,int sp,int color){TextView v=new TextView(requireContext());v.setText(value);v.setTextSize(sp);v.setTextColor(color);KhubeAppearance.font(v,false);return v;}
    private void gap(int h){body.addView(new View(requireContext()),new LinearLayout.LayoutParams(1,dp(h)));}
    private boolean isLearned(Case c){return learned.getBoolean(c.id,false);}
    private int count(boolean done){int n=0;for(Case c:cases)if(c.family.equals(family)&&(!done||isLearned(c)))n++;return n;}
    private String probability(Case c){return Double.isNaN(c.probability)?"":String.format(Locale.getDefault(),"≈ %.2f %%",100*c.probability);}
    private LinearLayout horizontal(){LinearLayout row=new LinearLayout(requireContext());row.setOrientation(LinearLayout.HORIZONTAL);return row;}
    private TextView chip(String label,boolean active,Runnable click){
        TextView t=text(label,14,active?accent:fg);t.setGravity(Gravity.CENTER);t.setMinHeight(dp(44));t.setPadding(dp(5),0,dp(5),0);
        t.setBackground(rounded(active?blend(surface,accent,.16f):surface,active));t.setOnClickListener(v->click.run());t.setFocusable(true);t.setSelected(active);return t;
    }
    private void addWeighted(LinearLayout row,View v){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,-2,1);p.setMargins(dp(3),0,dp(3),0);row.addView(v,p);}
    private void render(boolean keepScroll){
        int y=keepScroll?scroll.getScrollY():0;body.removeAllViews();
        TextView title=text("Entraînement",25,fg);title.setTypeface(Typeface.DEFAULT,Typeface.BOLD);body.addView(title);gap(14);
        LinearLayout families=horizontal();for(String f:FAMILIES)addWeighted(families,chip(f,f.equals(family),()->{family=f;filter=0;render(false);}));body.addView(families);gap(16);
        int total=count(false),done=count(true);
        TextView progress=text(done+" / "+total+" appris     ·     "+(total==0?0:Math.round(100f*done/total))+" %",15,fg);body.addView(progress);gap(7);
        ProgressBar bar=new ProgressBar(requireContext(),null,android.R.attr.progressBarStyleHorizontal);bar.setMax(Math.max(1,total));bar.setProgress(done);
        if(android.os.Build.VERSION.SDK_INT>=21)bar.setProgressTintList(ColorStateList.valueOf(accent));
        body.addView(bar,new LinearLayout.LayoutParams(-1,dp(5)));gap(14);
        LinearLayout filters=horizontal();String[] labels={"Tous","Non appris","Appris"};
        for(int i=0;i<labels.length;i++){final int index=i;addWeighted(filters,chip(labels[i],i==filter,()->{filter=index;render(false);}));}
        body.addView(filters);gap(12);
        LinearLayout actions=horizontal();
        int picked=0;for(Case c:cases)if(c.family.equals(family)&&selected.contains(c.id))picked++;
        addWeighted(actions,chip(picked==0?"Entraîner les cas":"Sélection ("+picked+")",true,()->launch(false)));
        addWeighted(actions,chip("Réviser en priorité",false,()->launch(true)));body.addView(actions);gap(12);
        int columns=getResources().getConfiguration().screenWidthDp>=480?4:3;
        List<Case> shown=new ArrayList<>();for(Case c:cases)if(c.family.equals(family)&&(filter==0||(filter==1&&!isLearned(c))||(filter==2&&isLearned(c))))shown.add(c);
        for(int i=0;i<shown.size();i+=columns){
            LinearLayout row=horizontal();
            for(int j=0;j<columns;j++){
                if(i+j<shown.size())addWeighted(row,tile(shown.get(i+j)));
                else addWeighted(row,new View(requireContext()));
            }body.addView(row);gap(8);
        }
        if(shown.isEmpty())body.addView(text("Aucun cas dans ce filtre.",14,secondary));
        if(!family.equals("F2L")){gap(6);body.addView(text("Fréquence théorique sur une dernière couche aléatoire, saut inclus.",12,secondary));}
        scroll.post(()->{if(scroll!=null)scroll.scrollTo(0,y);});
    }
    private View tile(Case c){
        Context ctx=requireContext();boolean done=isLearned(c);
        LinearLayout card=new LinearLayout(ctx);card.setOrientation(LinearLayout.VERTICAL);card.setGravity(Gravity.CENTER_HORIZONTAL);card.setPadding(dp(7),dp(3),dp(7),dp(8));
        card.setBackground(rounded(done?blend(surface,accent,.15f):surface,done));
        LinearLayout head=horizontal();head.setGravity(Gravity.CENTER_VERTICAL);
        TextView name=text(c.name,13,done?accent:fg);name.setTypeface(Typeface.DEFAULT,Typeface.BOLD);name.setMaxLines(1);
        head.addView(name,new LinearLayout.LayoutParams(0,-2,1));
        CheckBox cb=new CheckBox(ctx);cb.setPadding(0,0,0,0);cb.setMinWidth(0);cb.setMinimumWidth(0);cb.setMinHeight(0);cb.setMinimumHeight(0);cb.setChecked(done);cb.setContentDescription(c.name+" appris");
        if(android.os.Build.VERSION.SDK_INT>=21)cb.setButtonTintList(ColorStateList.valueOf(done?accent:secondary));
        head.addView(cb,new LinearLayout.LayoutParams(dp(40),dp(44)));
        cb.setOnCheckedChangeListener((b,value)->{learned.edit().putBoolean(c.id,value).apply();render(true);});
        card.addView(head,new LinearLayout.LayoutParams(-1,-2));
        CubePreview cube=new CubePreview(ctx,c.facelets,c.family);card.addView(cube,new LinearLayout.LayoutParams(-1,dp(90)));
        if(!Double.isNaN(c.probability)){TextView p=text(probability(c),12,secondary);p.setGravity(Gravity.CENTER);card.addView(p,new LinearLayout.LayoutParams(-1,-2));}
        else {TextView p=text(" ",12,secondary);card.addView(p);}
        TextView best=text("PB "+KhubeDrills.time(KhubeDrills.best(ctx,c.id)),11,secondary);best.setGravity(Gravity.CENTER);card.addView(best);
        CheckBox pick=new CheckBox(ctx);pick.setText("Sélect.");pick.setTextSize(11);pick.setTextColor(secondary);pick.setChecked(selected.contains(c.id));pick.setContentDescription("Sélectionner "+c.name);
        if(android.os.Build.VERSION.SDK_INT>=21)pick.setButtonTintList(ColorStateList.valueOf(accent));
        pick.setOnCheckedChangeListener((b,value)->{if(value)selected.add(c.id);else selected.remove(c.id);learned.edit().putStringSet("_selected",new HashSet<>(selected)).apply();render(true);});
        card.addView(pick,new LinearLayout.LayoutParams(-1,dp(44)));
        card.setOnClickListener(v->details(c));card.setFocusable(true);return card;
    }
    private void details(Case c){
        LinearLayout panel=new LinearLayout(requireContext());panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(dp(22),dp(8),dp(22),dp(8));
        panel.addView(new CubePreview(requireContext(),c.facelets,c.family),new LinearLayout.LayoutParams(-1,dp(180)));
        TextView alg=text(c.algorithm,19,Color.DKGRAY);alg.setTextColor(ThemeUtils.fetchAttrColor(requireContext(),R.attr.colorItemListText));alg.setTypeface(Typeface.MONOSPACE);alg.setTextIsSelectable(true);
        // The dialog uses the active AppCompat theme; explicit readable surface.
        panel.setBackgroundColor(background);alg.setTextColor(fg);panel.addView(alg);
        if(!Double.isNaN(c.probability))panel.addView(text("Probabilité "+probability(c),14,secondary));
        CheckBox learnedBox=new CheckBox(requireContext());learnedBox.setText("Appris");learnedBox.setTextColor(fg);learnedBox.setChecked(isLearned(c));
        if(android.os.Build.VERSION.SDK_INT>=21)learnedBox.setButtonTintList(ColorStateList.valueOf(accent));
        learnedBox.setOnCheckedChangeListener((b,value)->{learned.edit().putBoolean(c.id,value).apply();render(true);});
        panel.addView(learnedBox);
        panel.addView(text("PB "+KhubeDrills.time(KhubeDrills.best(requireContext(),c.id))+" · Moy. "+KhubeDrills.time(KhubeDrills.average(requireContext(),c.id)),14,fg));
        panel.addView(text(KhubeDrills.count(requireContext(),c.id)+" réussis · "+KhubeDrills.failures(requireContext(),c.id)+" échecs",13,secondary));
        new AlertDialog.Builder(requireContext()).setTitle(c.name).setView(panel).setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton("Entraîner",(d,w)->KhubeDrills.show(requireContext(),Collections.singletonList(c),false,()->{if(body!=null)render(true);})).show();
    }
    private void launch(boolean priority){
        List<Case> pool=new ArrayList<>();boolean hasSelection=false;
        for(Case c:cases)if(c.family.equals(family)&&selected.contains(c.id))hasSelection=true;
        for(Case c:cases)if(c.family.equals(family)&&(priority|| (hasSelection?selected.contains(c.id):(filter==0||(filter==1&&!isLearned(c))||(filter==2&&isLearned(c))))))pool.add(c);
        KhubeDrills.show(requireContext(),pool,priority,()->{if(body!=null)render(true);});
    }
    private void openTrainer(TrainerScrambler.TrainerSubset subset){Fragment p=getParentFragment();if(p instanceof TimerFragmentMain)((TimerFragmentMain)p).openKhubeTrainer(subset);}
    /** Original native isometric drawing from computed case facelets, no external art. */
    private static final class CubePreview extends View {
        final String stickers,family;final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);final Path path=new Path();
        CubePreview(Context c,String facelets,String family){super(c);stickers=facelets;this.family=family;setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
        private int color(char c){switch(c){case 'U':return 0xffffdc49;case 'D':return 0xfff1f0ea;case 'R':return 0xffff8a35;case 'F':return 0xff24b96b;case 'L':return 0xffd64b4b;case 'B':return 0xff417ac7;default:return 0xff51585b;}}
        private void face(Canvas canvas,int offset,float x,float y,float ux,float uy,float vx,float vy){
            for(int r=0;r<3;r++)for(int col=0;col<3;col++){
                char ch=stickers.charAt(offset+r*3+col);
                float a=col+.055f,b=r+.055f,d=col+.945f,e=r+.945f;
                path.reset();path.moveTo(x+a*ux+b*vx,y+a*uy+b*vy);path.lineTo(x+d*ux+b*vx,y+d*uy+b*vy);path.lineTo(x+d*ux+e*vx,y+d*uy+e*vy);path.lineTo(x+a*ux+e*vx,y+a*uy+e*vy);path.close();
                paint.setColor(family.equals("OLL")&&ch!='U'?0xff50585a:color(ch));canvas.drawPath(path,paint);
            }
        }
        @Override protected void onDraw(Canvas canvas){super.onDraw(canvas);if(stickers.length()!=54)return;
            float scale=Math.min(getWidth()/112f,getHeight()/120f);canvas.save();canvas.translate((getWidth()-112*scale)/2,(getHeight()-120*scale)/2);canvas.scale(scale,scale);
            // U top, F left, R right; shared edges follow the outside-face coordinates.
            face(canvas,0,56,4,17,10,-17,10);
            face(canvas,18,5,34,17,10,0,19);
            face(canvas,9,56,64,17,-10,0,19);
            canvas.restore();
        }
    }
}
