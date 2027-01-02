// Source-only national measured signal planning prescreen. No game or owner integration.
// Only actual signed raw district bytes are accepted; this classifies four-block
// corner geometry, NOT real road classes, collision clearance or a signal site.
import {createHash} from 'node:crypto';
export const manifestDigest='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27';
const hash=s=>createHash('sha256').update(s).digest('hex');
const bytes=s=>Buffer.byteLength(s);
const W=20829,H=22901,coreJ=11593,key=(i,j)=>10000+j*W+i;
const point=(i,j)=>[i*840+420,j*720-(j>coreJ?160:0)+(j===coreJ?0:160)+280];
const ok=(i,j)=>Number.isSafeInteger(i)&&Number.isSafeInteger(j)&&i>=0&&j>=0&&i<W&&j<H;
const stop=reason=>({status:'unverified',reason,maySign:false,mayDeploy:false,officialSignal:false,formalWrites:0});
export function signedManifest(raw){
 if(typeof raw!=='string'||hash(raw)!==manifestDigest)throw Error('original manifest exact bytes required');
 const m=JSON.parse(raw);
 if(m.revision!=='xl-map-02-05f56dbbb7a3b6f9ac5af2f9'||m.districts.length!==296||new Set(m.districts.map(x=>x.id)).size!==296)throw Error('manifest scope');
 return m;
}
function geometry(data,expected){
 if(data.district!==expected.id||data.city!==expected.city||data.state!==expected.state||!Array.isArray(data.places))return stop('wrong district identity');
 const occupancy=new Map(),corners=new Map(),places=new Set();
 let blocks=0;
 for(const p of data.places){
  if(!p||typeof p.id!=='string'||places.has(p.id)||!Array.isArray(p.blocks))return stop('invalid place');
  places.add(p.id);
  for(const row of p.blocks){
   if(!Array.isArray(row)||row.length<8)return stop('invalid original block');
   const [i,j,nx,ny]=row;
   if(!ok(i,j)||!ok(i+nx,j+ny)||!Number.isSafeInteger(nx)||!Number.isSafeInteger(ny)||nx<1||ny<1||nx>8||ny>8)return stop('unknown block geometry');
   const id=key(i,j);
   for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++){const n=key(x,y);if(occupancy.has(n))return stop('overlapping source blocks');occupancy.set(n,{id,place:p.id})}
   // Exact block corners. Mask quadrants relative to the shared node.
   for(const [x,y,q] of [[i,j,0],[i+nx,j,1],[i,j+ny,2],[i+nx,j+ny,3]]){
    const k=key(x,y),a=corners.get(k)??{i:x,j:y,rows:[]};a.rows.push({id,place:p.id,q});corners.set(k,a);
   }
   blocks++;
  }
 }
 const candidates=[];
 for(const [k,c] of corners){
  const a=c.rows;if(a.length!==4||new Set(a.map(x=>x.q)).size!==4||new Set(a.map(x=>x.id)).size!==4||new Set(a.map(x=>x.place)).size!==1)continue;
  const {i,j}=c;
  if(i<1||j<1||i>=W-1||j>=H-1)continue;
  if(![[i,j],[i-1,j],[i,j-1],[i-1,j-1]].every(([x,y],q)=>occupancy.get(key(x,y))?.id===a.find(z=>z.q===q)?.id))continue;
  candidates.push({junctionId:'junction-'+k,center:point(i,j),place:a[0].place,blockKeys:a.sort((u,v)=>u.q-v.q).map(x=>x.id)});
 }
 candidates.sort((a,b)=>Number(a.junctionId.slice(9))-Number(b.junctionId.slice(9)));
 return {status:'geometry-prescreen-only',district:expected.id,blocks,places:places.size,geometricCorners:candidates.length,
  candidateDigest:hash(JSON.stringify(candidates)),candidateSample:candidates.slice(0,3),
  roadLevelVerified:false,roadClassVerified:false,existingFacilityAbsenceVerified:false,stationOrUndergroundClearanceVerified:false,
  actualSegmentTurnAndCrossingVerified:false,eligiblePlans:0,officialSignal:false,maySign:false,mayDeploy:false,formalWrites:0};
}
export function reviewDistrict(raw,expected){
 if(!expected||typeof raw!=='string'||bytes(raw)!==expected.bytes||hash(raw)!==expected.digest)return stop('district raw pin mismatch');
 return geometry(JSON.parse(raw),expected);
}
export function reviewNation(manifestRaw,readRaw){
 const m=signedManifest(manifestRaw),rows=m.districts.map(x=>{let result;try{result=reviewDistrict(readRaw(x.id),x)}catch{result=stop('district raw missing or unreadable')}return {id:x.id,rawDigest:x.digest,result}});
 const covered=rows.filter(x=>x.result.status==='geometry-prescreen-only');
 return {sourceOnly:true,manifestDigest,requiredDistricts:296,verifiedDistricts:covered.length,unknownDistricts:296-covered.length,
  geometryCorners:covered.reduce((n,x)=>n+x.result.geometricCorners,0),geometryCountBasis:'district-local occurrences; not national deduplicated installations',eligiblePlans:0,officialSignal:false,maySign:false,mayDeploy:false,formalWrites:0,rows};
}
