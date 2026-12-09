package com.khube.nativeapp;
import java.util.*;

/** Independent Android timing and cube mathematics. All time inputs are monotonic milliseconds. */
public final class Core {
    public static final long DNF=Long.MAX_VALUE, MISSING=-1;
    public static long effective(long ms,int penalty){return penalty==2?DNF:ms+(penalty==1?2000:0);}
    public static long best(List<Long> values){long result=DNF;for(long n:values)result=Math.min(result,n);return result==DNF?MISSING:result;}
    public static long mean(List<Long> values){long sum=0;int n=0;for(long v:values)if(v!=DNF){sum+=v;n++;}return n==0?MISSING:sum/n;}
    public static long average(List<Long> values,int n){if(n<3||values.size()<n)return MISSING;List<Long> a=new ArrayList<>(values.subList(values.size()-n,values.size()));Collections.sort(a);int trim=n>=5?(int)Math.ceil(n*.05):0;long sum=0;for(int i=trim;i<n-trim;i++){if(a.get(i)==DNF)return DNF;sum+=a.get(i);}return sum/(n-2*trim);}
    public static String time(long ms){if(ms==DNF)return "DNF";if(ms<0)return "—";long cs=ms/10,sec=cs/100;return sec>=60?String.format(Locale.ROOT,"%d:%02d.%02d",sec/60,sec%60,cs%100):String.format(Locale.ROOT,"%d.%02d",sec,cs%100);}
    public static final class Timer {
        public enum Phase{IDLE,HOLD,READY,RUNNING,FINISHED}
        public Phase phase=Phase.IDLE; private long held,start,finished;public static final long HOLD_MS=300;
        public boolean down(long now){if(phase==Phase.RUNNING){finished=Math.max(1,now-start);phase=Phase.FINISHED;return true;}if(phase==Phase.IDLE||phase==Phase.FINISHED){held=now;phase=Phase.HOLD;}return false;}
        public void tick(long now){if(phase==Phase.HOLD&&now-held>=HOLD_MS)phase=Phase.READY;}
        public boolean up(long now){tick(now);if(phase==Phase.READY){start=now;phase=Phase.RUNNING;return true;}if(phase==Phase.HOLD)phase=Phase.IDLE;return false;}
        public long elapsed(long now){return phase==Phase.RUNNING?Math.max(0,now-start):phase==Phase.FINISHED?finished:0;}
        public void reset(){phase=Phase.IDLE;held=start=finished=0;}
    }
    public static String scramble(Random random){String faces="URFDLB";String[] suffix={"","2","'"};StringBuilder b=new StringBuilder();int last=-1;for(int i=0;i<25;i++){int f;do{f=random.nextInt(6);}while(f%3==last);last=f%3;if(i>0)b.append(' ');b.append(faces.charAt(f)).append(suffix[random.nextInt(3)]);}return b.toString();}
    private static final String FACES="URFDLB";
    private static final int[][] NORMALS={{0,1,0},{1,0,0},{0,0,1},{0,-1,0},{-1,0,0},{0,0,-1}};
    private static int[] pos(int face,int r,int c){int a=c-1,b=1-r;switch(face){case 0:return new int[]{a,1,-b};case 1:return new int[]{1,b,-a};case 2:return new int[]{a,b,1};case 3:return new int[]{a,-1,b};case 4:return new int[]{-1,b,a};default:return new int[]{-a,b,-1};}}
    private static int[] rotate(int[] p,int axis,int d){int x=p[0],y=p[1],z=p[2];switch(axis){case 0:return new int[]{x,-d*z,d*y};case 1:return new int[]{d*z,y,-d*x};default:return new int[]{-d*y,d*x,z};}}
    private static final class Sticker {int[] p,n;char c;Sticker(int[] p,int[] n,char c){this.p=p;this.n=n;this.c=c;}}
    /** Face-turn-only fixed frame, in URFDLB order. */
    public static String facelets(String sequence){List<Sticker> s=new ArrayList<>();for(int f=0;f<6;f++)for(int r=0;r<3;r++)for(int c=0;c<3;c++)s.add(new Sticker(pos(f,r,c),NORMALS[f],FACES.charAt(f)));
        if(!sequence.trim().isEmpty())for(String m:sequence.trim().split("\\s+")){if(!m.matches("[URFDLB][2']?"))throw new IllegalArgumentException(m);int f=FACES.indexOf(m.charAt(0)),a=f%3==0?1:f%3==1?0:2,layer=f<3?1:-1,d=-layer*(m.endsWith("'")?-1:1);for(Sticker t:s)if(t.p[a]==layer)for(int k=0;k<(m.endsWith("2")?2:1);k++){t.p=rotate(t.p,a,d);t.n=rotate(t.n,a,d);}}
        StringBuilder out=new StringBuilder();for(int f=0;f<6;f++)for(int r=0;r<3;r++)for(int c=0;c<3;c++)for(Sticker t:s)if(Arrays.equals(t.p,pos(f,r,c))&&Arrays.equals(t.n,NORMALS[f])){out.append(t.c);break;}return out.toString();}
    public static String inverse(String alg){if(alg.trim().isEmpty())return "";String[] a=alg.trim().split("\\s+");StringJoiner out=new StringJoiner(" ");for(int i=a.length-1;i>=0;i--){String m=a[i];out.add(m.endsWith("2")?m:m.endsWith("'")?m.substring(0,m.length()-1):m+"'");}return out.toString();}
}
