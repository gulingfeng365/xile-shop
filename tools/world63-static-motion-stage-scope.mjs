// Caller is the sole release integrator. No network or mutation; return value
// contains the original protected scope, so keep it in the same trusted
// Cloudflare staging execution, never return it in a tool result or log.
const sN=x=>Number.isSafeInteger(x)&&x>=0,sH=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),sI=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const sStable=x=>Array.isArray(x)?x.map(sStable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sStable(x[k])])):x;
const sHash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(sStable(x))))),v=>v.toString(16).padStart(2,'0')).join('');
const sFronts="(SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0)";
export const staticStageGeometrySQL="SELECT w.version,json_extract(w.body,'$.now') processedMs,e.request_id epochId,e.world_ms epochAt,json_extract(w.body,'$.works') works,json_extract(w.body,'$.development') development,"+sFronts+" fronts FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
function sScope(raw){const x=JSON.parse(raw),keys=['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'];if(!x||Object.keys(x).length!==keys.length||!keys.every(k=>Object.hasOwn(x,k))||![x.approvalId,x.uid,x.cid,x.epochId].every(sI)||!sN(x.generation)||x.generation<1||!sN(x.epochAt)||!Array.isArray(x.anchorPosition)||x.anchorPosition.length!==2||!x.anchorPosition.every(Number.isSafeInteger)||!sH(x.topologyHash)||!sN(x.targetOrdinal)||x.targetOrdinal<1||x.targetOrdinal>25000000)throw Error('invalid-original-scope');return x}
export async function deriveStaticMotionTargetBindings(originalBindings,geo,expectedWorldVersion){
 if(!Array.isArray(originalBindings)||originalBindings.length!==64||new Set(originalBindings.map(x=>x.name)).size!==64||!geo||!sN(expectedWorldVersion)||geo.version!==expectedWorldVersion||!sN(geo.processedMs)||!sN(geo.epochAt)||!sI(geo.epochId))throw Error('stage frame or bindings unverified');
 const scopeBindings=originalBindings.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'&&x.type==='plain_text'),active=originalBindings.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_ACTIVE'&&x.type==='plain_text');
 if(scopeBindings.length!==1||typeof scopeBindings[0].text!=='string'||active.length!==1||active[0].text!=='owner-approved-formal-encounter-v1'||originalBindings.some(x=>x.name==='WORLD63_STATIC_MOTION_ACTIVE'))throw Error('original owner gate unverified');
 const scope=sScope(scopeBindings[0].text);if(scope.epochId!==geo.epochId||scope.epochAt!==geo.epochAt)throw Error('scope epoch drift');
 const works=geo.works?JSON.parse(geo.works):{},development=geo.development?JSON.parse(geo.development):{},fronts=JSON.parse(geo.fronts);
 if(!works||typeof works!=='object'||!development||typeof development!=='object'||Array.isArray(development)||!Array.isArray(fronts)||fronts.length>1200||fronts.some(x=>!x||typeof x!=='object'||Array.isArray(x)||!sN(x.firm))||new Set(fronts.map(x=>x.firm)).size!==fronts.length)throw Error('dynamic geometry unverified');
 const tail=[geo.epochId,geo.epochAt,works,development,[...fronts].sort((a,b)=>a.firm-b.firm)];
 if(JSON.stringify(tail).length>800000)throw Error('geometry bound');
 const staticRevision='39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c',legacy=await sHash(['formal-motion-topology-v1',...tail]),nextHash=await sHash(['formal-motion-topology-v2',staticRevision,...tail]);if(scope.topologyHash!==legacy||legacy===nextHash)throw Error('legacy scope not exact');
 // Exact raw text change only for one property with the old hex value.
 const pat=new RegExp('("topologyHash"\\s*:\\s*")'+legacy+'(")','g'),raw=scopeBindings[0].text,matches=[...raw.matchAll(pat)];
 if(matches.length!==1)throw Error('scope hash slot not unique');
 const nextRaw=raw.replace(pat,(_,a,b)=>a+nextHash+b),next=sScope(nextRaw);
 if(Object.keys(scope).some(k=>k!=='topologyHash'&&JSON.stringify(scope[k])!==JSON.stringify(next[k]))||next.topologyHash!==nextHash)throw Error('scope widening');
 const bindings=originalBindings.map(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'?{...x,text:nextRaw}:x);
 bindings.push({name:'WORLD63_STATIC_MOTION_ACTIVE',type:'plain_text',text:'owner-approved-static-motion-v2'});
 const inverse=bindings.filter(x=>x.name!=='WORLD63_STATIC_MOTION_ACTIVE').map(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'?{...x,text:raw}:x);
 if(JSON.stringify(inverse)!==JSON.stringify(originalBindings))throw Error('binding inverse failed');
 return {bindings,oldScopePreservedForRollback:raw,legacyHash:legacy,newTopologyHash:nextHash,staticRevision,scopeOnlyHashChanged:true,oneFlagAdded:true,verifiedWorldVersion:geo.version};
}

// Immediate deployment-failure rollback: target staged scope already v2.
// Preserve every original scope field and existing flag, replace only hash
// with the OLD static closure v2 digest, not the legacy v1 digest.
export async function deriveStaticMotionRollbackBindings(targetBindings,geo,expectedWorldVersion){
 if(!Array.isArray(targetBindings)||targetBindings.length!==65||new Set(targetBindings.map(x=>x.name)).size!==65||!geo||geo.version!==expectedWorldVersion||!sN(geo.epochAt)||!sI(geo.epochId))throw Error('rollback frame or bindings unverified');
 const scoped=targetBindings.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'&&x.type==='plain_text'),flag=targetBindings.filter(x=>x.name==='WORLD63_STATIC_MOTION_ACTIVE'&&x.type==='plain_text'),active=targetBindings.filter(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_ACTIVE'&&x.type==='plain_text');
 if(scoped.length!==1||typeof scoped[0].text!=='string'||flag.length!==1||flag[0].text!=='owner-approved-static-motion-v2'||active.length!==1||active[0].text!=='owner-approved-formal-encounter-v1')throw Error('rollback gate unverified');
 const scope=sScope(scoped[0].text);if(scope.epochId!==geo.epochId||scope.epochAt!==geo.epochAt)throw Error('rollback epoch drift');
 const works=geo.works?JSON.parse(geo.works):{},development=geo.development?JSON.parse(geo.development):{},fronts=JSON.parse(geo.fronts);
 if(!works||typeof works!=='object'||!development||typeof development!=='object'||Array.isArray(development)||!Array.isArray(fronts)||fronts.length>1200||fronts.some(x=>!x||typeof x!=='object'||Array.isArray(x)||!sN(x.firm))||new Set(fronts.map(x=>x.firm)).size!==fronts.length)throw Error('geometry unverified');
 const tail=[geo.epochId,geo.epochAt,works,development,[...fronts].sort((a,b)=>a.firm-b.firm)];if(JSON.stringify(tail).length>800000)throw Error('geometry bound');
 const newStatic='39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c',oldStatic='a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a',priorHash=await sHash(['formal-motion-topology-v2',newStatic,...tail]),rollbackHash=await sHash(['formal-motion-topology-v2',oldStatic,...tail]),legacy=await sHash(['formal-motion-topology-v1',...tail]);if(scope.topologyHash!==priorHash||rollbackHash===legacy||rollbackHash===priorHash)throw Error('rollback scope mismatch');
 const raw=scoped[0].text,pat=new RegExp('("topologyHash"\\s*:\\s*")'+priorHash+'(")','g');if([...raw.matchAll(pat)].length!==1)throw Error('rollback unique hash');
 const nextRaw=raw.replace(pat,(_,a,b)=>a+rollbackHash+b),next=sScope(nextRaw);if(Object.keys(scope).some(k=>k!=='topologyHash'&&JSON.stringify(scope[k])!==JSON.stringify(next[k]))||next.topologyHash!==rollbackHash)throw Error('rollback scope widening');
 const bindings=targetBindings.map(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'?{...x,text:nextRaw}:x);
 if(JSON.stringify(bindings.map(x=>x.name==='WORLD63_FORMAL_ENCOUNTER_SCOPE'?{...x,text:raw}:x))!==JSON.stringify(targetBindings))throw Error('rollback binding inverse');
 return {bindings,priorHash,rollbackHash,legacy,staticRevision:oldStatic,scopeOnlyHashChanged:true,flagRetained:true,verifiedWorldVersion:geo.version};
}
