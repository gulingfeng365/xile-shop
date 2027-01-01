// Exact signed source data audit only: no game modules, browser or writes.
import {createHash} from 'node:crypto';
import {readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
export const inspectedPin=Object.freeze({revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
export const auditVerifiedShard=((shard,options={})=>{
const M=24,G=11593,streetY=j=>j*720+(j<G?440:280),pitch=s=>Math.max(312,s.frontage+24),depth=s=>216+s.depth+24,side=204;
const dims={ 'hospital-outpatient-and-ward':[1964,860], 'multi-tenant-shopping-centre':[2436,1076] };
const row=(specs,len)=>{if(!specs.length)return[];const spare=len-2*side-specs.reduce((n,s)=>n+pitch(s),0);if(spare<0)return null;return specs.map((s,k)=>{const span=pitch(s)+Math.floor(spare*(k+1)/specs.length)-Math.floor(spare*k/specs.length);return Math.max(0,2*(Math.floor((span/2-156)/144)+1))})};
const layout=(rr,nx,ny,j,axis)=>{
const w=nx*840,h=streetY(j+ny)-streetY(j),l=axis?h:w,d=axis?w:h;
const a=rr[0].reduce((v,s)=>Math.max(v,depth(s)),side),b=rr[1].reduce((v,s)=>Math.max(v,depth(s)),side);
if(a+b>d)return null;const x=row(rr[0],l),y=row(rr[1],l);return x&&y?[...x,...y]:null;
};
const find=(specs,nx,ny,j,oldCounts,oldAxis,oldSplit)=>{const splits=Array.from({length:specs.length+1},(_,n)=>n).sort((a,b)=>Math.abs(a-oldSplit)-Math.abs(b-oldSplit));for(const axis of [oldAxis,1-oldAxis])for(const split of splits){const rows=[specs.slice(0,split),specs.slice(split)],counts=layout(rows,nx,ny,j,axis);if(counts&&counts.every((n,i)=>n>=oldCounts[i]))return {axis,split};}return null;};
let count={},risk={},totals={building:0,housing:0,services:0,target:0,changedBlocks:0,schoolRatioBelow:0},examples=[];
const occupied=new Map();for(const p of shard.places)for(const r of p.blocks)for(let y=r[1];y<r[1]+r[3];y++)for(let x=r[0];x<r[0]+r[2];x++){let k=y*20829+x;if(occupied.has(k))throw Error('overlap');occupied.set(k,r)}
const idPrefix=id=>/^[A-Z0-9-]+\/[a-z]+\/[0-9]+$/.test(id)?'xlb-'+id.toLowerCase().replaceAll('/','-')+'-':'xlb-z'+Buffer.from(id).toString('hex')+'-';
for(const p of shard.places){for(const record of p.blocks){let [i,j,nx,ny,axis,a,b,start]=record;const codes=[...a,...b],ids=[],specs=codes.map(c=>{const prev=c<0?shard.legacy[-c-1]:null;ids.push(prev?.[0]??idPrefix(p.id)+(start++).toString(36));return shard.specs[prev?prev[1]:c]});totals.building+=specs.length;for(let n=0;n<specs.length;n++){const s=specs[n];let key=s.kind==='housing'?'housing:'+s.type:s.type+(s.cityHall===true?':city-hall':'');let r=count[key]??={buildings:0,footprintM2:0,grossM2:0,usableM2:0,people:0,units:0,capacity:0,schoolBelow:0};r.buildings++;r.footprintM2+=s.frontage*s.depth/576;r.grossM2+=s.grossM2;r.usableM2+=s.usableM2;r.people+=s.people??0;r.units+=s.units??0;r.capacity+=s.capacity?.amount??0;totals[s.kind==='housing'?'housing':'services']++;if(['school','primary-school','lower-secondary-school','upper-secondary-school'].includes(s.type)&&s.grossM2<s.usableM2*(s.type==='primary-school'?1.42:1.4)){r.schoolBelow++;totals.schoolRatioBelow++;}}
const target=specs.map((s,n)=>dims[s.type]&&s.cityHall!==true?n:-1).filter(n=>n>=0);if(!target.length)continue;
totals.target+=target.length;totals.changedBlocks++;
const old=layout([specs.slice(0,a.length),specs.slice(a.length)],nx,ny,j,axis);
let status;
const expanded=specs.map((s,n)=>target.includes(n)?{...s,frontage:dims[s.type][0],depth:dims[s.type][1]}:s);
if(!old)status='parent-layout-invalid';
else if(record[9]!=null||codes.some((c,n)=>c<0&&shard.legacy[-c-1][3]?.terminalMode!=null||specs[n].capacity?.unit==='waiting-seats'))status='station-or-terminal-specialist';
else if(find(expanded,nx,ny,j,old,axis,a.length))status='same-envelope-repack-candidate';
else if(options.occupied===true){let found=false,vacant=false;for(let w=nx;w<=4&&!vacant;w++)for(let h=ny;h<=4&&!vacant;h++)for(let y=j-(h-ny);y<=j&&!vacant;y++)if(y>=0&&find(expanded,w,h,y,old,axis,a.length)){found=true;for(let x=i-(w-nx);x<=i&&!vacant;x++){if(x<0||x+w>=20829||y+h>=22901)continue;let free=true;for(let yy=y;yy<y+h&&free;yy++)for(let xx=x;xx<x+w;xx++){let r=occupied.get(yy*20829+xx);if(r&&r!==record){free=false;break}}if(free)vacant=true}}status=vacant?'no-other-signed-block-overlap':found?'all-shape-options-conflict-signed-blocks':'campus-or-relocation-required'} else {let found=false;for(let w=nx;w<=4&&!found;w++)for(let h=ny;h<=4&&!found;h++)for(let y=j-(h-ny);y<=j&&!found;y++)if(y>=0&&find(expanded,w,h,y,old,axis,a.length)){found=true;break;}status=found?'larger-envelope-shape-only':'campus-or-relocation-required'}
risk[status]=(risk[status]??0)+target.length;for(const n of target){let s=specs[n];if(examples.filter(x=>x.type===s.type&&x.status===status).length<1)examples.push({id:ids[n],district:shard.district,type:s.type,status,old:[s.frontage,s.depth,s.levels],target:dims[s.type],block:record.slice(0,5)})}
}}
return {district:shard.district,totals,count,risk,examples}
});
const assert=(ok,m)=>{if(!ok)throw Error(m)};
function read(p,max){const stat=lstatSync(p);assert(stat.isFile()&&!stat.isSymbolicLink()&&stat.size>0&&stat.size<=max,'invalid map input');return readFileSync(p)}
const sha=b=>createHash('sha256').update(b).digest('hex');
export function auditSignedFacilityScale(root,{districtIds=null,occupied=false}={}){
 const pin=JSON.parse(read(join(root,'pin.json'),4096)),manifestBytes=read(join(root,'manifest.json'),8*1024*1024),manifest=JSON.parse(manifestBytes);
 assert(pin.revision===inspectedPin.revision&&pin.manifestDigest===inspectedPin.manifestDigest&&sha(manifestBytes)===pin.manifestDigest&&manifest.revision===pin.revision&&manifest.format.unitsPerMetre===24&&manifest.format.frame==='XL-KM-SE-1'&&manifest.districts.length===296,'wrong actual signed map');
 const ids=districtIds??manifest.districts.map(r=>r.id);assert(Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length,'invalid districts');
 const results=[];
 for(const id of ids){const ref=manifest.districts.find(r=>r.id===id);assert(ref&&/^YD-[A-Z0-9-]+$/.test(id),'unknown district');
  const bytes=read(join(root,'districts',id+'.json'),16*1024*1024);assert(bytes.length===ref.bytes&&sha(bytes)===ref.digest,'signed district digest mismatch');
  const shard=JSON.parse(bytes);assert(shard.district===id&&shard.format.unitsPerMetre===24&&shard.format.frame==='XL-KM-SE-1','wrong district frame');
  const row=auditVerifiedShard(shard,{occupied});assert(row.totals.building===ref.summary.housing.buildings+ref.summary.services.buildings,'building reference count mismatch');results.push(row);
 }
 return {scope:'signed-public-facility-geometry-review',pin:inspectedPin,occupiedScreen:occupied,verifiedDistricts:results.length,actualLandRights:null,actualOccupancy:null,actualNavigation:null,results};
}
if(import.meta.main){const [,,directory,...args]=process.argv;assert(directory,'usage: node tools/audit-signed-facility-site-scale.mjs RAIL_MAP_DIRECTORY [--occupied] [district-id ...]');console.log(JSON.stringify(auditSignedFacilityScale(directory,{districtIds:args.filter(x=>x!=='--occupied').length?args.filter(x=>x!=='--occupied'):null,occupied:args.includes('--occupied')}),null,2));}
