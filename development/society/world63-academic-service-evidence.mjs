// Read-only server handoff. The caller binds readPermit to a fresh, scoped
// owner session. A receipt ID, a cached profile or a client request is never
// a permit. Nothing in this module can write a degree, a job or a wage.
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,160}$/.test(x);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const same=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const stamp=['epochId','worldVersion','sceneRevision','worldMs','motionMs','economyRevision'];
const grant=['purpose','pilotId','slot','id','cid','generation','enrollmentProof','revision',
 'guardianApproved','guardianReceipt','guardianExpiresAt','synthetic','formal','approved','receipt','expiresAt',...stamp];

export function check(value){if(!value)throw Error('unverified academic record')}
export function sameLearner(a,b){return same(a,b,['id','cid','generation'])}
export function receiptId(value){check(key(value));return value}

function freeze(o){
 if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o)}
 return o;
}

// gate and load come from the two reviewed owner adapters, never from
// requests. The head brackets both the evidence reads and reauthorization.
export async function readRecord({db,scope,slot,purpose,readPermit,gate,gateArgs,load}){
 try{
  const {pilotId,epoch,mode}=scope;
  check(key(pilotId)&&key(epoch)&&mode==='isolated-nonplayer-v1'&&key(slot)&&
   ['school-record','internship-review','qualification-review'].includes(purpose)&&typeof readPermit==='function');
  const target=Object.freeze({pilotId,epochId:epoch,slot,purpose});
  const one=(sql,...params)=>db.prepare(sql).bind(...params).first();
  const all=async(sql,...params)=>(await db.prepare(sql).bind(...params).all()).results;
  const head=()=>one(`SELECT h.epoch_id epochId,h.world_version worldVersion,h.scene_rev sceneRevision,
   h.world_ms worldMs,h.motion_ms motionMs,m.revision economyRevision
   FROM pop_pilot_duty_head h JOIN pop_pilot_economy_head m ON m.epoch=h.epoch_id AND m.pilot_id=?
   WHERE h.scope='private-pop-duty-d1-v1' AND h.epoch_id=? AND `+gate,pilotId,epoch,...gateArgs);
  const h=Object.freeze(await head());
  check(h?.epochId===epoch&&positive(h.worldVersion)&&positive(h.worldMs)&&positive(h.sceneRevision));
  const permit=async()=>{
   const p=Object.freeze({...await readPermit(h,target)});
   check(p.approved===true&&p.formal===false&&p.synthetic===true&&same(p,h,stamp)&&
    same(p,target,Object.keys(target))&&positive(p.revision)&&key(p.id)&&key(p.cid)&&positive(p.generation)&&
    key(p.enrollmentProof)&&key(p.receipt)&&positive(p.expiresAt)&&p.expiresAt>h.worldMs);
   return p;
  };
  const p=await permit();
  const record=await load({one,all,head:h,p});
  check(record&&record.source&&record.course&&record.practice!==undefined);
  if(purpose==='internship-review')check(record.practice?.passed===true);
  if(purpose==='qualification-review')check(record.qualification?.graduated===true);
  check(same(p,await permit(),grant)&&same(h,await head(),stamp));
  return freeze({...record,asOf:{...h},pilotId,slot,purpose,
   learner:{id:p.id,cid:p.cid,generation:p.generation},synthetic:true,formal:false,coordinationOnly:true,
   grantsJob:false,grantsLicense:false,grantsExperience:false,payable:false,paid:0});
 }catch{return null}
}
