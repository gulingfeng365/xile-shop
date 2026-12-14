// Validate V3 partition artifacts against the same contest's exact signed
// C38 roll, signed station plan and 2,080-station crosswalk. No write or route.
import {PHYSICAL_V3,MAP_VERSION_V3,SCOPE_V3,ONLINE_V3,stationIdsV3} from './official-national-station-v3.mjs';
import {decodeStationRowsV3,PART_CAP_V3} from './official-station-compact-rows-v3.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {LIVE_ROLL_V3} from './official-national-station-authority-v3.mjs';
const F=Object.freeze,form='xile-frozen-c38-station-partitions/3',size=2_000_000,pageSize=128;
const H=/^[a-f0-9]{64}$/,opt={mode:'registered',source:'political-npc',max:PART_CAP_V3};
const keys=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin','directoryRoot','crosswalkRoot'];
const sids=stationIdsV3(),enc=new TextEncoder();
const is=(v,r)=>typeof v==='string'&&r.test(v);
const need=(x,n)=>{if(!x)throw Error('verified-station-partitions-v3:'+n);};
const positive=(s,a,b)=>Number.isSafeInteger(s)&&s>=a&&s<=b;
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');

async function checkedText(call,root,maxBytes=size){
 need(is(root,H),'digest-key');
 const s=await call(root);
 need(typeof s==='string'&&s.length>0&&enc.encode(s).length<=maxBytes&&await sha(s)===root,'object-digest');
 return s;
}
function privatePart(p,memberRoot,placements){
 const ordinals=new Uint16Array(placements.length*2);
 placements.forEach((r,i)=>{ordinals[2*i]=r.ordinal;ordinals[2*i+1]=r.registered;});
 return F({source:'political-npc',part:p.part,registered:p.registered,rollRoot:p.rollRoot,memberRoot,get stations(){
  const q=[];
  for(let i=0;i<ordinals.length;i+=2)q.push(F({id:sids[ordinals[i]],registered:ordinals[i+1]}));
  return F(q);
 }});
}
async function* stream(m,read,count){
 if(Array.isArray(m.rows)){
  need(!Object.hasOwn(m,'pages')&&m.rows.length===count,'inline-layout');
  yield* m.rows;return;
 }
 need(!Object.hasOwn(m,'rows')&&Array.isArray(m.pages)&&m.pages.length===Math.ceil(count/pageSize)&&
  new Set(m.pages).size===m.pages.length&&m.pages.every(x=>is(x,H)),'page-layout');
 for(let i=0;i<m.pages.length;i++){
  const q=JSON.parse(await checkedText(read,m.pages[i]));
  const first=i*pageSize;
  need(Array.isArray(q)&&q.length===5&&q[0]===form&&q[1]==='page'&&q[2]===m.crosswalkRoot&&
   q[3]===first&&Array.isArray(q[4])&&q[4].length===Math.min(pageSize,count-first),'partitions-page');
  yield* q[4];
 }
}

export function createV3PartitionVerifier({readPrivatePackage,readPrivateArtifact}={}){
 need(typeof readPrivatePackage==='function'&&typeof readPrivateArtifact==='function','private-binding');
 return async function verify(pin,plan,root){
  need(['prepare','published','closed'].includes(pin?.phase)&&plan?.verified===true&&plan?.mappingVersion===MAP_VERSION_V3&&
   plan.id===pin.id&&same(plan,pin,['registry','commitment','npcManifest','playerRollRoot','directoryRoot','crosswalkRoot','closesAtUtcMs'])&&
   is(plan.planRoot,H)&&is(root,H)&&positive(pin.partCount,500,2000),'approved-plan-context');
  const packageText=await checkedText(readPrivatePackage,pin.npcManifest,524288),p=JSON.parse(packageText);
  need(same(p,pin,['id','registry','commitment','snapshotRoot','authorityPin'])&&p.fence?.contestId===pin.id&&
   p.fence.cutoffWorldMs===pin.frozenWorldMs&&p.fence.districts?.length===8&&p.fence.districts.every((d,i)=>d===i)&&
   (await encodeC38RollPackage(p)).text===packageText&&p.parts.length===pin.partCount,'signed-new-nationwide-package');
  const read=digest=>readPrivateArtifact(pin.id,digest);
  const m=JSON.parse(await checkedText(read,root));
  need(same(m,pin,keys)&&m.format===form&&m.scope===SCOPE_V3&&m.mappingVersion===MAP_VERSION_V3&&
   Array.isArray(m.stationIds)&&m.stationIds.length===PHYSICAL_V3&&m.stationIds.every((id,i)=>id===sids[i]),'partition-context');
  need(Array.isArray(plan.stations)&&plan.stations.length===PHYSICAL_V3+1&&plan.stations.every((r,i)=>
   r.id===(i===PHYSICAL_V3?ONLINE_V3:sids[i])&&is(r.rollRoot,H)&&positive(r.registered?.politicalNpc,0,pin.npcRegistered)&&
   (i===PHYSICAL_V3?r.registered.player===pin.playerRegistered&&r.registered.politicalNpc===0:r.registered.player===0)),
   'signed-stations');
  const counts=new Uint32Array(PHYSICAL_V3), parts=[];
  const r=pin.playerRegistered;
  parts.push(F({source:'player',part:0,registered:r,rollRoot:pin.playerRollRoot,
    stations:F(r?[F({id:ONLINE_V3,registered:r})]:[])}));
  let part=0,total=0;
  for await(const row of stream(m,read,p.parts.length)){
   const expected=p.parts[part++];
   need(Array.isArray(row)&&row.length===2&&is(row[0],H),'registered-leaf');
   const entries=decodeStationRowsV3(row[1],opt);let sum=0;
   for(const t of entries){counts[t.ordinal]+=t.registered;sum+=t.registered;}
   need(sum===expected.registered,'signed-part-total');
   total+=sum;parts.push(privatePart(expected,row[0],entries));
  }
  need(part===p.parts.length&&total===pin.npcRegistered&&sids.every((_,i)=>counts[i]===plan.stations[i].registered.politicalNpc),
   'all-stations-match');
  return F({verified:true,rollKind:LIVE_ROLL_V3,id:pin.id,scope:'official-station-partitions',mappingVersion:MAP_VERSION_V3,
   registry:pin.registry,commitment:pin.commitment,planRoot:plan.planRoot,partitionRoot:root,npcManifest:pin.npcManifest,
   playerRollRoot:pin.playerRollRoot,directoryRoot:pin.directoryRoot,crosswalkRoot:pin.crosswalkRoot,partCount:part,stationIds:sids,
   stations:F([...plan.stations]),parts:F(parts)});
 };
}

