
const N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const ensure=(v,msg)=>{if(!v)throw Error(msg);};
const STATES=new Set(['resident','outside','deceased']);
export const C38_BASELINE_ORDINAL=25_000_000;
// Private authenticated data adapters decide which immutable, signed source rows enter this fold.
// Census size is a baseline resident count, not the eligible-elector total or highest ordinal.
export function populationAt({baselineResidents,initialSubjects=[],events,cutoffMs}){
 ensure(N(baselineResidents)&&N(cutoffMs)&&Array.isArray(events)&&Array.isArray(initialSubjects),'population basis');
 const state=new Map(initialSubjects.map(({id,state})=>{ensure(typeof id==='string'&&id&&STATES.has(state),'initial subject');return [id,state];}));
 ensure(state.size===initialSubjects.length,'duplicate initial subject');
 const sorted=events.filter(x=>N(x.at)&&x.at<=cutoffMs).sort((a,b)=>a.at-b.at||a.sequence-b.sequence);
 ensure(events.every(x=>N(x.at)&&N(x.sequence,1)),'unverified event time or sequence');
 const seen=new Set(),ordered=new Set();
 const flows={births:0,deaths:0,arrivals:0,departures:0,deathsOutside:0,internalMoves:0};
 for(const e of sorted){
  ensure(typeof e.eventId==='string'&&e.eventId&&typeof e.subject==='string'&&e.subject&&!seen.has(e.eventId)&&!ordered.has(e.sequence),'duplicate or invalid event');
  seen.add(e.eventId);ordered.add(e.sequence);
  let prior=state.get(e.subject);
  if(prior===undefined&&e.origin==='baseline')prior='resident';
  if(prior===undefined&&e.origin==='external')prior='outside';
  if(e.kind==='birth'){
   ensure(prior===undefined&&e.origin==='newborn','invalid birth');
   flows.births++;state.set(e.subject,'resident');
  }else if(e.kind==='residence'){
   ensure(prior==='resident'||prior==='outside','invalid arrival');
   if(prior==='outside')flows.arrivals++;else flows.internalMoves++;
   state.set(e.subject,'resident');
  }else if(e.kind==='outside'){
   ensure(prior==='resident','invalid departure');flows.departures++;state.set(e.subject,'outside');
  }else if(e.kind==='deceased'){
   ensure(prior==='resident'||prior==='outside','invalid death');
   if(prior==='resident')flows.deaths++;else flows.deathsOutside++;
   state.set(e.subject,'deceased');
  }else throw Error('unsupported population event');
 }
 const residents=baselineResidents+flows.births+flows.arrivals-flows.deaths-flows.departures;
 ensure(N(residents),'population underflow');
 return {baselineResidents,residents,...flows,acceptedEvents:seen.size};
}
export async function readNpcIdentityFloor(world){
 const x=await world.prepare(`SELECT
  (SELECT COALESCE(MAX(b.seq),0) FROM xile_c38_civic_births b
    WHERE b.birth_world_ms<=n.world_ms AND b.clock_revision<=n.revision) AS births,
  (SELECT COALESCE(MAX(s.ordinal),0) FROM xile_c38_source s
    WHERE s.world_ms<=n.world_ms AND s.revision<=n.revision) AS ordinal
  FROM xile_world_now n`).first();
 ensure(x&&N(x.births,0,75_000_000)&&N(x.ordinal,0,100_000_000),'authoritative NPC roster unavailable');
 return Math.max(C38_BASELINE_ORDINAL+x.births,x.ordinal);
}
// Used in the SAME auth D1 batch after INSERT INTO users, which creates player_uids.
// For existing users use a reviewed backfill with this same function, not a UID rewrite.
export const assignIdentitySQL=`INSERT INTO xile_player_identity_number
 (user_id,number,sequence_at_assignment,npc_floor_at_assignment,assigned_at)
 SELECT n.user_id,
  CASE WHEN n.public_uid<=5 THEN 1000000+n.public_uid
       ELSE 1+MAX(?2,1000005,COALESCE((
         SELECT MAX(number) FROM xile_player_identity_number WHERE sequence_at_assignment>5
       ),0)) END,
  n.public_uid,?2,?3
 FROM player_uids n JOIN users u ON u.id=n.user_id
 WHERE n.user_id=?1 AND n.user_id<>?4
 ON CONFLICT(user_id) DO NOTHING`;
export function prepareIdentityAssignment(auth,{userId,npcFloor,assignedAt,ownerId}){
 ensure(typeof userId==='string'&&userId&&N(npcFloor,1,9007199254740990)&&typeof assignedAt==='string'&&Number.isFinite(Date.parse(assignedAt))&&typeof ownerId==='string'&&ownerId,'identity assignment basis');
 return auth.prepare(assignIdentitySQL).bind(userId,npcFloor,assignedAt,ownerId);
}
export function identityDisplay({identityIssued,number,publicUid,isOwner}){
 if(!identityIssued)return null;
 if(isOwner||number===null||number===undefined)return 'ID-'+publicUid;
 ensure(N(number,1),'assigned identity number');
 return 'ID-'+number;
}
// Wall time is the only mode enabled in the delivery snapshot. The 50× branch is
// local arithmetic for future integration; do not alter a shared live clock.
export function electionClockMs(mode,{wallMs,gameMs}){
 ensure(mode==='wall'||mode==='game','election clock mode');
 const t=mode==='wall'?wallMs:gameMs;
 ensure(N(t),'authoritative election clock missing');
 return t;
}

export function admitStationQueue({arrivals,opensAt,closesAt,lanes,serviceMs}){
 ensure(N(opensAt)&&N(closesAt,opensAt+1)&&N(lanes,1,10000)&&N(serviceMs,1,60000)&&Array.isArray(arrivals),'station throughput inputs');
 const capacity=lanes*Math.floor(60000/serviceMs);
 const clocks=Array(lanes).fill(opensAt);
 const bucketCounts=new Map(),out=[],seen=new Set();
 for(const a of [...arrivals].sort((x,y)=>x.at-y.at||x.ordinal-y.ordinal)){
  ensure(N(a.at)&&N(a.ordinal,1)&&!seen.has(a.ordinal),'invalid or duplicate station arrival');
  seen.add(a.ordinal);
  if(a.at>=closesAt)continue;
  let lane=0;
  for(let i=1;i<lanes;i++)if(clocks[i]<clocks[lane])lane=i;
  let at=Math.max(opensAt,a.at,clocks[lane])+serviceMs;
  let b=Math.floor((at-opensAt)/60000);
  while((bucketCounts.get(b)??0)>=capacity){
   at=opensAt+(++b)*60000+serviceMs;
  }
  if(at>=closesAt)break;
  clocks[lane]=at;
  bucketCounts.set(b,(bucketCounts.get(b)??0)+1);
  out.push({ordinal:a.ordinal,at});
 }
 return {capacity,admitted:out};
}
