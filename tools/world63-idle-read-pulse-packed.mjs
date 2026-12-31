// Exact main-byte composer. This script makes no network or deployment calls.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex');
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const one=(s,a,b)=>{assert(typeof s==='string'&&s.split(a).length===2,'missing or ambiguous exact anchor');return s.replace(a,()=>b)};
const marker="const pendingCommandWarning=",helper="// Automatic national-map UI refresh is not a settlement instruction.\n // Only an actual in-progress work/assignment/tram requires the historic\n // heartbeat. Passive body meters continue to refresh from authoritative GET.\nexport function automaticSocietyRefresh(data,{officialNational=false,readOnly=false,hidden=false,tramActive=false,dialogOpen=false,tab=null,focusInside=false,syncAfterError=false}={}){\n if(syncAfterError||data?.me?.incident&&!hidden)return 'read';\n const me=data?.me;\n if(me&&!hidden&&!data.paused&&!me.suspended){\n  const active=(me.work||me.assignment)?.elapsed<shiftMs||me.work&&!me.work.done||tramActive&&me.tram;\n  const passive=!!(data.life?.meters?.length&&!me.armory?.case);\n  if(active)return readOnly?'read':'pulse';\n  if(passive)return officialNational||readOnly?'read':'pulse';\n }\n if(data&&dialogOpen&&(tab===3||tab===4||tab===6||tab===8||tab===9||tab===10||tab===5&&!focusInside))return 'read';\n return null\n}\nexport function createSocietyAutomaticRefreshTick({readInputs,sync,clearSyncAfterError}){\n return ()=>{\n  const {data,busy,...options}=readInputs();\n  if(busy)return; // do not clear a pending read recovery while a request is in flight\n  const action=automaticSocietyRefresh(data,options);\n  if(options.syncAfterError)clearSyncAfterError();\n  if(action==='pulse')return sync({type:'pulse'});\n  if(action==='read')return sync()\n }\n}\n",oldInterval=" setInterval(()=>{if(syncAfterError){syncAfterError=false;sync();return}\n  if(data?.me.incident&&!document.hidden){sync();return}\n  if(data&&!document.hidden&&!data.paused&&!data.me.suspended&&(data.life?.meters?.length&&!data.me.armory?.case||(data.me.work||data.me.assignment)?.elapsed<shiftMs||data.me.work&&!data.me.work.done||cab.active()&&data.me.tram))sync({type:'pulse'});\n  else if(data&&dialog.open&&(tab===3||tab===4||tab===6||tab===8||tab===9||tab===10||tab===5&&!body.contains(document.activeElement)))sync()},6000);",newInterval=" setInterval(createSocietyAutomaticRefreshTick({\n  readInputs:()=>({data,busy,officialNational:world63OwnerPlay,readOnly:world63ReadOnly,hidden:document.hidden,tramActive:!!data?.me?.tram&&cab.active(),dialogOpen:dialog.open,tab,focusInside:body.contains(document.activeElement),syncAfterError}),\n  sync,clearSyncAfterError:()=>{syncAfterError=false}\n }),6000);";
const names=['/city2d-society.js','/city2d.js','/open-world.html'];
const rows=s=>{const pairs=[...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]),m=new Map(pairs);assert(m.size===pairs.length,'duplicate embedded asset key');return m};
const unp=(m,name)=>{assert(m.has(name),'existing embedded asset missing '+name);return gunzipSync(Buffer.from(m.get(name),'base64')).toString('utf8')};
const pack=s=>gzipSync(s,{level:9}).toString('base64');
const child=/\.\/city2d-society\.js\?v=[^'"]+/g,parent=/\/world63-assets\/city2d\.js\?v=[^'"]+/g;
const onlyRef=(s,re)=>{const matches=[...s.matchAll(re)].map(x=>x[0]);assert(matches.length===1,'asset-reference count changed');return matches[0]};
export function inspectWorld63IdlePulseMain(main){
 const m=rows(main),society=unp(m,names[0]),city=unp(m,names[1]),shell=unp(m,names[2]);
 return {main:sha(main),society:sha(society),city:sha(city),shell:sha(shell),assetCount:m.size,
  childRef:onlyRef(city,child),parentRef:onlyRef(shell,parent),
  exactSourceAnchors:society.split(marker).length===2&&society.split(oldInterval).length===2&&!society.includes('function automaticSocietyRefresh(')}
}
export function composeWorld63IdlePulseMain(main,pins){
 const before=inspectWorld63IdlePulseMain(main);
 for(const k of ['main','society','city','shell'])assert(typeof pins?.[k]==='string'&&before[k]===pins[k],'exact captured live '+k+' SHA mismatch');
 assert(before.exactSourceAnchors,'unexpected live society source; stop for review');
 const old=rows(main),society=unp(old,names[0]),city=unp(old,names[1]),shell=unp(old,names[2]);
 const nextSociety=one(one(society,marker,helper+marker),oldInterval,newInterval);
 const newChild=before.childRef+'-idleReadPulseFence-v1-'+sha(nextSociety).slice(0,12);
 const nextCity=one(city,before.childRef,newChild);
 const newParent=before.parentRef+'-idleReadPulseFence-v1-'+sha(nextCity).slice(0,12);
 const nextShell=one(shell,before.parentRef,newParent);
 const replacements=names.map((name,i)=>({name,old:JSON.stringify(name)+':'+JSON.stringify(old.get(name)),new:JSON.stringify(name)+':'+JSON.stringify(pack([nextSociety,nextCity,nextShell][i]))}));
 let candidate=main;for(const r of replacements)candidate=one(candidate,r.old,r.new);
 const after=rows(candidate);assert(after.size===old.size,'embedded asset count changed');
 const changed=[...old].filter(([name,value])=>after.get(name)!==value).map(([name])=>name);
 assert(changed.length===names.length&&names.every(name=>changed.includes(name)),'unexpected embedded asset mutation');
 const rollback=text=>{assert(text===candidate,'candidate changed since composition');for(const r of [...replacements].reverse())text=one(text,r.new,r.old);assert(text===main,'exact main restoration failed');return text};
 rollback(candidate);
 return {main:candidate,rollback,report:{before,after:inspectWorld63IdlePulseMain(candidate),changed,serverWrites:0,unchangedAssets:old.size-3}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, , mode,inputPath,outputPath,pinsPath]=process.argv;
 const input=readFileSync(inputPath,'utf8');
 if(mode==='inspect')console.log(JSON.stringify(inspectWorld63IdlePulseMain(input),null,2));
 else if(mode==='compose'){
  const pins=JSON.parse(readFileSync(pinsPath,'utf8')),result=composeWorld63IdlePulseMain(input,pins);
  writeFileSync(outputPath,result.main);writeFileSync(outputPath+'.report.json',JSON.stringify(result.report,null,2));console.log(JSON.stringify(result.report,null,2))
 }else throw Error('Use inspect INPUT or compose INPUT OUTPUT PINS_JSON')
}
