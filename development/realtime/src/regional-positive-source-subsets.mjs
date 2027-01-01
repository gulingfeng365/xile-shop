// Positive receipt observations only; no complete coverage, synthetic
// identities, collision authorization or display promotion. Source returns
// bounded counts/digest, never household/actor IDs or private coordinates.
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const max=128,age=2000;
const hash=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x))))].map(v=>v.toString(16).padStart(2,'0')).join('');
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]);
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN
 (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
// Exact formal head/receipt join from the existing owner. Ordinary position
// is excluded; a body without the owner receipt cannot qualify.
const headsSQL=`SELECT h.subject_kind,h.subject_key,h.cid,h.generation,h.seq,h.x,h.y,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.last_request,r.kind,r.x0,r.y0,r.payload_hash
 FROM world63_formal_motion_heads h LEFT JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key
 AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.topology_hash=h.topology_hash
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind=? AND h.x BETWEEN ? AND ? AND h.y BETWEEN ? AND ? ORDER BY h.subject_key LIMIT 129`;
const hintsSQL=`SELECT count(*) n FROM (SELECT 1 FROM society_presence p WHERE p.room='street' AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? AND p.seen BETWEEN ? AND ? LIMIT 129)`;
const motion=(path)=>"json_extract(l.detail,'"+path+"')";
const x=motion('$.trip.motion.pose.x'),y=motion('$.trip.motion.pose.y'),px=motion('$.previousMotion.x'),py=motion('$.previousMotion.y');
const vx="CASE WHEN l.seq>0 THEN "+px+" ELSE "+x+" END",vy="CASE WHEN l.seq>0 THEN "+py+" ELSE "+y+" END";
const unknown=[x,y,vx,vy].map(q=>"typeof("+q+")<>'integer'").join(' OR ');
// All matching swept live rows, not just the current point; malformed
// candidates deliberately included to avoid silently counting them clear.
const familySQL=`SELECT l.vehicle_id,l.owner,l.driver,l.grant_request,l.stage,l.seq,l.detail,k.binding keyBinding,k.expires keyExpires,k.consumed,
 g.request_id grantReceipt,g.version grantVersion,g.delta grantDelta,g.command grantCommand,
 o.body playerOwner,d.body playerDriver,n.actor_json npcOwner,m.actor_json npcDriver
 FROM world63_family_vehicle_live_v1 l
 LEFT JOIN world63_family_vehicle_keys_v1 k ON k.owner=l.owner AND k.request=l.grant_request AND k.driver=l.driver AND k.vehicle_id=l.vehicle_id
 LEFT JOIN society_receipts g ON g.actor=l.owner AND g.request_id=l.grant_request
 LEFT JOIN society_entities o ON o.kind='people' AND o.entity_id=l.owner
 LEFT JOIN society_entities d ON d.kind='people' AND d.entity_id=l.driver
 LEFT JOIN society_npc_economic_principals n ON n.principal_key=l.owner
 LEFT JOIN society_npc_economic_principals m ON m.principal_key=l.driver
 WHERE l.stage='driving' AND (typeof(${motion('$.binding.epochId')})<>'text' OR typeof(${motion('$.binding.epochAt')})<>'integer' OR
 (${motion('$.binding.epochId')}=? AND ${motion('$.binding.epochAt')}=?))
 AND ((${unknown}) OR (max(${x},${vx})+118>=? AND min(${x},${vx})-118<=? AND max(${y},${vy})+118>=? AND min(${y},${vy})-118<=?))
 ORDER BY l.vehicle_id LIMIT 129`;
const read=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
const idMatch=(p,b)=>!!p&&!!b&&p.cid===b.cid&&p.generation===b.generation;
function familyCandidate(r,scope,wall){
 const d=parse(r.detail),b=d?.binding,k=parse(r.keyBinding),m=d?.trip?.motion,pose=m?.pose,previous=d?.previousMotion;
 const p=parse(r.playerOwner??r.npcOwner),driver=parse(r.playerDriver??r.npcDriver),car=p?.caravan;
 if(!!r.playerOwner===!!r.npcOwner||!!r.playerDriver===!!r.npcDriver||
  !b||!k||!m||!pose||!p||!driver||!car||r.stage!=='driving'||!N(r.seq)||!K(r.vehicle_id)||!K(r.grant_request)||r.grantReceipt!==r.grant_request||!N(r.grantVersion,1)||r.grantVersion>scope.worldVersion||r.grantDelta!==0||!K(r.consumed)||
  !same(b,k,['epochId','epochAt','householdId','manifestId','topologyHash','id','purchased','plate','model','city'])||!same(b,scope,['epochId','epochAt','topologyHash'])||
  !idMatch(p,b.owner)||!idMatch(driver,b.driver)||!idMatch(b.owner,k.owner)||!idMatch(b.driver,k.driver)||
  car.vehicleInstanceId!==r.vehicle_id||b.id!==r.vehicle_id||car.vehicleParking?.status!=='driving'||car.vehicleParking.revision!==b.revision||
  car.model!==b.model||car.plate!==b.plate||car.purchased!==b.purchased||!Number.isFinite(car.condition)||car.condition<=0||!N(car.insuredUntil)||car.insuredUntil<=scope.worldMs||
  !N(r.keyExpires)||!N(d.expires)||d.expires!==r.keyExpires||d.expires<=scope.worldMs||
  !N(m.seen,1)||m.seen>wall()||wall()-m.seen>=age||!Number.isSafeInteger(pose.x)||!Number.isSafeInteger(pose.y)||!Number.isFinite(pose.angle)||
  r.seq>0&&(!Number.isSafeInteger(previous?.x)||!Number.isSafeInteger(previous?.y)||!N(previous?.seen,1)||previous.seen>=m.seen))return null;
 return {row:r,scope,car,driver,pose,previous:r.seq>0?previous:null,motion:m}
}
export function createRegionalPartialReader({readOwnRegisteredObservation=null,verifyFamilyCabin=null,wall=Date.now}={}){
 async function inspect(env,{scope,rect,context}){
  const db=env?.XILE_DB;
  if(!db?.prepare||!scope||!K(scope.epochId)||!N(scope.epochAt,1)||!N(scope.worldVersion,1)||!N(scope.worldMs,scope.epochAt)||!H(scope.topologyHash)||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isSafeInteger)||rect[0]>rect[2]||rect[1]>rect[3]||rect[2]-rect[0]>720||rect[3]-rect[1]>720)return null;
  const [minX,minY,maxX,maxY]=rect;
  const args=[minX,maxX,minY,maxY],seen=wall();
  async function frame(){try{
   const [world,players,npcs,hints,family]=await Promise.all([
    db.prepare(worldSQL).first(),read(db,headsSQL,scope.epochId,scope.epochAt,'player',...args),read(db,headsSQL,scope.epochId,scope.epochAt,'generated-npc',...args),
    db.prepare(hintsSQL).bind(...args,seen-7000,seen).first(),
    read(db,familySQL,scope.epochId,scope.epochAt,minX,maxX,minY,maxY)
   ]);
   return {world,players,npcs,hints,family};
  }catch{return null}}
  const f=await frame();if(!f||!same(f.world,scope,['epochId','epochAt','worldVersion','worldMs'])||!f.players||!f.npcs||!f.family)return null;
  const heads=[...f.players,...f.npcs],valid=heads.filter(h=>H(h.payload_hash)&&h.topology_hash===scope.topologyHash&&N(h.real_ms,1)&&h.real_ms<=seen&&h.world_version<=scope.worldVersion);
  const actualFormal=heads.length<=max&&valid.length===heads.length?valid.filter(h=>seen-h.real_ms<age):null;
  let acceptedFamily=0,unverifiedFamily=f.family.length;
  if(f.family.length<=max&&typeof verifyFamilyCabin==='function')for(const row of f.family){
   const q=familyCandidate(row,scope,wall);if(!q)continue;
   try{const evidence=await verifyFamilyCabin(env,q,context);
    // Existing private owner must independently verify the actual live row;
    // this positive subset never implies all road bodies.
    if(evidence?.verified===true&&evidence.vehicleKey===row.vehicle_id&&evidence.sequence===row.seq&&evidence.pose?.x===q.pose.x&&evidence.pose?.y===q.pose.y&&evidence.pose?.angle===q.pose.angle){acceptedFamily++;unverifiedFamily--}
   }catch{}
  }
  let registered=null;
  if(typeof readOwnRegisteredObservation==='function')try{const v=await readOwnRegisteredObservation(env,scope,rect,context);if(v?.complete===false&&v.lease==null&&N(v.verifiedCount))registered=v.verifiedCount}catch{}
  const after=await frame();
  if(!after||!eq(f,after)||wall()-seen>age)return null;
  return {source:'regional-positive-source-subset-v2',complete:false,lease:null,rightsAuthority:false,scope,
   formalMotion:{freshReceiptCount:actualFormal===null?null:actualFormal.length,examined:heads.length,receiptDigest:actualFormal===null?null:await hash(actualFormal)},
   ordinaryStreet:{presenceHints:f.hints?.n??null,positionAuthority:false},
   privateCommercialMoving:{familyLiveCandidates:f.family.length<=max?f.family.length:null,verifiedFamilySubset:f.family.length<=max&&typeof verifyFamilyCabin==='function'?acceptedFamily:null,unverifiedFamily:f.family.length<=max?unverifiedFamily:null,verifiedRegisteredSubset:registered,complete:false},
   publicTransit:{complete:false,count:null},registeredParked:{complete:false,count:null},closuresSignals:{complete:false,count:null},writes:0}
 }
 return {inspect}
}
