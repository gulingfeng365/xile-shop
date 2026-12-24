// Read-only positive evidence partitions. Explicitly enable an additional
// partition only after the corresponding regional data source is installed
// and audited. None of them can promote incomplete coverage to complete.
import {withCivicObstacles} from './world63-civic-obstacles.mjs';
import {withParkedEvidence} from './world63-parked-obstacles.mjs';
import {withCommuterFeet} from './world63-commuter-feet.mjs';

export function regionalEvidenceConfig(env){
 const parking=env?.WORLD63_REGION_PARKING_EVIDENCE;
 const commuters=env?.WORLD63_REGION_COMMUTER_EVIDENCE;
 if(parking!==undefined&&parking!=='r78-approved-v1'||
    commuters!==undefined&&!['city0-roster-v1','city0-roster-v2'].includes(commuters))return null;
 return Object.freeze({parking:parking==='r78-approved-v1',commuters:commuters==='city0-roster-v2'?2:commuters==='city0-roster-v1'});
}
export function regionalSceneReader(env,world,external){
 const config=regionalEvidenceConfig(env);
 if(!config||typeof external!=='function')return async()=>null;
 let read=withCivicObstacles(env.XILE_DB,external);
 if(config.parking)read=withParkedEvidence(env.XILE_DB,world,read);
 if(config.commuters)read=withCommuterFeet(env.XILE_DB,read,config.commuters===2?2:1);
 return read;
}
