package com.khube.nativeapp;
import java.util.*;
public class CoreTest{
 static void check(boolean yes){if(!yes)throw new AssertionError();}
 public static void main(String[] args){
  Core.Timer t=new Core.Timer();t.down(100);check(!t.up(399));t.down(500);check(t.up(800));check(t.elapsed(1700)==900);check(t.down(1800));check(t.elapsed(9000)==1000);
  check(Core.average(Arrays.asList(1000L,2000L,3000L,4000L,Core.DNF),5)==3000);
  check(Core.average(Arrays.asList(1000L,2000L,3000L,Core.DNF,Core.DNF),5)==Core.DNF);
  check(Core.effective(1234,1)==3234);check(Core.time(61234).equals("1:01.23"));
  String solved=Core.facelets("");for(char f:"URFDLB".toCharArray())check(Core.facelets(""+f+" "+f+" "+f+" "+f).equals(solved));
  Random r=new Random(7);for(int i=0;i<100;i++){String a=Core.scramble(r);check(Core.facelets(a).length()==54);check(Core.facelets(a+" "+Core.inverse(a)).equals(solved));}
  System.out.println("Native core tests passed");
 }
}
