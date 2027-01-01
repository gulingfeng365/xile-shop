// Additive candidate for the reviewed regional first-observation installation.
// Never invokes DDL. Existing family traffic/park receipt triggers stay intact.
// BEFORE INSERT finds every prior UNIQUE conflict, including INSERT OR REPLACE
// with recursive_triggers=OFF. Lease guard on the original watermark update
// aborts the entire real owner batch; no bypass for family movement.
const live='world63_family_vehicle_live_v1',npc='society_npc_economic_principals';
const get=(n,path,col='detail')=>"json_extract("+n+"."+col+",'"+path+"')";
const liveEpoch=n=>[get(n,'$.binding.epochId'),get(n,'$.binding.epochAt')];
const parkEpoch=n=>[n+'.epoch_id',n+'.epoch_at'];
const sameEpoch=(e,a,t)=>"((typeof("+e+")<>'text' OR typeof("+a+")<>'integer') OR ("+t+".epoch_id="+e+" AND "+t+".epoch_at="+a+"))";
const badInt=v=>"typeof("+v+")<>'integer'";
const badNumber=v=>"typeof("+v+") NOT IN ('integer','real')";
function moving(n,t){
 const [e,a]=liveEpoch(n),current=[get(n,'$.trip.motion.pose.x'),get(n,'$.trip.motion.pose.y')],prior=[get(n,'$.previousMotion.x'),get(n,'$.previousMotion.y')];
 const x=axis=>{const i=axis==='x'?0:1,u=current[i],v="CASE WHEN "+n+".seq>0 THEN "+prior[i]+" ELSE "+u+" END";
  return [t+".min_"+axis+"<=max("+u+","+v+")+118",t+".max_"+axis+">=min("+u+","+v+")-118"].join(' AND ')};
 const unknown=[...current.map(badInt),...prior.map(p=>"("+n+".seq>0 AND "+badInt(p)+")")].join(' OR ');
 return "("+n+".stage='driving' AND "+sameEpoch(e,a,t)+" AND (("+unknown+") OR ("+x('x')+" AND "+x('y')+")))"
}
function parked(n,t){
 const [e,a]=parkEpoch(n),x=get(n,'$.caravan.vehicleParking.pose.x','actor_json'),y=get(n,'$.caravan.vehicleParking.pose.y','actor_json');
 return "("+get(n,'$.caravan.vehicleParking.status','actor_json')+"='parked' AND "+sameEpoch(e,a,t)+" AND ("+badNumber(x)+" OR "+badNumber(y)+" OR ("+t+".min_x<="+x+"+1024 AND "+t+".max_x>="+x+"-1024 AND "+t+".min_y<="+y+"+1024 AND "+t+".max_y>="+y+"-1024)))"
}
const conflictLive="prior.vehicle_id=NEW.vehicle_id OR prior.owner=NEW.owner OR prior.driver=NEW.driver";
const conflictNpc="prior.principal_key=NEW.principal_key OR (prior.epoch_id=NEW.epoch_id AND prior.epoch_at=NEW.epoch_at AND prior.ordinal=NEW.ordinal) OR (prior.cid=NEW.cid AND prior.generation=NEW.generation)";
const changed=(fields)=>fields.map(v=>"("+v.replaceAll('@.','OLD.')+" IS NOT "+v.replaceAll('@.','NEW.')+")").join(' OR ');
const rule=(table,predicate,unique,fields,category,name)=>{
 const rules=[];
 for(const event of ['INSERT','UPDATE','DELETE']){
  const hit=t=>{const prior=event==='INSERT'?"EXISTS(SELECT 1 FROM "+table+" prior WHERE ("+unique+") AND "+predicate('prior',t)+")":predicate('OLD',t);
   return event==='DELETE'?prior:"("+prior+" OR "+predicate('NEW',t)+")"};
  const when=event==='UPDATE'?" WHEN "+changed(fields):"";
  rules.push("CREATE TRIGGER "+name+"_"+event.toLowerCase()+"_v2 BEFORE "+event+" ON "+table+when+" BEGIN\n"+
    " UPDATE world63_region_observation_v1 SET valid=0 WHERE valid=1 AND "+hit("world63_region_observation_v1")+";\n"+
    " UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE valid=1 AND category='"+category+"' AND "+hit("world63_region_source_watermark_v1")+";\nEND");
 }
 return rules;
};
export function familyRegionalObservationDDL(){
 return [...rule(live,moving,conflictLive,['@.vehicle_id','@.owner','@.driver','@.grant_request','@.stage','@.seq','@.detail'],'private-commercial-moving','world63_region_family_live_fence'),
 ...rule(npc,parked,conflictNpc,['@.principal_key','@.epoch_id','@.epoch_at','@.ordinal','@.cid','@.generation',
 "json_extract(@.actor_json,'$.caravan.vehicleParking')","json_extract(@.actor_json,'$.caravan.vehicleInstanceId')","json_extract(@.actor_json,'$.caravan.model')"],
 'registered-parked','world63_region_family_npc_park_fence')];
}
