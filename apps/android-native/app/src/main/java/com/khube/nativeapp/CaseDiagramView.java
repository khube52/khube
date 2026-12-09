package com.khube.nativeapp;

import android.content.Context;
import android.graphics.*;
import android.view.View;
import org.json.*;
import java.util.ArrayList;

/** Native Canvas rendering of Khûbe Web's verified case diagrams.
 * No external artwork, no SVG runtime or WebView. */
final class CaseDiagramView extends View {
 private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);private final ArrayList<Shape> shapes=new ArrayList<>();
 private float left,top,width=1,height=1;
 private static final class Shape {
  Path path;RectF rect;float radius,strokeWidth;int fill,stroke;
 }
 CaseDiagramView(Context c,JSONObject data){super(c);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
  if(data==null)return;
  try{
   JSONArray v=data.getJSONArray("view");left=(float)v.getDouble(0);top=(float)v.getDouble(1);width=(float)v.getDouble(2);height=(float)v.getDouble(3);
   JSONArray items=data.getJSONArray("shapes");for(int i=0;i<items.length();i++){JSONObject item=items.getJSONObject(i);Shape s=new Shape();s.fill=Color.parseColor(item.getString("fill"));s.stroke=Color.parseColor(item.optString("stroke","#000000"));s.strokeWidth=(float)item.optDouble("width",0);
    if(item.has("points")){s.path=new Path();JSONArray points=item.getJSONArray("points");for(int k=0;k<points.length();k++){JSONArray p=points.getJSONArray(k);float x=(float)p.getDouble(0),y=(float)p.getDouble(1);if(k==0)s.path.moveTo(x,y);else s.path.lineTo(x,y);}s.path.close();}
    else{JSONArray r=item.getJSONArray("rect");float x=(float)r.getDouble(0),y=(float)r.getDouble(1);s.rect=new RectF(x,y,x+(float)r.getDouble(2),y+(float)r.getDouble(3));s.radius=(float)item.optDouble("radius",0);}
    shapes.add(s);}
  }catch(Exception e){android.util.Log.e("Khube","Case diagram error",e);shapes.clear();}
 }
 @Override protected void onDraw(Canvas c){super.onDraw(c);float scale=Math.min(getWidth()/width,getHeight()/height)*.96f;c.save();c.translate((getWidth()-width*scale)/2-left*scale,(getHeight()-height*scale)/2-top*scale);c.scale(scale,scale);paint.setStrokeJoin(Paint.Join.ROUND);
  for(Shape s:shapes){paint.setStyle(Paint.Style.FILL);paint.setColor(s.fill);draw(c,s);if(s.strokeWidth>0){paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(s.strokeWidth);paint.setColor(s.stroke);draw(c,s);}}
  c.restore();
 }
 private void draw(Canvas c,Shape s){if(s.path!=null)c.drawPath(s.path,paint);else c.drawRoundRect(s.rect,s.radius,s.radius,paint);}
}
