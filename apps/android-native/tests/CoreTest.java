package com.khube.nativeapp;
import java.util.*;
public class CoreTest{
 static void check(boolean yes){if(!yes)throw new AssertionError();}
 public static void main(String[] args) throws Exception{
  Core.Timer t=new Core.Timer();t.down(100);check(!t.up(399));t.down(500);check(t.up(800));check(t.elapsed(1700)==900);check(t.down(1800));check(t.elapsed(9000)==1000);
  check(Core.average(Arrays.asList(1000L,2000L,3000L,4000L,Core.DNF),5)==3000);
  check(Core.average(Arrays.asList(1000L,2000L,3000L,Core.DNF,Core.DNF),5)==Core.DNF);
  check(Core.effective(1234,1)==3234);check(Core.time(61234).equals("1:01.23"));
  String solved=Core.facelets("");for(char f:"URFDLB".toCharArray())check(Core.facelets(""+f+" "+f+" "+f+" "+f).equals(solved));
  Random r=new Random(7);for(int i=0;i<100;i++){String a=Core.scramble(r);check(Core.facelets(a).length()==54);check(Core.facelets(a+" "+Core.inverse(a)).equals(solved));}
  if(args.length>0){int checked=0;for(String line:java.nio.file.Files.readAllLines(java.nio.file.Path.of(args[0]))){String[] columns=line.split("\\t",-1);if(columns.length!=3||!Core.facelets(columns[1]).equals(columns[2]))throw new AssertionError("Catalogue frame mismatch: "+columns[0]);checked++;}check(checked>=242);System.out.println("Verified "+checked+" native case states against Khube Web");}
  if(args.length>1){int checked=0;for(String line:java.nio.file.Files.readAllLines(java.nio.file.Path.of(args[1]))){String[] c=line.split("\\t",-1);if(c.length!=6||!TrainingMath.physical(c[4]).equals(c[5]))throw new AssertionError("Notation mismatch: "+Arrays.toString(c));if(!TrainingMath.valid(c[1],c[4],c[2],c[3]))throw new AssertionError("Goal mismatch: "+c[0]+" "+c[4]);checked++;}System.out.println("Validated "+checked+" algorithm alternatives against Web fixed frame");}
  check(!TrainingMath.valid("R U R'","U","F2L","pair"));
  System.out.println("Native core tests passed");
 }
}
