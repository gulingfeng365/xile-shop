// Run in CI/the release build, never on Workers. Output must go in a private
// Worker module staging directory, NOT site/ or Pages static assets.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {emitPinnedC38ServerModule} from './private-profile-source.mjs';
const [input,output,...extra]=process.argv.slice(2);
if(!input||!output||extra.length)throw Error('usage: node emit-pinned-c38-server.mjs <worker-source> <private-worker-module.mjs>');
if(/(?:^|[\\/])site(?:[\\/]|$)/.test(resolve(output))||!output.endsWith('.mjs'))
 throw Error('refuse a public/static output; select a private Worker staging directory');
const workerSource=await readFile(input,'utf8');
await writeFile(output,await emitPinnedC38ServerModule({workerSource}),{mode:0o600,flag:'wx'});
