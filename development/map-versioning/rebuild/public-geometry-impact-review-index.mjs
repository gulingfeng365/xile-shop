// Source-only public geometry review index. Not an authority for private
// owners, collision, position synchronization, relocation or map activation.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)},enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const OWNER='820ef3faa7452d97f94be23bb119296fa78f1c27230a9aa6ebb73f18b36381e9',CELL=2048;
const flags=Object.freeze({sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,mayRejectPositionSave:false,mayFreezeMovement:false,mayRelocate:false,actualPrivateOwnerCount:null,actualCollision:null});
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const validBounds=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>=0&&b[3]>=0;
const contains=(b,x,y)=>b!==null&&x>=b[0]&&y>=b[1]&&x<=b[0]+b[2]&&y<=b[1]+b[3];
const kindOrder={B:0,D:1,P:2};
const summarizeRecord=r=>({kind:r[0],publicId:r[1],originalPlotId:r[2],oldConservativeBounds:r[3]===null?null:[...r[3]],newConservativeBounds:[...r[4]],originalObject:r[3]!==null,unassignedNewParkingGeometry:r[0]==='P'&&r[3]===null,oldPublicGeometryDigest:r[5],newPublicGeometryDigest:r[6]});
function buildDistrict(row){
 const objects=new Map(),lots=new Map(),buckets=new Map(),large=new Set(),noDuplicates=new Set();
 const mark=(key,b,side)=>{if(!b)return;const minx=Math.floor(b[0]/CELL),miny=Math.floor(b[1]/CELL),maxx=Math.floor((b[0]+b[2])/CELL),maxy=Math.floor((b[1]+b[3])/CELL);const n=(maxx-minx+1)*(maxy-miny+1);if(n>4096){large.add(key);return;}ck(n>0&&Number.isSafeInteger(n),'invalid public bounds cell count');for(let j=miny;j<=maxy;j++)for(let i=minx;i<=maxx;i++){const k=i+','+j;let v=buckets.get(k);if(!v)buckets.set(k,v=new Map());v.set(key,(v.get(key)??0)|side);}};
 for(const r of row.changes){const [kind,id,plot,b,a,bh,ah]=r,key=kind+'\0'+id;
  ck(kindOrder[kind]!==undefined&&typeof id==='string'&&id&&typeof plot==='string'&&plot&&!noDuplicates.has(key)&&validBounds(a)&&(b===null||validBounds(b))&&/^[a-f0-9]{64}$/.test(ah)&&((b!==null&&/^[a-f0-9]{64}$/.test(bh))||(b===null&&bh===null)),'bad original public object');noDuplicates.add(key);
  ck((kind==='B'||kind==='D')?b!==null&&id===plot:typeof id==='string'&&id.startsWith('bay/'+plot+'/'),'bad typed public identity');
  objects.set(key,r);if(!lots.has(plot))lots.set(plot,[]);lots.get(plot).push(key);mark(key,b,1);mark(key,a,2);
 }
 const routes=row.retainedReferenceLocators.map(x=>[...x]);ck(routes.length===row.counts.routeReferenceRecords&&new Set(routes.map(x=>JSON.stringify(x))).size===routes.length,'bad source route locator coverage');return {objects,lots,buckets,large,routes,streets:[...row.streetReviewIds]};
}
export function createPublicGeometryImpactReviewIndex({ownerManifestBytes,readStateGzip}){
 ck(sha(ownerManifestBytes)===OWNER&&typeof readStateGzip==='function','wrong exact public owner manifest');const m=JSON.parse(ownerManifestBytes);
 ck(m.sourceOnly===true&&m.signedMap===false&&m.mayActivate===false&&m.formalWriteAuthorized===false&&m.actualPrivateOwnerCount===null&&m.actualPrivatePlayerPositionCount===null&&m.shards.length===12,'unexpected public source authority');
 const districts=new Map(),global=new Set();let records=0,oldObjects=0,newPlanning=0,publicOriginalLots=0,routeRefs=0,bucketEntries=0,large=0;
 for(const shard of m.shards){const gz=readStateGzip(shard.state);ck(sha(gz)===shard.gzipSHA,'wrong exact state gzip');const raw=gunzipSync(gz);ck(sha(raw)===shard.rawSHA,'wrong exact state raw');const d=JSON.parse(raw);ck(d.state===shard.state&&d.districts.length===shard.districts&&d.sourceOnly===true&&d.signedMap===false&&d.mayActivate===false&&d.formalWriteAuthorized===false,'wrong state scope');
  for(const row of d.districts){ck(!districts.has(row.district)&&row.actualAffectedPrivateOwners===null&&row.actualPropertyOrParkingRights===null&&row.actualPositionMigration===null&&row.changes.length===row.counts.publicChangeRecords,'bad public district scope');const idx=buildDistrict(row);districts.set(row.district,idx);records+=idx.objects.size;routeRefs+=idx.routes.length;large+=idx.large.size;for(const b of idx.buckets.values())bucketEntries+=b.size;
   for(const [k,r] of idx.objects){ck(!global.has(k),'duplicate national public object');global.add(k);if(r[3]===null)newPlanning++;else oldObjects++;}
   for(const keys of idx.lots.values())if(keys.some(k=>idx.objects.get(k)[3]!==null))publicOriginalLots++;
  }
 }
 ck(districts.size===296&&records===m.counts.publicChangeRecords&&newPlanning===m.counts.newUnassignedParkingGeometry&&routeRefs===m.counts.routeReferenceRecords,'national source index counts mismatch');
 const summary=Object.freeze({...flags,ownerManifestSHA:OWNER,publicDistricts:districts.size,publicChangeRecords:records,existingPublicObjectKeys:oldObjects,publicLotsWithExistingChange:publicOriginalLots,newUnassignedParkingGeometry:newPlanning,sourceRouteReferenceRecords:routeRefs,bucketCellUnits:CELL,bucketRecordReferences:bucketEntries,largeConservativeFallbacks:large});
 const lookup=id=>{ck(typeof id==='string'&&districts.has(id),'unknown exact source district');return districts.get(id);};
 return Object.freeze({summary,
  // Query an exact public lot, never a person, vehicle identity or ownership.
  publicLot(district,publicPlotId){ck(typeof publicPlotId==='string'&&publicPlotId,'public plot key required');const d=lookup(district),hits=(d.lots.get(publicPlotId)??[]).map(k=>summarizeRecord(d.objects.get(k))).sort((a,b)=>kindOrder[a.kind]-kindOrder[b.kind]||cmp(a.publicId,b.publicId));return {...flags,publicPlotId,changes:hits,existingPublicReviewKeys:hits.filter(x=>x.originalObject).map(x=>[x.kind,x.publicId]),newPlanningKeys:hits.filter(x=>x.unassignedNewParkingGeometry).map(x=>x.publicId)};},
  // Conservative source-review locator only; must NOT be used as a position
  // validity rule or an actual wall collision/relocation check.
  publicCoordinate(district,x,y){ck(Number.isSafeInteger(x)&&Number.isSafeInteger(y),'public integer coordinate required');const d=lookup(district),bucket=d.buckets.get(Math.floor(x/CELL)+','+Math.floor(y/CELL)),keys=new Set([...(bucket?.keys()??[]),...d.large]),hits=[];for(const k of keys){const r=d.objects.get(k),old=contains(r[3],x,y),next=contains(r[4],x,y);if(old||next)hits.push({kind:r[0],publicId:r[1],originalPlotId:r[2],matchesOldConservativeBounds:old,matchesNewConservativeBounds:next,unassignedNewParkingGeometry:r[0]==='P'&&r[3]===null});}hits.sort((a,b)=>kindOrder[a.kind]-kindOrder[b.kind]||cmp(a.publicId,b.publicId));return {...flags,district,hits,exactPhysicalClearanceProven:false};},
  districtRouteReview(district){const d=lookup(district);return {...flags,district,originalSourceLocators:d.routes.map(x=>[...x]),originalStreetReviewIds:[...d.streets],exactActualRouteClearanceProven:false};}
 });
}
