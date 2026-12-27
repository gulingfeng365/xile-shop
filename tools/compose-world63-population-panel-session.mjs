// Offline Web API composition. The caller must supply the exact active parent
// digest independently. Do not persist the Worker, including the rollback copy.
const previous='e2efe140b8d4b12f7f272c880bcfd298c03f830fb8f4c802208b0af47de43510';
const reviewed='c9fe3986413ba9847d50f667cbcf3ea243f0127bdea44c5d76a3f39c646d601a';
const chain=[
 ['/city2d-formal-population-panel.js',null],
 ['/city2d-occupation-panel.js',/\.\/city2d-formal-population-panel\.js\?v=[A-Za-z0-9._-]+(?=['"])/g],
 ['/city2d-society.js',/\.\/city2d-occupation-panel\.js\?v=[A-Za-z0-9._-]+(?=['"])/g],
 ['/city2d.js',/\.\/city2d-society\.js\?v=[A-Za-z0-9._-]+(?=['"])/g],
 ['/open-world.html',/\/world63-assets\/city2d\.js\?v=[A-Za-z0-9._-]+(?=")/g]
];
async function hash(s) {
 const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
 return Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('');
}
async function unpack(s){
 const bytes=Uint8Array.from(atob(s),v=>v.charCodeAt(0));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await new Response(stream).arrayBuffer());
}
async function pack(s){
 const stream=new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'));
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
 let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(raw);
}
function onlySlot(src,path){
 // A routing literal can name the same file. Only the asset key is a
 // candidate, including malformed duplicate values that must fail closed.
 const key=JSON.stringify(path);
 let at=-1;
 for(let i=src.indexOf(key);i!==-1;i=src.indexOf(key,i+key.length)){
  if(!/^\s*:/.test(src.slice(i+key.length)))continue;
  // The live path switch also has a ternary arm naming the HTML file.
  // It has a colon but cannot be an object key. Keep rejecting duplicate
  // or malformed properties rather than picking the first valid gzip.
  if(/\?\s*$/.test(src.slice(Math.max(i-64,0),i)))continue;
  if(at!==-1)throw Error('duplicate slot '+path);
  at=i;
 }
 if(at===-1)throw Error('missing slot '+path);
 const offset=at+key.length;
 const m=/^\s*:\s*"([A-Za-z0-9+/=]+)"/.exec(src.slice(offset));
 if(!m)throw Error('unsupported slot '+path);
 return {start:offset+m[0].length-1-m[1].length,encoded:m[1]};
}
export async function composePopulationSession(main,{parentSHA,panel}){
 if(typeof main!=='string'||!main||!parentSHA||await hash(main)!==parentSHA)throw Error('wrong active parent');
 if(typeof panel!=='string'||await hash(panel)!==reviewed)throw Error('unreviewed population panel');
 const changes=[],assets=[];
 let updated=main,child;
 for(const [path,ref] of chain){
  const {start,encoded}=onlySlot(updated,path);
  const oldText=await unpack(encoded),before=await hash(oldText);
  let next=panel;
  if(ref){
   if(path==='/open-world.html'&&!oldText.includes('data-world63-owner-play'))throw Error('expected player shell');
   const hits=oldText.match(ref);
   if(hits?.length!==1||hits[0].includes('-popview-'))throw Error('changed import chain '+path);
   next=oldText.replace(hits[0],hits[0]+'-popview-'+child.slice(0,12));
  }else if(before!==previous)throw Error('expected the reviewed #1032 panel');
  const blob=await pack(next);
  if(await unpack(blob)!==next)throw Error('failed gzip round trip');
  updated=updated.slice(0,start)+blob+updated.slice(start+encoded.length);
  child=await hash(next);
  assets.push({path,before,after:child});
  changes.push({path,prior:encoded,blob});
 }
 function rollback(current){
  if(current!==updated)throw Error('cannot revert a newer build');
  for(const {path,prior,blob} of changes){
   const {start,encoded}=onlySlot(current,path);
   if(encoded!==blob)throw Error('changed slot '+path);
   current=current.slice(0,start)+prior+current.slice(start+blob.length);
  }
  return current;
 }
 const restored=rollback(updated);
 if(restored!==main)throw Error('inexact restoration');
 return {main:updated,rollback,report:{parentSHA,candidateSHA:await hash(updated),rollbackSHA:await hash(restored),assets}};
}
