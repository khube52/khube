package com.khube.nativeapp;
import java.util.*;

/** Convert standard algorithm notation to fixed-centre face turns, as in Khûbe Web. */
final class TrainingMath {
 static final String FACES="URFDLB";
 static final String[] NORMAL={"U","R","F","D","L","B"};
 static String physical(String alg){
  // Track the original colour at each centre in the current notation frame.
  String frame=FACES;StringJoiner out=new StringJoiner(" ");
  for(String raw:alg.trim().replace('’','\'').split("\\s+")){
   if(raw.isEmpty())continue;
   if(!raw.matches("([URFDLB]w?|[urfdlbMESxyz])(2'?|'?)"))throw new IllegalArgumentException(raw);
   String m=raw.endsWith("2'")?raw.substring(0,raw.length()-1):raw;
   String b=m.replaceFirst("[2']$",""),suffix=m.substring(b.length()),neg=suffix.equals("2")?"2":suffix.equals("'")?"":"'";
   if(b.matches("[urfdlb]"))b=b.toUpperCase(Locale.ROOT)+"w";
   int f=FACES.indexOf(b.charAt(0));
   if(b.length()==2){out.add(""+frame.charAt((f+3)%6)+suffix);}
   else if(b.equals("M")){out.add(""+frame.charAt(1)+suffix);out.add(""+frame.charAt(4)+neg);}
   else if(b.equals("E")){out.add(""+frame.charAt(0)+suffix);out.add(""+frame.charAt(3)+neg);}
   else if(b.equals("S")){out.add(""+frame.charAt(2)+neg);out.add(""+frame.charAt(5)+suffix);}
   else if(f>=0)out.add(""+frame.charAt(f)+suffix);
   String rotation="";
   if(b.equals("x")||b.equals("Rw"))rotation="x";
   if(b.equals("y")||b.equals("Uw"))rotation="y";
   if(b.equals("z")||b.equals("Fw")||b.equals("S"))rotation="z";
   if(b.equals("Lw")||b.equals("M"))rotation="X";
   if(b.equals("Dw")||b.equals("E"))rotation="Y";
   if(b.equals("Bw"))rotation="Z";
   if(!rotation.isEmpty()){
    boolean reverse=Character.isUpperCase(rotation.charAt(0))^suffix.equals("'");
    int n=suffix.equals("2")?2:reverse?3:1;
    String map=rotation.equalsIgnoreCase("x")?"FRDBLU":rotation.equalsIgnoreCase("y")?"UBRDFL":"LUFRDB";
    // x: new U=F, R=R, F=D, D=B, L=L, B=U; y: new F=R; z: new U=L.
    for(int i=0;i<n;i++){StringBuilder next=new StringBuilder();for(char c:map.toCharArray())next.append(frame.charAt(FACES.indexOf(c)));frame=next.toString();}
   }
  }
  return out.toString();
 }
 static boolean goal(String state,String family,String goal){
  if(state.length()!=54)return false;
  boolean lower=true;
  for(int f=1;f<6;f++)for(int i=0;i<9;i++)if((f==3||i>=3)&&state.charAt(f*9+i)!=FACES.charAt(f))lower=false;
  if(!lower)return false;
  if(family.equals("F2L"))return true;
  if(goal.equals("edges")){for(int i:new int[]{1,3,5,7})if(state.charAt(i)!='U')return false;return true;}
  for(int i=0;i<9;i++)if(state.charAt(i)!='U')return false;
  if(goal.equals("orientation"))return true;
  if(goal.equals("corners")){for(int f:new int[]{1,2,4,5})if(state.charAt(f*9)!=state.charAt(f*9+2))return false;return true;}
  for(int f:new int[]{1,2,4,5})for(int i=0;i<3;i++)if(state.charAt(f*9+i)!=state.charAt(f*9+4))return false;
  return true;
 }
 static boolean valid(String setup,String alg,String family,String goal){try{return !alg.trim().isEmpty()&&goal(Core.facelets(setup+" "+physical(alg)),family,goal);}catch(RuntimeException e){return false;}}
 static String whiteFrame(String alg){StringBuilder b=new StringBuilder();for(char c:alg.toCharArray())b.append("URFDLB".indexOf(c)>=0?"DLFURB".charAt("URFDLB".indexOf(c)):c);return b.toString();}
}
