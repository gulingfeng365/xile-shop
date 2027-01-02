// Public source-only review query specification. Does not execute D1 or read
// private IDs/positions; authorized existing owner may run exact read-only
// aggregate over current formal motion heads. Not all saves, not actual
// collision, not a migration/position gate. Cap before comparing public data.
import {createHash} from'node:crypto';import{gunzipSync}from'node:zlib';
const OWNER='820ef3faa7452d97f94be23bb119296fa78f1c27230a9aa6ebb73f18b36381e9',BOUNDS='1761702b6d5b6f05e3bc34f1850aa491f483ecebf64f6677699f354c315377fd',LIMIT=64,sha=x=>createHash('sha256').update(x).digest('hex'),ck=(v,m)=>{if(!v)throw Error(m)};
const flags=Object.freeze({sourceOnly:true,authorizesRead:false,authorizesWrite:false,mayActivate:false,mayRejectPositionSave:false,mayFreezeMovement:false,mayRelocate:false,actualMapMigrationApproval:null,actualCollision:null,actualCompletePrivateSaveInventory:null});
const within=(b,a)=>a===null||b!==null&&a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const valid=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>=0&&b[3]>=0;
export const boundedPublicMotionAggregateSQL=`WITH ep AS (
 SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
), limited AS (
 SELECT h.subject_kind kind,h.subject_key k,h.x,h.y FROM ep CROSS JOIN world63_formal_motion_heads h
 WHERE h.epoch_id=ep.request_id AND h.epoch_at=ep.world_ms ORDER BY h.subject_kind,h.subject_key LIMIT 65
), scope AS (SELECT count(*) n,(SELECT count(*) FROM ep) epoch_count FROM limited), heads AS (
 SELECT limited.* FROM limited CROSS JOIN scope WHERE scope.n<=64 AND scope.epoch_count=1
), public_bounds AS (
 SELECT json_extract(value,'$[0]') lx,json_extract(value,'$[1]') ly,json_extract(value,'$[2]') rx,
 json_extract(value,'$[3]') ry,json_extract(value,'$[4]') side FROM json_each(?1)
), hits AS (
 SELECT h.kind,h.k,MAX(CASE WHEN b.side=0 THEN 1 ELSE 0 END) old_hit,MAX(CASE WHEN b.side=1 THEN 1 ELSE 0 END) next_hit
 FROM heads h LEFT JOIN public_bounds b ON h.x BETWEEN b.lx AND b.rx AND h.y BETWEEN b.ly AND b.ry GROUP BY h.kind,h.k
) SELECT 'scope' AS kind,CASE WHEN epoch_count=1 THEN n ELSE NULL END AS n,null AS old_conservative_review,null AS new_conservative_review,null AS either_review FROM scope
 UNION ALL SELECT kind,count(*),sum(old_hit),sum(next_hit),sum(CASE WHEN old_hit=1 OR next_hit=1 THEN 1 ELSE 0 END) FROM hits GROUP BY kind ORDER BY kind`;
