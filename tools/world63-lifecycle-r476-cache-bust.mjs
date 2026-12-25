import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex');
const [inputPath,outputPath]=process.argv.slice(2), input=readFileSync(inputPath,'utf8');
if(sha(input)!=='7f46be3d5328ccaa8121968a18a37c89e32041d331d78b2021e73dc2331f791b')throw Error('exact R476 baseline mismatch');
function assets(s){return new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]))}
function once(s,a,b){if(s.split(a).length!==2)throw Error('anchor mismatch '+a.slice(0,150));return s.replace(a,()=>b)}
const prior=assets(input);if(prior.size!==183)throw Error('unexpected asset count');
const edits=[['/open-world.html','/world63-assets/city2d.js?v=w63owner2-r361','/world63-assets/city2d.js?v=w63owner2-r476-pop-lifecycle-1'],['/city2d.js','./city2d-society.js?v=w63owner2-r353','./city2d-society.js?v=w63owner2-r476-pop-lifecycle-1']];
let main=input,replacements=[],hashes={};
for(const [path,a,b] of edits){const old=prior.get(path),txt=gunzipSync(Buffer.from(old,'base64')).toString(),out=once(txt,a,b),packed=gzipSync(out,{level:9}).toString('base64');const before=JSON.stringify(path)+':'+JSON.stringify(old),after=JSON.stringify(path)+':'+JSON.stringify(packed);main=once(main,before,after);replacements.push({before,after});hashes[path]={before:sha(txt),after:sha(out),anchor:b};}
const next=assets(main),changed=[...prior].filter(([k,v])=>next.get(k)!==v).map(x=>x[0]);if(next.size!==183||changed.length!==2||!changed.includes('/open-world.html')||!changed.includes('/city2d.js'))throw Error('unexpected delta');
const report={priorMain:sha(input),main:sha(main),assets:183,unchanged:181,changed,hashes};
writeFileSync(outputPath,main);writeFileSync(outputPath+'.patch.json',JSON.stringify({report,replacements}));console.log(JSON.stringify(report,null,2));
