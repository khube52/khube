package com.aricneto.twistytimer.fragment;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import com.aricneto.twistify.R;
import com.aricneto.twistytimer.puzzle.TrainerScrambler;
import com.aricneto.twistytimer.utils.ThemeUtils;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/** Local-first catalogue; learned flags are independent of trainer case selection. */
public final class KhubeTrainingFragment extends Fragment {
    private static final String[] FAMILIES = {"F2L", "OLL", "PLL"};
    private final List<Case> cases = new ArrayList<>();
    private String family = "";
    private boolean unlearnedOnly;
    private SharedPreferences learned;
    private LinearLayout body;
    private ScrollView scroll;
    private int foreground, accent, surface, background;

    private static final class Case {
        final String id, family, name, algorithm;
        Case(JSONObject json) throws Exception {
            id = json.getString("id");
            family = json.getString("family");
            name = json.getString("name");
            algorithm = json.getString("algorithm");
        }
    }

    @Override public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container,
                                      @Nullable Bundle state) {
        Context c = requireContext();
        learned = c.getSharedPreferences("khube_learned_v1", Context.MODE_PRIVATE);
        foreground = ThemeUtils.fetchAttrColor(c, R.attr.colorTimerText);
        background = ThemeUtils.fetchAttrColor(c, R.attr.colorMainGradientStart);
        accent = Color.rgb(145,181,162);
        // Darken or lighten the learned highlight for contrast against the active theme.
        if (luminance(background) > .45) accent = Color.rgb(40,100,66);
        surface = blend(background, foreground, .09f);
        if (state != null) {
            family = state.getString("family", "");
            unlearnedOnly = state.getBoolean("unlearned");
        }
        scroll = new ScrollView(c);
        scroll.setFillViewport(true);
        scroll.setClipToPadding(false);
        scroll.setPadding(dp(20),dp(76),dp(20),dp(76));
        body = new LinearLayout(c);
        body.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(body, new ScrollView.LayoutParams(-1,-2));
        cases.clear();
        try (InputStream input = c.getAssets().open("khube_catalogue.json");
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int n;
            while ((n = input.read(buffer)) != -1) output.write(buffer,0,n);
            JSONArray array = new JSONArray(output.toString("UTF-8"));
            for (int i=0;i<array.length();i++) cases.add(new Case(array.getJSONObject(i)));
            render(false);
        } catch (Exception e) {
            android.util.Log.e("KhubeTraining", "Catalogue load failed", e);
            body.addView(text("Catalogue indisponible",22,foreground));
            body.addView(text("Impossible de charger les données locales.",14,foreground));
        }
        return scroll;
    }

    @Override public void onSaveInstanceState(@NonNull Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("family", family);
        out.putBoolean("unlearned", unlearnedOnly);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
    private static double luminance(int color) {
        return (.2126*Color.red(color)+.7152*Color.green(color)+.0722*Color.blue(color))/255;
    }
    private static int blend(int a,int b,float f) {
        return Color.rgb((int)(Color.red(a)*(1-f)+Color.red(b)*f),
                         (int)(Color.green(a)*(1-f)+Color.green(b)*f),
                         (int)(Color.blue(a)*(1-f)+Color.blue(b)*f));
    }
    private TextView text(String value,int sp,int color) {
        TextView v = new TextView(requireContext());
        v.setText(value); v.setTextSize(sp); v.setTextColor(color);
        v.setPadding(0,dp(4),0,dp(4));
        return v;
    }
    private void heading(String value) {
        TextView v=text(value,26,foreground);
        v.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        body.addView(v);
    }
    private void gap(int h) {
        View space=new View(requireContext());
        body.addView(space,new LinearLayout.LayoutParams(1,dp(h)));
    }
    private GradientDrawable rounded(int color) {
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(color); bg.setCornerRadius(dp(12)); return bg;
    }
    private Button action(String name, View.OnClickListener click) {
        Button b = new Button(requireContext());
        b.setAllCaps(false); b.setText(name); b.setTextColor(foreground);
        b.setMinHeight(dp(48)); b.setBackground(rounded(surface));
        b.setOnClickListener(click);
        LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(-1,-2);
        params.bottomMargin=dp(8); body.addView(b,params); return b;
    }
    private boolean isLearned(Case c) { return learned.getBoolean(c.id,false); }
    private int total(String group,boolean onlyLearned) {
        int n=0;
        for(Case c:cases) if ((group.isEmpty()||group.equals(c.family)) && (!onlyLearned||isLearned(c))) n++;
        return n;
    }
    private void progress(String group) {
        int count=total(group,false), done=total(group,true);
        body.addView(text(done+" / "+count+" appris",16,foreground));
        ProgressBar bar = new ProgressBar(requireContext(),null,android.R.attr.progressBarStyleHorizontal);
        bar.setMax(Math.max(1,count)); bar.setProgress(done);
        if(android.os.Build.VERSION.SDK_INT>=21) bar.setProgressTintList(ColorStateList.valueOf(accent));
        body.addView(bar,new LinearLayout.LayoutParams(-1,dp(8)));
    }
    private void render(boolean keepScroll) {
        int y=keepScroll?scroll.getScrollY():0;
        body.removeAllViews();
        if(family.isEmpty()) {
            heading("Entraînement");
            body.addView(text("Bibliothèque CFOP",16,foreground));
            progress(""); gap(20);
            for(String group:FAMILIES) {
                action(group+"   ·   "+total(group,true)+" / "+total(group,false), v->{
                    family=group; unlearnedOnly=false; render(false);
                });
            }
            gap(14);
            body.addView(text("Entraînement chronométré",18,foreground));
            action("Entraîneur OLL",v->openTrainer(TrainerScrambler.TrainerSubset.OLL));
            action("Entraîneur PLL",v->openTrainer(TrainerScrambler.TrainerSubset.PLL));
        } else {
            action("‹ Toutes les familles",v->{family="";render(false);});
            heading(family); progress(family); gap(12);
            CheckBox filter=new CheckBox(requireContext());
            filter.setText("Non appris uniquement"); filter.setTextColor(foreground);
            filter.setChecked(unlearnedOnly);
            filter.setOnCheckedChangeListener((b,checked)->{unlearnedOnly=checked;render(false);});
            body.addView(filter);
            for(Case c:cases) if(c.family.equals(family)&&(!unlearnedOnly||!isLearned(c))) {
                LinearLayout row=new LinearLayout(requireContext());
                row.setOrientation(LinearLayout.VERTICAL);
                row.setPadding(dp(12),dp(8),dp(12),dp(8));
                row.setBackground(rounded(isLearned(c)?blend(surface,accent,.19f):surface));
                CheckBox check=new CheckBox(requireContext());
                check.setText(c.name+" — appris"); check.setTextColor(isLearned(c)?accent:foreground);
                check.setChecked(isLearned(c));
                check.setOnCheckedChangeListener((b,checked)->{
                    learned.edit().putBoolean(c.id,checked).apply(); render(true);
                });
                row.addView(check);
                TextView algorithm=text(c.algorithm,16,foreground);
                algorithm.setTypeface(Typeface.MONOSPACE);
                algorithm.setTextIsSelectable(true);
                row.addView(algorithm);
                LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(-1,-2);
                params.bottomMargin=dp(8); body.addView(row,params);
            }
            if(unlearnedOnly&&total(family,false)==total(family,true)) body.addView(text("Tous les cas sont appris.",15,foreground));
        }
        scroll.post(()->{if(scroll!=null)scroll.scrollTo(0,y);});
    }
    private void openTrainer(TrainerScrambler.TrainerSubset subset) {
        Fragment p=getParentFragment();
        if(p instanceof TimerFragmentMain) ((TimerFragmentMain)p).openKhubeTrainer(subset);
    }
    @Override public void onDestroyView() {
        super.onDestroyView(); body=null; scroll=null;
    }
}
