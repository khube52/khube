#!/usr/bin/env python3
"""Materialize Khûbe Android from the pinned GPL Twisty Timer upstream."""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
from case_geometry import enrich

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
UPSTREAM = "https://github.com/aricneto/TwistyTimer.git"
REVISION = "2fcd6f7d2697a0810f37245ac033f1da12448382"
JAVA = "app/src/main/java/com/aricneto/twistytimer/"
RES = "app/src/main/res/"

def replace_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        raise ValueError(f"{label}: expected exactly one matching anchor, got {n}")
    return text.replace(old, new, 1)

def catalogue():
    source = (ROOT / "packages/core/src/cfop.ts").read_text(encoding="utf-8")
    f2l = re.search(r"const SCDB_F2L:readonly string\[\]=(\[.*?\]);", source, re.S)
    if not f2l:
        raise ValueError("Khûbe F2L table not found")
    result = [
        {"id": f"f2l-scdb-{i}", "family": "F2L", "name": f"F2L {i}", "algorithm": alg}
        for i, alg in enumerate(json.loads(f2l.group(1)), 1)
    ]
    for name, family in (("ollData", "OLL"), ("pllData", "PLL")):
        table = re.search(r"const "+name+r":Record<[^>]+>=\{(.*?)\};", source, re.S)
        if not table:
            raise ValueError(f"Khûbe {family} table not found")
        for key, algs in re.findall(r"(\w+):(\[.*?\])", table.group(1), re.S):
            primary = json.loads(algs)[0]
            result.append({"id":family.lower()+"-"+key.lower(), "family":family,
                           "name":family+" "+key, "algorithm":primary})
    counts = {f:sum(c["family"] == f for c in result) for f in ("F2L","OLL","PLL")}
    if counts != {"F2L":41,"OLL":57,"PLL":21}:
        raise ValueError(f"Unexpected catalogue counts: {counts}")
    if len({c["id"] for c in result}) != len(result) or not all(c["algorithm"] for c in result):
        raise ValueError("Invalid catalogue identities or empty algorithm")
    return enrich(result)

def patch_file(root, relative, pairs):
    path = root / relative
    text = path.read_text(encoding="utf-8")
    for old,new in pairs:
        text = replace_once(text, old, new, relative)
    path.write_text(text, encoding="utf-8")

