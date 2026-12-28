// Exact independent police review lease visibility patch. No upload, no deployment.
export const legalSteps=[
  {
    "before": "const assigned=!finished&&activeReview(s,own,incomingCity,worldMs)&&\n  reviewOfficer(s,own.review.actor,worldMs,(await presence(own.review.actor))??null)===incomingCity;",
    "after": "// A valid exclusive claim persists even if the officer's current desk\n // presence is temporarily unavailable. Do not misreport this as unclaimed.\n // Only the caller's own receipt gets this coarse confirmation flag.\n const assigned=!finished&&activeReview(s,own,incomingCity,worldMs);\n const deskConfirmed=assigned&&\n  reviewOfficer(s,own.review.actor,worldMs,(await presence(own.review.actor))??null)===incomingCity;"
  },
  {
    "before": "assigned?{assignedAt:own.review.at}:{})}}",
    "after": "assigned?{assignedAt:own.review.at,...(deskConfirmed?{}:{reviewDeskConfirmed:false})}:{})}}"
  }
];
export const phoneSteps=[
  {
    "before": " const queue=data.reviewQueue;",
    "after": " if(call?.reviewDeskConfirmed!==undefined&&(call.reviewDeskConfirmed!==false||call.status!=='review-assigned'))return null;\n const queue=data.reviewQueue;"
  },
  {
    "before": " if(own)for(const key of ['assignedAt'",
    "after": " if(own&&call.reviewDeskConfirmed===false)own.reviewDeskConfirmed=false;\n if(own)for(const key of ['assignedAt'"
  },
  {
    "before": "  desk.hidden=(!data?.queue&&!field)||!same();",
    "after": "  if(call?.reviewDeskConfirmed===false)receipt.textContent+=' · 已有人接手，值班台暂未确认可继续核实';\n  desk.hidden=(!data?.queue&&!field)||!same();"
  }
];
export const exactParent={"main":"1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d","pocket":"0ed40cfc4bc7be31a7e137c59a66a512bce2f1c36bccc826d86eb3627d10c54a","city":"3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719","shell":"8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6"};
const enc=new TextEncoder(),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
function one(s,a,b){if(s.split(a).length!==2||a===b)throw Error('held review exact anchor mismatch '+a.slice(0,60));return s.replace(a,b)}
function doSteps(s,p){let x=s;for(const q of p)x=one(x,q.before,q.after);return x}
function undoSteps(s,p){let x=s;for(const q of [...p].reverse())x=one(x,q.after,q.before);return x}
export const patchHeldReviewLegal=s=>doSteps(s,legalSteps);
export const patchHeldReviewPhone=s=>doSteps(s,phoneSteps);
const reEscape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const paths={pocket:'/city2d-pocket.js',city:'/city2d.js',shell:'/open-world.html'};
const slot=(main,n)=>{const ms=[...main.matchAll(new RegExp('"'+reEscape(n)+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g'))];if(ms.length!==1)throw Error('exact packed slot '+n);return ms[0][1]};
const unzip=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const zip=async s=>{const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let out='';for(let i=0;i<b.length;i+=24576)out+=String.fromCharCode(...b.subarray(i,i+24576));return btoa(out)};
function cache(s,n,hash){const v=[...s.matchAll(new RegExp(reEscape(n)+'\\?v=[^"\'\\s<>]+','g'))];if(v.length!==1||v[0][0].includes('-g10reviewheld-'))throw Error('exact unique cache '+n);const a=v[0][0],b=a+'-g10reviewheld-'+hash.slice(0,12);return {text:one(s,a,b),a,b}}
export function originalHeldReviewLegalOwner(main){
 const start=main.indexOf('const _xilePoliceFieldResponseV1=');
 const tail=main.indexOf('return {caseDesk,recordPoliceCall,handleReview,handleField,policeFieldAttendance,policeHasFieldAssignment',start);
 const end=main.indexOf('})();',tail)+5;
 if(start<0||tail<start||end<=tail||main.indexOf('const _xilePoliceFieldResponseV1=',start+1)>=0)throw Error('exact original police owner not unique');
 return main.slice(start,end)
}
export async function composeHeldReview(main,expect=exactParent){
 if(await sha(main)!==expect.main)throw Error('parent main changed');
 const oldLegal=originalHeldReviewLegalOwner(main),newLegal=patchHeldReviewLegal(oldLegal);
 if(undoSteps(newLegal,legalSteps)!==oldLegal)throw Error('owner inverse mismatch');
 let changed=one(main,oldLegal,newLegal);
 const old={},packed={},next={},z={},hashes={};
 for(const [k,path] of Object.entries(paths)){packed[k]=slot(main,path);old[k]=await unzip(packed[k]);if(await sha(old[k])!==expect[k])throw Error('asset parent changed '+k)}
 next.pocket=patchHeldReviewPhone(old.pocket);hashes.pocket=await sha(next.pocket);if(undoSteps(next.pocket,phoneSteps)!==old.pocket)throw Error('phone inverse');
 const city=cache(old.city,'city2d-pocket.js',hashes.pocket);next.city=city.text;hashes.city=await sha(next.city);if(one(next.city,city.b,city.a)!==old.city)throw Error('city inverse');
 const shell=cache(old.shell,'city2d.js',hashes.city);next.shell=shell.text;hashes.shell=await sha(next.shell);if(one(next.shell,shell.b,shell.a)!==old.shell)throw Error('shell inverse');
 for(const k of Object.keys(paths)){z[k]=await zip(next[k]);if(await unzip(z[k])!==next[k])throw Error('gzip candidate differs');changed=one(changed,packed[k],z[k])}
 let inverse=changed;for(const k of Object.keys(paths).reverse())inverse=one(inverse,z[k],packed[k]);inverse=one(inverse,newLegal,oldLegal);if(inverse!==main)throw Error('full exact inverse failed');
 return {main:changed,sha:await sha(changed),assets:hashes,owner:await sha(newLegal),inverse:true,serverChanges:legalSteps.length,phoneChanges:phoneSteps.length,bindingsChanged:0,staticMapChanged:0};
}
export async function extractHeldReviewFixture(main,expect=exactParent){
 if(await sha(main)!==expect.main)throw Error('fixture parent changed');
 const legal=originalHeldReviewLegalOwner(main),pocket=slot(main,paths.pocket);
 if(await sha(await unzip(pocket))!==expect.pocket)throw Error('fixture phone changed');
 return {legal,pocket,legalSha:await sha(legal),pocketSha:expect.pocket};
}