export function buildExactPublicMotionReviewQuery({ownerManifestBytes,readStateGzip}){
 ck(sha(ownerManifestBytes)===OWNER,'wrong exact owner public source');const m=JSON.parse(ownerManifestBytes);ck(m.sourceOnly===true&&m.signedMap===false&&m.mayActivate===false&&m.formalWriteAuthorized===false&&m.actualPrivateOwnerCount===null&&m.shards.length===12,'invalid owner scope');
 const boxes=[],ids=new Set();let sidesChecked=0,oldBoxes=0,newBoxes=0,rows=0;
 for(const s of m.shards){const gz=readStateGzip(s.state);ck(sha(gz)===s.gzipSHA,'wrong exact public gzip');const r=gunzipSync(gz);ck(sha(r)===s.rawSHA,'wrong exact public raw');const doc=JSON.parse(r);ck(doc.sourceOnly===true&&doc.signedMap===false&&doc.mayActivate===false&&doc.formalWriteAuthorized===false,'wrong public state');
  for(const d of doc.districts){ck(!ids.has(d.district)&&d.actualAffectedPrivateOwners===null&&d.actualPositionMigration===null,'bad district scope');ids.add(d.district);const by=new Map(d.changes.filter(r=>r[0]==='B').map(x=>[x[2],x]));for(const b of by.values()){ck(valid(b[3])&&valid(b[4]),'invalid building review bound');boxes.push([b[3][0],b[3][1],b[3][0]+b[3][2],b[3][1]+b[3][3],0]);boxes.push([b[4][0],b[4][1],b[4][0]+b[4][2],b[4][1]+b[4][3],1]);oldBoxes++;newBoxes++;}
   for(const r of d.changes){const b=by.get(r[2]);ck(b,'public lot lacks existing building key');for(const i of [3,4]){ck(r[i]===null||valid(r[i]),'invalid public side');ck(within(b[i],r[i]),'public side not contained; separate bound needed');sidesChecked++;}rows++;}
  }
 }
 const unique=[...new Map(boxes.map(b=>[b.join(','),b])).values()],parameter=JSON.stringify(unique);
 ck(ids.size===296&&rows===23994&&sidesChecked===47988&&oldBoxes===3539&&newBoxes===3539&&unique.length===7078&&sha(parameter)===BOUNDS,'public aggregation compaction mismatch');
 return Object.freeze({...flags,ownerManifestSHA:OWNER,publicBoundsSHA:BOUNDS,publicBoundsCount:unique.length,allPublicSidesContained:sidesChecked,oldPublicBuildingBounds:oldBoxes,newPublicBuildingBounds:newBoxes,maxMotionHeadsReviewed:LIMIT,sql:boundedPublicMotionAggregateSQL,params:Object.freeze([parameter])});
}
export function summarizeBoundedPublicMotionReview({rows,rowsRead,rowsWritten}){
 ck(Array.isArray(rows)&&rowsWritten===0&&Number.isSafeInteger(rowsRead)&&rowsRead>=0,'not observed read-only aggregate');const keys=['kind','n','old_conservative_review','new_conservative_review','either_review'];
 ck(rows.every(r=>r&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k))),'private or nonaggregate result rejected');
 const scope=rows.filter(r=>r.kind==='scope');ck(scope.length===1&&(scope[0].n===null||Number.isSafeInteger(scope[0].n)&&scope[0].n>=0&&scope[0].n<=LIMIT+1)&&scope[0].old_conservative_review===null&&scope[0].new_conservative_review===null&&scope[0].either_review===null,'invalid capped scope');
 const groups=rows.filter(r=>r.kind!=='scope'),n=scope[0].n;if(n===null){ck(groups.length===0,'unverified epoch output');return {...flags,publicBoundsSHA:BOUNDS,scope:'current-formal-motion-heads-only-unverified-epoch',boundedExceeded:false,actualHeadCount:null,rowsRead,rowsWritten,aggregate:null};}if(n>LIMIT){ck(groups.length===0,'cap bypassed');return {...flags,publicBoundsSHA:BOUNDS,scope:'current-formal-motion-heads-only-capped',boundedExceeded:true,actualHeadCount:null,rowsRead,rowsWritten,aggregate:null};}
 ck(groups.every(r=>['player','generated-npc'].includes(r.kind)&&Number.isSafeInteger(r.n)&&r.n>0&&[r.old_conservative_review,r.new_conservative_review,r.either_review].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=r.n)&&r.either_review>=Math.max(r.old_conservative_review,r.new_conservative_review)&&r.either_review<=r.old_conservative_review+r.new_conservative_review)&&new Set(groups.map(r=>r.kind)).size===groups.length&&groups.reduce((a,r)=>a+r.n,0)===n,'unverified grouped aggregate');
 return {...flags,publicBoundsSHA:BOUNDS,scope:'current-formal-motion-heads-only-not-all-saves',boundedExceeded:false,actualHeadCount:n,rowsRead,rowsWritten,aggregate:groups.map(r=>({...r}))};
}
