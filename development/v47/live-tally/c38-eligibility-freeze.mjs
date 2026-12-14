// Private rollout candidate. The C38 signed baseline is an identity source,
// not an official electoral roll. A contest must separately approve this basis.
import {npcV2ProfileDocumentHash as digest} from './npc-v2-frozen-profile-source.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
const POP=25_000_000,MAX_POP=100_000_000,PART=50_000,MIN=1767225600000,MAX=253402271999999;
const C38='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e';
const ADAPTER='91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e';
const H=/^[a-f0-9]{64}$/;
const ID=/^[A-Za-z0-9_-]{1,64}$/;
const CID=/^PN[0-9]{9}$/;
const N=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const is=(r,x)=>typeof x==='string'&&r.test(x);
const req=(ok,msg)=>{if(!ok)throw Error('c38-eligibility:'+msg);};
const q=(db,sql,...args)=>db.prepare(sql).bind(...args);
const main=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const sha=x=>digest(JSON.stringify(x));
const location=(district,station)=>N(district,0,7)&&N(station,district*16,district*16+15);
function districts(list){
 req(Array.isArray(list)&&list.length>=1&&list.length<=8&&list.every(x=>N(x,0,7))&&new Set(list).size===list.length,'invalid-district-scope');
 return Object.freeze([...list].sort((a,b)=>a-b));
}
function structure(f){
 req(f&&is(ID,f.contestId)&&N(f.cutoffWorldMs,MIN,MAX)&&N(f.clockRevision,1,2147483647)
  &&N(f.eventHighWater,0,Number.MAX_SAFE_INTEGER)&&f.censusManifest===C38&&f.censusAdapter===ADAPTER&&N(f.birthHighWater,0,MAX_POP-POP)&&f.population===POP+f.birthHighWater
  &&f.rule==='c38-adult-resident/2','invalid-frozen-fence');
 const scoped=districts(f.districts);
 return [f.rule,f.contestId,f.cutoffWorldMs,f.clockRevision,f.eventHighWater,f.birthHighWater,C38,ADAPTER,f.population,scoped];
}
// Same UTC+8 civic day and March 1 leap-day convention as signed C38.
export function ageAtWorldTime(birthMs,worldMs){
 req(N(birthMs,MIN,MAX)&&N(worldMs,birthMs,MAX),'invalid-birth-time');
 const birth=new Date(birthMs+28_800_000),now=new Date(worldMs+28_800_000);
 const y=now.getUTCFullYear()-birth.getUTCFullYear();
 return y-Number(now.getUTCMonth()<birth.getUTCMonth()||
  (now.getUTCMonth()===birth.getUTCMonth()&&now.getUTCDate()<birth.getUTCDate()));
}
export function bornC38Cid(seq){
 req(N(seq,1,MAX_POP-POP),'invalid-birth-sequence');
 return 'PN'+String(40_000_000+seq).padStart(9,'0');
}
export async function c38EligibilityBasisDigest(fence){return sha(structure(fence));}
export function newC38EligibilityFreezeReader({db,source,readClock}={}){
 const pins=source?.pins;
 req(typeof db?.prepare==='function'&&typeof readClock==='function'&&typeof source?.range==='function'
  &&pins?.manifestDigest===C38&&pins.adapterSha256===ADAPTER&&pins.total===POP
  &&pins.purpose==='signed-fictional-census-baseline-only'&&pins.liveState===false&&pins.officialVoting===false,'unverified-c38-identity-source');
 async function freeze({contestId,districts:scope}={}){
  const selected=districts(scope);
  req(is(ID,contestId),'invalid-contest');
  const clock=await readClock();
  req(clock?.source==='xile_world_now'&&clock.rate===50&&N(clock.worldMs,MIN,MAX)&&N(clock.revision,1,2147483647)
     ,'missing-authoritative-clock');
  // One primary statement captures both event fences. Later insertions do not
  // leak into an old poll, even if they carry an earlier effective date.
  const mark=await q(main(db),`SELECT (SELECT coalesce(max(seq),0) FROM xile_c38_civic_events) AS seq,
    (SELECT coalesce(max(seq),0) FROM xile_c38_civic_births WHERE birth_world_ms<=? AND clock_revision<=?) AS births`,clock.worldMs,clock.revision).first();
  req(N(mark?.seq,0,Number.MAX_SAFE_INTEGER)&&N(mark?.births,0,MAX_POP-POP),'missing-event-fence');
  const fence={rule:'c38-adult-resident/2',contestId,cutoffWorldMs:clock.worldMs,clockRevision:clock.revision,
   eventHighWater:mark.seq,birthHighWater:mark.births,censusManifest:C38,censusAdapter:ADAPTER,population:POP+mark.births,districts:selected};
  return Object.freeze({...fence,basisDigest:await sha(structure(fence))});
 }
 async function project({fence,expectedBasis,part,page,visit}={}){
  req(visit===undefined||typeof visit==='function','invalid-private-projection-visitor');
  const shape=structure(fence);
  const [rule,contestId,worldMs,revision,water,birthWater,,,population,scope]=shape;
  req(is(H,expectedBasis)&&fence?.basisDigest===expectedBasis
    &&N(part,0,Math.ceil(population/PART)-1)&&await sha(shape)===expectedBasis,'unapproved-frozen-fence');
  const partFirst=part*PART+1,partTotal=Math.min(PART,population-partFirst+1);
  req(page===undefined||N(page,0,Math.ceil(partTotal/500)-1),'invalid-roster-page');
  const first=partFirst+(page===undefined?0:page*500);
  const count=page===undefined?partTotal:Math.min(500,partFirst+partTotal-first),last=first+count-1;
  const contexts=new Map();
  const projection=main(db);
  // Ordered keyset pages keep transfers bounded. SQL projects the latest
  // event for each person, not every past migration or other historical row.
  let after=first-1;
  while(after<last){
   const batch=await q(projection,`WITH latest AS (
     SELECT ordinal,max(world_ms) AS world_ms,min(cid) AS min_cid,max(cid) AS max_cid FROM xile_c38_civic_events
     WHERE ordinal>? AND ordinal<=? AND seq<=? AND world_ms<=? AND clock_revision<=?
     GROUP BY ordinal ORDER BY ordinal LIMIT 500)
    SELECT e.seq,e.ordinal,e.cid,e.world_ms,e.clock_revision,e.kind,e.district,e.station,e.source_root,l.min_cid,l.max_cid
    FROM latest l JOIN xile_c38_civic_events e ON e.ordinal=l.ordinal AND e.world_ms=l.world_ms
    ORDER BY e.ordinal`,after,last,water,worldMs,revision).all();
   req(batch?.success===true&&Array.isArray(batch.results)&&batch.results.length<=500,'invalid-world-projection-page');
   for(const event of batch.results){
    req(N(event.seq,1,water)&&N(event.ordinal,after+1,last)&&is(CID,event.cid)&&N(event.world_ms,MIN,worldMs)
      &&N(event.clock_revision,1,revision)&&is(H,event.source_root)&&event.min_cid===event.cid&&event.max_cid===event.cid
      &&(event.kind==='residence'?location(event.district,event.station):(['outside','deceased'].includes(event.kind)&&event.district===null&&event.station===null)),
      'invalid-world-projection');
    contexts.set(event.ordinal,{cid:event.cid,deceased:event.kind==='deceased',resident:event.kind==='residence',district:event.district,
      station:event.station,kind:event.kind,root:event.source_root});
    after=event.ordinal;
   }
   if(batch.results.length<500)break;
  }
  const cids=[],districtCounts=Array(8).fill(0),seen=new Set(),allowed=new Set(scope);
  async function* frozenPeople(){
   if(first<=POP){yield* source.range(first,count,worldMs);return;}
   for(let seq=first-POP;seq<=last-POP;seq+=500){
    const end=Math.min(last-POP,seq+499);
    const births=await q(main(db),`SELECT seq,birth_world_ms,clock_revision,district,station,source_root FROM xile_c38_civic_births
      WHERE seq BETWEEN ? AND ? AND seq<=? ORDER BY seq`,seq,end,birthWater).all();
    req(births?.success===true&&Array.isArray(births.results)&&births.results.length===end-seq+1,'incomplete-birth-page');
    for(const [i,b] of births.results.entries()){
     req(b.seq===seq+i&&N(b.birth_world_ms,MIN,worldMs)&&N(b.clock_revision,1,revision)
       &&location(b.district,b.station)&&is(H,b.source_root),'invalid-birth-record');
     const cid=bornC38Cid(b.seq);
     yield {ordinal:POP+b.seq,uid:cid,worldMs,birthRoot:b.source_root,profile:{cid,district:b.district,station:b.station,
       censusTier:'political',birthMs:b.birth_world_ms,age:ageAtWorldTime(b.birth_world_ms,worldMs),adult:ageAtWorldTime(b.birth_world_ms,worldMs)>=18,aliveInBaseline:true}};
    }
   }
  }
  let ordinal=first;
  for await(const x of frozenPeople()){
   const p=x.profile,event=contexts.get(ordinal);
   req(x.ordinal===ordinal&&x.worldMs===worldMs&&x.uid===p?.cid&&is(CID,p.cid)&&!seen.has(p.cid)
     &&p.censusTier==='political'&&typeof p.adult==='boolean'&&typeof p.aliveInBaseline==='boolean'
     &&location(p.district,p.station)&&(!event||event.cid===p.cid),'misbound-c38-identity');
   seen.add(p.cid);
   req(ordinal<=POP?(N(p.sourceIndex,0,37881355)&&p.cid==='PN'+String(p.sourceIndex+1).padStart(9,'0')):
     (p.cid===bornC38Cid(ordinal-POP)&&is(H,x.birthRoot)),'unverified-station-subject');
   const resident=event?event.resident:true,d=event?event.district:p.district;
   const eligible=p.adult&&p.aliveInBaseline&&resident&&!event?.deceased&&allowed.has(d);
   if(eligible){cids.push(p.cid);districtCounts[d]++;}
   if(visit){
    // Numeric location is internal C38 evidence, never a public station or
    // district ID. Resolve only against the approved territory crosswalk.
    const station=event?event.station:p.station;
    req(resident?location(d,station):d===null&&station===null,'invalid-station-location');
    const picked=visit(Object.freeze({ordinal,cid:p.cid,eligible,district:d,station,
      stationOrigin:event?event.kind:(ordinal<=POP?'census':'birth'),
      stationSourceRoot:event?event.root:(ordinal<=POP?C38:x.birthRoot),age:p.age,birthMs:p.birthMs,
      baseline:ordinal<=POP?Object.freeze({occupation:p.occupation,income:p.incomeBaseline,education:p.educationLevel,
       trust:p.trustBaseline,service:p.publicServiceBaseline}):null}));
    if(picked!==undefined)await picked;
   }
   ordinal++;
  }
  req(ordinal===last+1,'incomplete-c38-part');
  return {rule,contestId,basisDigest:expectedBasis,part,first,count,registered:cids.length,districts:Object.freeze(districtCounts),cids};
 }
 async function readPart({fence,expectedBasis,part,commitment,visit}={}){
  req(is(H,commitment),'missing-vote-commitment');
  const {cids,contestId,...info}=await project({fence,expectedBasis,part,visit});
  return Object.freeze({...info,rollRoot:await npcV2FrozenRollRoot({contestId,commitment,part},cids)});
 }
 async function readPage({fence,expectedBasis,part,page,visit}={}){
  req(N(page,0,99)&&typeof visit==='function','private-page-visitor-required');
  const {cids,contestId,...info}=await project({fence,expectedBasis,part,page,visit});
  return Object.freeze({...info,page});
 }
 // Same authoritative sequential traversal, but no pretend vote commitment.
 // Only the private profile compiler uses the visitor; CIDs never get returned.
 async function readPartProfiles({fence,expectedBasis,part,visit}={}){
  req(typeof visit==='function','private-profile-visitor-required');
  const {cids,contestId,...info}=await project({fence,expectedBasis,part,visit});
  return Object.freeze(info);
 }
 return Object.freeze({freeze,readPart,readPage,readPartProfiles});
}