export function createV3PreOpenPartitionReview({verifyPartition,readCandidateRoot}={}){
 need(typeof verifyPartition==='function'&&typeof readCandidateRoot==='function','candidate-reader-binding');
 return async (pin,plan)=>{
  need(pin?.phase==='prepare','candidate-review-preopen-only');
  const candidate=await readCandidateRoot({id:pin.id,planDigest:pin.planDigest,planRoot:plan.planRoot,crosswalkRoot:pin.crosswalkRoot});
  need(candidate?.rollKind===LIVE_ROLL_V3&&same(candidate,pin,['id','planDigest','npcManifest','directoryRoot','crosswalkRoot'])&&
   candidate.planRoot===plan.planRoot&&is(candidate.partitionRoot,H),'not-a-new-signed-plan-candidate');
  const p=await verifyPartition(pin,plan,candidate.partitionRoot);
  // An independent reviewer signs the roots, not the bound voter rows.
  const {parts,stations,stationIds,...e}=p;return F(e);
 };
}
export function createV3ClosedPartitionReader({authority,verifyPartition}={}){
 need(typeof authority?.readClosedPartitions==='function'&&typeof authority?.readClosedPhasePin==='function'&&typeof verifyPartition==='function','closed-reader-binding');
 return async input=>{
  const a=await authority.readClosedPartitions(input);
  need(a?.verified===true&&a.pin?.phase==='closed'&&a.approval?.kind==='partitions','independent-closed-attestation-required');
  const p=await verifyPartition(a.pin,a.plan,a.approval.partitionRoot);
  const current=await authority.readClosedPhasePin(input);
  need(current?.verified===true&&same(current,a.approval,['id','planRoot','partitionRoot'])&&
   same(current,a.pin,['closedAtUtcMs','closureSealRoot']),'closed-control-changed');
  return F({...p,closedAtUtcMs:a.pin.closedAtUtcMs,closureSealRoot:a.pin.closureSealRoot,clock:'wall-utc'});
 };
}

export function createV3PublishedPartitionReader({authority,verifyPartition}={}){
 need(typeof authority?.readPublishedPartitions==='function'&&typeof verifyPartition==='function','published-reader-binding');
 return async id=>{
  const a=await authority.readPublishedPartitions(id);
  need(a?.verified===true&&a.pin?.phase==='published'&&a.approval?.kind==='partitions','published-attestation-required');
  const p=await verifyPartition(a.pin,a.plan,a.approval.partitionRoot);
  const z=await authority.readPublishedPartitions(id);
  need(z?.verified===true&&same(z.approval,a.approval,['id','planDigest','planRoot','partitionRoot'])&&
   same(z.pin,a.pin,['publishedAtUtcMs','opensAtUtcMs','closesAtUtcMs']),'published-control-changed');
  return F({...p,phase:'published',planDigest:a.pin.planDigest,opensAtUtcMs:a.pin.opensAtUtcMs,
   closesAtUtcMs:a.pin.closesAtUtcMs,publishedAtUtcMs:a.pin.publishedAtUtcMs,clock:'wall-utc'});
 };
}
