// Source-only exact city station host migration blocker inventory for
// the actual #2461 27 changed unsigned districts. No game/rights/map writes.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {national,metre} from '../../../site/city2d-grid.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {cityEntrance,cityPlatform} from '../../../site/city2d-rebuild-metro-city.js';
import {readArtifact,hash} from './artifact.mjs';
import {measuredExistingBlockDigest} from './existing-reblock-impact.mjs';
import {routeParentPin} from './joint-reblock-route-receipts.mjs';
const invSha='834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e',ck=(b,m)=>{if(!b)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex');
function read(path,digest){const b=readFileSync(path);ck(sha(b)===digest,'exact input bytes differ '+path);return JSON.parse(b);}
export function verifySupplementStationHostBlockers({parentRoot,supplementRoot}){
 ck(national&&metre===24&&parentRoot&&supplementRoot,'exact national source required');
 const parent=readArtifact(parentRoot,routeParentPin),inv=read(join(supplementRoot,'draft-inventory.json'),invSha);
 ck(inv.rows.length===296&&inv.counts.additionalDistricts===27&&inv.sourceOnly===true&&inv.mayActivate===false&&inv.authorizesWrite===false,'wrong signed source roster');
 const rows=[];
 for(const d of inv.rows.filter(r=>r.source==='actual supplementary combined replay')){
  const ref=parent.manifest.districts.find(x=>x.id===d.district),old=parent.district(d.district),next=read(join(supplementRoot,'changed-districts',d.district+'.json'),d.unsignedCandidateDigest),w=read(join(supplementRoot,'new-reviews',d.district+'.json'),d.reviewDigest),impact=w.review;
  ck(ref.digest===d.originalDigest&&impact.previousDigest===ref.digest&&impact.candidateDigest===d.unsignedCandidateDigest&&impact.sourceOnly===true&&impact.authorizesWrite===false&&impact.mayActivate===false,'wrong measured actual split owner');
  if(!next.metro?.city?.stations?.length)continue;
  const o=openDistrict(old),n=openDistrict(next),offsets=new Map(),locators=new Map();
  for(const c of impact.changed){
   const p=old.places.find(x=>x.id===c.placeId),q=next.places.find(x=>x.id===c.placeId),off=offsets.get(p.id)??{extra:0,last:-1},r=p.blocks[c.blockIndex],a=readBlock(old,p,r),count=c.afterBlockDigests.length;
   ck(c.blockIndex>off.last&&[1,2].includes(count),'wrong original allocation order');
   const rs=q.blocks.slice(c.blockIndex+off.extra,c.blockIndex+off.extra+count),bs=rs.map(x=>readBlock(next,q,x));
   ck(same(c.originalSerial,[a.first,a.end])&&same(c.newSerialRanges,bs.map(b=>[b.first,b.end]))&&same(a.lots.map(l=>l.id),bs.flatMap(b=>b.lots.map(l=>l.id)))&&measuredExistingBlockDigest(old,p,r)===c.beforeBlockDigest&&same(rs.map(r=>measuredExistingBlockDigest(next,q,r)),c.afterBlockDigests),'actual measured native parts differ');
   offsets.set(p.id,{extra:off.extra+count-1,last:c.blockIndex});
   for(const l of a.lots)locators.set(l.id,{key:p.id+':'+r[7]+':'+r[0]+','+r[1],parts:rs.map(r=>r.slice(0,5)),originalBlock:r.slice(0,5),split:count});
  }
  for(const st of next.metro.city.stations){
   if(!locators.has(st.plotId))continue;
   const oh=o.locate(st.plotId),nh=n.locate(st.plotId),oldHome=o.locate(st.home.door),newHome=n.locate(st.home.door);
   ck(oh&&nh&&oldHome&&newHome,'original exact city host or home absent');
   const gates=st.lines.map(id=>{const line=next.metro.lines.find(q=>q.id===id),g=line.stations.find(x=>x.hub===st.id),p=cityPlatform(nh,line.axis,line.offset,line.depthM);
    return {line:id,gate:g.id,oldValid:!!cityEntrance(o,id,g.id),newValid:!!cityEntrance(n,id,g.id),oldPlatform:g.platform,newPlatform:p?.platform??null};});
   if(gates.every(x=>x.newValid))continue;
   ck(gates.every(x=>x.oldValid&&!x.newValid&&!same(x.oldPlatform,x.newPlatform)),'different city gate blocker requires separate reason');
   rows.push({district:d.district,station:st.id,host:st.plotId,home:st.home.door,reason:gates.map(()=> 'exact-original-gate-frontage-unverified'),oldHostPoint:oh.point,newHostPoint:nh.point,oldHomePoint:oldHome.point,newHomePoint:newHome.point,hostBlock:locators.get(st.plotId),homeBlock:locators.get(st.home.door)??null,oldWalkM:st.home.walkM,gates});
  }
 }
 ck(rows.length===13&&rows.reduce((n,r)=>n+r.gates.length,0)===16&&hash(rows)==='0d4a0d16096caa1d67f5930e3dd0ac6a01daf86337b44b9c574f9dff482f44cd','actual targeted city host evidence differs');
 return {sourceOnly:true,signedMap:false,mayActivate:false,authorizesWrite:false,actualMigrationApproval:null,actualStationOperatingService:null,sourceInventory:invSha,rows,digest:hash(rows)};
}
if(import.meta.main){const [parentRoot,supplementRoot]=process.argv.slice(2);console.log(JSON.stringify(verifySupplementStationHostBlockers({parentRoot,supplementRoot})))}
