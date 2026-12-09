package com.aricneto.twistytimer.spans;

import android.app.Dialog;
import android.content.Context;
import android.graphics.Color;
import android.os.Bundle;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.DialogFragment;
import java.util.Locale;

/** Dependency-free RGB picker for the existing cube colour scheme. */
public class ChromaDialogFixed extends DialogFragment {
    public interface OnColorSelectedListener {
        void onColorSelected(int color);
    }
    private OnColorSelectedListener listener;
    private int color;

    public static class Builder {
        private int initialColor = Color.WHITE;
        private OnColorSelectedListener listener;
        public Builder initialColor(int color) {
            initialColor = color;
            return this;
        }
        public Builder onColorSelected(OnColorSelectedListener value) {
            listener = value;
            return this;
        }
        public ChromaDialogFixed create() {
            ChromaDialogFixed dialog = new ChromaDialogFixed();
            Bundle args = new Bundle();
            args.putInt("initial", initialColor);
            dialog.setArguments(args);
            dialog.listener = listener;
            return dialog;
        }
    }

    @NonNull @Override
    public Dialog onCreateDialog(Bundle saved) {
        Context context = requireContext();
        color = saved != null ? saved.getInt("color", Color.WHITE)
                : requireArguments().getInt("initial", Color.WHITE);
        LinearLayout layout = new LinearLayout(context);
        layout.setOrientation(LinearLayout.VERTICAL);
        int padding = Math.round(20 * getResources().getDisplayMetrics().density);
        layout.setPadding(padding,padding,padding,padding);
        TextView preview = new TextView(context);
        preview.setGravity(android.view.Gravity.CENTER);
        preview.setMinHeight(padding*2);
        layout.addView(preview, new LinearLayout.LayoutParams(-1,-2));
        String[] channels = {"R", "G", "B"};
        int[] values = {Color.red(color), Color.green(color), Color.blue(color)};
        Runnable refresh = () -> {
            color = Color.rgb(values[0],values[1],values[2]);
            preview.setBackgroundColor(color);
            double brightness = 0.299*values[0]+0.587*values[1]+0.114*values[2];
            preview.setTextColor(brightness > 140 ? Color.BLACK : Color.WHITE);
            preview.setText(String.format(Locale.ROOT,"#%06X",color & 0xFFFFFF));
        };
        for(int i=0;i<3;i++) {
            final int channel=i;
            TextView label=new TextView(context);
            label.setText(channels[i]+"  "+values[i]);
            layout.addView(label);
            SeekBar slider=new SeekBar(context);
            slider.setMax(255);
            slider.setProgress(values[i]);
            layout.addView(slider);
            slider.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
                @Override public void onProgressChanged(SeekBar bar,int progress,boolean user) {
                    values[channel]=progress;
                    label.setText(channels[channel]+"  "+progress);
                    refresh.run();
                }
                @Override public void onStartTrackingTouch(SeekBar bar) {}
                @Override public void onStopTrackingTouch(SeekBar bar) {}
            });
        }
        refresh.run();
        AlertDialog dialog = new AlertDialog.Builder(context)
            .setView(layout)
            .setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(android.R.string.ok,(d,w)->{
                if(listener!=null) listener.onColorSelected(color);
            }).create();
        // A recreated dialog cannot safely call a stale view callback.
        dialog.setOnShowListener(d->{
            if(listener==null) dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
        });
        return dialog;
    }
    @Override public void onSaveInstanceState(@NonNull Bundle out) {
        out.putInt("color",color);
        super.onSaveInstanceState(out);
    }
}
