package com.khube.nativeapp;
import android.content.Context;
import android.graphics.*;
import android.view.View;

/** Draws actual sticker states; flat net or isometric case, no external image assets. */
final class CubeView extends View{
 private final Paint p=new Paint(3);private final Path path=new Path();private String stickers;private final boolean iso;private final String family;private final boolean yellow;
 CubeView(Context c,String facelets,boolean iso,String family,boolean yellow){super(c);stickers=facelets;this.iso=iso;this.family=family;this.yellow=yellow;setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
 void state(String value){stickers=value;invalidate();if(getContext().getSharedPreferences("appearance",0).getBoolean("cubeMotion",true)){animate().cancel();setAlpha(.72f);animate().alpha(1f).setDuration(100).start();}}
 private int color(char ch){switch(ch){case 'U':return yellow?0xffffd83d:0xfff4f4ed;case 'D':return yellow?0xfff4f4ed:0xffffd83d;case 'R':return yellow?0xffff8a2a:0xffff4d4f;case 'L':return yellow?0xffff4d4f:0xffff8a2a;case 'F':return 0xff00c85f;case 'B':return 0xff2e6bff;default:return 0xff51585b;}}
 @Override protected void onDraw(Canvas c){super.onDraw(c);if(stickers==null||stickers.length()!=54)return;
 if(iso){float scale=Math.min(getWidth()/112f,getHeight()/120f);c.save();c.translate((getWidth()-112*scale)/2,(getHeight()-120*scale)/2);c.scale(scale,scale);
 face(c,0,56,4,17,10,-17,10);face(c,2,5,34,17,10,0,19);face(c,1,56,64,17,-10,0,19);c.restore();}
 else{float scale=Math.min(getWidth()/12.6f,getHeight()/9.6f);float ox=(getWidth()-12.6f*scale)/2,oy=(getHeight()-9.6f*scale)/2;int[][] xy={{1,0},{2,1},{1,1},{1,2},{0,1},{3,1}};for(int f=0;f<6;f++)for(int r=0;r<3;r++)for(int col=0;col<3;col++){float x=ox+(xy[f][0]*3.2f+col)*scale,y=oy+(xy[f][1]*3.2f+r)*scale;p.setColor(color(stickers.charAt(f*9+r*3+col)));c.drawRoundRect(x,y,x+scale*.91f,y+scale*.91f,scale*.1f,scale*.1f,p);}}
 }
 private void face(Canvas c,int f,float x,float y,float ux,float uy,float vx,float vy){for(int r=0;r<3;r++)for(int col=0;col<3;col++){char ch=stickers.charAt(f*9+r*3+col);float a=col+.055f,b=r+.055f,d=col+.945f,e=r+.945f;path.reset();path.moveTo(x+a*ux+b*vx,y+a*uy+b*vy);path.lineTo(x+d*ux+b*vx,y+d*uy+b*vy);path.lineTo(x+d*ux+e*vx,y+d*uy+e*vy);path.lineTo(x+a*ux+e*vx,y+a*uy+e*vy);path.close();p.setColor(family.contains("OLL")&&ch!='U'?0xff50585a:color(ch));c.drawPath(path,p);}}
}
