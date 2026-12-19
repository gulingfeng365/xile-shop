// The fixture's final role/home write scope. Not a release approval or DB API.
// The result comes from actual writeState SQL + parameters, not the caller's
// label. This role/home-only profile intentionally does not cover parking.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {writeState} from '../development/society/storage.mjs';
import {shiftMs} from '../site/city2d-jobs.js';

const receiptSql='INSERT INTO society_receipts VALUES(?,?,?,?,?,?)';
const entitySql=`INSERT OR REPLACE INTO society_entities(kind,entity_id,revision,body)
   SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),?,json_extract(value,'$[2]')
   FROM json_each(?)`;
const headSql='INSERT OR REPLACE INTO society_world VALUES(1,?,?)';
const useMemoryShapes={prepare(sql){return {bind(...args){return {sql,args}}}}};
const epochIds=new Set(['national-initial-world.formal.v1','national-initial-world.formal.v2']);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(v);
const n=v=>Number.isSafeInteger(v)&&v>=0;
const denied=reason=>Object.freeze({ok:false,reason});
const parse=s=>{try{return typeof s==='string'?JSON.parse(s):undefined}catch{return undefined}};
const layoutKey=(uid,cid,gen,epoch,lease)=>createHash('sha256').update(
 JSON.stringify([uid,cid,gen,epoch.request_id,epoch.world_ms,lease.unit,lease.until])).digest('hex');
const headFrom=state=>{
 const head={...state,format:2};
 for(const k of ['firms','npcs','cases','projects','people'])delete head[k];
 return head;
};

export function planIsolatedRoleLeaseBatch({nextState,previous,version,uid,event,command,now}){
 return [useMemoryShapes.prepare(receiptSql).bind(uid,'isolated-lineage-home:'+event,command,0,version+1,now),
  ...writeState(useMemoryShapes,nextState,version+1,previous)];
}

export function proveIsolatedRoleLeaseWriteScope({before,version,uid,event,newCid,epoch,now,batch}={}){
 const old=before?.people?.[uid],lease=old?.lease,row=old?.leasedHomeBuild;
 if(before?.format!==2||!id(uid)||!id(event)||!id(old?.cid)||!id(newCid)||old.cid===newCid||
   !n(version)||version<1||version>=Number.MAX_SAFE_INTEGER||!n(old.generation)||old.generation<1||
   old.generation>=Number.MAX_SAFE_INTEGER||!epochIds.has(epoch?.request_id)||
   epoch.command!=='initial-national-world'||!n(epoch.world_ms)||!n(now)||now<epoch.world_ms||!n(before.tick)||
   !(old.deceased===true||old.lifeStatus==='deceased'||old.incident?.stage==='dead'))return denied('old-to-new-boundary');
 if(!n(lease?.unit)||!n(lease?.city)||!n(lease?.until)||lease.until<=Math.max(before.tick,Math.floor(now/shiftMs))||
    !n(row?.revision)||row.revision<1||!Object.hasOwn(row,'diff')||
    row.leaseKey!==layoutKey(uid,old.cid,old.generation,epoch,lease))return denied('effective-lease-proof');
 if(!Array.isArray(batch)||batch.length!==3||
   !batch.every((x,i)=>x?.sql===[receiptSql,entitySql,headSql][i]&&Array.isArray(x.args)&&
    x.args.length===[6,2,2][i]))return denied('extra-or-unknown-statements');
 const expectedReceipt={type:'isolatedLineageHome',event,world:'isolated-lineage-home',
  epoch:epoch.request_id,epochMs:epoch.world_ms,fromCid:old.cid,toCid:newCid,generation:old.generation+1,
  lease:[lease.city,lease.unit,lease.until]};
 const [receipt,body,head]=batch.map(x=>x.args),v=version+1;
 if(receipt[0]!==uid||receipt[1]!=='isolated-lineage-home:'+event||receipt[3]!==0||receipt[4]!==v||
    receipt[5]!==now||!isDeepStrictEqual(parse(receipt[2]),expectedReceipt))return denied('receipt-scope-or-nonzero');
 const entities=parse(body[1]),target=entities?.[0];
 if(body[0]!==v||!Array.isArray(entities)||entities.length!==1||!Array.isArray(target)||target.length!==3||
    target[0]!=='people'||target[1]!==uid)return denied('non-role-entity-write');
 const proposed=parse(target[2]);
 if(!proposed||proposed.cid!==newCid||proposed.generation!==old.generation+1)return denied('wrong-transition-direction');
 if(!isDeepStrictEqual(proposed.lease,lease))return denied('unapproved-lease-change');
 const expect=structuredClone(old);
 expect.cid=newCid;expect.generation=old.generation+1;expect.health=100;
 delete expect.incident;delete expect.lifeStatus;delete expect.deceased;
 expect.leasedHomeBuild.leaseKey=layoutKey(uid,newCid,expect.generation,epoch,lease);
 if(!isDeepStrictEqual(proposed,expect))return denied('other-character-or-layout-write');
 if(head[0]!==v||!isDeepStrictEqual(parse(head[1]),headFrom(before)))return denied('other-world-write');
 // The tuples below are frozen copies of exactly the accepted parameters.
 // No changes from the draft can slip in after this proof.
 const exact=Object.freeze(batch.map(x=>Object.freeze({sql:x.sql,args:Object.freeze([...x.args])})));
 return Object.freeze({ok:true,steps:exact});
}
