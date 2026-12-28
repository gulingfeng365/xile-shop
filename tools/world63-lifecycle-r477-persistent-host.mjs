import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex');
const [inputPath,outputPath,expectedMain='28c2cc92be7aea8a0819f7bc1a28163a21f944d92eb9d9f03e8201dce3185619']=process.argv.slice(2),input=readFileSync(inputPath,'utf8');
if(sha(input)!==expectedMain)throw Error('exact active main baseline mismatch');
function assets(s){return new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]))}
function once(s,a,b){if(s.split(a).length!==2)throw Error('anchor mismatch '+a.slice(0,150));return s.replace(a,()=>b)}
const prior=assets(input);if(prior.size!==183)throw Error('unexpected asset count');
const repo=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8'),panel=readFileSync(new URL('../site/city2d-population-lifecycle-pilot.js',import.meta.url),'utf8');
const helper=repo.slice(repo.indexOf('// Keep one admitted-only target'),repo.indexOf('export function connect('));
const hook=repo.slice(repo.indexOf(' const lifecycleAdmitted='),repo.indexOf(" dialog.addEventListener('close',()=>{occupationOpenKey=null});"));
if(!helper.includes('createPopulationLifecycleHost')||!hook.includes('lifecycleAdmitted'))throw Error('source helper missing');
const unpack=x=>gunzipSync(Buffer.from(prior.get(x),'base64')).toString();
let society=unpack('/city2d-society.js');
if(sha(society)!=='20b4fbac606112ebd75187067fb6b15d83ae38165c09e0a73f51968d0c121145')throw Error('society baseline mismatch');
const oldPanel=unpack('/city2d-population-lifecycle-pilot.js');
if(sha(oldPanel)!=='b8ee2f60c486631a7d8244c1add578680da4ea485ee455013f22a2209c75e02b')throw Error('old panel mismatch');
society=once(society,'export function connect(',helper+'export function connect(');
const start=society.indexOf(' const lifecyclePilotRequested='),end=society.indexOf(" dialog.addEventListener('close',()=>{occupationOpenKey=null});",start);
if(start<0||end<start)throw Error('exact old hook absent');
society=society.slice(0,start)+hook+society.slice(end);
society=once(society,'  body.replaceChildren();body.classList.remove("associationPage");','  if(tab!==0)lifecyclePilotHost.detach();\n  body.replaceChildren();body.classList.remove("associationPage");');
const html=once(unpack('/open-world.html'),'/world63-assets/city2d.js?v=w63owner2-r476-pop-lifecycle-1','/world63-assets/city2d.js?v=w63owner2-r477-pop-lifecycle-host-v2');
const city=once(unpack('/city2d.js'),'./city2d-society.js?v=w63owner2-r476-pop-lifecycle-1','./city2d-society.js?v=w63owner2-r477-pop-lifecycle-host-v2');
let main=input,replacements=[],hashes={};
for(const [path,out] of [['/open-world.html',html],['/city2d.js',city],['/city2d-society.js',society],['/city2d-population-lifecycle-pilot.js',panel]]){
 const old=prior.get(path),before=JSON.stringify(path)+':'+JSON.stringify(old),after=JSON.stringify(path)+':'+JSON.stringify(gzipSync(out,{level:9}).toString('base64'));
 main=once(main,before,after);replacements.push({before,after});hashes[path]={prior:sha(unpack(path)),next:sha(out)};
}
const next=assets(main),changed=[...prior].filter(([k,v])=>next.get(k)!==v).map(x=>x[0]);if(next.size!==183||changed.length!==4||changed.some(x=>!Object.hasOwn(hashes,x)))throw Error('unexpected delta');
const report={priorMain:sha(input),main:sha(main),assets:183,unchanged:179,changed,hashes};
writeFileSync(outputPath,main);writeFileSync(outputPath+'.patch.json',JSON.stringify({report,replacements}));console.log(JSON.stringify(report,null,2));
