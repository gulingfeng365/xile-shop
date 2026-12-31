// Pure file composer; no network/production writes.
// node tools/compose-formal-entry-employer-control-r574.mjs <exactBaseDirectory> <candidateDirectory>
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {dirname,join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
const [b,o]=process.argv.slice(2);if(!b||!o||resolve(b)===resolve(o))throw Error('distinct input/output required');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),d=JSON.parse(await readFile(join(root,'development/releases/r574-formal-entry-employer-control/delta.json'),'utf8')),sha=x=>createHash('sha256').update(x).digest('hex'),m=new Map();
for(const x of d.originalModules){const bytes=await readFile(join(b,x.name));if(sha(bytes)!==x.sha||bytes.toString('utf8').length!==x.len)throw Error('wrong original '+x.name);m.set(x.name,bytes)}
if(m.size!==20||sha(m.get(d.replacementModule.name))!==d.replacementModule.oldSha256)throw Error('module set mismatch');
const main=m.get('worker.js').toString('utf8');if(sha(main)!==d.baseSha||main.length!==d.baseUtf16)throw Error('wrong base main');
let next=main;for(const e of d.edits){if(main.split(e.old).length!==2||main.indexOf(e.old)!==e.at||next.slice(e.at,e.at+e.old.length)!==e.old)throw Error('anchor mismatch');next=next.slice(0,e.at)+e.next+next.slice(e.at+e.old.length)}
if(sha(next)!==d.candidateSha||next.length!==d.candidateUtf16)throw Error('main candidate mismatch');
let reverse=next;for(const e of [...d.edits].reverse()){if(reverse.slice(e.at,e.at+e.next.length)!==e.next)throw Error('inverse anchor mismatch');reverse=reverse.slice(0,e.at)+e.old+reverse.slice(e.at+e.next.length)}if(reverse!==main)throw Error('inverse failed');
let joined='';for(const p of d.replacementModule.parts){let f=(await readFile(join(root,p.path),'utf8')).trim();if(f.length!==p.base64Chars)throw Error('fragment mismatch');joined+=f}
const g=Buffer.from(joined,'base64');if(g.length!==d.replacementModule.gzipBytes||sha(g)!==d.replacementModule.gzipSha256)throw Error('gzip mismatch');const fresh=gunzipSync(g);if(fresh.length!==d.replacementModule.rawBytes||sha(fresh)!==d.replacementModule.sha256)throw Error('replaced module mismatch');
m.set('worker.js',Buffer.from(next));m.set(d.replacementModule.name,fresh);await mkdir(o,{recursive:true});for(const [n,v] of m)await writeFile(join(o,n),v);console.log(JSON.stringify({modules:m.size,changed:['worker.js',d.replacementModule.name],candidateMain:d.candidateSha,replacement:d.replacementModule.sha256,reverseExact:true,productionWrites:0}));
