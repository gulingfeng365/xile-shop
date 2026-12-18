import {isolatedParkingInstanceKey} from './world63-parking-instance-key.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
const isScope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
// A deliberately isolated, read-only projection. This prototype has no
// production configuration, migration, INSERT, browser upload, or fallback
// to ephemeral presence. Its test-owned table contains already saved poses.
export async function readRecordedParking(db,{user,scope,me,clock,version,requireVehicleInstance=false}){
 if(typeof user!=='string'||!isScope(scope)||!Number.isSafeInteger(version)||version<1)return null;
 const title=activeDepotTitle({me,now:clock?.worldMs},()=>true);
 if(!title)return null;
 const durableTitle=requireVehicleInstance?isolatedParkingInstanceKey(me,title):title.key;
 if(!durableTitle)return null;
 const neutral={scope,titleKey:title.key,mode:'read-only-fixture-v1',pose:null};
 try{
  const row=await db.prepare(`SELECT x,y,heading,record_version,world_ms
   FROM world63_parked_pose_fixture WHERE actor=? AND scope=? AND title_key=? AND occupied=1`)
   .bind(user,scope,durableTitle).first();
  if(!row||!Number.isSafeInteger(row.record_version)||row.record_version<1||row.record_version>version||
    !Number.isSafeInteger(row.world_ms)||row.world_ms<0||row.world_ms>clock.worldMs||
    !Number.isSafeInteger(row.x)||row.x<0||!Number.isSafeInteger(row.y)||row.y<0||
    !Number.isFinite(row.heading)||Math.abs(row.heading)>Math.PI*2)return neutral;
  return {...neutral,pose:{x:row.x,y:row.y,heading:row.heading}};
 }catch{return neutral}
}
