// Exact private own prior dispatch milestones patch. No upload or deployment.
export const legalSteps=[
  {
    "before": "function dispatchHistory(call,now){",
    "after": "// Project only actually stored, terminal historical milestones from the\n// authenticated caller's same case. These are not fresh positions or grants.\nfunction previousDispatches(call,now){\n if(!Array.isArray(call?.dispatchHistory)||call.location?.room!=='street'||Object.hasOwn(call,'intakeRoute')||\n  !Number.isSafeInteger(call.at))return [];\n const valid=t=>Number.isSafeInteger(t)&&t>=call.at&&t<=now;\n return call.dispatchHistory.slice(-5).flatMap(d=>{\n  const scope=d?.actorScope;\n  if(!d||typeof d.actor!=='string'||!d.actor||!Array.isArray(scope)||scope.length!==2||\n   !Number.isSafeInteger(scope[0])||scope[0]<1||(scope[1]!==null&&(typeof scope[1]!=='string'||!scope[1]))||\n   !valid(d.dispatchAt)||!Number.isSafeInteger(d.until)||d.until-d.dispatchAt!==dispatchLease)return [];\n  let last=d.dispatchAt;\n  if(d.departedAt!=null){if(!valid(d.departedAt)||d.departedAt<last)return [];last=d.departedAt}\n  if(d.arrivedAt!=null){if(d.departedAt==null||!valid(d.arrivedAt)||d.arrivedAt<last)return [];last=d.arrivedAt}\n  if(d.resolvedAt!=null&&(d.interruptedAt!=null||d.arrivedAt==null)||d.resolvedAt==null&&d.interruptedAt==null)return [];\n  const terminal=d.resolvedAt??d.interruptedAt;\n  if(!valid(terminal)||terminal<last||terminal>d.until||d.resolvedAt!=null&&terminal===d.until)return [];\n  return [{status:d.resolvedAt!=null?'dispatch-completed':'dispatch-interrupted',dispatchAt:d.dispatchAt,\n   ...(d.departedAt!=null?{departedAt:d.departedAt}:{}),...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),\n   ...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{interruptedAt:d.interruptedAt})}];\n });\n}\nfunction dispatchHistory(call,now){"
  },
  {
    "before": " const field=activeField?.call,fd=field?.dispatch;",
    "after": " const previous=currentSubject&&Number.isSafeInteger(own.number)&&own.number>0?previousDispatches(own,worldMs):[];\n const field=activeField?.call,fd=field?.dispatch;"
  },
  {
    "before": "...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),",
    "after": "...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),\n   ...(previous.length?{previousDispatches:previous}:{}),"
  }
];
export const phoneSteps=[
  {
    "before": "function normalizeFieldAssignment(field){",
    "after": "// Never project prior officer/position/route fields. Validate old terminal\n// milestones against the same call before making them visible to its caller.\nfunction normalizePreviousDispatches(items,call){\n if(!Array.isArray(items)||items.length>5||!call?.locationAttached)return [];\n return items.flatMap(d=>{\n  if(!d||!['dispatch-interrupted','dispatch-completed'].includes(d.status))return [];\n  const q={status:d.status,dispatchAt:d.dispatchAt,...(d.departedAt!=null?{departedAt:d.departedAt}:{}),\n   ...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),...(d.interruptedAt!=null?{interruptedAt:d.interruptedAt}:{}),\n   ...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{})};\n  return dispatchTimeline({at:call.at,locationAttached:true,...q})?[q]:[];\n });\n}\nfunction normalizeFieldAssignment(field){"
  },
  {
    "before": " return {paused:data.paused,call:own,queue:",
    "after": " const previous=own?normalizePreviousDispatches(call.previousDispatches,own):[];\n if(previous.length)own.previousDispatches=previous;\n return {paused:data.paused,call:own,queue:"
  },
  {
    "before": " const receipt=node('p','',{id:'world63PoliceReceipt'});",
    "after": " const receipt=node('p','',{id:'world63PoliceReceipt'});\n const past=node('section','',{id:'world63PolicePreviousDispatches',hidden:''});past.hidden=true;"
  },
  {
    "before": " panel.append(telecom,title,about,status,receipt,choices,desk,refresh);",
    "after": " panel.append(telecom,title,about,status,receipt,past,choices,desk,refresh);"
  },
  {
    "before": " const clear=()=>{data=null;receipt.textContent='';receipt.hidden=true};",
    "after": " const clear=()=>{data=null;receipt.textContent='';receipt.hidden=true;past.replaceChildren();past.hidden=true};"
  },
  {
    "before": "  desk.replaceChildren();",
    "after": "  const history=same()?(call?.previousDispatches??[]):[];\n  past.replaceChildren();past.hidden=!history.length;\n  if(history.length){\n   past.append(node('h3','同一来电此前出警记录'));\n   for(const [i,d] of history.entries()){\n    const stages=['此前第'+(i+1)+'次','已派警'];\n    if(d.departedAt!=null)stages.push('已确认出发');\n    if(d.arrivedAt!=null)stages.push('已确认到场');\n    stages.push(dispatchCallLabels[d.status]);\n    past.append(node('p',stages.join(' · ')));\n   }\n  }\n  desk.replaceChildren();"
  }
];
export const exactParent={"main":"1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d","pocket":"0ed40cfc4bc7be31a7e137c59a66a512bce2f1c36bccc826d86eb3627d10c54a","city":"3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719","shell":"8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6"};
const enc=new TextEncoder(),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
function one(s,a,b){if(s.split(a).length!==2||a===b)throw Error('dispatch history exact anchor mismatch '+a.slice(0,60));return s.replace(a,b)}
function doSteps(s,p){let x=s;for(const q of p)x=one(x,q.before,q.after);return x}
function undoSteps(s,p){let x=s;for(const q of [...p].reverse())x=one(x,q.after,q.before);return x}
export const patchDispatchHistoryLegal=s=>doSteps(s,legalSteps);
export const patchDispatchHistoryPhone=s=>doSteps(s,phoneSteps);
const reEscape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const paths={pocket:'/city2d-pocket.js',city:'/city2d.js',shell:'/open-world.html'};
const slot=(main,n)=>{const ms=[...main.matchAll(new RegExp('"'+reEscape(n)+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g'))];if(ms.length!==1)throw Error('exact packed slot '+n);return ms[0][1]};
const unzip=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const zip=async s=>{const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let out='';for(let i=0;i<b.length;i+=24576)out+=String.fromCharCode(...b.subarray(i,i+24576));return btoa(out)};
function cache(s,n,hash){const v=[...s.matchAll(new RegExp(reEscape(n)+'\\?v=[^"\'\\s<>]+','g'))];if(v.length!==1||v[0][0].includes('-g10dispatchhistory-'))throw Error('exact unique cache '+n);const a=v[0][0],b=a+'-g10dispatchhistory-'+hash.slice(0,12);return {text:one(s,a,b),a,b}}
export function originalDispatchHistoryLegalOwner(main){
 const start=main.indexOf('const _xilePoliceFieldResponseV1=');
 const tail=main.indexOf('return {caseDesk,recordPoliceCall,handleReview,handleField,policeFieldAttendance,policeHasFieldAssignment',start);
 const end=main.indexOf('})();',tail)+5;
 if(start<0||tail<start||end<=tail||main.indexOf('const _xilePoliceFieldResponseV1=',start+1)>=0)throw Error('exact original police owner not unique');
 return main.slice(start,end)
}
export async function composeDispatchHistory(main,expect=exactParent){
 if(await sha(main)!==expect.main)throw Error('parent main changed');
 const oldLegal=originalDispatchHistoryLegalOwner(main),newLegal=patchDispatchHistoryLegal(oldLegal);
 if(undoSteps(newLegal,legalSteps)!==oldLegal)throw Error('owner inverse mismatch');
 let changed=one(main,oldLegal,newLegal);
 const old={},packed={},next={},z={},hashes={};
 for(const [k,path] of Object.entries(paths)){packed[k]=slot(main,path);old[k]=await unzip(packed[k]);if(await sha(old[k])!==expect[k])throw Error('asset parent changed '+k)}
 next.pocket=patchDispatchHistoryPhone(old.pocket);hashes.pocket=await sha(next.pocket);if(undoSteps(next.pocket,phoneSteps)!==old.pocket)throw Error('phone inverse');
 const city=cache(old.city,'city2d-pocket.js',hashes.pocket);next.city=city.text;hashes.city=await sha(next.city);if(one(next.city,city.b,city.a)!==old.city)throw Error('city inverse');
 const shell=cache(old.shell,'city2d.js',hashes.city);next.shell=shell.text;hashes.shell=await sha(next.shell);if(one(next.shell,shell.b,shell.a)!==old.shell)throw Error('shell inverse');
 for(const k of Object.keys(paths)){z[k]=await zip(next[k]);if(await unzip(z[k])!==next[k])throw Error('gzip candidate differs');changed=one(changed,packed[k],z[k])}
 let inverse=changed;for(const k of Object.keys(paths).reverse())inverse=one(inverse,z[k],packed[k]);inverse=one(inverse,newLegal,oldLegal);if(inverse!==main)throw Error('full exact inverse failed');
 return {main:changed,sha:await sha(changed),assets:hashes,owner:await sha(newLegal),inverse:true,serverChanges:legalSteps.length,phoneChanges:phoneSteps.length,bindingsChanged:0,staticMapChanged:0};
}
export async function extractDispatchHistoryFixture(main,expect=exactParent){
 if(await sha(main)!==expect.main)throw Error('fixture parent changed');
 const legal=originalDispatchHistoryLegalOwner(main),pocket=slot(main,paths.pocket);
 if(await sha(await unzip(pocket))!==expect.pocket)throw Error('fixture phone changed');
 return {legal,pocket,legalSha:await sha(legal),pocketSha:expect.pocket};
}
