// Existing-footprint, unplaced ordinary-school support concept. No new formal floor, room or right.
import {metre,national} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {schoolCampusCandidate} from './school-campus-native-candidate.mjs';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {arrangeCandidateFixtures,validateFixtureLayout} from '../xl-map-02-d-teaching-office-fixtures.mjs';
import {programmes} from '../xl-map-02-d-programme.mjs';
import {specializedProgrammes} from '../xl-map-02-d-specialized-programmes.mjs';

const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),m=24,M=6,p=4,doorWidth=48;
const area=r=>r[2]*r[3]/576;
const overlap=(a,b)=>a[0]<b[0]+b[2]-1e-7&&b[0]<a[0]+a[2]-1e-7&&a[1]<b[1]+b[3]-1e-7&&b[1]<a[1]+a[3]-1e-7;
const inside=(r,b)=>r[0]>=b[0]&&r[1]>=b[1]&&r[0]+r[2]<=b[0]+b[2]+1e-8&&r[1]+r[3]<=b[1]+b[3]+1e-8;
const f=Object.freeze, deep=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(deep);f(o)}return o};
const noAuthority=f({formalWriteAuthorized:false,mayActivate:false,actualPlacement:null,actualLandRights:null,actualStructures:null,actualVerticalClearHeight:null,actualStructuralLoadCapacity:null,actualFireEgress:null,actualAccessibility:null,actualVerticalAccess:null,actualNewFloorIDs:null,actualNewRoomIDs:null,actualMealServiceCapacity:null,actualOperatingCapacity:null,actualAdditionalAcademicSeats:0,actualOutdoorField:null,actualOutdoorCourt:null});
const references={
 school:['learning-resources',null,null,null],
 'primary-school':['library-learning',null,'teacher-preparation',null],
 'lower-secondary-school':['learning-resource','general-science-lab','staff-preparation',null],
 'upper-secondary-school':[null,'science-lab','teacher-preparation','technical-classroom']
};
function minimum(type,key){if(!key)return null;const rows=(type==='school'?programmes.school:specializedProgrammes[type]).flatMap(x=>x.spaces).filter(x=>x.use===key);if(!rows.length)throw Error('missing D reference '+key);return Math.max(...rows.map(x=>x.areaM2))}
function buildLevel(spec,base,index){
 const W=spec.frontage,H=spec.depth,C=base.core[0],cy=base.corridor[1];
 const old=base.rooms, left=Math.max(...old.filter(r=>r.rect[0]<C).map(r=>r.rect[0]+r.rect[2])),right=Math.min(...old.filter(r=>r.rect[0]>C).map(r=>r.rect[0])),north=Math.max(...old.filter(r=>r.rect[1]<cy).map(r=>r.rect[1]+r.rect[3])),south=Math.min(...old.filter(r=>r.rect[1]>cy).map(r=>r.rect[1]));
 const rooms=[],walls=[[0,0,W,M],[0,M,M,H-M*2],[W-M,M,M,H-2*M],[0,H-M,W,M]],fixtures=base.fixtures.filter(x=>['stairs','lift'].includes(x.kind)).map(x=>structuredClone(x)),routes=[],referenceProofs=[];let diningSeats=0;
 const addW=(r)=>{if(r[2]>0&&r[3]>0)walls.push(r)};
 const refs=references[spec.type],uses=index===1?['dining','dining','dining','dining']:index===2?['dining','dining','food-preparation','food-store']:index===3?['library','laboratory-or-learning','teacher-preparation','technical-or-student-support']:['indoor-gym','changing','equipment'];
 const make=(side,bank,kind,whole=false,split=null)=>{
  const west=side==='west',top=bank==='north',x=west?M:right,y=whole?M:top?M:south+(split===1?98:0),w=west?left-M:W-M-right,h=whole?H-2*M:top?north-M:split!==null?94:H-M-south;
  const dy=whole?cy:top?base.core[1]-4:y+48,wx=west?left:right-p,dx=wx+p/2,door=[dx,dy],r={id:'proposed-support-'+index+'-'+side+'-'+bank+(split===null?'':'-'+split),kind,rect:[x,y,w,h],door};
  rooms.push(r);addW([wx,y,p,dy-doorWidth/2-y]);addW([wx,dy+doorWidth/2,p,y+h-dy-doorWidth/2]);routes.push([base.core,[C,dy],door]);
  if(!whole){if(top)addW([x,north,w+p,p]);else if(split!==1)addW([x,south-p,w+p,p]);if(split===0)addW([x,y+h,w+p,p]);}
  const add=(kind,q)=>{if(!inside(q,r.rect)||fixtures.some(a=>overlap(a.rect,q)))throw Error('candidate fixture overlaps '+kind+' '+r.id+' '+JSON.stringify(q));fixtures.push({kind,room:r.id,rect:q})};
  if(kind==='dining'){
   // Twelve real tables per room, chairs and 8u continuous aisle access.
   const yrows=top?[51,123]:[south+92,south+148];
   for(let j=0;j<6;j++)for(const yy of yrows){const xx=x+24+j*72;add('dining-table',[xx,yy-12,34,24]);for(const a of [2,18])for(const b of [-27,14]){add('dining-chair',[xx+a,yy+b,13,13]);diningSeats++;}
    const ax=xx+52;routes.push([door,[ax,dy],[ax,yy]]);}
  }else if(index===3){
   const k=kind==='library'?0:kind==='laboratory-or-learning'?1:kind==='teacher-preparation'?2:3,key=refs[k],min=minimum(spec.type,key);
   if(min!==null&&area(r.rect)<min)throw Error('room too small for D reference');
   if(min!==null)referenceProofs.push({room:r.id,sourceUse:key,minimumM2:min,measuredM2:area(r.rect)});
   const use=kind==='library'?'library':kind==='laboratory-or-learning'&&key?'laboratory':'seminar';
   const b={x:x/m,y:y/m,w:w/m,h:h/m},d={x:(west?x+w:x)/m,y:dy/m,widthM:doorWidth/m};
   const layout=arrangeCandidateFixtures({candidateRoomId:r.id,use,rect:b,door:d});
   if(!layout||!layout.fixtureCount||!validateFixtureLayout(layout))throw Error('D fixtures unavailable '+kind);
   for(const a of layout.fixtures){const q=a.rect;add(a.kind,[q.x*m,q.y*m,q.w*m,q.h*m]);routes.push([door,...a.route.map(q=>[q.x*m,q.y*m])]);}
  }else if(kind!=='indoor-gym'){
   for(let j=0;j<4;j++){const q=[x+24+j*60,top?y+24:y+h-36,36,16];const fixtureKind=kind==='food-preparation'?'food-work-counter':kind==='food-store'?'food-storage-shelf':kind==='sanitary'?(j%2?'washbasin':'toilet-envelope'):kind==='changing'?'changing-bench':'sports-equipment-storage';add(fixtureKind,q);const ax=q[0]+q[2]/2,ay=top?q[1]+q[3]+12:q[1]-12;routes.push([door,[ax,dy],[ax,ay]]);}
  }
 };
 if(index===4){make('west','whole',uses[0],true);make('east','north',uses[1]);make('east','south',uses[2],false,0);make('east','south','sanitary',false,1);}
 else{make('west','north',uses[0]);make('east','north',uses[1]);make('west','south',uses[2]);if(index===2){make('east','south',uses[3],false,0);make('east','south','sanitary',false,1)}else make('east','south',uses[3]);}
 const plan={entry:[...base.entry],core:[...base.core],corridor:[...base.corridor],rooms,walls,fixtures};
 const metrics=measureFloor(spec,plan);
 const validate=r=>r.every((b,i)=>floorClear(spec,plan,r[Math.max(0,i-1)],b));
 if(!routes.every(validate)||!validate([plan.entry,plan.corridor,plan.core]))throw Error('native candidate circulation blocked at level '+index+' '+routes.findIndex(r=>!validate(r)));
 const gym=rooms.find(r=>r.kind==='indoor-gym'),gymClearM2=gym?Math.max(0,(gym.rect[2]-18)*(gym.rect[3]-18)/576):null;
 if(gym){const [x,y,w,h]=gym.rect,centre=[x+w/2,y+h/2],corners=[[x+9,y+9],[x+w-9,y+9],[x+9,y+h-9],[x+w-9,y+h-9]];for(const corner of corners){const path=[gym.door,centre,corner];if(!validate(path))throw Error('blocked indoor gym surface');routes.push(path)}}
 if(gym&&gymClearM2<288)throw Error('indoor hall below D 288m2 clear reference');
 return {proposedLevel:spec.levels+index,plan,metrics,referenceProofs,designDiningSeats:diningSeats,verifiedPlanarRoutes:routes.length,planarRoutes:routes,gymClearM2,...noAuthority};
}
function compactSchoolVerticalSupport(lot,sourceEvidence){
 if(!national||metre!==m)throw Error('national school frame required');
 const native=schoolCampusCandidate(lot);if(!native)return null;
 const {spec}=lot,source=JSON.parse(JSON.stringify(native.source)),existing=Array.from({length:spec.levels},(_,i)=>serviceFloor(spec,i+1)),base=existing.at(-1);
 // Existing tall buildings are explicitly not made taller; structure/vertical access unknown.
 const result={schema:'ordinary-school-compact-vertical-support-concept-v1',source,sourceEvidence,originalFootprint:[...lot.rect],originalDoor:[...lot.point],originalLevels:spec.levels,originalPupilSeats:native.existingAcademicSeats,originalSchoolStateUnchanged:true,originalLevelPlans:existing.map((p,i)=>({level:i+1,plan:p,metrics:measureFloor(spec,p)})),proposedAdditionalLevels:[],outdoorSpaceStillUnresolved:true,...noAuthority};
 if(spec.levels!==4)return deep({...result,state:'existing-high-rise-or-other-level-count-structural-review-required'});
 const vertical=p=>p.fixtures.filter(x=>['stairs','lift'].includes(x.kind));
 if(!base.core||vertical(base).length!==2||existing.some(p=>!equal(p.core,base.core)||!equal(vertical(p),vertical(base))))return deep({...result,state:'native-core-not-aligned'});
 try{
  const levels=[1,2,3,4].map(i=>buildLevel(spec,base,i));
  const dining=levels.reduce((s,l)=>s+l.designDiningSeats,0);
  if(dining<Math.ceil(result.originalPupilSeats/3))throw Error('meal cohort design insufficient');
  return deep({...result,state:'unplaced-planar-geometry-candidate',proposedAdditionalLevels:levels,designDiningSeats:dining,designMealCohorts:3,designIndoorGymClearM2:levels[3].gymClearM2});
 }catch(e){return deep({...result,state:'planar-geometry-unresolved',reason:e.message});}
}

// The public static reader takes only original source identity, not a caller-supplied geometry.
export function createCompactSchoolVerticalSupportReader(mapRoot){
 const context=openVerifiedSchoolBoundaryContext(mapRoot),refs=new Map(context.artifact.manifest.districts.map(r=>[r.id,r]));
 return Object.freeze({pin:expectedSchoolSourcePin,read(district,sourceId){
  if(typeof sourceId!=='string'||!sourceId)throw Error('original school identity required');
  const {view,adminDigest}=context.districtFor(district),lot=view.locate(sourceId),ref=refs.get(district);
  if(!lot||lot.id!==sourceId||lot.district!==district||!ref)return null;
  return compactSchoolVerticalSupport(lot,{pin:expectedSchoolSourcePin,district,sourceId,adminDigest,sourceDigest:ref.digest});
 }});
}
