// Source-only comparison of historical #1526 plans with currently pinned signed public map.
// Missing old door never proves vacant land. The current freight district is a bounded
// positive-overlap probe, not proof of where the historical parcel is legally situated.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex'),bytes=s=>Buffer.byteLength(s);
export const pins=Object.freeze({manifest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',directory:'a1b4c3f20c7db8ea4c0f5ca9523a349791af9be25c7e887693cec1447ed3e117',historicalSource:'386bd23818cdafe5b1e1b060261d7e3d64a21f4535f528b19760a3a3c9f4b4e7'});
const coreJ=11593,W=20829,H=22901,grid=(i,j)=>Number.isSafeInteger(i)&&Number.isSafeInteger(j)&&i>=0&&j>=0&&i<W&&j<H;
const top=j=>j*720-(j>coreJ?160:0),streetX=i=>i*840+420,streetY=j=>top(j)+(j===coreJ?0:160)+280;
const overlap=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
export function originalDealerProbeInputs({manifestRaw,directoryRaw,historicalSource}){
 if(sha(manifestRaw)!==pins.manifest||sha(directoryRaw)!==pins.directory||sha(historicalSource)!==pins.historicalSource)throw Error('exact original source pins required');
 const m=JSON.parse(manifestRaw),d=JSON.parse(directoryRaw);
 const a=historicalSource.match(/\/\*BEGIN DEALERSHIP SITES\*\/([\s\S]+?)\/\*END DEALERSHIP SITES\*\//);
 const rows=JSON.parse(a[1]);
 if(rows.length!==63||d.length!==296||m.districts.length!==296||m.directory.digest!==pins.directory||m.directory.bytes!==bytes(directoryRaw)||
    !rows.every(([city,i,j,slot,id],n)=>city===n&&grid(i,j)&&grid(i+1,j+1)&&[0,1].includes(slot)&&id==='road-'+((10000+j*W+i)*4+slot))||
    new Set(rows.map(x=>x[4])).size!==63||new Set(rows.map(x=>x.slice(1,4).join('/'))).size!==63)throw Error('exact historical scope');
 return rows.map(([city,i,j,slot,id])=>{
  const old=d.filter(r=>r.doors.includes(id)).map(r=>r.id),freightId='district-'+city+'-8',freight=d.filter(r=>r.doors.includes(freightId)).map(r=>r.id);
  if(freight.length!==1)throw Error('existing freight gate not unique');
  const ref=m.districts.find(r=>r.id===freight[0]);if(!ref)throw Error('freight district source missing');
  return {city,i,j,slot,historicalId:id,existingHistoricalDoors:old,freightId,freightDistrict:ref.id,districtRawDigest:ref.digest,districtRawBytes:ref.bytes,ref};
 });
}
export function probeHistoricalDealerTile(row,raw){
 const base={city:row.city,i:row.i,j:row.j,slot:row.slot,historicalId:row.historicalId,existingHistoricalDoors:row.existingHistoricalDoors,freightId:row.freightId,freightDistrict:row.freightDistrict,districtRawDigest:row.districtRawDigest,districtRawBytes:row.districtRawBytes,
  officialStorefront:false,vacancyVerified:false,landRightsVerified:false,actualAccessVerified:false,maySign:false,mayDeploy:false,formalWrites:0};
 if(typeof raw!=='string'||sha(raw)!==row.districtRawDigest||bytes(raw)!==row.districtRawBytes)return {...base,status:'original-source-unavailable',eligibleStorefrontPlans:0};
 const d=JSON.parse(raw);
 if(d.district!==row.freightDistrict||d.city!==row.ref.city||d.state!==row.ref.state||!Array.isArray(d.places))return {...base,status:'original-source-unavailable'};
 const tile=[row.i*840,top(row.j),(row.i+1)*840,top(row.j+1)],hits=[];
 for(const p of d.places){if(!Array.isArray(p.blocks))return {...base,status:'original-source-unavailable'};
  for(const b of p.blocks){const [i,j,nx,ny]=b;
   if(!grid(i,j)||!grid(i+nx,j+ny)||!Number.isSafeInteger(nx)||!Number.isSafeInteger(ny)||nx<1||ny<1)return {...base,status:'original-source-unavailable'};
   const env=[streetX(i),streetY(j),streetX(i+nx),streetY(j+ny)];
   if(overlap(tile,env))hits.push({place:p.id,block:[i,j,nx,ny]});
  }
 }
 hits.sort((a,b)=>a.block[1]-b.block[1]||a.block[0]-b.block[0]);
 return {...base,status:hits.length?'measured-block-envelope-overlaps-historical-tile':'no-overlap-in-probed-district-only',historicalTile:tile,overlappingMeasuredBlocks:hits,
  // Positive envelope overlap is not a particular building collision. No hit
  // is not proof of vacant plot, legal district membership or absence elsewhere.
  eligibleStorefrontPlans:0};
}
