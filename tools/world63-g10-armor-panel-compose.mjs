// Offline #1083 armor-panel compiler. No network, no deployment, no data writes.
// Exact reviewed source normalized only for existing local import cache tags.
// Use the verified current active main-module SHA, never a historical full build.
const previous={
 '/city2d-equipment-panel.js':'6c2b16eeebc16d87b29db64430c1e31b0f4571238f2c2a50af4e523d9a9a86c9',
 '/city2d-armory-ui.js':'16a179c934db847ebb7083673ff2037142bab981400b9ee385c91a942cc7b890'};
const reviewed={
 '/city2d-equipment-panel.js':'3c748ace901da111fc6321aa4de9b3cef0253b96cd11b2e26e259627dcae45c3',
 '/city2d-armory-ui.js':'68966f8119a0200b8a768a4f4ac201d8d9cef80d695b1f2e6fda64378a8655cc'};
const paths=['/city2d-equipment-panel.js','/city2d-armory-ui.js','/city2d.js','/open-world.html'];
const encoder=new TextEncoder();
async function hash(s){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s))),n=>n.toString(16).padStart(2,'0')).join('')}
async function unpack(s){const bytes=Uint8Array.from(atob(s),v=>v.charCodeAt(0));return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
async function pack(s){const bytes=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw)}
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function onlySlot(src,path){
 const re=new RegExp(escape(JSON.stringify(path))+'\\s*:\\s*"([A-Za-z0-9+/=]+)"','g');
 const matches=[...src.matchAll(re)];if(matches.length!==1)throw Error('missing or duplicate encoded asset '+path);
 const m=matches[0],encoded=m[1],start=m.index+m[0].length-encoded.length-1;
 return {start,encoded};
}
const imports=()=>/(\bfrom\s+['"])(\.\/[A-Za-z0-9._-]+\.js)(\?v=[A-Za-z0-9._-]+)?(?=['"])/g;
// Practice #1098 updates only this existing dynamic import cache reference.
// Canonical #1083 source contains the original r311 tag; preserve exactly
// an independently approved practice suffix rather than undo its release.
function practiceReference(source){
 const matches=[...source.matchAll(/\bimport\(\s*(['"])(\.\/city2d-aim-practice\.js)\?v=(w63-r311(?:-g10-practice-[a-f0-9]{12})?)\1\s*\)/g)];
 if(matches.length!==1)throw Error('unexpected dynamic practice reference');
 const m=matches[0],tag=m[3],start=m.index+m[0].indexOf(tag);
 return {tag,start,canonical:source.slice(0,start)+'w63-r311'+source.slice(start+tag.length)};
}
function normalized(source){
 const tags=new Map(),count=new Map();const plain=source.replace(imports(),(_,from,name,tag='')=>{
  if(tags.has(name)&&tags.get(name)!==tag)throw Error('inconsistent dependency tag '+name);tags.set(name,tag);count.set(name,(count.get(name)||0)+1);return from+name});
 return {plain,tags,count};
}
function reTag(candidate,old,override){
 const seen=new Map();
 const ret=candidate.replace(imports(),(_,from,name,tag='')=>{
   if(tag||!old.tags.has(name))throw Error('unexpected candidate import '+name);
   seen.set(name,(seen.get(name)||0)+1);
   return from+name+(override?.name===name?override.tag:old.tags.get(name));
 });
 for(const [name,n] of old.count)if(seen.get(name)!==n)throw Error('changed dependency count '+name);
 return ret;
}
function appendVersion(text,re,child){
 const matches=text.match(re);if(matches?.length!==1||matches[0].includes('-g10armor-'))throw Error('unexpected or duplicate loader reference');
 return text.replace(matches[0],matches[0]+'-g10armor-'+child.slice(0,12));
}
export async function composeG10ArmorPanel(main,{parentSHA,panel,armory}={}){
 if(typeof main!=='string'||await hash(main)!==parentSHA)throw Error('wrong verified parent digest');
 const candidates={[paths[0]]:panel,[paths[1]]:armory};for(const p of paths.slice(0,2))if(typeof candidates[p]!=='string'||await hash(candidates[p])!==reviewed[p])throw Error('unreviewed candidate '+p);
 let updated=main,child;const changes=[],assets=[];
 for(const path of paths){
  const {start,encoded}=onlySlot(updated,path),before=await unpack(encoded),beforeSHA=await hash(before);let replacement;
  if(path===paths[0]||path===paths[1]){
   const practice=path===paths[1]?practiceReference(before):null;
   const old=normalized(practice?.canonical??before);
   if(await hash(old.plain)!==previous[path])throw Error('unexpected source content '+path);
   let override;
   if(path===paths[1]){
    const name='./city2d-equipment-panel.js',tag=old.tags.get(name);
    if(!tag||tag.includes('-g10armor-'))throw Error('unexpected equipment reference');
    override={name,tag:tag+'-g10armor-'+child.slice(0,12)};
   }
   replacement=reTag(candidates[path],old,override);
   if(practice){
    const nextPractice=practiceReference(replacement);
    if(nextPractice.tag!=='w63-r311')throw Error('unexpected candidate practice cache');
    replacement=replacement.slice(0,nextPractice.start)+practice.tag+replacement.slice(nextPractice.start+nextPractice.tag.length);
   }
  }else if(path===paths[2])replacement=appendVersion(before,/\.\/city2d-armory-ui\.js\?v=[A-Za-z0-9._-]+(?=['"])/g,child);
  else{
   if(!before.includes('data-world63-owner-play'))throw Error('wrong player shell');
   replacement=appendVersion(before,/\/world63-assets\/city2d\.js\?v=[A-Za-z0-9._-]+(?=['"])/g,child);
  }
  const blob=await pack(replacement);if(await unpack(blob)!==replacement)throw Error('gzip round trip failed');
  updated=updated.slice(0,start)+blob+updated.slice(start+encoded.length);child=await hash(replacement);
  changes.push({path,prior:encoded,blob});assets.push({path,before:beforeSHA,after:child});
 }
 function rollback(current){
  if(current!==updated)throw Error('refuse to rollback a changed build');
  for(const {path,prior,blob} of changes){const {start,encoded}=onlySlot(current,path);if(encoded!==blob)throw Error('changed asset');current=current.slice(0,start)+prior+current.slice(start+encoded.length)}
  return current;
 }
 const restored=rollback(updated);if(restored!==main)throw Error('inexact rollback');
 return {main:updated,rollback,report:{parentSHA,candidateSHA:await hash(updated),rollbackSHA:await hash(restored),assets}};
}
