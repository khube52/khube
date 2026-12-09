package com.khube.nativeapp;
import android.content.Context;
import android.graphics.*;
import android.widget.TextView;

/** Native seven-segment digits; normal text remains available to accessibility services. */
final class SegmentClock extends TextView{
 private boolean digital;private final Paint p=new Paint(3);
 private static final int[] MASK={63,6,91,79,102,109,125,7,127,111};
 SegmentClock(Context c,boolean digital){super(c);this.digital=digital;}
 void setDigital(boolean d){digital=d;invalidate();}
 @Override protected void onDraw(Canvas c){String s=getText().toString();if(!digital||!s.matches("[0-9:.]+")){super.onDraw(c);return;}
 float units=0;for(char ch:s.toCharArray())units+=Character.isDigit(ch)?1:.35f;float h=Math.min(getHeight()*.78f,getTextSize()*1.04f),w=Math.min(h*.58f,getWidth()/Math.max(1,units));float x=(getWidth()-w*units)/2,y=(getHeight()-h)/2;
 p.setColor(getCurrentTextColor());p.setStrokeWidth(Math.max(2,w*.11f));p.setStrokeCap(Paint.Cap.ROUND);
 for(char ch:s.toCharArray()){if(ch=='.'||ch==':'){c.drawCircle(x+w*.16f,y+h*.89f,w*.06f,p);if(ch==':')c.drawCircle(x+w*.16f,y+h*.34f,w*.06f,p);x+=w*.35f;continue;}
 int m=MASK[ch-'0'];float a=x+w*.13f,b=x+w*.81f,t=y+h*.07f,mid=y+h*.5f,bot=y+h*.93f;float[][] seg={{a,t,b,t},{b,t,b,mid},{b,mid,b,bot},{a,bot,b,bot},{a,mid,a,bot},{a,t,a,mid},{a,mid,b,mid}};for(int i=0;i<7;i++)if((m&(1<<i))!=0)c.drawLine(seg[i][0],seg[i][1],seg[i][2],seg[i][3],p);x+=w;}
 }
}
