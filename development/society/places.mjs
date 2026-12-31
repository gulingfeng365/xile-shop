import {makeCityPlace} from '../../site/city2d-place.js';

function stateFor(job){
 if(job.kind==='remove')return job.phase==='done'?'removed':job.phase==='building'?'demolishing':'active';
 if(job.phase!=='done')return null;
 return job.place?.use==='residential'?'available':'active'
}

export function placeSnapshot(s={}){
 const entries=new Map();
 const add=(raw,state)=>{
  if(!raw)return;
  try{
   const place=makeCityPlace({...raw,state});
   const old=entries.get(place.buildingId);
   if(!old||old.revision<place.revision||old.revision===place.revision&&place.state==='removed')entries.set(place.buildingId,place)
  }catch{}
 };
 for(const job of Object.values(s.works||{})){
  if(job.slot===4)continue;
  for(const old of job.placeHistory||[])add(old,'removed');
  const state=stateFor(job);
  if(state)add(job.place,state)
 }
 for(const entry of Object.values(s.development||{})){
  if(entry.phase!=='open'||!entry.place)continue;
  add(entry.place,entry.place.use==='residential'?'available':'active')
 }
 return [...entries.values()].sort((a,b)=>a.settlementId.localeCompare(b.settlementId)||a.buildingId.localeCompare(b.buildingId))
}
