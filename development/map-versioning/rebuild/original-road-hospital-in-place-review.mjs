// Source-only original healthcare in-place expansion constraint, no runtime.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {bayId} from '../../../site/city2d-map-contract.js';
import {national,metre} from '../../../site/city2d-grid.js';
import {readArtifact} from './artifact.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),check=(b,m)=>{if(!b)throw Error(m)},pins={first:'fc7e106ec83d0ceb2da8caee854979a5d6df4cf03785f596031000da20951a9e',second:'0c1b17ce03becc3aaa9ce7d1a4d34502287dbfd47951c5d51aa938e55802be6f'};
const exact=(bytes,d)=>{check(sha(bytes)===d,'exact prior source evidence differs');return JSON.parse(bytes);};
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const shape=l=>({id:l.id,plotId:l.plotId,spec:l.spec,rect:l.rect,point:l.point,threshold:l.threshold,parcel:l.parcel,approach:l.approach,sidewalk:l.sidewalk,facing:l.facing,bays:l.bays.map((b,i)=>({id:bayId(l.id,i+1),rect:b}))});
const footprint=(threshold,facing,s)=>{const [a,b]=threshold,F=s.frontage,D=s.depth;switch(facing){case 'N':return[a-F/2,b,F,D];case 'S':return[a-F/2,b-D,F,D];case 'W':return[a,b-F/2,D,F];case 'E':return[a-D,b-F/2,D,F];default:throw Error('invalid original facing')}};
export function reviewOriginalHospitalInPlace({parentRoot,firstProofBytes,secondProofBytes}={}){
 check(national&&metre===24,'exact original national units only');const a=exact(firstProofBytes,pins.first),b=exact(secondProofBytes,pins.second),parent=readArtifact(parentRoot),cache=new Map(),targets=[...a.blocks.map(x=>({district:x.district,id:x.removedInstitution,g:x.oldOriginalGeometry,s:x.originalSpec,n:x.requestedExpansionSpec})),...b.rows.map(x=>({district:x.district,id:x.oldHospitalId,g:x.oldOriginalGeometry,s:x.originalSpec,n:x.requestedExpansionSpec}))];
 check(parent.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&same(parent.pin,a.parentPin)&&same(parent.pin,b.parentPin)&&targets.length===31&&new Set(targets.map(x=>x.id)).size===31&&a.mayActivate===false&&b.mayActivate===false,'wrong exact previous source scope');
 const rows=targets.map(x=>{
  let d=cache.get(x.district);if(!d){d=openDistrict(parent.district(x.district));cache.set(x.district,d);}const h=d.locate(x.id),block=d.at(...h.point);
  check(same(block.lots.map(shape),x.g)&&same(h.spec,x.s)&&same(h.rect,footprint(h.threshold,h.facing,h.spec))&&x.n.type===h.spec.type&&x.n.levels===h.spec.levels,'original signed parcel or reference differs');
  const n=footprint(h.threshold,h.facing,x.n),p=h.parcel,overflow=[Math.max(0,p[0]-n[0]),Math.max(0,p[1]-n[1]),Math.max(0,n[0]+n[2]-p[0]-p[2]),Math.max(0,n[1]+n[3]-p[1]-p[3])],inside=overflow.every(q=>q===0),other=block.lots.filter(l=>l.id!==h.id&&overlap(l.rect,n)).map(l=>l.id),bays=block.lots.flatMap(shape).flatMap(l=>l.bays).filter(l=>overlap(l.rect,n)).map(l=>l.id);
  return {district:x.district,id:h.id,originalThreshold:h.threshold,originalFacing:h.facing,originalRect:h.rect,originalParcel:p,proposedSameThresholdRect:n,overflowUnitsWNES:overflow,insideOriginalParcel:inside,intersectsOtherOriginalLotIDs:other,intersectsOriginalParkingIDs:bays,actualLegalInPlaceExpansion:null,actualAdditionalLand:null};
 });
 check(rows.every(r=>!r.insideOriginalParcel&&r.intersectsOtherOriginalLotIDs.length>0),'unexpected possible original-site envelope; separate design owner required');
 return {scope:'31 original hospitals fixed door/facing full reference cannot fit original parcel',parentPin:parent.pin,proofPins:pins,counts:{cases:31,insideOriginalParcel:0,intersectsOtherOriginalLots:31},rows,otherDesignAlternativesCertifiedImpossible:false,sourceOnly:true,mayActivate:false,authorizesWrite:false,actualLegalArea:null};
}
if(import.meta.main)console.log(JSON.stringify(reviewOriginalHospitalInPlace({parentRoot:process.argv[2],firstProofBytes:readFileSync(process.argv[3]),secondProofBytes:readFileSync(process.argv[4])}),null,2));
