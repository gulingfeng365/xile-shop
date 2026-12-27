// Offline composer for the Group 10 traffic-ticket status candidate.
// Start with the currently active, independently verified owner Worker module
// and its SHA-256. Neither this module nor its rollback deploys or writes data.
const previousSHA='bbc338f9ee54ac5ee4b58933a199e40cdb203675916fbc9a136aec4fe98a93db';
const candidateSHA='d66cff24fd29944e640f713c68b6dc44103be32d86c71799aeab5e4de014f668';
const paths=Object.freeze(['/city2d-traffic-desk.js','/city2d-society.js','/city2d.js','/open-world.html']);
const dependencyNames=Object.freeze(['./city2d-junction.js','./city2d-fleet.js','./city2d-road-camera.js']);
const suffix='-g10ticket-';
const encoder=new TextEncoder();
const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const escape=s=>s.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&');

async function hash(s){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
}
async function unpack(s){
 const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 return decoder.decode(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
async function pack(s){
 const bytes=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(raw);
}
function onlySlot(source,path){
 const matches=[...source.matchAll(new RegExp(escape(JSON.stringify(path))+'\\s*:\\s*"([A-Za-z0-9+/=]+)"','g'))];
 if(matches.length!==1)throw Error('missing or duplicate encoded asset '+path);
 const m=matches[0],encoded=m[1],start=m.index+m[0].length-encoded.length-1;
 return {start,encoded};
}
const splice=(source,start,len,content)=>source.slice(0,start)+content+source.slice(start+len);
function onlyReference(source,prefix,name){
 const matches=[...source.matchAll(new RegExp('('+prefix+")(['\"])("+escape(name)+')(\\?v=[A-Za-z0-9._-]+)?\\2','g'))];
 if(matches.length!==1)throw Error('missing or duplicate loader reference '+name);
 const m=matches[0],tag=m[4]??'',start=m.index+m[1].length+1+m[3].length;
 return {tag,start};
}
const importPrefix='\\bfrom\\s+';
function retag(source,prefix,name,targetSHA){
 const {tag,start}=onlyReference(source,prefix,name);
 if(tag.includes(suffix))throw Error('already tagged '+name);
 return splice(source,start,tag.length,(tag||'?v=release')+suffix+targetSHA.slice(0,12));
}
async function ticketContent(old,candidate){
 const imports=dependencyNames.map(name=>({name,...onlyReference(old,importPrefix,name)}));
 let normalized=old;
 for(const {start,tag} of imports.slice().sort((a,b)=>b.start-a.start))normalized=splice(normalized,start,tag.length,'');
 if(await hash(normalized)!==previousSHA)throw Error('unexpected traffic-desk source');
 const destinations=imports.map(({name,tag})=>{
  const ref=onlyReference(candidate,importPrefix,name);
  if(ref.tag)throw Error('unexpected candidate dependency tag '+name);
  return {start:ref.start,tag};
 });
 let result=candidate;
 for(const {start,tag} of destinations.sort((a,b)=>b.start-a.start))result=splice(result,start,0,tag);
 return result;
}
export async function composeG10TrafficTicketStatus(main,{parentSHA,desk}={}){
 if(typeof main!=='string'||await hash(main)!==parentSHA)throw Error('wrong verified parent digest');
 if(typeof desk!=='string'||await hash(desk)!==candidateSHA)throw Error('unreviewed ticket candidate');
 let next=main,ticketSHA,societySHA,citySHA;
 const assets=[],undo=[];
 for(let i=0;i<paths.length;i++){
  const path=paths[i],{start,encoded}=onlySlot(next,path),before=await unpack(encoded);
  let after;
  if(i===0)after=await ticketContent(before,desk);
  else if(i===1)after=retag(before,importPrefix,'.'+paths[0],ticketSHA);
  else if(i===2)after=retag(retag(before,importPrefix,'.'+paths[0],ticketSHA),importPrefix,'.'+paths[1],societySHA);
  else{
   if(!/<body\b[^>]*\bdata-world63-owner-play(?:[\s=>])/.test(before))throw Error('wrong player shell');
   after=retag(before,'\\bsrc\\s*=\\s*','/world63-assets'+paths[2],citySHA);
  }
  const digest=await hash(after),blob=await pack(after);
  if(await unpack(blob)!==after)throw Error('gzip round trip failed '+path);
  if(i===0)ticketSHA=digest;
  else if(i===1)societySHA=digest;
  else if(i===2)citySHA=digest;
  next=splice(next,start,encoded.length,blob);
  undo.push({path,encoded,blob});
  assets.push({path,before:await hash(before),after:digest});
 }
 function rollback(current){
  if(current!==next)throw Error('refuse to rollback a changed build');
  for(const {path,encoded,blob} of undo){
   const slot=onlySlot(current,path);
   if(slot.encoded!==blob)throw Error('changed asset '+path);
   current=splice(current,slot.start,blob.length,encoded);
  }
  return current;
 }
 if(rollback(next)!==main)throw Error('inexact rollback');
 return {main:next,rollback,report:{parentSHA,candidateSHA:await hash(next),rollbackSHA:parentSHA,assets}};
}
