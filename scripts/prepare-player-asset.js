import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceDir=fileURLToPath(new URL('../assets-source/player-athlete/',import.meta.url));
const target=fileURLToPath(new URL('../public/assets/player-athlete.glb',import.meta.url));
const parts=readdirSync(sourceDir).filter(name=>/^part-\\d+\\.b64$/.test(name)).sort();
if(!parts.length)throw new Error('Uploaded athlete model source chunks are missing.');
const encoded=parts.map(name=>readFileSync(join(sourceDir,name),'utf8').trim()).join('');
const glb=brotliDecompressSync(Buffer.from(encoded,'base64'));
if(glb.toString('ascii',0,4)!=='glTF'||glb.readUInt32LE(4)!==2||glb.readUInt32LE(8)!==glb.length){
  throw new Error('The uploaded athlete asset is not a valid GLB v2 file.');
}
mkdirSync(dirname(target),{recursive:true});
writeFileSync(target,glb);
process.stdout.write('Prepared uploaded basketball athlete model.\\n');
