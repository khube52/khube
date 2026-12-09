import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
await build({entryPoints:['src/native-ble.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',outfile:'../dist/tracube-native-ble.js',minify:true});
const index='../dist/index.html';
let html=await readFile(index,'utf8');
if(!html.includes('tracube-native-ble.js'))html=html.replace('<script type="module"','<script src="./tracube-native-ble.js"></script><script type="module"');
await writeFile(index,html);
