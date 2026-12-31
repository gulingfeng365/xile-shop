// Compose only the isolated, dormant lake UI status correction and its two
// existing cache references in an exact reviewed Worker. No endpoint, auth,
// state, binding, deployment, file I/O or live gameplay operations.
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const ensure=(b,m)=>{if(!b)throw Error(m)};
const count=(s,x)=>s.split(x).length-1;
const names=['city2d-isolated-lake-ui.js','city2d.js','open-world.html'];
export const reviewed=Object.freeze({oldSource:'a7b48f0dd53be6cb585e595c4ac627fc27b8afd0dd1a6b6e725c93df0bb45bdf',newSource:'88f9488f35fc9e29e462d760837344f6c977cd56f178470eeb7cb42f54a26783',oldLake:'d3d8003e3ff0b303bab5485e2563d2767788d4d3068289655b37a5159b0eca1d',oldCity:'02205cd617af83f86a05d0b9c8b8c02d604b4a7d94c449a4141e50a6203cf116'});
const before="s.reason==='ashore'?'服务器确认已经返岸。':s.running?'服务器正在推进本次水域动作。':'等待你的步行、入水或救援指令。'",after="s.reason==='ashore'?(s.zone==='dry'&&s.running===false&&s.assisting===false?'服务器确认已经返岸。':'服务器尚未确认本次返岸完成；请重新核对当前位置与动作状态。'):s.running?'服务器正在推进本次水域动作。':'等待你的步行、入水或救援指令。'";
export function patchLakeAshoreMessage(old){
 ensure(count(old,before)===1&&count(old,after)===0,'exact reviewed status anchor required');
 return old.replace(before,()=>after);
}
const cacheNormalize=s=>s.replace(/(['"]\.\/city2d-grid\.js)\?v=[^'"]+(['"])/g,'$1$2').replace(/(['"]\.\/city2d-region\.js)\?v=[^'"]+(['"])/g,'$1$2');
function locate(main,name){
 const key=JSON.stringify('/'+name)+':"';ensure(count(main,key)===1,'unique packed asset '+name+' required');
 const start=main.indexOf(key)+key.length,end=main.indexOf('"',start),encoded=main.slice(start,end);
 ensure(end>start&&/^H4sI[A-Za-z0-9+/=]+$/.test(encoded),'gzip slot changed: '+name);
 return {start,end,encoded};
}
const unpack=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
async function pack(text){
 const b=new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));
 return btoa(s);
}
function changeCache(text,re,tag,what){
 const hits=[...text.matchAll(re)];ensure(hits.length===1&&hits[0][0]&&!hits[0][0].includes('-g10-lakeashore-'),'one exact '+what+' cache reference required');
 const full=hits[0][0],tail=full.at(-1);return text.replace(full,()=>full.slice(0,-1)+tag+tail);
}
function transform(main,changes,reverse=false){
 for(const c of reverse?[...changes].reverse():changes){
  const slot=locate(main,c.name),before=reverse?c.next:c.prior,after=reverse?c.prior:c.next;
  ensure(slot.encoded===before,'packed asset no longer exact: '+c.name);
  main=main.slice(0,slot.start)+after+main.slice(slot.end);
 }
 return main;
}
export async function composeLakeAshorePacked(main,pin){
 ensure(await sha(main)===pin,'exact active main pin required');
 const prior=await Promise.all(names.map(async name=>{const encoded=locate(main,name).encoded;return {name,encoded,text:await unpack(encoded)}}));
 const [lake,city,shell]=prior;
 ensure(await sha(lake.text)===reviewed.oldLake&&await sha(city.text)===reviewed.oldCity,'exact independent active assets required');
 ensure(await sha(cacheNormalize(lake.text))===reviewed.oldSource,'active lake source differs beyond two reviewed cache labels');
 const nextLake=patchLakeAshoreMessage(lake.text);
 ensure(await sha(cacheNormalize(nextLake))===reviewed.newSource,'revised active source differs from reviewed candidate');
 const tag='-g10-lakeashore-'+(await sha(nextLake)).slice(0,12);
 const nextCity=changeCache(city.text,/import\('\.\/city2d-isolated-lake-ui\.js\?v=[^']+'/g,tag,'dynamic lake');
 const nextShell=changeCache(shell.text,/src="\/world63-assets\/city2d\.js\?v=[^"]+"/g,tag,'shell city');
 const nextText=[nextLake,nextCity,nextShell];
 const changes=await Promise.all(prior.map(async (x,i)=>({name:x.name,prior:x.encoded,next:await pack(nextText[i]),priorSha:await sha(x.text),candidateSha:await sha(nextText[i])})));
 const candidate=transform(main,changes);
 ensure(transform(candidate,changes,true)===main,'byte-exact inverse failed');
 return {main:candidate,priorSha:pin,candidateSha:await sha(candidate),anchors:3,tag,changes,restoredExact:true,bindingChanges:0};
}
export async function restoreLakeAshorePacked(main,proof){
 ensure(await sha(main)===proof.candidateSha,'exact candidate hash required');
 const prior=transform(main,proof.changes,true);
 ensure(await sha(prior)===proof.priorSha,'exact original hash required');return prior;
}
