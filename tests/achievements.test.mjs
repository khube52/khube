import {test} from 'node:test';
import assert from 'node:assert/strict';
import {achievements} from '../dist/packages/core/src/achievements.js';
import {secretForName,secretPreset} from '../dist/apps/web/src/secret-presets.js';
import {defaults,validateSnapshot} from '../dist/packages/storage/src/db.js';
const solve=(timeMs,penalty='none',date='2026-01-01T00:00:00Z')=>({timeMs,penalty,date});
test('achievements respect strict thresholds, penalties and DNF',()=>{let a=achievements([solve(14000,'+2'),solve(1000,'DNF'),solve(0)]);assert.equal(a.find(x=>x.id==='sub20').unlocked,true);assert.equal(a.find(x=>x.id==='sub15').unlocked,false);assert.equal(a.find(x=>x.id==='sub5').unlocked,false);assert.equal(achievements([solve(15000)]).find(x=>x.id==='sub15').unlocked,false);});
test('three easter egg names, case insensitive, persist with custom audio',()=>{const s=defaults();for(const name of ['Rzizi','AD','mogbang']){const id=secretForName(name);assert.equal(id,name.toLowerCase());const p=secretPreset(id);p.music='data:audio/wav;base64,AAAA';p.sounds={pb:'data:audio/wav;base64,AAAA',completion:'data:audio/wav;base64,BBBB'};s.settings.presets.push(p);s.settings.unlocked.push(id);}const result=validateSnapshot(s);assert.deepEqual(result.settings.presets,s.settings.presets);assert.deepEqual(result.settings.unlocked,['rzizi','ad','mogbang']);assert.equal(secretForName('AD test'),undefined);});
test('invalid audio rejected in presets and active settings',()=>{const s=defaults();s.settings.sounds={pb:'https://example.com/song.mp3',completion:''};assert.throws(()=>validateSnapshot(s),/Audio invalide/);});

test('mogbang uses violet and migrates only former default colors',async()=>{
 const {migrateMogbang}=await import('../dist/apps/web/src/secret-presets.js');
 const s=defaults();const p=secretPreset('mogbang');assert.equal(p.appearance.palette,'violet');assert.equal(p.appearance.panelColor,'#241333');
 p.appearance={...p.appearance,palette:'amber',panelColor:'#402a19'};s.settings.presets=[p];s.settings.appearance={...p.appearance};
 assert.equal(migrateMogbang(s.settings),true);assert.equal(p.appearance.palette,'violet');assert.equal(s.settings.appearance.panelColor,'#241333');
 p.appearance={...p.appearance,palette:'amber',panelColor:'#123456'};assert.equal(migrateMogbang(s.settings),false);assert.equal(p.appearance.panelColor,'#123456');
});
test('secret deletion removes its unlock, preserves sessions and allows rediscovery',async()=>{
 const {removeAppearancePreset}=await import('../dist/apps/web/src/secret-presets.js');
 const s=defaults();s.settings.presets=[secretPreset('aurora'),secretPreset('mogbang')];s.settings.unlocked=['aurora','mogbang'];
 assert.equal(removeAppearancePreset(s.settings,'secret-mogbang'),true);assert.deepEqual(s.settings.unlocked,['aurora']);assert.equal(s.settings.presets.length,1);assert.equal(s.sessions.length,1);
 assert.equal(removeAppearancePreset(s.settings,'secret-mogbang'),false);s.settings.presets.push(secretPreset('mogbang'));s.settings.unlocked.push('mogbang');assert.equal(validateSnapshot(s).settings.presets[1].appearance.palette,'violet');
});

test('Majorant requires every F2L slot variant and is revoked when unlearned',()=>{const s=defaults();const a=()=>achievements([],s.training).find(x=>x.id==='majorant');assert.equal(a().unlocked,false);for(let i=1;i<=41;i++)for(const suffix of ['','-fl','-bl','-br'])s.training.preferences['f2l-'+i+suffix]={status:'mastered',preferred:'',custom:[]};assert.equal(a().unlocked,true);s.training.preferences['f2l-41-br'].status='learning';assert.equal(a().unlocked,false);});

test('Usage milestones count valid solves across all sessions and exclude DNF',()=>{const list=Array.from({length:10},(_,i)=>solve(1000,'none',new Date(2026,0,i+1).toISOString()));assert.equal(achievements(list).find(a=>a.id==='solves10').unlocked,true);assert.equal(achievements([...list.slice(0,9),solve(1000,'DNF')]).find(a=>a.id==='solves10').unlocked,false);assert.equal(achievements(list).find(a=>a.id==='solves50').unlocked,false);});
test('Cube material migrates legacy snapshots and persists',()=>{const s=defaults();delete s.settings.cubeModel;assert.equal(validateSnapshot(s).settings.cubeModel,'classic');s.settings.cubeModel='transparent';assert.equal(validateSnapshot(s).settings.cubeModel,'transparent');s.settings.cubeModel='invalid';assert.throws(()=>validateSnapshot(s));});

test('Stickerless model survives export/import validation',()=>{const s=defaults();s.settings.cubeModel='stickerless';assert.equal(validateSnapshot(JSON.parse(JSON.stringify(s))).settings.cubeModel,'stickerless');});

test('Special achievements distinguish measured and hidden records',()=>{const list=[{...solve(690),source:'manual',moves:[]},{...solve(1000),source:'gan',moves:Array.from({length:4},()=>({move:'R',tMs:0}))}];const a=achievements(list);assert.equal(a.find(x=>x.id==='aura-mango').unlocked,true);assert.equal(a.find(x=>x.id==='aura-mango').hidden,true);assert.equal(a.find(x=>x.id==='v6-turbo').unlocked,true);assert.equal(a.find(x=>x.id==='colorblind').unlocked,false);const s=defaults();for(const id of ['Ga','Gb','Gc','Gd','Aa','Ab','Na','Nb'])s.training.preferences['pll-'+id]={status:'mastered',preferred:'',custom:[]};assert.equal(achievements([],s.training).find(x=>x.id==='gan-master').unlocked,true);s.settings.achievementEvents={flower:'2026-01-01T00:00:00Z'};assert.equal(achievements([],s.training,validateSnapshot(s).settings.achievementEvents).find(x=>x.id==='bouquet').unlocked,true);});
test('H-perm is recognized from the verified cube state and ignores the solved cube',async()=>{const {isHPerm,hasFlower,wrongPairSlots}=await import('../dist/packages/core/src/achievements.js');const {solved,applyAlg}=await import('../dist/packages/core/src/cube.js');const {physicalNotation}=await import('../dist/packages/core/src/cfop.js');const h=applyAlg(solved(),physicalNotation("M2 U' M2 U2 M2 U' M2"));assert.equal(isHPerm(h,'U'),true);assert.equal(isHPerm(solved(),'U'),false);assert.equal(hasFlower(solved()),false);assert.equal(wrongPairSlots(solved(),'U').size,0);});
