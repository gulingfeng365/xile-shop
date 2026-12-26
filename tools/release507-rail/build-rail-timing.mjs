// #507-B: existing single-leg railway timing and old ticket preservation.
// Explicitly does not add stations/through services/other modes/paid operation.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
const [mainPath,outPath,baseDir,sourceDir,expected,extractDir]=process.argv.slice(2);
if(![mainPath,outPath,baseDir,sourceDir,expected,extractDir].every(Boolean))throw Error('usage: INPUT OUT R499_BASE_SITE PATCHED_SITE EXACT_SHA EXTRACT_DIR');
const sha=s=>createHash('sha256').update(s).digest('hex');
const originalMain=readFileSync(mainPath,'utf8');
if(sha(originalMain)!==expected)throw Error('unexpected official preimage');
let server=originalMain;
const railTimeSource=readFileSync(resolve(sourceDir,'city2d-rail-time.js'),'utf8');
const resumeSource=readFileSync(resolve(sourceDir,'city2d-rail-resume.js'),'utf8');
const previous=resumeSource.match(/function previousRunMs\(journey,line\)\{[\s\S]*?\n\}/)?.[0];
if(!previous)throw Error('missing old-run proof');
const identifier='_xl32RailTiming507';
if(server.includes(identifier))throw Error('already installed');
const closure='const '+identifier+'=(()=>{'+railTimeSource.replaceAll('export ','')+'\n'+previous+'\nreturn{serviceRate,railRunProfile,previousRunMs};})();';
const anchors=[
 ['var jf=a2.filter(e=>e.mode===',''+closure+'var jf=a2.filter(e=>e.mode==='],
 ['24+Math.ceil(e.km*3600/(240*50))',identifier+'.railRunProfile(e.km).seconds'],
 ['24+Math.ceil(S4.km*3600/(100*50))',identifier+'.railRunProfile(S4.km,true).seconds'],
 ['e.arriveMotion-e.departMotion!==t.seconds*1e3','![t.seconds*1e3,'+identifier+'.previousRunMs(e,t)].includes(e.arriveMotion-e.departMotion)'],
 ['e.until-e.departedAt!==t.seconds*5e4','e.until-e.departedAt!==(e.timing==="distance-v2"?t.seconds*'+identifier+'.serviceRate*1e3:('+identifier+'.previousRunMs(e,t)??t.seconds*1e3)*50)'],
 ['c.until=e.now+t.seconds*w8','c.until=e.now+t.seconds*'+identifier+'.serviceRate*1e3'],
 ['departedAt:e.now,until:e.now+c.seconds*(f?i.rate*1e3:w8)','departedAt:e.now,timing:"distance-v2",until:e.now+c.seconds*(f?i.rate:'+identifier+'.serviceRate)*1e3'],
 ['let l=A?.until>e.now;return r(!n.line','let l=!!A&&A7(A,e.now,i);return r(!n.line']
];
const edits=[];
for(const [before,after] of anchors){
 if(server.split(before).length!==2)throw Error('nonunique '+before);
 const pos=server.indexOf(before);edits.push([pos,before,after]);server=server.replace(before,()=>after);
}
let original=server;for(const [pos,before,after] of edits.slice().reverse())original=original.slice(0,pos)+before+original.slice(pos+after.length);
if(original!==originalMain)throw Error('server inverse mismatch');
const assets=new Map([...server.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
const texts=new Map([...assets].filter(([k])=>/\.(?:js|mjs|html)$/.test(k)).map(([k,b])=>[k,gunzipSync(Buffer.from(b,'base64')).toString('utf8')]));
const beforeTexts=new Map(texts);
const existing=['city2d-hubs.js','city2d-transit.js','city2d-rail-resume.js'];
const added='city2d-rail-time.js',newKey='/'+added;
if(assets.has(newKey))throw Error('new rail module already exists');
const norm=s=>s.replace(/(city2d(?:-[a-z0-9]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g,'$1');
for(const name of existing){
 const k='/'+name,before=texts.get(k),rawBase=readFileSync(resolve(baseDir,name),'utf8');
 if(typeof before!=='string'||norm(before)!==norm(rawBase))throw Error('source drift '+name);
 let next=readFileSync(resolve(sourceDir,name),'utf8');
 const urls=new Map([...before.matchAll(/(city2d(?:-[a-z0-9]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g)].map(m=>[m[1],m[0]]));
 for(const [dep,v] of urls){
  const re=new RegExp('(?<![\\w-])'+dep.replace(/[.]/g,'\\.')+'(?:\\?v=[\\w.-]+)?(?=["\\\'])','g');
  next=next.replace(re,()=>v);
 }
 if(norm(next)!==norm(readFileSync(resolve(sourceDir,name),'utf8'))||/\?v=[^"'\s]+\?v=/.test(next))throw Error('import normalization or duplicate cache query');
 texts.set(k,next);
}
texts.set(newKey,railTimeSource);
const targets=[...existing.map(x=>'/'+x),newKey],touched=new Set(targets);
const pattern=key=>new RegExp('(?<![\\w-])'+key.slice(1).replace(/[.]/g,'\\.')+'(?:\\?v=[\\w.-]+)?(?=["\\\'])','g');
for(;;){let grew=false;for(const [k,s] of texts)if(!touched.has(k)&&[...touched].some(dep=>pattern(dep).test(s))){touched.add(k);grew=true}if(!grew)break}
const suffix='-xl32rail507-'+sha(targets.map(n=>texts.get(n)).join('')).slice(0,12);
for(const k of touched){let s=texts.get(k);for(const d of touched)s=s.replace(pattern(d),x=>x.includes('?v=')?x+suffix:x+'?v=xl32rail507'+suffix);texts.set(k,s)}
let out=server,changed=[];
for(const k of touched){
 if(k===newKey)continue;
 const after=texts.get(k),before=beforeTexts.get(k),old=assets.get(k);
 if(after===before)continue;
 const payload=gzipSync(after,{level:9}).toString('base64');
 const anchor=JSON.stringify(k)+':'+JSON.stringify(old),replacement=JSON.stringify(k)+':'+JSON.stringify(payload);
 if(out.split(anchor).length!==2)throw Error('nonunique '+k);
 out=out.replace(anchor,()=>replacement);
 changed.push({name:k,old:sha(before),new:sha(after)});
}
const newPacked=JSON.stringify(newKey)+':'+JSON.stringify(gzipSync(texts.get(newKey),{level:9}).toString('base64'))+',';
const newAnchor=JSON.stringify('/city2d-rail-resume.js')+':';
if(out.split(newAnchor).length!==2)throw Error('new asset anchor');
out=out.replace(newAnchor,()=>newPacked+newAnchor);
const packed=new Map([...out.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
if(packed.size!==assets.size+1||!packed.has(newKey))throw Error('asset count');
let restored=out.replace(newPacked,'');
for(const {name:k} of changed){
 const a=JSON.stringify(k)+':'+JSON.stringify(packed.get(k)),b=JSON.stringify(k)+':'+JSON.stringify(assets.get(k));restored=restored.replace(a,()=>b)
}
if(restored!==server)throw Error('unintended server bytes');
if(changed.filter(x=>!targets.includes(x.name)).some(({name:k})=>norm(texts.get(k))!==norm(beforeTexts.get(k))))throw Error('unexpected noncache change');
if(process.env.RAIL_DELTA_DIR){
 const delta=anchors.map(([before,after])=>[originalMain.indexOf(before),before.length,after]);
 for(const {name:k} of changed){
  const old=assets.get(k),replacement=packed.get(k),key=JSON.stringify(k)+':',anchor=key+JSON.stringify(old);
  const pos=originalMain.indexOf(anchor);if(pos<0||originalMain.split(anchor).length!==2)throw Error('delta asset preimage '+k);
  delta.push([pos+key.length+1,old.length,replacement]);
 }
 delta.push([originalMain.indexOf(newAnchor),0,newPacked]);
 delta.sort((a,b)=>b[0]-a[0]);
 let check=originalMain;for(const [pos,len,text] of delta)check=check.slice(0,pos)+text+check.slice(pos+len);
 if(check!==out)throw Error('delta cannot reconstruct output');
 const ascii=x=>JSON.stringify(x).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 mkdirSync(process.env.RAIL_DELTA_DIR,{recursive:true});
 let parts=[],current=[];
 for(const entry of delta){if(current.length&&ascii([...current,entry]).length>350000){parts.push(current);current=[]}current.push(entry)}
 if(current.length)parts.push(current);
 const files=parts.map((part,i)=>{const data=ascii(part),name='part'+String(i).padStart(2,'0')+'.json';writeFileSync(resolve(process.env.RAIL_DELTA_DIR,name),data,{flag:'wx'});return {name,bytes:data.length,sha:sha(data),count:part.length}});
 writeFileSync(resolve(process.env.RAIL_DELTA_DIR,'manifest.json'),JSON.stringify({base:expected,target:sha(out),editedCount:delta.length,files},null,2),{flag:'wx'});
}
writeFileSync(outPath,out,{flag:'wx'});
mkdirSync(extractDir,{recursive:true});for(const [k,b] of packed)writeFileSync(resolve(extractDir,k.slice(1)),gunzipSync(Buffer.from(b,'base64')));
console.log(JSON.stringify({source:expected,target:sha(out),serverEdits:edits.length,staticAssets:assets.size,added:newKey,staticChanged:changed,staticUnchanged:assets.size-changed.length,suffix},null,2));
