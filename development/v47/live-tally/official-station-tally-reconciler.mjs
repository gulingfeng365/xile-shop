// Reconciles per-station counts only from authenticated, complete vote proofs.
// This does not reconstruct station affiliation from UID or from national totals.
const H=/^[a-f0-9]{64}$/,ID=/^[A-Za-z0-9_-]{1,64}$/;
const bins=['registered','yes','no','blank','invalid'];
const sources=['player','political-npc'];
const count=(n,cap=100000000)=>Number.isSafeInteger(n)&&n>=0&&n<=cap;
const valid=(x,re)=>typeof x==='string'&&re.test(x);
const ok=(v,m)=>{if(!v)throw Error('station-reconcile:'+m);};
const zero=()=>Object.fromEntries(bins.map(k=>[k,0]));
const same=(a,b)=>bins.every(k=>a?.[k]===b?.[k]);
const validCounts=c=>c&&bins.every(k=>count(c[k]))&&c.yes+c.no+c.blank+c.invalid<=c.registered;
const token=(s,p)=>s+':'+p;
const te=new TextEncoder();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(JSON.stringify(s)))),b=>b.toString(16).padStart(2,'0')).join('');
export function createAuditedStationTally({readVerifiedPartitionPlan,readVerifiedContributions}={}){
 ok(typeof readVerifiedPartitionPlan==='function'&&typeof readVerifiedContributions==='function','unconfigured');
 return async function readAuditedTally(context){
  const {id,closedAt,registry,commitment,planRoot}=context??{};
  ok(valid(id,ID)&&[registry,commitment,planRoot].every(x=>valid(x,H))&&count(closedAt,253402271999999),'invalid-context');
  const plan=await readVerifiedPartitionPlan(context);
  ok(plan?.verified===true&&plan?.scope==='official-station-partitions'&&plan.id===id&&plan.registry===registry
    &&plan.commitment===commitment&&plan.planRoot===planRoot&&valid(plan.partitionRoot,H)&&Array.isArray(plan?.parts)&&plan.parts.length>0
    &&plan.parts.length<=10000&&Array.isArray(plan.stations)&&plan.stations.length>0&&plan.stations.length<=5000,
    'unverified-partition');
  const stations=new Map(),parts=new Map();
  for(const station of plan.stations){
   ok(valid(station?.id,ID)&&!stations.has(station.id)&&valid(station.rollRoot,H)
    &&count(station.registered?.player)&&count(station.registered?.politicalNpc),'invalid-station');
   stations.set(station.id,{...station,queued:new Set(),configured:{player:0,politicalNpc:0},
    counts:{player:zero(),politicalNpc:zero()},seen:new Set(),evidence:[],verifiedAt:closedAt});
  }
  const tag=s=>s==='player'?'player':'politicalNpc';
  for(const part of plan.parts){
   ok(sources.includes(part?.source)&&count(part.part,9999)&&Array.isArray(part.stations)&&part.stations.length<=5000
     &&valid(part.rollRoot,H)&&(part.source==='player'||valid(part.memberRoot,H)),'invalid-part');
   const key=token(part.source,part.part);
   ok(!parts.has(key),'duplicate-part');
   const placement=new Map();let total=0;
   for(const p of part.stations){
    const station=stations.get(p?.id);
    ok(station&&!placement.has(p.id)&&count(p.registered)&&p.registered>0,'invalid-placement');
    placement.set(p.id,p.registered);station.queued.add(key);station.configured[tag(part.source)]+=p.registered;total+=p.registered;
   }
   ok(total===part.registered,'part-roster-disagrees');
   parts.set(key,{...part,placement});
  }
  const playerParts=[...parts.values()].filter(x=>x.source==='player'), npcParts=[...parts.values()]
    .filter(x=>x.source==='political-npc').sort((a,b)=>a.part-b.part);
  ok(playerParts.length===1&&playerParts[0].part===0&&npcParts.length>0&&npcParts.every((p,i)=>p.part===i),'incomplete-source-layout');
  for(const s of stations.values())ok(s.configured.player===s.registered.player&&s.configured.politicalNpc===s.registered.politicalNpc,
    'station-roster-disagrees');
  const published=new Set(),stream=await readVerifiedContributions({...context,partitionRoot:plan.partitionRoot});
  ok(stream&&typeof stream[Symbol.asyncIterator]==='function','invalid-receipt-stream');
  for await (const r of stream){
   const key=token(r?.source,r?.part), p=parts.get(key);
   ok(r?.verified===true&&r.id===id&&r.registry===registry&&r.commitment===commitment&&r.closedAt===closedAt&&r.planRoot===planRoot
      &&p&&r.source===p.source&&r.part===p.part&&!published.has(key)&&r.partitionRoot===plan.partitionRoot&&r.rollRoot===p.rollRoot&&(p.source==='player'||r.memberRoot===p.memberRoot)&&valid(r.evidenceRoot,H)&&validCounts(r.counts)&&r.counts.registered===p.registered
      &&count(r.verifiedAt,253402271999999)&&r.verifiedAt>=closedAt&&Array.isArray(r.stations)&&r.stations.length===p.placement.size,
     'unverified-contribution');
   published.add(key);
   const matched=new Set(),sums=zero();
   for(const entry of r.stations){
    ok(p.placement.has(entry?.id)&&!matched.has(entry.id)&&validCounts(entry.counts)
      &&entry.counts.registered===p.placement.get(entry.id),'station-contribution-disagrees');
    matched.add(entry.id);const station=stations.get(entry.id);
    for(const f of bins){station.counts[tag(r.source)][f]+=entry.counts[f];sums[f]+=entry.counts[f];}
    station.seen.add(key);station.evidence.push([key,r.evidenceRoot]);
    station.verifiedAt=Math.max(station.verifiedAt,r.verifiedAt);
   }
   ok(same(sums,r.counts),'signed-total-disagrees');
  }
  const reports=[];
  for(const s of stations.values()){
   // A completely empty station has no receipt proving an actual poll.
   // Keep it pending unless a trusted source separately attests its closure.
   if(s.queued.size===0||s.seen.size!==s.queued.size)continue;
   reports.push({stationId:s.id,rollRoot:s.rollRoot,evidenceRoot:await hash([planRoot,plan.partitionRoot,s.id,s.evidence.sort()]),
    verifiedAt:s.verifiedAt,reconciledRegistered:s.registered,counts:s.counts});
  }
  return {scope:'official-station-reconciliation',id,closedAt,registry,commitment,planRoot,reports};
 };
}
