import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';

// Offline only. The caller must supply already verified world/session data and
// an authoritative complete current occupancy snapshot. No fetch, database, or API.
const own=(o,k)=>Object.hasOwn(o,k);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const name=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const digest=v=>createHash('sha256').update(JSON.stringify(v),'utf8').digest('hex');
const eligible=p=>plain(p)&&!p.suspended&&!p.incident&&p.lifeStatus!=='deceased'&&p.deceased!==true&&
 Number.isSafeInteger(p.generation)&&p.generation>=1;
const scope=v=>plain(v)&&name(v.uid)&&name(v.world)&&name(v.epoch?.request_id)&&integer(v.epoch?.world_ms)&&eligible(v.person);

export function prepareHomeCidBridge(prior,next,{nowTick,occupants}={}){
 if(!scope(prior)||!scope(next)||!integer(nowTick)||!Array.isArray(occupants)||
    prior.uid!==next.uid||prior.world!==next.world||
    prior.epoch.request_id!==next.epoch.request_id||prior.epoch.world_ms!==next.epoch.world_ms) return null;
 const before=prior.person,after=next.person;
 if(own(before,'cid')||before.generation!==1||!name(after.cid)||after.cid===prior.uid) return null;
 const {cid,...withoutCid}=after;
 if(!isDeepStrictEqual(before,withoutCid)) return null;
 const lease=before.lease;
 if(!plain(lease)||!integer(lease.city)||!integer(lease.unit)||!integer(lease.until)||lease.until<=nowTick) return null;
 if(occupants.some(v=>!plain(v)||!name(v.uid)||!integer(v.unit)||!integer(v.until))) return null;
 const at=occupants.filter(v=>v.unit===lease.unit&&v.until>nowTick);
 if(at.length!==1||at[0].uid!==prior.uid||at[0].until!==lease.until) return null;
 const row=before.leasedHomeBuild;
 if(!plain(row)||!integer(row.revision)||row.revision<1||!own(row,'diff')||!(row.diff===null||plain(row.diff))) return null;
 const leaseTuple=[prior.epoch.request_id,prior.epoch.world_ms,lease.unit,lease.until];
 const oldKey=digest(['legacy-owner-slot',prior.uid,...leaseTuple]);
 if(row.leaseKey!==oldKey) return null;
 const newKey=digest([next.uid,cid,after.generation,...leaseTuple]);
 if(newKey===oldKey) return null;
 const person=structuredClone(after);
 person.leasedHomeBuild.leaseKey=newKey;
 return {person,oldKey,newKey};
}
