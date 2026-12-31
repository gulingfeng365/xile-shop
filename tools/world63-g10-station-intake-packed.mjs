// Canonical indoor police-station inquiry: exact independent source and
// packed splice. No new authority, transport, deployment or data migration.
export const legalSteps=[
  {
    "before": "function policeEmployee(s,id,now){",
    "after": "// A canonical existing public police station room is a separate indoor\n// inquiry location domain. The normal fresh presence remains only a visual\n// lead; it never proves attendance or creates a street field location.\nfunction stationDeskCity(location){\n if(!national||typeof location?.room!=='string'||![location.x,location.y].every(Number.isSafeInteger)||\n  location.x<30||location.x>810||location.y<90||location.y>525)return null;\n const m=/^district-(0|[1-5][0-9]|6[0-2]|[1-9])-1:1$/.exec(location.room);\n if(!m)return null;\n const city=Number(m[1]);return address(city,1).id+':1'===location.room?city:null;\n}\nfunction stationDeskAvailable(s,city){\n if(city==null)return false;\n const u=s.firms?.[city*12+1];\n return !!u&&u.city===city&&u.sector===1&&u.open===true&&!u.sealed&&u.owner==null&&!u.publicOffice&&!u.privateOwner;\n}\nfunction policeEmployee(s,id,now){"
  },
  {
    "before": "const d=call?.dispatch,p=s.people[d?.actor],city=reviewLocation(call,now);",
    "after": "const d=call?.dispatch,p=s.people[d?.actor],city=streetReviewLocation(call,now);"
  },
  {
    "before": "if(!f||deskCity(spot)!==reviewLocation(f.call,s.now))return false;\n const d=f.call.dispatch,target=f.call.location,city=reviewLocation(f.call,s.now);",
    "after": "if(!f||deskCity(spot)!==streetReviewLocation(f.call,s.now))return false;\n const d=f.call.dispatch,target=f.call.location,city=streetReviewLocation(f.call,s.now);"
  },
  {
    "before": "const {call}=f,d=call.dispatch,city=reviewLocation(call,s.now);",
    "after": "const {call}=f,d=call.dispatch,city=streetReviewLocation(call,s.now);"
  },
  {
    "before": "const reviewLocation=(call,now)=>Number.isSafeInteger(call?.number)&&call.number>0&&\n Number.isSafeInteger(call.at)&&call.at<=now&&helpKinds.has(call.kind)?deskCity(call.location):null;",
    "after": "const numberedCall=(call,now)=>Number.isSafeInteger(call?.number)&&call.number>0&&Number.isSafeInteger(call.at)&&call.at<=now&&helpKinds.has(call.kind);\nconst streetReviewLocation=(call,now)=>numberedCall(call,now)&&!Object.hasOwn(call,'intakeRoute')?deskCity(call.location):null;\nconst reviewLocation=(call,now)=>numberedCall(call,now)&&call.intakeRoute==='station-desk'?stationDeskCity(call.location):streetReviewLocation(call,now);"
  },
  {
    "before": "check(activeReview(s,call,city,s.now)&&call.review.actor===id,'须由本市当前接手核实人员分配');\n  check(!fieldFor",
    "after": "check(activeReview(s,call,city,s.now)&&call.review.actor===id,'须由本市当前接手核实人员分配');\n  check(streetReviewLocation(call,s.now)===city,'警局室内问询仅供初核，不能将室内坐标作为街面派警地点。');\n  check(!fieldFor"
  },
  {
    "before": "?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),...(active?{mine:true}:{})}]:[];",
    "after": "?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),\n     ...(q.intakeRoute==='station-desk'?{fieldDispatchAvailable:false}:{}),...(active?{mine:true}:{})}]:[];"
  },
  {
    "before": "const d=currentSubject?own.dispatch:null;",
    "after": "const d=currentSubject&&!Object.hasOwn(own,'intakeRoute')?own.dispatch:null;\n const intakeRoute=currentSubject&&own?.intakeRoute==='station-desk'&&incomingCity!=null?'station-desk':currentSubject&&own?.location&&incomingCity==null&&!d?'unassigned-location':null;"
  },
  {
    "before": "city:reviewLocation(field,worldMs),",
    "after": "city:streetReviewLocation(field,worldMs),"
  },
  {
    "before": "status:dispatchStatus||(finished?'review-completed':assigned?'review-assigned':'awaiting-review'),locationAttached:!!own.location,\n   ...(dispatchStatus?stages:",
    "after": "status:dispatchStatus||(finished?'review-completed':assigned?'review-assigned':'awaiting-review'),locationAttached:!!own.location,\n   ...(intakeRoute?{intakeRoute}:{}),...(dispatchStatus?stages:"
  },
  {
    "before": "const number=formal&&deskCity(location)!=null?(s.policeDeskSeq=(s.policeDeskSeq??0)+1):null;\n p.policeCall={at:s.now,kind:a.kind,status:'awaiting-review',location,subjectScope,...(number!=null?{number}:{})};\n return location?'游戏接警台已记录，待核实现场。':'游戏接警台已记录；未同步到位置，暂未派警。';",
    "after": "const stationCity=stationDeskCity(location),stationIntake=formal&&stationDeskAvailable(s,stationCity);\n const number=formal&&(deskCity(location)!=null||stationIntake)?(s.policeDeskSeq=(s.policeDeskSeq??0)+1):null;\n p.policeCall={at:s.now,kind:a.kind,status:'awaiting-review',location,subjectScope,...(number!=null?{number}:{}),...(stationIntake?{intakeRoute:'station-desk'}:{})};\n if(stationIntake)return '游戏接警台已记录警局一楼室内求助，待同城在岗警员初核；未派警。';\n if(formal&&location&&number==null)return '游戏接警台已记录位置，但暂未归属可接手辖区，未派警。';\n return location?'游戏接警台已记录，待核实现场。':'游戏接警台已记录；未同步到位置，暂未派警。';"
  }
];
export const phoneSteps=[
  {
    "before": "typeof call.locationAttached!=='boolean'||call.status==='review-assigned'&&",
    "after": "typeof call.locationAttached!=='boolean'||call.intakeRoute!==undefined&&(!['station-desk','unassigned-location'].includes(call.intakeRoute)||!call.locationAttached||call.intakeRoute==='station-desk'&&call.status.startsWith('dispatch-'))||call.status==='review-assigned'&&"
  },
  {
    "before": "q.number<1||!policeReason(q.reason)||!policeTime(q.at)||q.mine!==undefined&&q.mine!==true)))return null;",
    "after": "q.number<1||!policeReason(q.reason)||!policeTime(q.at)||q.mine!==undefined&&q.mine!==true||q.fieldDispatchAvailable!==undefined&&q.fieldDispatchAvailable!==false)))return null;"
  },
  {
    "before": "const own=call==null?null:{at:call.at,reason:call.reason,status:call.status,locationAttached:call.locationAttached};",
    "after": "const own=call==null?null:{at:call.at,reason:call.reason,status:call.status,locationAttached:call.locationAttached,...(call.intakeRoute!==undefined?{intakeRoute:call.intakeRoute}:{})};"
  },
  {
    "before": "queue:queue?.map(({number,at,reason,mine})=>({number,at,reason,...(mine===true?{mine}: {})}))??null,",
    "after": "queue:queue?.map(({number,at,reason,mine,fieldDispatchAvailable})=>({number,at,reason,...(mine===true?{mine}: {}),...(fieldDispatchAvailable===false?{fieldDispatchAvailable}: {})}))??null,"
  },
  {
    "before": "只有主动提交才会留下游戏内记录。这不接入现实电话，也不会自动派警；出警、到场和处置状态以服务端正式回执为准。",
    "after": "只有主动提交才会留下游戏内记录。这不接入现实电话，也不会自动派警；警局一楼室内求助只进入初核，出警、到场和处置状态以服务端正式回执为准。"
  },
  {
    "before": "receipt.textContent=call?call.reason+' · '+dispatchCallLabels[call.status]+' · '+(call.locationAttached?'已附游戏内位置':'未附游戏内位置'):'';",
    "after": "receipt.textContent=call?call.reason+' · '+dispatchCallLabels[call.status]+' · '+(call.locationAttached?'已附游戏内位置':'未附游戏内位置')+(call.intakeRoute==='station-desk'?' · 警局室内问询，仅初核，不派警':call.intakeRoute==='unassigned-location'?' · 暂未归属可接手辖区':''):'';"
  },
  {
    "before": "const stillMine=()=>same(viewSequence)&&data?.queue?.some(q=>q.number===entry.number&&q.mine===entry.mine);",
    "after": "const stillMine=()=>same(viewSequence)&&data?.queue?.some(q=>q.number===entry.number&&q.mine===entry.mine&&q.fieldDispatchAvailable===entry.fieldDispatchAvailable);"
  },
  {
    "before": "take.disabled=disabled;desk.append(take);\n     if(entry.mine&&!field){",
    "after": "take.disabled=disabled;desk.append(take);\n     if(entry.fieldDispatchAvailable===false)desk.append(node('p','此记录为警局室内问询，仅初核，不直接派警。'));\n     if(entry.mine&&!field&&entry.fieldDispatchAvailable!==false){"
  }
];
export const exactParent={"main":"1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d","pocket":"0ed40cfc4bc7be31a7e137c59a66a512bce2f1c36bccc826d86eb3627d10c54a","city":"3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719","shell":"8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6"};
const enc=new TextEncoder(),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
function one(s,a,b){if(s.split(a).length!==2||a===b)throw Error('station inquiry exact anchor mismatch '+a.slice(0,60));return s.replace(a,b)}
function doSteps(s,p){let x=s;for(const q of p)x=one(x,q.before,q.after);return x}
function undoSteps(s,p){let x=s;for(const q of [...p].reverse())x=one(x,q.after,q.before);return x}
export const patchStationLegal=s=>doSteps(s,legalSteps);
export const patchStationPhone=s=>doSteps(s,phoneSteps);
const reEscape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const paths={pocket:'/city2d-pocket.js',city:'/city2d.js',shell:'/open-world.html'};
const slot=(main,n)=>{const ms=[...main.matchAll(new RegExp('"'+reEscape(n)+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g'))];if(ms.length!==1)throw Error('exact packed slot '+n);return ms[0][1]};
const unzip=async b64=>new Response(new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const zip=async s=>{const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let out='';for(let i=0;i<b.length;i+=24576)out+=String.fromCharCode(...b.subarray(i,i+24576));return btoa(out)};
function cache(s,n,hash){const v=[...s.matchAll(new RegExp(reEscape(n)+'\\?v=[^"\'\\s<>]+','g'))];if(v.length!==1||v[0][0].includes('-g10stationintake-'))throw Error('exact unique cache '+n);const a=v[0][0],b=a+'-g10stationintake-'+hash.slice(0,12);return {text:one(s,a,b),a,b}}
export function originalStationLegalOwner(main){
 const start=main.indexOf('const _xilePoliceFieldResponseV1=');
 const tail=main.indexOf('return {caseDesk,recordPoliceCall,handleReview,handleField,policeFieldAttendance,policeHasFieldAssignment',start);
 const end=main.indexOf('})();',tail)+5;
 if(start<0||tail<start||end<=tail||main.indexOf('const _xilePoliceFieldResponseV1=',start+1)>=0)throw Error('exact original police owner not unique');
 return main.slice(start,end)
}
export async function composeStationIntake(main,expect=exactParent){
 if(await sha(main)!==expect.main)throw Error('parent main changed');
 const oldLegal=originalStationLegalOwner(main),newLegal=patchStationLegal(oldLegal);
 if(undoSteps(newLegal,legalSteps)!==oldLegal)throw Error('owner inverse mismatch');
 let changed=one(main,oldLegal,newLegal);
 const old={},packed={},next={},z={},hashes={};
 for(const [k,path] of Object.entries(paths)){packed[k]=slot(main,path);old[k]=await unzip(packed[k]);if(await sha(old[k])!==expect[k])throw Error('asset parent changed '+k)}
 next.pocket=patchStationPhone(old.pocket);hashes.pocket=await sha(next.pocket);if(undoSteps(next.pocket,phoneSteps)!==old.pocket)throw Error('phone inverse');
 const city=cache(old.city,'city2d-pocket.js',hashes.pocket);next.city=city.text;hashes.city=await sha(next.city);if(one(next.city,city.b,city.a)!==old.city)throw Error('city inverse');
 const shell=cache(old.shell,'city2d.js',hashes.city);next.shell=shell.text;hashes.shell=await sha(next.shell);if(one(next.shell,shell.b,shell.a)!==old.shell)throw Error('shell inverse');
 for(const k of Object.keys(paths)){z[k]=await zip(next[k]);if(await unzip(z[k])!==next[k])throw Error('gzip candidate differs');changed=one(changed,packed[k],z[k])}
 let inverse=changed;for(const k of Object.keys(paths).reverse())inverse=one(inverse,z[k],packed[k]);inverse=one(inverse,newLegal,oldLegal);if(inverse!==main)throw Error('full exact inverse failed');
 return {main:changed,sha:await sha(changed),assets:hashes,owner:await sha(newLegal),inverse:true,serverChanges:legalSteps.length,phoneChanges:phoneSteps.length,bindingsChanged:0,staticMapChanged:0};
}
export async function extractStationIntakeFixture(main,expect=exactParent){
 if(await sha(main)!==expect.main)throw Error('fixture parent changed');
 const legal=originalStationLegalOwner(main),pocket=slot(main,paths.pocket);
 if(await sha(await unzip(pocket))!==expect.pocket)throw Error('fixture phone changed');
 return {legal,pocket,legalSha:await sha(legal),pocketSha:expect.pocket};
}
