package com.khube.nativeapp;
import android.content.*;
import android.database.Cursor;
import android.database.sqlite.*;
import java.util.*;

final class Store extends SQLiteOpenHelper {
 static final class Solve { final long id,ms,date;final int penalty;final String scramble;Solve(Cursor c){id=c.getLong(0);ms=c.getLong(1);penalty=c.getInt(2);scramble=c.getString(3);date=c.getLong(4);} }
 Store(Context c){super(c,"khube-native.db",null,2);}
 @Override public void onCreate(SQLiteDatabase db){
  db.execSQL("CREATE TABLE sessions (name TEXT PRIMARY KEY NOT NULL)");
  db.execSQL("INSERT INTO sessions VALUES ('Session 1')");
  db.execSQL("CREATE TABLE solves (id INTEGER PRIMARY KEY AUTOINCREMENT,session TEXT NOT NULL,ms INTEGER NOT NULL,penalty INTEGER NOT NULL,scramble TEXT NOT NULL,date INTEGER NOT NULL)");
  db.execSQL("CREATE INDEX solves_session ON solves(session,id)");
  db.execSQL("CREATE TABLE attempts (id INTEGER PRIMARY KEY AUTOINCREMENT,case_id TEXT NOT NULL,ms INTEGER NOT NULL,success INTEGER NOT NULL,date INTEGER NOT NULL,algorithm TEXT NOT NULL,source TEXT NOT NULL DEFAULT \'manual\',reaction INTEGER NOT NULL DEFAULT -1,moves TEXT NOT NULL DEFAULT \'\',setup TEXT NOT NULL DEFAULT \'\')");
  db.execSQL("CREATE INDEX attempts_case ON attempts(case_id,id)");
  db.execSQL("CREATE TABLE learned (case_id TEXT PRIMARY KEY NOT NULL)");
 }
 @Override public void onUpgrade(SQLiteDatabase db,int old,int next){if(old<2){db.execSQL("ALTER TABLE attempts ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'");db.execSQL("ALTER TABLE attempts ADD COLUMN reaction INTEGER NOT NULL DEFAULT -1");db.execSQL("ALTER TABLE attempts ADD COLUMN moves TEXT NOT NULL DEFAULT ''");db.execSQL("ALTER TABLE attempts ADD COLUMN setup TEXT NOT NULL DEFAULT ''");}}
 List<String> sessions(){List<String> out=new ArrayList<>();try(Cursor c=getReadableDatabase().rawQuery("SELECT name FROM sessions ORDER BY rowid",null)){while(c.moveToNext())out.add(c.getString(0));}return out;}
 void addSession(String name){ContentValues v=new ContentValues();v.put("name",name);getWritableDatabase().insertWithOnConflict("sessions",null,v,SQLiteDatabase.CONFLICT_IGNORE);}
 List<Solve> solves(String session){List<Solve> out=new ArrayList<>();try(Cursor c=getReadableDatabase().rawQuery("SELECT id,ms,penalty,scramble,date FROM solves WHERE session=? ORDER BY id",new String[]{session})){while(c.moveToNext())out.add(new Solve(c));}return out;}
 List<Long> times(String session){List<Long> out=new ArrayList<>();for(Solve s:solves(session))out.add(Core.effective(s.ms,s.penalty));return out;}
 long globalBest(){try(Cursor c=getReadableDatabase().rawQuery("SELECT MIN(ms+CASE WHEN penalty=1 THEN 2000 ELSE 0 END) FROM solves WHERE penalty<>2",null)){return c.moveToFirst()&&!c.isNull(0)?c.getLong(0):Core.MISSING;}}
 long addSolve(String session,long ms,String scramble){ContentValues v=new ContentValues();v.put("session",session);v.put("ms",ms);v.put("penalty",0);v.put("scramble",scramble);v.put("date",System.currentTimeMillis());return getWritableDatabase().insertOrThrow("solves",null,v);}
 void penalty(long id,int penalty){ContentValues v=new ContentValues();v.put("penalty",penalty);getWritableDatabase().update("solves",v,"id=?",new String[]{Long.toString(id)});}
 void delete(long id){getWritableDatabase().delete("solves","id=?",new String[]{Long.toString(id)});}
 Set<String> learned(){Set<String> out=new HashSet<>();try(Cursor c=getReadableDatabase().rawQuery("SELECT case_id FROM learned",null)){while(c.moveToNext())out.add(c.getString(0));}return out;}
 void setLearned(String id,boolean yes){if(!yes){getWritableDatabase().delete("learned","case_id=?",new String[]{id});return;}ContentValues v=new ContentValues();v.put("case_id",id);getWritableDatabase().insertWithOnConflict("learned",null,v,SQLiteDatabase.CONFLICT_IGNORE);}
 void attempt(String id,long ms,boolean success,String alg,String source,long reaction,String moves,String setup){ContentValues v=new ContentValues();v.put("case_id",id);v.put("ms",ms);v.put("success",success?1:0);v.put("date",System.currentTimeMillis());v.put("algorithm",alg);v.put("source",source);v.put("reaction",reaction);v.put("moves",moves);v.put("setup",setup);getWritableDatabase().insertOrThrow("attempts",null,v);}
 static final class Drill {long best=Core.MISSING,avg=Core.MISSING,last=0;int count=0,fail=0;List<Long> values=new ArrayList<>();}
 Drill drill(String id){Drill d=new Drill();try(Cursor c=getReadableDatabase().rawQuery("SELECT ms,success,date FROM attempts WHERE case_id=? ORDER BY id",new String[]{id})){while(c.moveToNext()){d.count++;d.last=c.getLong(2);if(c.getInt(1)==1)d.values.add(c.getLong(0));else d.fail++;}}d.best=Core.best(d.values);d.avg=Core.mean(d.values);return d;}
 List<String> recent(String id){List<String> out=new ArrayList<>();try(Cursor c=getReadableDatabase().rawQuery("SELECT ms,success,source,reaction,moves FROM attempts WHERE case_id=? ORDER BY id DESC LIMIT 10",new String[]{id})){while(c.moveToNext()){String row=c.getInt(1)==1?Core.time(c.getLong(0)):"Échec";row+=" · "+(c.getString(2).equals("virtual")?"Virtuel vérifié":"Manuel non vérifié");if(c.getLong(3)>=0)row+=" · réaction "+Core.time(c.getLong(3));String moves=c.getString(4);if(c.getInt(1)==1&&c.getLong(0)>0&&!moves.isEmpty())row+=String.format(Locale.FRANCE," · %.2f TPS",moves.trim().split("\\s+").length*1000.0/c.getLong(0));out.add(row);}}if(out.isEmpty())out.add("Aucun essai enregistré");return out;}
 @Override public synchronized void close(){super.close();}
}
