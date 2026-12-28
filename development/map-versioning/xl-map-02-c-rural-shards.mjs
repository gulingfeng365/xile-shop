// Consume only digest-checked catalogue bytes through the existing loader.
// Survey receipts remain historical candidates, not present map or legal rights.
import {metre} from '../../site/city2d-grid.js';
import {ruralHousingProfiles} from '../../site/city2d-rural-housing.js';
export async function censusRuralShardCandidates(loader,descriptors,{onCandidate}={}){
 const seen=new Set(),districts=[];
 for(const d of descriptors){
  const s=await loader.load(d.district);
  if(s.verifiedDigest!==d.sha256||s.homes!==d.homes||s.district!==d.district)throw Error('unverified shard');
  const result={district:d.district,sourceDigest:s.verifiedDigest,homes:0,grossCandidateM2:0,bedCandidates:0,roomCandidates:0,currentMapVerified:false,actualTenure:null,actualOccupants:null};
  for(const z of s.rows)for(const [key,profile,proof] of z.parcels){
   const p=ruralHousingProfiles[profile];
   if(!p)throw Error('unknown profile');
   const expected=p.w*p.depth*p.levels/(metre*metre);
   for(const r of proof){
    const id=z.format===2?'road-'+(key*4+r[0]):r[0];
    const gross=z.format===2?r[13]/(metre*metre):r[5];
    const beds=z.format===2?r[14]:r[6],rooms=z.format===2?r[15]:r[7],levels=z.format===2?r[16]:r[8];
    if(typeof id!=='string'||seen.has(id)||!Number.isFinite(gross)||Math.abs(gross-expected)>1e-8||levels!==p.levels||!Number.isSafeInteger(beds)||beds<1||!Number.isSafeInteger(rooms)||rooms<1)throw Error('candidate area or address mismatch '+id);
    if(typeof onCandidate==='function')onCandidate({id,key,profile,proof:r,format:z.format,district:d.district,settlement:z.spec.source,gross,levels,beds,rooms});
    seen.add(id);result.homes++;result.grossCandidateM2+=gross;result.bedCandidates+=beds;result.roomCandidates+=rooms;
   }
  }
  if(result.homes!==d.homes)throw Error('incomplete district');
  districts.push(result);
 }
 return {districts,distinctCandidateAddresses:seen.size,actualAvailable:null,actualOccupants:null,currentMapVerified:false};
}
