// XL-MAP-02 unsigned signal facility concept. Source-only, no map or traffic authority.
// Input is an explicit proposed site from the map owner, not discovery of signal facilities.
// The pure checker tests supplied geometry only; it cannot authenticate a source or publish.
export const nativeMap=Object.freeze({revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',unitsPerMetre:24});
const nativeDistrictIds=new Set(["YD-BC-01-D01","YD-BC-01-D02","YD-BC-01-D03","YD-BC-01-D04","YD-BC-01-D05","YD-BC-01-D06","YD-BC-02-D01","YD-BC-02-D02","YD-BC-02-D03","YD-BC-02-D04","YD-BC-02-D05","YD-BC-03-D01","YD-BC-03-D02","YD-BC-03-D03","YD-BC-03-D04","YD-BC-03-D05","YD-BC-04-D01","YD-BC-04-D02","YD-BC-04-D03","YD-BC-04-D04","YD-CG-01-D01","YD-CG-01-D02","YD-CG-01-D03","YD-CG-01-D04","YD-CG-01-D05","YD-CG-01-D06","YD-CG-02-D01","YD-CG-02-D02","YD-CG-02-D03","YD-CG-02-D04","YD-CG-02-D05","YD-CG-03-D01","YD-CG-03-D02","YD-CG-03-D03","YD-CG-03-D04","YD-CG-03-D05","YD-CG-04-D01","YD-CG-04-D02","YD-CG-04-D03","YD-CG-04-D04","YD-CG-05-D01","YD-CG-05-D02","YD-CG-05-D03","YD-CG-05-D04","YD-CG-06-D01","YD-CG-06-D02","YD-CG-06-D03","YD-FY-01-D01","YD-FY-01-D02","YD-FY-01-D03","YD-FY-01-D04","YD-FY-01-D05","YD-FY-01-D06","YD-FY-02-D01","YD-FY-02-D02","YD-FY-02-D03","YD-FY-02-D04","YD-FY-02-D05","YD-FY-03-D01","YD-FY-03-D02","YD-FY-03-D03","YD-FY-03-D04","YD-FY-03-D05","YD-FY-04-D01","YD-FY-04-D02","YD-FY-04-D03","YD-FY-04-D04","YD-FY-05-D01","YD-FY-05-D02","YD-FY-05-D03","YD-FY-05-D04","YD-HT-01-D01","YD-HT-01-D02","YD-HT-01-D03","YD-HT-01-D04","YD-HT-01-D05","YD-HT-01-D06","YD-HT-02-D01","YD-HT-02-D02","YD-HT-02-D03","YD-HT-02-D04","YD-HT-02-D05","YD-HT-03-D01","YD-HT-03-D02","YD-HT-03-D03","YD-HT-03-D04","YD-HT-03-D05","YD-HT-04-D01","YD-HT-04-D02","YD-HT-04-D03","YD-HT-04-D04","YD-HT-05-D01","YD-HT-05-D02","YD-HT-05-D03","YD-HT-05-D04","YD-HT-06-D01","YD-HT-06-D02","YD-HT-06-D03","YD-JC-01-D01","YD-JC-01-D02","YD-JC-01-D03","YD-JC-01-D04","YD-JC-01-D05","YD-JC-01-D06","YD-JC-02-D01","YD-JC-02-D02","YD-JC-02-D03","YD-JC-02-D04","YD-JC-02-D05","YD-JC-03-D01","YD-JC-03-D02","YD-JC-03-D03","YD-JC-03-D04","YD-JC-03-D05","YD-JC-04-D01","YD-JC-04-D02","YD-JC-04-D03","YD-JC-04-D04","YD-JC-05-D01","YD-JC-05-D02","YD-JC-05-D03","YD-JC-05-D04","YD-JC-06-D01","YD-JC-06-D02","YD-JC-06-D03","YD-JH-01-D01","YD-JH-01-D02","YD-JH-01-D03","YD-JH-01-D04","YD-JH-01-D05","YD-JH-01-D06","YD-JH-02-D01","YD-JH-02-D02","YD-JH-02-D03","YD-JH-02-D04","YD-JH-02-D05","YD-JH-03-D01","YD-JH-03-D02","YD-JH-03-D03","YD-JH-03-D04","YD-JH-03-D05","YD-JH-04-D01","YD-JH-04-D02","YD-JH-04-D03","YD-JH-04-D04","YD-JH-05-D01","YD-JH-05-D02","YD-JH-05-D03","YD-JH-05-D04","YD-QL-01-D01","YD-QL-01-D02","YD-QL-01-D03","YD-QL-01-D04","YD-QL-01-D05","YD-QL-01-D06","YD-QL-02-D01","YD-QL-02-D02","YD-QL-02-D03","YD-QL-02-D04","YD-QL-02-D05","YD-QL-03-D01","YD-QL-03-D02","YD-QL-03-D03","YD-QL-03-D04","YD-QL-03-D05","YD-QL-04-D01","YD-QL-04-D02","YD-QL-04-D03","YD-QL-04-D04","YD-QL-05-D01","YD-QL-05-D02","YD-QL-05-D03","YD-QL-05-D04","YD-SY-01-D01","YD-SY-01-D02","YD-SY-01-D03","YD-SY-01-D04","YD-SY-01-D05","YD-SY-01-D06","YD-SY-02-D01","YD-SY-02-D02","YD-SY-02-D03","YD-SY-02-D04","YD-SY-02-D05","YD-SY-03-D01","YD-SY-03-D02","YD-SY-03-D03","YD-SY-03-D04","YD-SY-03-D05","YD-SY-04-D01","YD-SY-04-D02","YD-SY-04-D03","YD-SY-04-D04","YD-SY-05-D01","YD-SY-05-D02","YD-SY-05-D03","YD-SY-05-D04","YD-XL-02-D01","YD-XL-02-D02","YD-XL-02-D03","YD-XL-02-D04","YD-XL-02-D05","YD-XL-03-D01","YD-XL-03-D02","YD-XL-03-D03","YD-XL-03-D04","YD-XL-03-D05","YD-XL-04-D01","YD-XL-04-D02","YD-XL-04-D03","YD-XL-04-D04","YD-XL-05-D01","YD-XL-05-D02","YD-XL-05-D03","YD-XL-05-D04","YD-XL-06-D01","YD-XL-06-D02","YD-XL-06-D03","YD-XL-XLC-D05","YD-XL-XLC-D06","YD-XL-XLC-DH","YD-XL-XLC-NW","YD-XL-XLC-SQ","YD-XL-XLC-YX","YD-XL2-01-D01","YD-XL2-01-D02","YD-XL2-01-D03","YD-XL2-01-D04","YD-XL2-01-D05","YD-XL2-01-D06","YD-XL2-02-D01","YD-XL2-02-D02","YD-XL2-02-D03","YD-XL2-02-D04","YD-XL2-02-D05","YD-XL2-03-D01","YD-XL2-03-D02","YD-XL2-03-D03","YD-XL2-03-D04","YD-XL2-03-D05","YD-XL2-04-D01","YD-XL2-04-D02","YD-XL2-04-D03","YD-XL2-04-D04","YD-XL2-05-D01","YD-XL2-05-D02","YD-XL2-05-D03","YD-XL2-05-D04","YD-YJ-01-D01","YD-YJ-01-D02","YD-YJ-01-D03","YD-YJ-01-D04","YD-YJ-01-D05","YD-YJ-01-D06","YD-YJ-02-D01","YD-YJ-02-D02","YD-YJ-02-D03","YD-YJ-02-D04","YD-YJ-02-D05","YD-YJ-03-D01","YD-YJ-03-D02","YD-YJ-03-D03","YD-YJ-03-D04","YD-YJ-03-D05","YD-YJ-04-D01","YD-YJ-04-D02","YD-YJ-04-D03","YD-YJ-04-D04","YD-YJ-05-D01","YD-YJ-05-D02","YD-YJ-05-D03","YD-YJ-05-D04","YD-YL-01-D01","YD-YL-01-D02","YD-YL-01-D03","YD-YL-01-D04","YD-YL-01-D05","YD-YL-01-D06","YD-YL-02-D01","YD-YL-02-D02","YD-YL-02-D03","YD-YL-02-D04","YD-YL-02-D05","YD-YL-03-D01","YD-YL-03-D02","YD-YL-03-D03","YD-YL-03-D04","YD-YL-03-D05","YD-YL-04-D01","YD-YL-04-D02","YD-YL-04-D03","YD-YL-04-D04","YD-YL-05-D01","YD-YL-05-D02","YD-YL-05-D03","YD-YL-05-D04"]);
const isId=x=>typeof x==='string'&&x.length<=200&&/^[A-Za-z0-9._/-]+$/.test(x),isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const equal=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const exact=(x,keys)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isSafeInteger)&&r[2]>0&&r[3]>0;
const unique=a=>new Set(a).size===a.length;
const stop=reason=>Object.freeze({status:'blocked-draft',reason,sourceAuthenticated:false,maySign:false,mayDeploy:false,officialSignal:false,stopRuleEnabled:false,phasePlan:null,poleLocations:null,formalWrites:0});
const cardinal=['east','south','west','north'];
const v=[[1,0],[0,1],[-1,0],[0,-1]];
const segmentId=(a,b)=>'street/'+[a,b].sort().map(encodeURIComponent).join('/');
// Exact current national grid: city2d-grid.js cc1eebfd… and nation-data f03f315e….
// Core row is derived from the original seat 0 y=347.903846, not a new map coordinate.
const across=20829,deep=22901,coreJ=Math.round((347.903846*24000-200)/720)-4;
function junctionCell(j){
 if(typeof j!=='string'||!/^junction-[1-9]\d*$/.test(j))return null;
 const key=Number(j.slice(9)),n=key-10000;
 if(!Number.isSafeInteger(key)||n<0||n>=across*deep)return null;
 const i=n%across,row=Math.floor(n/across);
 return {i,row,point:[i*840+420,row*720-(row>coreJ?160:0)+(row===coreJ?0:160)+280]};
}
const validJunction=j=>!!junctionCell(j);
function heading(a,b){if(!point(a)||!point(b)||equal(a,b))return -1;return v.findIndex(([x,y])=>x?b[1]===a[1]&&Math.sign(b[0]-a[0])===x:b[0]===a[0]&&Math.sign(b[1]-a[1])===y)}
function range(r,axis){return [r[axis],r[axis]+r[axis+2]]}
const overlap=(a,b)=>a[0]<b[1]&&b[0]<a[1];
// Deliberately limited to original straight, dual-lane, measured four-arm
// surface geometry, not a generic junction detector. Different lane widths,
// grade-separated roads, curves or unsurveyed crossings require another review.
function approach(s,j,center){
 if(!s||!validJunction(s.from)||!validJunction(s.to)||s.from===s.to||s.id!==segmentId(s.from,s.to)||
    !Array.isArray(s.points)||s.points.length!==2||!s.points.every(point)||
    !Array.isArray(s.lanes)||s.lanes.length!==2||s.lanes.some(l=>!l||!['forward','reverse'].includes(l.direction))||!Array.isArray(s.crossings)||s.crossings.length>2||
    !s.crossings.every(rect)||!Array.isArray(s.turns)||s.turns.length>6||s.turns.some(t=>!exact(t,['to','turn','direction'])||!isId(t.to)||!['straight','left','right'].includes(t.turn)||!['forward','reverse'].includes(t.direction))||
    !Array.isArray(s.sidewalks)||s.sidewalks.length!==2||!s.sidewalks.every(rect)||
    !Array.isArray(s.restrictions)||s.restrictions.length!==0||
    s.bridge!=null||s.tunnel!=null||s.level!=null&&s.level!=='surface')return null;
 const atStart=s.from===j;if(!atStart&&s.to!==j||!equal(s.points[atStart?0:1],center))return null;
 const other=s.points[atStart?1:0],otherCell=junctionCell(atStart?s.to:s.from),cell=junctionCell(j),arm=heading(center,other),axis=arm%2,normal=1-axis,sign=arm<0?0:v[arm][axis];
 if(arm<0||!otherCell||!cell||!equal(other,otherCell.point)||Math.abs(otherCell.i-cell.i)+Math.abs(otherCell.row-cell.row)!==1)return null;
 const length=Math.abs(other[axis]-center[axis]);
 if(length<360||s.lengthM!==length/24)return null;
 const [start,end]=s.points;
 if(start[axis]>=end[axis])return null; // exact original canonical segment orientation
 const walks=[-1,1].map(k=>{
  const r=[...start,0,0];r[axis]+=132;r[normal]+=k*156-24;r[axis+2]=length-264;r[normal+2]=48;return r;
 });
 if(!walks.every(w=>s.sidewalks.some(r=>r.every((x,k)=>x===w[k]))))return null;
 const routeDirection=atStart?'reverse':'forward',inbound=s.lanes.find(x=>x.direction===routeDirection),outbound=s.lanes.find(x=>x.direction!==routeDirection);
 if(!inbound||!outbound||outbound.direction!==(atStart?'forward':'reverse')||
    ![inbound,outbound].every(x=>x.width===72&&Array.isArray(x.points)&&x.points.length===2&&x.points.every(point)))return null;
 const h=(arm+2)%4;if(heading(...inbound.points)!==h||heading(...outbound.points)!==arm)return null;
 const [p,q]=inbound.points,[r,t]=outbound.points;
 // Actual right-hand inbound lane axis/offset; verify the full opposite lane too.
 if(p[axis]!==other[axis]||q[axis]!==center[axis]||r[axis]!==center[axis]||t[axis]!==other[axis]||
    p[normal]!==q[normal]||r[normal]!==t[normal]||Math.abs(q[normal]-center[normal])!==36||
    r[normal]+q[normal]!==2*center[normal]||q[normal]-center[normal]!==36*(h%2?-v[h][axis]:v[h][axis]))return null;
 const near=s.crossings.map(c=>({c,along:range(c,axis).map(x=>(x-center[axis])*sign).sort((a,b)=>a-b)}))
   .filter(({along})=>along[0]>0&&along[1]<length/2);
 if(near.length!==1)return null;
 const {c,along}=near[0],cross=range(c,normal);
 if(along[0]!==132||along[1]!==180||cross[0]!==center[normal]-72||cross[1]!==center[normal]+72)return null;
 // Candidate paint line one metre upstream of original zebra, on the true
 // incoming lane only. It is not an existing marking or approved stop rule.
 const distance=along[1]+24;
 if(distance>=length/2||distance<=0)return null;
 const a=[...center],b=[...center];a[axis]=b[axis]=center[axis]+distance*sign;
 a[normal]=q[normal]-36;b[normal]=q[normal]+36;
 const candidateLine=[a,b];if(!candidateLine.every(point)||overlap([distance,distance+1],along))return null;
 return {arm,heading:cardinal[h],segmentId:s.id,incomingDirection:routeDirection,crossing:[...c],stopLine:candidateLine,stopLineOffsetUnits:24,inboundLaneWidthUnits:72};
}
// declared evidence is an input contract, NOT authority. Only the original
// signed-map owner can authenticate complete same-scope source, existing
// facility census/road layers, conflict phases and a later formal map release.
// Never derive or guess an actual pole, power system, current stop rule,
// signal phase, city permission, or traffic restriction from a crossing.
export function draftMeasuredSignalFacility(input){
 const props=['map','junctionId','center','selection','evidence','segments'];
 if(!exact(input,props)||!exact(input.map,Object.keys(nativeMap))||
    !Object.keys(nativeMap).every(k=>input.map[k]===nativeMap[k])||!validJunction(input.junctionId)||!equal(input.center,junctionCell(input.junctionId)?.point)||
    !isId(input.selection)||!exact(input.evidence,['districtId','sourceGeometryDigest','existingFacilitiesDigest','surfaceReviewDigest','declaredExistingFacilityAbsent'])||
    !nativeDistrictIds.has(input.evidence.districtId)||
    !['sourceGeometryDigest','existingFacilitiesDigest','surfaceReviewDigest'].every(k=>isSha(input.evidence[k]))||
    input.evidence.declaredExistingFacilityAbsent!==true)return stop('source-scope-or-review-input-missing');
 if(!Array.isArray(input.segments)||input.segments.length!==4||!unique(input.segments.map(s=>s?.id)))return stop('four-original-arms-required');
 const approaches=input.segments.map(s=>approach(s,input.junctionId,input.center));
 if(approaches.some(a=>!a)||!unique(approaches.map(a=>a.arm)))return stop('original-straight-surface-lane-or-zebra-unproved');
 const byArm=new Map(approaches.map(a=>[a.arm,a]));
 const turns=[];
 for(const [i,s] of input.segments.entries()){
  const a=approaches[i],allowed=s.turns.filter(t=>t.direction===a.incomingDirection);
  const h=(a.arm+2)%4,expected=[{arm:h,turn:'straight'},{arm:(h+1)%4,turn:'right'},{arm:(h+3)%4,turn:'left'}];
  if(allowed.length!==3||!unique(allowed.map(t=>t?.turn))||
    !expected.every(q=>allowed.some(t=>t.to===byArm.get(q.arm).segmentId&&t.turn===q.turn)))return stop('original-turn-matrix-unproved');
  turns.push(...expected.map(q=>({from:a.segmentId,to:byArm.get(q.arm).segmentId,turn:q.turn})));
 }
 return Object.freeze({status:'unsigned-planning-only',facilityId:'signal-plan/'+input.junctionId,sourceAuthenticated:false,
  maySign:false,mayDeploy:false,officialSignal:false,stopRuleEnabled:false,formalWrites:0,
  map:{...nativeMap},junctionId:input.junctionId,center:[...input.center],selection:input.selection,declaredEvidence:{...input.evidence},
  approaches:approaches.sort((a,b)=>a.arm-b.arm),existingTurns:turns.sort((a,b)=>(a.from+'|'+a.turn).localeCompare(b.from+'|'+b.turn)),
  phasePlan:null,poleLocations:null,requires:['original-owner-signed-site-and-full-geometry','existing-fixture-and-underground-conflict-review','actual-signal-phase-conflict-review','signed-map-and-original-traffic-authority']});
}
