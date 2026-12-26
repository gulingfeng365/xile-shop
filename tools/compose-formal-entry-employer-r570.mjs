// Pure filesystem composer for a previously exported exact Worker module set.
// No network calls, secrets, D1 access or deployment.
// Usage: node tools/compose-formal-entry-employer-r570.mjs <baseDirectory> <candidateDirectory>
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const [baseDir,outDir]=process.argv.slice(2);
if(!baseDir||!outDir||resolve(baseDir)===resolve(outDir))throw Error('distinct input and output directories required');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const d=JSON.parse(await readFile(join(root,'development/releases/r570-formal-entry-employer/delta.json'),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const source=new Map();
for(const a of d.originalModules){const raw=await readFile(join(baseDir,a.name));if(sha(raw)!==a.sha||raw.toString('utf8').length!==a.len)throw Error('original module mismatch '+a.name);source.set(a.name,raw)}
if(source.size!==18)throw Error('missing original modules');
const main=source.get('worker.js').toString('utf8');if(sha(main)!==d.baseSha||main.length!==d.baseUtf16)throw Error('main base changed');
let candidate=main;
for(const e of d.edits){if(main.split(e.old).length!==2||main.indexOf(e.old)!==e.at||candidate.slice(e.at,e.at+e.old.length)!==e.old)throw Error('anchor mismatch '+e.old);candidate=candidate.slice(0,e.at)+e.next+candidate.slice(e.at+e.old.length)}
if(candidate.length!==d.candidateUtf16||sha(candidate)!==d.candidateSha)throw Error('candidate verification failed');
let old=candidate;for(const e of [...d.edits].reverse()){if(old.slice(e.at,e.at+e.next.length)!==e.next)throw Error('inverse mismatch');old=old.slice(0,e.at)+e.old+old.slice(e.at+e.next.length)}
if(old!==main)throw Error('inverse verification failed');
let joined='';for(const p of d.newModule.parts){const part=(await readFile(join(root,p.path),'utf8')).trim();if(part.length!==p.base64Chars)throw Error('fragment length changed');joined+=part}
const compressed=Buffer.from(joined,'base64');if(compressed.length!==d.newModule.gzipBytes||sha(compressed)!==d.newModule.gzipSha256)throw Error('compressed module mismatch');
const raw=gunzipSync(compressed);if(raw.length!==d.newModule.rawBytes||sha(raw)!==d.newModule.sha256)throw Error('raw module mismatch');
await mkdir(outDir,{recursive:true});
for(const [n,b] of source)await writeFile(join(outDir,n),n==='worker.js'?candidate:b);
await writeFile(join(outDir,d.newModule.name),raw);
console.log(JSON.stringify({originalModules:source.size,retainedAuxiliaryModules:source.size-1,candidateModules:source.size+1,baseSha:d.baseSha,candidateSha:d.candidateSha,newModuleSha:d.newModule.sha256,reverseExact:true,productionWrites:0}));
