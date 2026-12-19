// Post-build QA dependency gate for a World63 production-shaped build.
// Intentionally not imported or invoked by the existing release scripts.
import {readFileSync} from 'node:fs';
import {normalize} from 'node:path/posix';
import {gunzipSync} from 'node:zlib';

const owner='development/society/world63-owner-entry.mjs';
const cutover='development/society/world63-cutover-router.mjs';
const isolatedFile=/(?:^|\/)(?:tools|tests?|__tests__|fixtures?|__fixtures__)\/|(?:\.test|\.spec|[-.]fixture|[-.]isolated)\.[cm]?[jt]sx?$|(?:^|\/)world63-parking-instance-key\.mjs$/i;
const isolatedText=/(?:__lineage_qa|isolated-own-lineage-joined-v1|\bLINEAGE_QA_CHROMIUM\b|from\s*['"`][^'"`\r\n]*\btools\/|import\s*\(\s*['"`][^'"`\r\n]*\btools\/)/;
const packKey=/^\/[a-z0-9][a-z0-9.-]*\.(?:html|css|m?js)$/;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const need=(condition,label)=>{if(!condition)throw Error(label)};
const path=x=>{
 need(typeof x==='string'&&x.length>0&&!x.includes('\0'),'malformed build module');
 return normalize(x.replace(/\\/g,'/').split(/[?#]/,1)[0]);
};
const inGraph=(all,file)=>all.some(x=>x===file||x.endsWith('/'+file));
function paths(entries){
 for(const x of entries){
  const clean=path(x);
  need(!clean.startsWith('../')&&!isolatedFile.test(clean),'QA/test module in production graph: '+clean);
 }
}
function cleanText(name,text){
 need(typeof text==='string','unreadable source: '+name);
 need(!isolatedText.test(text),'QA route or import in production source: '+name);
}
export function checkWorld63SourceClosure(sources){
 need(object(sources),'production source closure required');
 const names=Object.keys(sources);
 need(inGraph(names,owner)&&inGraph(names,cutover),'expected World63 roots missing');
 paths(names);
 for(const name of names)cleanText(name,sources[name]);
 return {sourceCount:names.length,containsQa:false};
}
export function checkWorld63ProductionBuild({metafile,generatedEntry}={}){
 need(object(metafile?.inputs)&&object(metafile.outputs),'native esbuild metafile required');
 const inputNames=Object.keys(metafile.inputs).map(path);
 const outputNames=Object.keys(metafile.outputs);
 need(inGraph(inputNames,owner)&&outputNames.length>0,'expected native owner build files missing');
 paths(inputNames);
 for(const row of Object.values(metafile.inputs)){
  need(Array.isArray(row?.imports),'native esbuild input imports required');
  paths(row.imports.map(x=>x?.path));
 }
 let entryCount=0;
 for(const o of Object.values(metafile.outputs)){
  need(Number.isSafeInteger(o?.bytes)&&o.bytes>0&&object(o.inputs),'invalid native bundle output');
  paths(Object.keys(o.inputs));
  if(o.entryPoint){paths([o.entryPoint]);entryCount++;}
 }
 need(entryCount===1,'expected one generated production entry');
 cleanText('generated entry',generatedEntry);
 const assetsJSON=/^const files = (\{[^\r\n]*\});\r?$/m.exec(generatedEntry)?.[1];
 need(assetsJSON,'expected original packed asset map');
 const assets=JSON.parse(assetsJSON);
 need(object(assets)&&Object.hasOwn(assets,'/open-world.html'),'expected packed World63 shell');
 for(const [name,data] of Object.entries(assets)){
  need(packKey.test(name)&&typeof data==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(data),
   'invalid packed production asset name or encoding');
  paths([name]);
  cleanText(name,gunzipSync(Buffer.from(data,'base64'),{maxOutputLength:16*1024*1024}).toString('utf8'));
 }
 return {mode:'post-build-graph-check',inputCount:inputNames.length,outputCount:outputNames.length,
  packedAssetCount:Object.keys(assets).length,containsQa:false};
}

if(import.meta.main){
 try{
  need(process.argv.length===4,'usage: node tools/verify-world63-production-graph.mjs ESBUILD_METAFILE_JSON GENERATED_ENTRY_MJS');
  const [meta,entry]=process.argv.slice(2);
  const check=checkWorld63ProductionBuild({metafile:JSON.parse(readFileSync(meta,'utf8')),generatedEntry:readFileSync(entry,'utf8')});
  process.stdout.write(JSON.stringify(check)+'\n');
 }catch(err){process.stderr.write('World63 production graph rejected: '+err.message+'\n');process.exitCode=1;}
}
