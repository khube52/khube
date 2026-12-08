// Run from the Android project with the compiled Khûbe web core as first argument.
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const core=resolve(process.argv[2]??'../dist/packages/core/src');
const {catalog,validAlternative}=await import(pathToFileURL(core+'/cfop.js'));
const {signature}=await import(pathToFileURL(core+'/cube.js'));
const cases=catalog();
if(cases.length!==258||new Set(cases.map(c=>c.id)).size!==258)throw Error('Catalogue mismatch');
for(const c of cases)for(const a of c.algorithms)if(!validAlternative(c,a))throw Error(c.id+': '+a);
const lines=cases.map(c=>[c.id,c.name,c.family,c.goal,c.slot??'',c.group,c.setup.join(' '),c.algorithms.join('|'),signature(c.state)].join('\t'));
mkdirSync('app/src/main/assets',{recursive:true});writeFileSync('app/src/main/assets/cfop.tsv','# Khube v0.4.12: id name family goal slot group setup alternatives facelets\n'+lines.join('\n')+'\n');
console.log('Exported',cases.length,'cases and',cases.reduce((n,c)=>n+c.algorithms.length,0),'algorithms');
