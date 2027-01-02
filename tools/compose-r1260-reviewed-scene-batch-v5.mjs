// Current R1260 exact source-only incremental V5. The transit owner chain
// lives on the map integration branch; supply its independently reviewed
// complete packed candidate (not an alternate runtime). Building pairs also
// come from the exact reviewed separate map source. No signature/deploy.
import{createHash}from'node:crypto';import{gunzipSync,gzipSync}from'node:zlib';
import{prepareR1260V4SafeReviewed}from'./compose-r1260-safe-reviewed-batch-v4.mjs';
import{plans as ambientPlans,composeR1260NativeAmbientContinuity}from'./compose-r1260-native-ambient-continuity.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)},enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const entry='world63-map296-entry.mjs';
export const actualSourcePins=Object.freeze({transitPacked:'7733a6e1db662f14540e09f32528425764e758a8d6ba08aee0ea0020fff60082',buildingEvidence:'ee48e5794c912b340faa6d8abf2dde01280bb1edaa4e07d95042056c2f681615',metroExteriorHead:'d4cb8c18b9f50d0dbdfc58983100f16e84cd85f6',linkHead:'afb235d5432004764d1e6134b555357422937e2c',buildingHead:'9afb2a1e0daf51c201aaca9368e672ebef6810d1',ambientHead:'c3d4582caf69d201507348bcffbbfb518df6a62b'});
const names={city:'city2d.js',society:'city2d-society.js',enterprise:'city2d-enterprise.js',game:'city2d-rebuild-game.js',session:'city2d-rebuild-session.js',metroHelper:'city2d-rebuild-metro-session.js',access:'city2d-rebuild-access.js',floor:'city2d-rebuild-floor.js',threshold:'city2d-sealed-shop-threshold.js',visitors:'city2d-retail-model-visitors.js',interior3d:'city2d-rebuild-interior3d.js',activity:'city2d-rebuild-activity.js',ambient:'city2d-ambient-motion.js'};
const reverseNames=new Map(Object.entries(names).map(([k,v])=>[v,k]));
function slot(s,k){const p=JSON.stringify('/'+names[k])+':"',at=s.indexOf(p);ck(at>=0&&s.lastIndexOf(p)===at,'original '+k);const start=at+p.length,end=s.indexOf('"',start),encoded=s.slice(start,end);return{start,end,encoded,raw:gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')}}
function unique(s,b,a,k){ck(b&&s.indexOf(b)>=0&&s.indexOf(b)===s.lastIndexOf(b),'exact span '+k);return s.replace(b,()=>a)}
function apply(s,edits,k){let t=s;for(const e of edits)t=unique(t,e.before,e.after,k);let inv=t;for(const e of [...edits].reverse())inv=unique(inv,e.after,e.before,k+' inverse');ck(inv===s,'exact inverse '+k);return t}
function pin(s,child,tag,count){const prefix=`'./${names[child]}?v=`,edges=[];let at=-1;while((at=s.indexOf(prefix,at+1))!==-1){const end=s.indexOf("'",at+prefix.length);ck(end>at,'cache');const b=s.slice(at,end+1);ck(/^'\.\/[A-Za-z0-9.-]+\.js\?v=[A-Za-z0-9.-]+(?:&retry=1)?'$/.test(b)&&!b.includes(tag),'cache '+child);edges.push(b)}ck(edges.length===count,'count '+child);let out=s;for(const b of new Set(edges)){const a=b.includes('&retry=1')?b.replace('&retry=1','-'+tag+'&retry=1'):b.slice(0,-1)+'-'+tag+"'";out=out.split(b).join(a)}return out}
function packed(base,leaves){const rows=[];for(const [k,v]of Object.entries(leaves)){const o=slot(base,k);if(o.raw===v)continue;const after=gzipSync(Buffer.from(v),{level:9,mtime:0}).toString('base64');ck(gunzipSync(Buffer.from(after,'base64')).toString('utf8')===v,'gzip '+k);rows.push({...o,k,after,oldRaw:sha(o.raw),newRaw:sha(v)})}rows.sort((a,b)=>b.start-a.start);let out=base;for(const r of rows)out=out.slice(0,r.start)+r.after+out.slice(r.end);let inv=out;for(const r of [...rows].reverse())inv=inv.slice(0,r.start)+r.encoded+inv.slice(r.start+r.after.length);ck(inv===base,'entry inverse');return {out,rows:rows.map(({k,oldRaw,newRaw})=>({name:names[k],oldRaw,newRaw}))}}
export function prepareR1260V5SceneSource({rosterBytes,sources,transitPacked,buildingEvidenceBytes}){
 ck(typeof transitPacked==='string'&&sha(transitPacked)===actualSourcePins.transitPacked,'exact independently reviewed original transit chain');ck(buildingEvidenceBytes instanceof Uint8Array&&sha(buildingEvidenceBytes)===actualSourcePins.buildingEvidence,'exact independently reviewed original building pairs');
 const build=JSON.parse(buildingEvidenceBytes);ck(build.anchorPairs?.length===16&&build.sharedRestoreSeam?.length===2&&build.standaloneAnchorPairs?.length===18,'original shared restore seam');
 const originalEntry=sources[entry],travel=Object.fromEntries(['session','metroHelper'].map(k=>[k,slot(transitPacked,k).raw]));
 // Shared optional restore seam is already in the actual metro parent. Do
 // not duplicate it; independently reviewed building-only pairs are exact.
 for(const q of build.sharedRestoreSeam)ck(travel.session.includes(q.after)||travel.session.includes(q.after.trim()),'missing shared actual restore seam');
 const buildingTransit=apply(travel.session,build.anchorPairs,'building on exact transit owner'),ambient=composeR1260NativeAmbientContinuity('ambient',slot(originalEntry,'ambient').raw);
 const v4=prepareR1260V4SafeReviewed({rosterBytes,sources}),roster=JSON.parse(rosterBytes);
 const definitions=[{id:'displayTransitBuilding',base:'displayAndMetro',travel:true,ambient:false,extra:[2643,2646,2649]},{id:'vehicleAmbient',base:'vehicleRecovery',travel:false,ambient:true,extra:[2653]},{id:'combinedSafeV5',base:'combinedSafe',travel:true,ambient:true,extra:[2643,2646,2649,2653]}];
 const candidates=[];for(const d of definitions){const v=v4.candidates.find(x=>x.id===d.base),base=v.changes[entry],leaves=Object.fromEntries(Object.keys(names).map(k=>[k,slot(base,k).raw]));
  const oldTag='-'+v.evidence.semanticCacheComponent;let count=0;for(const k of Object.keys(leaves)){const n=leaves[k].split(oldTag).length-1;if(n){leaves[k]=leaves[k].split(oldTag).join('');count+=n}}
  ck(count===v.evidence.edges.reduce((n,q)=>n+q.count,0),'remove only previous common cache component');
  if(d.travel){leaves.session=buildingTransit;leaves.metroHelper=travel.metroHelper;}
  if(d.ambient){leaves.ambient=ambient;leaves.city=apply(leaves.city,ambientPlans.city.edits,'ambient on reviewed city composite');}
  const component=sha(enc(Object.fromEntries(Object.entries(leaves).map(([k,v])=>[k,sha(v)])))).slice(0,16),tag='r1260-v5-'+component;
  const edges=v.evidence.edges.map(q=>({parent:reverseNames.get(q.parent),child:reverseNames.get(q.child),count:q.count}));if(d.travel)edges.push({parent:'session',child:'metroHelper',count:1});if(d.ambient)edges.push({parent:'city',child:'ambient',count:2});
  for(const q of edges){ck(q.parent&&q.child,'real dependency');leaves[q.parent]=pin(leaves[q.parent],q.child,tag,q.count)}
  const p=packed(base,leaves),changes={...v.changes,[entry]:p.out},changed=[],rows=roster.map(r=>{if(!Object.hasOwn(changes,r.name))return r;const x=changes[r.name],next={name:r.name,bytes:Buffer.byteLength(x),sha:sha(x)};changed.push({name:r.name,old:r.sha,new:next.sha,oldBytes:r.bytes,newBytes:next.bytes});return next});
  const prs=[...v.prs,...d.extra];candidates.push({id:d.id,prs,changes,leaves,evidence:{id:d.id,prs,sourceOnly:true,mayDeploy:false,requiresActualOfficialQA:true,ordinaryScopeMounted:false,movingTailMounted:false,formalLedgerSpecialNotIncluded:true,baseV4:v.evidence.candidateRosterDigest,actualTravelPacked:d.travel?actualSourcePins.transitPacked:null,buildingSharedSeamDuplicated:false,semanticCacheComponent:tag,edges,changed,unchangedRosterEntries:72-changed.length,candidateRosterDigest:sha(enc(rows)),packedLeafChanges:p.rows,completePackedInverse:true}});
 }
 return {candidates,evidence:{format:'r1260-scene-reviewed-v5',sourceOnly:true,mayDeploy:false,authorizesWrite:false,originalModuleRoster:sha(rosterBytes),originalModuleCount:72,actualOriginalTravelAndBuildingCombinedSemanticSession:sha(buildingTransit),originalRegisteredDriveGapStillUnresolved:true,variants:candidates.map(x=>x.evidence)}};
}
