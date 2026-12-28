// Optional read-only aggregate for the existing authenticated public population
// report. The named RPC remains internal; never expose household, money or
// owner statistics. Cached data is a closed model day, not live formal activity.
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5';
const mode='owner-approved-model-region-v1';
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const epoch=x=>/^national-initial-world\.formal\.v[12]$/.test(x??'');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const publicFields=['population','households','employedNow','jobseekers','minor','retired','worked','resting','paidShifts','newHires','separations','commuteLegs','busRiders','shoppers','workMeals','schoolMeals','homeCooked','restaurantMeals','deliveryMeals','communityMeals'];
const key=q=>JSON.stringify([q.epochId,q.epochAt,q.worldVersion,q.worldMs,q.root]);
const equal=(a,b)=>!!a&&!!b&&Object.keys(b).every(k=>a[k]===b[k]);
export function createPublicModelRegionReader({buildLayer,territories,readHead,now=Date.now,ttlMs=2000,timeoutMs=1000}={}){
 if(typeof buildLayer!=='function'||typeof readHead!=='function'||!Array.isArray(territories)||!nat(ttlMs)||ttlMs>2000||!nat(timeoutMs)||timeoutMs>1000||!timeoutMs)return null;
 const regionIds=new Set(territories.map(t=>t.id));if(regionIds.size!==372)return null;
 let last=null,pending=null;
 async function load(service,q,active){
  let timer;
  try{
   const result=await Promise.race([Promise.resolve(service.readEconomy(q)),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),timeoutMs)})]);
   if(!active()||result?.schema!=='xl5-official-model-economy-rpc-v1'||result.formal!==false||result.modelOnly!==true||
    result.readOnly!==true||!equal(result.head,q)||result.model?.root!==root)return null;
   const model=buildLayer(q,{territories,formal:null,model:result.model,area:'YD'})?.model;
   if(!model?.available||model.formal!==false||model.modelOnly!==true||model.root!==root||!hash(model.seal)||!nat(model.day)||!model.day||
    !nat(model.through)||model.through>q.worldMs||model.lagGameMs!==q.worldMs-model.through||!Array.isArray(model.regions)||model.regions.length!==372)return null;
   const rows=new Map();
   for(const r of model.regions){
    if(!regionIds.has(r.id)||rows.has(r.id)||!publicFields.every(k=>nat(r[k])))return null;
    rows.set(r.id,Object.freeze(Object.fromEntries(publicFields.map(k=>[k,r[k]]))));
   }
   return {seal:model.seal,day:model.day,through:model.through,lagGameMs:model.lagGameMs,source:model.source,rows};
  }catch{return null}finally{if(timer!==undefined)clearTimeout(timer)}
 }
 return async function attach(report,env){
  const service=env?.WORLD63_NATIONAL_LIFE_ECONOMY;
  const active=()=>env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&
    env.WORLD63_NATIONAL_LIFE_PUBLIC_REGION===mode&&service===env.WORLD63_NATIONAL_LIFE_ECONOMY;
  if(!active()||typeof service?.readEconomy!=='function'||report?.section!=='population'||report.ok!==true||report.readOnly!==true||
   !regionIds.has(report.area)||!nat(report.asOf?.version)||!nat(report.asOf?.worldMs)||!nat(report.asOf?.elapsedMs)||
   report.asOf.elapsedMs>report.asOf.worldMs||!nat(report.cohort?.modelPopulation))return report;
  try{
   const h=await readHead(env);
   if(!active()||!epoch(h?.epochId)||h.epochAt!==report.asOf.worldMs-report.asOf.elapsedMs||h.worldVersion!==report.asOf.version||h.worldMs!==report.asOf.worldMs)return report;
   const q={epochId:h.epochId,epochAt:h.epochAt,worldVersion:h.worldVersion,worldMs:h.worldMs,root},k=key(q),t=now();
   let snapshot,cached=false;
   if(last?.service===service&&last.k===k&&nat(t-last.at)&&t-last.at<ttlMs){snapshot=last.snapshot;cached=true}
   else{
    if(pending?.service===service&&pending.k===k){snapshot=await pending.promise;cached=true}
    else {
     const p={service,k,promise:load(service,q,active)};pending=p;
     try{snapshot=await p.promise;if(snapshot&&active()&&pending===p)last={service,k,at:now(),snapshot}}finally{if(pending===p)pending=null}
    }
   }
   if(!active()||!snapshot||!equal(await readHead(env),h)||!active())return report;
   const row=snapshot.rows.get(report.area);if(!row||row.population!==report.cohort.modelPopulation)return report;
   return {...report,modelActivity:{schema:'world63-public-closed-model-activity-v1',source:'national-settled-model-v1',
    formal:false,modelOnly:true,actualAssignment:false,readOnly:true,area:report.area,day:snapshot.day,throughWorldMs:snapshot.through,
    asOfWorldMs:q.worldMs,modelLagGameMs:snapshot.lagGameMs,seal:snapshot.seal,cached,counts:{...row}}};
  }catch{return report}
 };
}