def apply(root):
    patch_file(root, JAVA+"fragment/TimerFragmentMain.java", [
        ("private static final int NUM_PAGES = 3;",
         "public static final int TRAINING_PAGE = 3;\n    private static final int NUM_PAGES = 4;"),
        ("tabLayout.setTabIconTint(AppCompatResources.getColorStateList(mContext, R.color.tab_color));",
         "tabLayout.setTabIconTint(AppCompatResources.getColorStateList(mContext, R.color.tab_color));\n"
         "        tabLayout.setTabTextColors(AppCompatResources.getColorStateList(mContext, R.color.tab_color));"),
        ("switch (pageNum) {\n            case TIMER_PAGE:",
         "switch (pageNum) {\n            case TRAINING_PAGE:\n            case TIMER_PAGE:"),
        ("case GRAPH_PAGE:\n                    return TimerGraphFragment.newInstance(",
         "case TRAINING_PAGE:\n                    return new KhubeTrainingFragment();\n                case GRAPH_PAGE:\n                    return TimerGraphFragment.newInstance("),
        ("for (int p = 0; p < NUM_PAGES && !isConsumed; p++)",
         "for (int p = 0; p < getCount() && !isConsumed; p++)"),
        ("return NUM_PAGES;",
         "return TIMER_MODE_TRAINER.equals(currentTimerMode) ? 3 : NUM_PAGES;"),
        ("        @Override\n        public int getCount() {",
         "        @Override\n        public CharSequence getPageTitle(int position) {\n"
         "            switch (position) {\n"
         "                case TIMER_PAGE: return getString(R.string.khube_timer);\n"
         "                case LIST_PAGE: return getString(R.string.khube_history);\n"
         "                case GRAPH_PAGE: return getString(R.string.khube_stats);\n"
         "                case TRAINING_PAGE: return getString(R.string.khube_training);\n"
         "                default: return null;\n            }\n        }\n\n"
         "        @Override\n        public int getCount() {"),
        ("    protected class NavigationAdapter extends CacheFragmentStatePagerAdapter {",
         "    // Use the upstream trainer and isolate its category/statistics from normal solves.\n"
         "    public void openKhubeTrainer(TrainerScrambler.TrainerSubset subset) {\n"
         "        FragmentManager fm = requireActivity().getSupportFragmentManager();\n"
         "        if (fm.isStateSaved()) return;\n"
         "        fm.beginTransaction()\n"
         "            .replace(R.id.main_activity_container,\n"
         "                TimerFragmentMain.newInstance(subset.name(), \"Normal\", TIMER_MODE_TRAINER, subset),\n"
         "                \"fragment_main\")\n"
         "            .addToBackStack(\"khube_training\")\n"
         "            .commit();\n"
         "    }\n\n"
         "    protected class NavigationAdapter extends CacheFragmentStatePagerAdapter {"),
        ('outState.putString("puzzle", currentPuzzle);',
         'outState.putString("puzzle", currentPuzzle);\n        outState.putInt("khube_page", currentPage);'),
        ('currentPuzzle = savedInstanceState.getString("puzzle");',
         'currentPuzzle = savedInstanceState.getString("puzzle");\n            currentPage = savedInstanceState.getInt("khube_page", TIMER_PAGE);'),
        ("        // Register a receiver to update if something has changed\n        registerReceiver(mUIInteractionReceiver);",
         "        viewPager.setCurrentItem(Math.min(currentPage, viewPagerAdapter.getCount()-1), false);\n"
         "        // Register a receiver to update if something has changed\n        registerReceiver(mUIInteractionReceiver);"),
    ])
    patch_file(root, JAVA+"layout/TimerTabLayout.java", [
        ("            case TimerFragmentMain.GRAPH_PAGE:",
         "            case TimerFragmentMain.TRAINING_PAGE:\n"
         "                tab.setIcon(R.drawable.ic_outline_library_books_24px);\n"
         "                break;\n            case TimerFragmentMain.GRAPH_PAGE:")
    ])
    patch_file(root, RES+"layout/fragment_timer_main.xml", [
        ('app:tabGravity="fill"', 'app:tabGravity="fill"\n            app:tabTextAppearance="@style/KhubeTabText"'),
        ('android:layout_height="?tabBarSize"', 'android:layout_height="60dp"'),
    ])
    patch_file(root, JAVA+"utils/ThemeUtils.java", [
        ('public static final String THEME_INDIGO', 'public static final String THEME_KHUBE = "khube_sage";\n    public static final String THEME_INDIGO'),
        ('Prefs.getString(R.string.pk_theme, "indigo")', 'Prefs.getString(R.string.pk_theme, THEME_KHUBE)'),
        ('case THEME_INDIGO:', 'case THEME_KHUBE:\n                return R.style.KhubeSage;\n            case THEME_INDIGO:'),
        ('new Theme(THEME_INDIGO, "Hazy Blues"),', 'new Theme(THEME_KHUBE, "Khûbe · Sauge"),\n                new Theme(THEME_INDIGO, "Hazy Blues"),'),
    ])
    patch_file(root, JAVA+"fragment/dialog/ThemeSelectDialog.java", [
        ('Prefs.getString(R.string.pk_theme, "indigo")','Prefs.getString(R.string.pk_theme, ThemeUtils.THEME_KHUBE)'),
    ])
    patch_file(root, RES+"values/styles.xml", [
        ('<item name="tabBarPadding">48dp</item>', '<item name="tabBarPadding">68dp</item>'),
    ])
    patch_file(root, "app/build.gradle", [
        ('applicationId "com.aricneto.twistytimer"', 'applicationId "com.khube.mobile"'),
        ('versionCode 60', 'versionCode 3'),
        ('versionName "4.7.0"', 'versionName "0.3.0-alpha"'),
        ('"app_name", "Twisty Timer"', '"app_name", "Khûbe"'),
        ('"app_name", "Twisty Timer (Debug)"', '"app_name", "Khûbe (Debug)"'),
        ('"com.aricneto.twistytimer.fileprovider"', '"com.khube.mobile.fileprovider"'),
        ('"com.aricneto.twistytimer.debug.fileprovider"', '"com.khube.mobile.debug.fileprovider"'),
        ("http://maven.google.com", "https://maven.google.com"),
    ])
    # Retire JCenter-only preferences and colour picker dependencies.
    patch_file(root, "build.gradle", [
        ("    repositories {\n        jcenter()\n        google()",
         "    repositories {\n        google()\n        mavenCentral()"),
        ("    repositories {\n        jcenter()\n        maven { url \"https://jitpack.io\" }",
         "    repositories {\n        mavenCentral()\n        maven { url \"https://jitpack.io\" }"),
    ])
    patch_file(root, "app/build.gradle", [
        ("implementation 'com.takisoft.fix:preference-v7:26.0.1.0'",
         "implementation 'androidx.preference:preference:1.1.0'"),
        ("implementation 'com.pavelsikun:vintage-chroma:1.5'",
         "// Khûbe uses a native RGB dialog instead."),
        ("    jcenter()", "    mavenCentral()"),
    ])
    patch_file(root, JAVA+"activity/SettingsActivity.java", [
        ("import com.takisoft.fix.support.v7.preference.PreferenceFragmentCompat;",
         "import androidx.preference.PreferenceFragmentCompat;"),
        ("void onCreatePreferencesFix(Bundle bundle, String rootKey)",
         "void onCreatePreferences(Bundle bundle, String rootKey)"),
    ])
    patch_file(root, RES+"values/styles.xml", [
        ('<style name="SettingsTheme" parent="PreferenceFixTheme.Light.NoActionBar">',
         '<style name="SettingsTheme" parent="Theme.AppCompat.Light.NoActionBar">\n        <item name="preferenceTheme">@style/PreferenceThemeOverlay</item>'),
    ])
    patch_file(root, JAVA+"fragment/dialog/SchemeSelectDialogMain.java", [
        ("import com.pavelsikun.vintagechroma.IndicatorMode;\nimport com.pavelsikun.vintagechroma.OnColorSelectedListener;\nimport com.pavelsikun.vintagechroma.colormode.ColorMode;",
         "import com.aricneto.twistytimer.spans.ChromaDialogFixed.OnColorSelectedListener;"),
        ("                    .colorMode(ColorMode.RGB)\n                    .indicatorMode(IndicatorMode.HEX)\n", ""),
    ])
    # Keep upstream timing and statistics, with a simpler portrait presentation.
    patch_file(root, RES+"values/styles.xml", [
        ('<item name="actionBarPadding">70dp</item>', '<item name="actionBarPadding">100dp</item>'),
    ])
    patch_file(root, JAVA+"fragment/TimerFragment.java", [
        ("        if (! sessionStatsEnabled) {\n            detailTextAvg.setVisibility(View.INVISIBLE);\n            detailTextOther.setVisibility(View.INVISIBLE);\n        }",
         "        if (! sessionStatsEnabled) {\n            detailTextAvg.setVisibility(View.INVISIBLE);\n            detailTextOther.setVisibility(View.INVISIBLE);\n            setKhubeThirdMetricVisible(false);\n        }"),
        ("        if (!isRunning && !countingDown)\n            showDetailStats();",
         "        TextView third = getView().findViewById(R.id.khube_ao12);\n"
         "        if (third != null) {\n"
         "            detailTextOther.setText(\"Best\\n\" + sessionBestTime);\n"
         "            detailTextAvg.setText(\"Ao5\\n\" + convertTimeToString(sessionCurrentAvg[0], FORMAT_DEFAULT));\n"
         "            third.setText(\"Ao12\\n\" + convertTimeToString(sessionCurrentAvg[1], FORMAT_DEFAULT));\n"
         "        }\n"
         "        if (!isRunning && !countingDown)\n            showDetailStats();"),
        ("    private void showDetailStats() {\n        detailTextAvg.setVisibility(View.VISIBLE);",
         "    private void setKhubeThirdMetricVisible(boolean visible) {\n"
         "        View root = getView();\n"
         "        View third = root == null ? null : root.findViewById(R.id.khube_ao12);\n"
         "        if (third != null) third.setVisibility(visible ? View.VISIBLE : View.INVISIBLE);\n"
         "    }\n\n"
         "    private void showDetailStats() {\n        setKhubeThirdMetricVisible(true);\n        detailTextAvg.setVisibility(View.VISIBLE);"),
        ("        if (sessionStatsEnabled) {\n            detailTextAvg.animate()",
         "        if (sessionStatsEnabled) {\n            setKhubeThirdMetricVisible(false);\n            detailTextAvg.animate()"),
    ])
    # Appearance is independent from timing logic and from the legacy settings.
    patch_file(root, JAVA+"fragment/TimerFragmentMain.java", [
        ("case R.id.nav_button_settings:\n                    getMainActivity().openDrawer();",
         "case R.id.nav_button_settings:\n                    KhubeAppearance.show(TimerFragmentMain.this);"),
        ("rootLayout.setBackground(ThemeUtils.fetchBackgroundGradient(mContext, ThemeUtils.getPreferredTheme()));",
         "rootLayout.setBackground(KhubeAppearance.background(mContext));\n"
         "        KhubeAppearance.fonts(mToolbar);\n        KhubeAppearance.animateWallpaper(rootLayout,true);"),
        ("case ACTION_TIMER_STARTED:\n                    getMainActivity()",
         "case ACTION_TIMER_STARTED:\n                    KhubeAppearance.animateWallpaper(rootLayout,false);\n                    getMainActivity()"),
        ("case ACTION_TIMER_STOPPED:\n                    getMainActivity()",
         "case ACTION_TIMER_STOPPED:\n                    KhubeAppearance.animateWallpaper(rootLayout,true);\n                    getMainActivity()"),
        ("        super.onResume();\n    }",
         "        super.onResume();\n        KhubeAppearance.animateWallpaper(rootLayout,true);\n    }\n\n"
         "    @Override public void onPause() {\n        KhubeAppearance.animateWallpaper(rootLayout,false);\n        super.onPause();\n    }\n\n"
         "    @Override public void onActivityResult(int requestCode,int resultCode,Intent data) {\n"
         "        super.onActivityResult(requestCode,resultCode,data);\n"
         "        if(requestCode==KhubeAppearance.WALLPAPER_REQUEST) KhubeAppearance.accept(this,resultCode,data);\n        else if(requestCode==KhubeAppearance.ADVANCED_REQUEST) getMainActivity().onRecreateRequired();\n    }"),
    ])
    patch_file(root, JAVA+"fragment/TimerFragment.java", [
        ("        // Necessary for the scramble image to show",
         "        android.graphics.Typeface originalTimerFont=chronometer.getTypeface();\n        KhubeAppearance.fonts(rootLayout);\n        chronometer.setTypeface(originalTimerFont);\n        KhubeAppearance.font(chronometer,true);\n"
         "        // Necessary for the scramble image to show"),
        ("                if (!animationDone || isLocked && !isRunning) {",
         "                KhubeAppearance.touchPulse(rootLayout,view,motionEvent,\n"
         "                        ThemeUtils.fetchAttrColor(mContext,R.attr.colorTimerText));\n"
         "                if (!animationDone || isLocked && !isRunning) {"),
        ("- mRecentStatistics.getAllTimeNumDNFSolves() < 4)",
         "- mRecentStatistics.getAllTimeNumDNFSolves() < 1)"),
        ("            if (newTime < previousBestTime ) {\n                rippleBackground.startRippleAnimation();\n                congratsText.setText(getString(R.string.personal_best_message,\n                        PuzzleUtils.convertTimeToString(previousBestTime - newTime, PuzzleUtils.FORMAT_DEFAULT)));\n                congratsText.setVisibility(View.VISIBLE);\n\n                new Handler().postDelayed(() -> {\n                    if (rippleBackground != null)\n                        rippleBackground.stopRippleAnimation();\n                }, 2900);\n            }",
         "            if (previousBestTime > 0 && newTime < previousBestTime && KhubeAppearance.celebrate(mContext)) {\n"
         "                congratsText.setText(\"Nouveau PB  ·  −\" + PuzzleUtils.convertTimeToString(previousBestTime-newTime,PuzzleUtils.FORMAT_DEFAULT) + \" s\");\n"
         "                congratsText.setTextColor(ThemeUtils.fetchAttrColor(mContext,R.attr.colorAccent));\n"
         "                congratsText.setVisibility(View.VISIBLE);\n"
         "                congratsText.animate().cancel();\n                congratsText.setAlpha(0f);\n"
         "                congratsText.setScaleX(.94f); congratsText.setScaleY(.94f);\n"
         "                congratsText.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(220).start();\n            }"),
        ("        if (worstSolveEnabled) {\n            final long previousWorstTime",
         "        if (worstSolveEnabled && mRecentStatistics.getAllTimeNumSolves()-mRecentStatistics.getAllTimeNumDNFSolves()>=4) {\n            final long previousWorstTime"),
    ])
    patch_file(root, "app/src/main/AndroidManifest.xml", [
        ('android:icon="@mipmap/ic_launcher"', 'android:icon="@drawable/khube_launcher"'),
        ('android:roundIcon="@mipmap/ic_launcher_round"', 'android:roundIcon="@drawable/khube_launcher"'),
    ])
    patch_file(root, JAVA+"utils/ThemeUtils.java", [
        ('case THEME_KHUBE:\n                return R.style.KhubeSage;',
         'case "khube_paper":\n                return R.style.KhubePaper;\n            case "khube_forest":\n                return R.style.KhubeForest;\n            case THEME_KHUBE:\n                return R.style.KhubeSage;'),
        ('new Theme(THEME_KHUBE, "Khûbe · Sauge"),',
         'new Theme(THEME_KHUBE, "Khûbe · Sauge"),\n                new Theme("khube_paper", "Khûbe · Papier"),\n                new Theme("khube_forest", "Khûbe · Forêt"),'),
    ])
    shutil.copytree(HERE/"overlay", root, dirs_exist_ok=True)
    asset = root/"app/src/main/assets/khube_catalogue.json"
    asset.parent.mkdir(parents=True,exist_ok=True)
    asset.write_text(json.dumps(catalogue(),ensure_ascii=False,indent=2)+"\n", encoding="utf-8")
    # Keep upstream LICENSE.txt intact and ship Khûbe source attributions alongside it.
    shutil.copy2(ROOT/"LICENSE", root/"KHUBE_SOURCE_LICENSE.txt")
    shutil.copy2(ROOT/"THIRD_PARTY_NOTICES.md", root/"KHUBE_THIRD_PARTY_NOTICES.md")
    shutil.copy2(HERE/"README.md",root/"KHUBE_ANDROID.md")

def git(*args, cwd=None):
    subprocess.run(["git",*args],cwd=cwd,check=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,default=HERE/"workspace")
    parser.add_argument("--check-catalogue",action="store_true")
    args=parser.parse_args()
    cases=catalogue()
    if args.check_catalogue:
        print("Catalogue OK:",len(cases),"cases (41 F2L, 57 OLL, 21 PLL)")
        return
    target=args.output.resolve()
    if target.exists():
        parser.error("Output already exists; choose a fresh directory to protect your work.")
    target.mkdir(parents=True)
    git("init",cwd=target)
    git("remote","add","origin",UPSTREAM,cwd=target)
    git("fetch","--depth=1","origin",REVISION,cwd=target)
    git("checkout","--detach","FETCH_HEAD",cwd=target)
    apply(target)
    print("Khûbe Android source prepared at",target)
    print("Build with the Android SDK and a Gradle 5.4.1-compatible JDK; see android/README.md.")
if __name__=="__main__":
    main()
