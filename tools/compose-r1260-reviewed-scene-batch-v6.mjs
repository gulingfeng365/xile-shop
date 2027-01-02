// Actual R1260 source-only composition, no deployment or game execution.
// #2664 cold unknown cannot auto-replay; optional evidence-only variant
// is not a qualified release until exact current owner receipts exist.
import{createHash}from'node:crypto';import{gzipSync,gunzipSync}from'node:zlib';
import{stageR1260RailLateRead}from'./stage-r1260-rail-late-read-only.mjs';
import{stageR1260CivilAirNegativeAck}from'./stage-r1260-civil-air-negative-ack.mjs';
import{composeR1260StreetMotionContinuity}from'./compose-r1260-street-motion-continuity.mjs';
import{plans as transientPlans,compose as composeTransient}from'./compose-r1260-peer-transient-civilian-presentation.mjs';
import{compose as composePopulation}from'./compose-r1260-native-street-model-clock-floor.mjs';
import{shopFirmStockLeaves}from'./stage-r1260-shop-firm-stock-scope.mjs';
import{composeOrdinaryMovementEvidenceOnReviewedLeaf}from'./compose-r1260-ordinary-movement-evidence.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),ck=(b,m)=>{if(!b)throw Error(m)},enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const actual='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',v5entry='cdd1aaf163956d08b66b04389a03b302798f16dac6b2d2a0cf6a51f3fe5c2c52',v5e='899f2fe0e518f189e5069400dbdf6ac9ebff41834ae6aec078802ea7e41faf10';
const originalRoster='6366e9d34854a1d8f5117d9c4b4c9c9de3d3fd91778de6d3a9986311ed230487',building='ee48e5794c912b340faa6d8abf2dde01280bb1edaa4e07d95042056c2f681615',samePin='dddd6526d9ed388d28a4543d2af4a786f8eff8fc6f7b157ac4d1f42179d673ac',resident='7dac8b9733896ad5c9972dcb957987216f0ca528dd28793e894b5fc58d9332b1';
const paid='7733a6e1db662f14540e09f32528425764e758a8d6ba08aee0ea0020fff60082',air='b3abb11063ccbf98849c26ae8c49f8934e1973951c657ae424a95615cf4c9fe8';
const names={city:'city2d.js',society:'city2d-society.js',enterprise:'city2d-enterprise.js',game:'city2d-rebuild-game.js',session:'city2d-rebuild-session.js',metroHelper:'city2d-rebuild-metro-session.js',access:'city2d-rebuild-access.js',floor:'city2d-rebuild-floor.js',threshold:'city2d-sealed-shop-threshold.js',visitors:'city2d-retail-model-visitors.js',interior3d:'city2d-rebuild-interior3d.js',activity:'city2d-rebuild-activity.js',ambient:'city2d-ambient-motion.js',world:'city2d-rebuild-world.js',steering:'city2d-steering.js',online:'city2d-online.js',population:'city2d-rebuild-population.js'};
function slot(e,n){let a=JSON.stringify('/'+n)+':"',i=e.indexOf(a);ck(i>=0&&e.lastIndexOf(a)===i,'unique slot '+n);let start=i+a.length,end=e.indexOf('"',start),encoded=e.slice(start,end);return{start,end,encoded,raw:gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')}}
function apply(s,pairs,label){let r=s;for(let p of pairs){let [b,a]=Array.isArray(p)?p:[p.before??p.old,p.after??p.replacement];ck(b&&r.split(b).length===2,label+' missing/duplicated before '+String(b).slice(0,80));r=r.replace(b,()=>a)}let rev=r;for(let p of [...pairs].reverse()){let[b,a]=Array.isArray(p)?p:[p.before??p.old,p.after??p.replacement];ck(rev.split(a).length===2,label+' inverse');rev=rev.replace(a,()=>b)}ck(rev===s,label+' exact inverse');return r;}
function stamp(s,n,tag,wanted){const prefix="'./"+n+'?v=';let after=s,count=0,at=0;while((at=after.indexOf(prefix,at))!==-1){const end=after.indexOf("'",at+prefix.length),st=after.slice(at+prefix.length,end);ck(/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(st)&&!st.includes(tag),'cache '+n);const next=st.replace(/(&retry=1)?$/,(_,a='')=>'-'+tag+a);after=after.slice(0,at+prefix.length)+next+after.slice(end);at+=prefix.length+next.length+1;count++}ck(count===wanted,'cache edges '+n+' '+count);return after}
function pack(e,leaves){const rows=Object.entries(leaves).map(([k,v])=>({...slot(e,names[k]),k,v})).filter(q=>q.raw!==q.v).map(q=>({...q,repl:gzipSync(Buffer.from(q.v),{level:9,mtime:0}).toString('base64')})).sort((a,b)=>b.start-a.start);let t=e;for(let q of rows)t=t.slice(0,q.start)+q.repl+t.slice(q.end);let back=t;for(let q of [...rows].reverse())back=back.slice(0,q.start)+q.encoded+back.slice(q.start+q.repl.length);ck(back===e,'packed exact inverse');for(let q of rows)ck(slot(t,names[q.k]).raw===q.v,'gzip final '+q.k);return {out:t,rows:rows.map(q=>({name:names[q.k],oldRaw:sha(q.raw),newRaw:sha(q.v)}))};}
export function prepareR1260ReviewedSceneV6({actualEntry,rosterBytes,v5EvidenceBytes,v5Changes,paidEntry,buildingEvidenceBytes,samePinProofBytes,residentProofBytes}){
 ck(sha(actualEntry)===actual&&sha(rosterBytes)===originalRoster&&sha(v5EvidenceBytes)===v5e&&sha(paidEntry)===paid&&sha(buildingEvidenceBytes)===building&&sha(samePinProofBytes)===samePin&&sha(residentProofBytes)===resident,'actual pinned source inputs');
 const roster=JSON.parse(rosterBytes),proof=JSON.parse(v5EvidenceBytes).variants.find(q=>q.id==='combinedSafeV5'),base=v5Changes['world63-map296-entry.mjs'];ck(roster.length===72&&new Set(roster.map(q=>q.name)).size===72&&sha(base)===v5entry,'actual V5 roster');
 ck(Object.keys(v5Changes).length===proof.changed.length,'V5 changes count');for(const q of proof.changed){ck(sha(v5Changes[q.name])===q.new&&Buffer.byteLength(v5Changes[q.name])===q.newBytes,'V5 exact '+q.name);}
 const oldLeaves=Object.fromEntries(Object.entries(names).map(([k,n])=>[k,slot(base,n).raw]));const common='-'+proof.semanticCacheComponent;let removed=0;
 for(let k of Object.keys(oldLeaves)){removed+=oldLeaves[k].split(common).length-1;oldLeaves[k]=oldLeaves[k].split(common).join('')}
 ck(removed===proof.edges.reduce((a,q)=>a+q.count,0),'V5 prior shared component edges');
 const r=stageR1260RailLateRead(paidEntry),a=stageR1260CivilAirNegativeAck(r.entry);ck(a.entryDigest===air,'actual independent rail+air');
 const b=JSON.parse(buildingEvidenceBytes),m=JSON.parse(samePinProofBytes);ck(b.anchorPairs.length===16&&b.sharedRestoreSeam.length===2&&m.worldPairs.length===17,'reviewed spans');
 for(let q of b.sharedRestoreSeam)ck(a.leaves.session.includes(q.after)||a.leaves.session.includes(q.after.trim()),'shared restore seam absent');
 const sem={...oldLeaves};sem.session=apply(a.leaves.session,b.anchorPairs,'original transit + building');
 // old V5 session contained actual current metro helper, copied from the same paid parent.
 ck(sha(slot(a.entry,names.metroHelper).raw)===sha(sem.metroHelper),'exact same metro helper');
 sem.world=apply(sem.world,m.worldPairs,'same-pin real world');ck(sha(sem.world)===m.actualStandalonePacked.world.after,'same-pin exact result');
 sem.game=apply(sem.game,[m.gamePair],'actual same-pin render invalidation');sem.city=apply(sem.city,[m.cityPair],'same-pin raster retention');
 sem.steering=composeR1260StreetMotionContinuity(sem.steering);
 sem.online=composeTransient('online',sem.online);sem.city=apply(sem.city,transientPlans.city2d.edits.slice(1),'bounded civilian visual only');
 for(let q of shopFirmStockLeaves){const k=q.leaf==='/city2d.js'?'city':'enterprise';sem[k]=apply(sem[k],q.edits,'actual firm display '+k)}
 const w=JSON.parse(residentProofBytes);for(const k of ['world','session','game','city'])sem[k]=apply(sem[k],w.actualSourcePairs[k],'same-pin resident '+k);ck(sha(sem.world)===w.actualStandalonePacked.world.after,'actual standalone current resident world');
 sem.population=composePopulation('population',sem.population);
 // The original access import had a different old URL for the same exact
 // current population module. Normalize to the original game's verified
 // base tag, so both V6 importers resolve one module identity.
 const popBase="'./city2d-rebuild-population.js?v=retail-current-model-v1-order-6a11b972e8f1'",popAccess="'./city2d-rebuild-population.js?v=retail-current-model-v1'";
 ck(sem.game.split(popBase).length===2,'current game population base');sem.access=apply(sem.access,[[popAccess,popBase]],'normalize actual access population base');
 const extra=[2654,2659,2660,2657,2663,2665,2669,2668],edges=[...proof.edges,{parent:'session',child:'world',count:1},{parent:'city',child:'steering',count:1},{parent:'city',child:'online',count:1},{parent:'game',child:'population',count:1},{parent:'access',child:'population',count:1}];
 const variants=[];for(let includesOrdinary of [false,true]){const leaves={...sem};if(includesOrdinary)leaves.session=composeOrdinaryMovementEvidenceOnReviewedLeaf(leaves.session);
 const semantic=sha(enc(Object.fromEntries(Object.entries(leaves).map(([k,v])=>[k,sha(v)]))));const tag='r1260-v6-'+semantic.slice(0,16);
 for(let q of edges){ck(names[q.parent]&&names[q.child],'edge key');leaves[q.parent]=stamp(leaves[q.parent],names[q.child],tag,q.count)}
 const p=pack(base,leaves),changes={...v5Changes,'world63-map296-entry.mjs':p.out};const next=roster.map(q=>{const s=changes[q.name];return s===undefined?q:{name:q.name,bytes:Buffer.byteLength(s),sha:sha(s)}});ck(next.length===72,'roster72');const digest=sha(enc(next));
 const prs=[...proof.prs,...extra,...includesOrdinary?[2664]:[]];variants.push({id:includesOrdinary?'ordinaryEvidenceV6':'currentIndependentV6',prs,changes,leaves,evidence:{sourceOnly:true,mayDeploy:false,officialGameplayAcceptance:false,originalColdUnknownOwnerReceiptMissing:true,registeredDrivingMovingTailMissing:true,ordinaryEvidenceOnly:includesOrdinary,sourceBaseV5:proof.candidateRosterDigest,semantic,tag,edges,packedSHA:sha(p.out),packedLeafChanges:p.rows,completePackedInverse:true,changed:next.filter((q,i)=>q.sha!==roster[i].sha),candidateRosterDigest:digest}})}
 return{variants,evidence:{sourceOnly:true,authorizesWrite:false,originalRoster,actualEntry:actual,actualRailAir:air,sourceV5:proof.candidateRosterDigest,variants:variants.map(q=>({id:q.id,prs:q.prs,...q.evidence}))}}
}
