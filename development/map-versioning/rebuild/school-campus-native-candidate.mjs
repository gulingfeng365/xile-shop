// Private static public-map design candidate; not an official campus owner.
// Reuse the exact original school's room/grade/seat plans, preserved native
// doors, D specialised programme references and native sports hall layout.
import {metre as m,national} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {fromFloor,toFloor} from '../../../site/city2d-rebuild-block.js';
import {verifyLot} from '../../../site/city2d-map-contract.js';
import {serviceShell,serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear,clip} from '../../../site/city2d-rebuild-physics.js';
import {specializedProgrammes} from '../xl-map-02-d-specialized-programmes.mjs';
import {programmes} from '../xl-map-02-d-programme.mjs';
import {arrangeCandidateFixtures,validateFixtureLayout} from '../xl-map-02-d-teaching-office-fixtures.mjs';

const types=new Set(['school','primary-school','lower-secondary-school','upper-secondary-school']);
const refs=Object.freeze({
 school:{library:'learning-resources',lab:null,sport:[60,34]},
 'primary-school':{library:'library-learning',lab:null,sport:[52,30]},
 'lower-secondary-school':{library:'learning-resource',lab:'general-science-lab',sport:[70,40]},
 'upper-secondary-school':{library:null,lab:'science-lab',sport:[80,45]}
});
const unit=n=>Math.round(n*m),point=(x,y)=>[unit(x),unit(y)];
const rect=(x,y,w,h)=>[unit(x),unit(y),unit(x+w)-unit(x),unit(y+h)-unit(y)];
const area=r=>r[2]*r[3]/m**2;
const close=(a,b)=>Math.abs(a-b)<1e-6;
const overlap=(a,b)=>a[0]<b[0]+b[2]-1e-6&&a[0]+a[2]>b[0]+1e-6&&a[1]<b[1]+b[3]-1e-6&&a[1]+a[3]>b[1]+1e-6;
const centre=r=>[r[0]+r[2]/2,r[1]+r[3]/2];
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))freeze(v);Object.freeze(o);}return o;};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
function oldReferences(type){
 const source=type==='school'?programmes.school:specializedProgrammes[type];
 if(!source?.length)throw Error('missing original D education programme');
 return source.flatMap(f=>f.spaces.map(r=>({use:r.use,areaM2:r.areaM2,basis:r.basis,reference:r.reference??null})));
}
function oldMinimum(rows,key){
 if(key==null)return null;
 const match=rows.filter(r=>r.use===key);
 if(!match.length)throw Error('missing original D source room '+key);
 return Math.max(...match.map(r=>r.areaM2));
}
function measure(spec,levels){
 const sum={grossM2:0,usableM2:0,freeM2:0,walkableM2:0};
 for(const f of levels){const a=measureFloor(spec,f);for(const k in sum)sum[k]+=a[k];}
 return sum;
}
// Physical standalone support hall. Real fixed dinner tables/chairs, D
// library/lab fixture layout and explicit partition openings; no additional
// academic seats or staffing rights are created by the building.
function supportGeometry(type,pupils,references){
 const plannedTables=Math.ceil(pupils/3/4),cols=Math.min(12,Math.max(6,Math.ceil(Math.sqrt(plannedTables*1.4)))),
  bankRows=Math.ceil(plannedTables/(2*cols));
 const L=cols*3+3,C=4,R=16,W=L+C+R,H=Math.max(30,bankRows*6+7);
 const wall=.25,part=4/m,door=2,mid=L+C/2;
 const spec={frontage:unit(W),depth:unit(H),levels:2};
 const levels=[];
 for(let level=1;level<=2;level++){
  const rooms=[],walls=[],fixtures=[],referenceProofs=[],diningAisleApproaches=[];let diningSeats=0;
  const addWall=(x,y,w,h)=>{const r=rect(x,y,w,h);if(r[2]>0&&r[3]>0)walls.push(r);};
  addWall(0,0,W,wall);addWall(0,wall,wall,H-2*wall);addWall(W-wall,wall,wall,H-2*wall);
  if(level===1){addWall(0,H-wall,mid-door/2,wall);addWall(mid+door/2,H-wall,W-mid-door/2,wall);}
  else addWall(0,H-wall,W,wall);
  const makeBank=(side,entries)=>{
   const left=side==='left',x=left?wall:L+C+part,right=left?L-part:W-wall,wallX=left?L-part:L+C;
   const roomW=right-x,span=H-2*wall;
   let top=wall;
   for(let i=0;i<entries.length;i++){
    const entry=entries[i],last=i===entries.length-1;
    const end=last?H-wall:wall+span*entries.slice(0,i+1).reduce((s,e)=>s+e.fraction,0);
    const y=top,h=end-top-(last?0:part),doorY=y+h/2;
    const box=rect(x,y,roomW,h),d=point(left?L-part/2:L+C+part/2,doorY);
    const room={id:'support-'+level+'-'+side+'-'+i,kind:entry.use,rect:box,door:d};
    rooms.push(room);
    addWall(wallX,y,part,doorY-door/2-y);
    addWall(wallX,doorY+door/2,part,y+h-doorY-door/2);
    if(!last){addWall(x,end-part,roomW,part);addWall(wallX,end-part,part,part);}
    top=end;
    const min=entry.reference?oldMinimum(references,entry.reference):null;
    if(min!==null){
     if(area(box)+1e-6<min)throw Error('support room below original D reference');
     referenceProofs.push({room:room.id,sourceUse:entry.reference,referenceMinimumM2:min,measuredM2:area(box)});
    }
    const addFixture=(kind,box)=>{
     if(!inside(box,room.rect)||fixtures.some(f=>overlap(f.rect,box)))throw Error('school fixture overlap');
     fixtures.push({kind,room:room.id,rect:box});
    };
    if(entry.use==='dining'){
     let tables=0;
     // 3m table grid with a clear central aisle from the shared hall.
     for(let bank=0;bank<2;bank++)for(let row=0;row<bankRows;row++)for(let col=0;col<cols&&tables<plannedTables;col++){
      const xx=1.5+col*3,yy=bank===0?1.5+row*3:H-1.5-row*3;
      addFixture('dining-table',rect(xx,yy-.5,1.4,1));
      for(const dx of [.1,.75])for(const dy of [-1.1,.55]){addFixture('dining-chair',rect(xx+dx,yy+dy,.55,.55));diningSeats++;}
      diningAisleApproaches.push({door:d,turn:point(xx+2.2,doorY),approach:point(xx+2.2,yy)});
      tables++;
     }
     if(tables!==plannedTables)throw Error('insufficient dining floor');
    }else if(entry.use==='library'||entry.use==='laboratory'||entry.use==='learning-activity'||entry.use==='technical-learning'){
     // Reuse D fixture/aisle owner with its actual room envelope. Translate
     // the outer wall centre to the interior-facing door edge only for the
     // fixture model; the native door itself is unchanged.
     const [u,v,w,z]=box.map(n=>n/m),profile={candidateRoomId:room.id,use:['learning-activity','technical-learning'].includes(entry.use)?'seminar':entry.use,
       rect:{x:u,y:v,w,h:z},door:{x:left?u+w:u,y:d[1]/m,widthM:door}};
     const arrangement=arrangeCandidateFixtures(profile);
     if(!arrangement||!validateFixtureLayout(arrangement)||!arrangement.fixtureCount)throw Error('missing D school fixture layout');
     for(const f of arrangement.fixtures){const q=f.rect;addFixture(f.kind,rect(q.x,q.y,q.w,q.h));}
    }else{
     for(let j=0;j<Math.min(5,Math.floor((roomW-4)/3));j++)
      addFixture(entry.use==='food-preparation'?'food-work-counter':'fixed-support-desk',
       rect(x+1+j*3,y+1,1.5,.7));
    }
   }
  };
  if(level===1){
   makeBank('left',[{use:'dining',fraction:1}]);
   makeBank('right',[{use:'food-preparation',fraction:.5},{use:'food-store',fraction:.25},{use:'sanitary',fraction:.25}]);
  }else{
   const r=refs[type];
   makeBank('left',[{use:'library',fraction:.6,reference:r.library},{use:'learning-activity',fraction:.4}]);
   makeBank('right',[{use:r.lab?'laboratory':'art-and-learning',fraction:.5,reference:r.lab},
    {use:'teacher-preparation',fraction:.25,reference:references.some(x=>x.use==='teacher-preparation')?'teacher-preparation':
      references.some(x=>x.use==='staff-preparation')?'staff-preparation':null},{use:type==='upper-secondary-school'?'technical-learning':'student-support',fraction:.25,
      reference:type==='upper-secondary-school'?'technical-classroom':null}]);
  }
  // Aligned small vertical reservation at the north end; fixed lift fixture
  // only, no claimed installed operation. Actual owner access remains null.
  fixtures.push({kind:'lift-reserve',rect:rect(L+.25,wall,1.5,2)});
  const entry=point(mid,H-1),landing=point(mid,3),core=point(mid,H/2);
  const plan={rooms,walls,fixtures,entry,core,landing,diningAisleApproaches};
  const metrics=measureFloor(spec,plan);
  for(const p of [entry,landing,core])if(!floorClear(spec,plan,p))throw Error('blocked school support circulation');
  for(const r of rooms){
   const via=[core[0],r.door[1]];
   if(!floorClear(spec,plan,core,via)||!floorClear(spec,plan,via,r.door))throw Error('blocked school support room door '+r.id);
  }
  for(const q of diningAisleApproaches)if(!floorClear(spec,plan,q.door,q.turn)||!floorClear(spec,plan,q.turn,q.approach))throw Error('blocked school dining table aisle');
  levels.push({level,plan,metrics,referenceProofs,designDiningSeats:diningSeats,designDiningAisleReachCount:diningAisleApproaches.length});
 }
 return {type:'school-support-candidate',spec,levels,metrics:measure(spec,levels.map(f=>f.plan)),
   designDiningSeats:levels[0].designDiningSeats,assumedMealCohorts:3,actualMealServiceCapacity:null,
   actualOperatingCapacity:null};
}

function projectedRect(lot,r){
 const a=fromFloor(lot,[r[0],r[1]]),b=fromFloor(lot,[r[0]+r[2],r[1]+r[3]]);
 return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
}
const teachingCache=new WeakMap();
function nativeTeaching(lot){
 const {spec}=lot,levels=[];
 const fingerprint=JSON.stringify(spec),prior=teachingCache.get(spec);
 if(prior){if(prior.fingerprint!==fingerprint)throw Error('original school spec changed after measurement');return prior.result;}
 if(!types.has(spec.type)||spec.use!=='education'||spec.capacity?.unit!=='pupil-seats')throw Error('not original typed school');
 for(let n=1;n<=spec.levels;n++){
  const geometry=serviceFloor(spec,n);
  for(const r of geometry.rooms)if(!floorClear(spec,geometry,r.door))throw Error('invalid retained school room');
  levels.push(geometry);
 }
 const metrics=measure(spec,levels),pupilSeats=levels.flatMap(f=>f.rooms).reduce((s,r)=>s+(r.capacity??0),0);
 if(pupilSeats!==spec.capacity.amount||Object.entries(metrics).some(([k,v])=>!close(v,spec[k])))throw Error('retained school metrics differ');
 const result=freeze({pupilSeats,metrics,levels:levels.map((f,i)=>({level:i+1,rooms:f.rooms.map(r=>({id:r.id,kind:r.kind,rect:[...r.rect],capacity:r.capacity??null})),
  existingEntry:[...f.entry],existingCore:f.core?[...f.core]:null}))});teachingCache.set(spec,{fingerprint,result});return result;
}
let sportsCache=null;
function nativeSports(){
 if(sportsCache)return sportsCache;
 const spec=serviceShell('sports'),geometry=serviceFloor(spec,1),metrics=measureFloor(spec,geometry);
 for(const r of geometry.rooms)if(!floorClear(spec,geometry,r.door))throw Error('blocked original sports room');
 const gyms=geometry.rooms.filter(r=>r.kind==='gym').map(r=>({roomId:r.id,areaM2:area(r.rect)}));
 // D's original unbound sports-training-hall-reference (288m² indoor training
 // hall) is a game-planning design reference, not a legal local standard.
 if(!gyms.length||gyms.some(r=>r.areaM2<288-1e-6))throw Error('native school sports hall below D reference');
 return sportsCache=freeze({spec,geometry,metrics,DIndoorSportsReferenceM2:288,gyms,
  designTrainingPlaces:geometry.rooms.reduce((sum,r)=>sum+(r.capacity??0),0),actualSportsAdmissions:null,
  actualOperatingCapacity:null,academicSeatsAdded:0});
}
const supportCache=new Map();
function supportFor(type,pupils){
 const key=type+'/'+pupils;if(!supportCache.has(key)){
  supportCache.set(key,freeze(supportGeometry(type,pupils,oldReferences(type))));
  if(supportCache.size>32)supportCache.delete(supportCache.keys().next().value);
 }
 return supportCache.get(key);
}
// Only an actual decoded v1 native lot supplies the preserved building,
// spec, orientation, ground marker, door and original service type. No
// public grant comes from a name, speculative schoolStage or this design.
export function schoolCampusCandidate(lot){
 if(!national||m!==24)throw Error('national school source frame required');
 verifyLot(lot);
 if(lot.spec.kind!=='service'||!types.has(lot.spec.type))return null;
 const spec=lot.spec,type=spec.type,original=nativeTeaching(lot),support=supportFor(type,original.pupilSeats),sports=nativeSports();
 const source={buildingId:lot.id,district:lot.district,settlementId:lot.settlementId,name:lot.name??null,
  type,schoolStage:['primary-school','lower-secondary-school','upper-secondary-school'].includes(type)?({ 'primary-school':0,'lower-secondary-school':1,'upper-secondary-school':2})[type]:null,
  originalSchoolSourceStage:lot.source?.schoolStage??null,point:[...lot.point],threshold:[...lot.threshold],facing:lot.facing,
  footprint:[...lot.rect],levels:spec.levels,programLevels:spec.programLevels,pupilSeats:original.pupilSeats,workstations:spec.workstations??null};
 if(source.originalSchoolSourceStage!==null&&source.schoolStage!==source.originalSchoolSourceStage)throw Error('school grade source conflict');
 const mw=spec.frontage/m,md=spec.depth/m,sw=support.spec.frontage/m,sd=support.spec.depth/m,
  gw=sports.spec.frontage/m,gd=sports.spec.depth/m;
 const [fw,fd]=refs[type].sport;
 const main=rect(0,0,mw,md),wing=rect(mw+8,0,sw,sd),gym=rect(0,-gd-10,gw,gd),
  field=rect(mw+8,-fd-10,fw,fd),court=rect(mw+8,-fd-10-24-10,32,24);
 const shapes={main,wing,gym,field,court};
 for(const [i,a] of Object.values(shapes).entries())for(const b of Object.values(shapes).slice(0,i))
  if(overlap(a,b))throw Error('candidate school campus overlap');
 const marker=toFloor(lot,lot.point),front=Math.max(md,sd)+3,spine=mw+4;
 const routes=[
  {kind:'support-wing',points:[marker,point(mw/2,front),point(mw+8+sw/2,front),point(mw+8+sw/2,sd+1)]},
  {kind:'sports-hall',points:[marker,point(mw/2,front),point(-4,front),point(-4,-7),point(gw/2,-7),point(gw/2,-9)]},
  {kind:'field',points:[marker,point(mw/2,front),point(spine,front),point(spine,-7),point(mw+8+fw/2,-7),point(mw+8+fw/2,-9)]},
  {kind:'outdoor-court',points:[marker,point(mw/2,front),point(spine,front),point(spine,-fd-17),
    point(mw+8+16,-fd-17),point(mw+8+16,-fd-19)]}
 ];
 // Verify proposed external routes against authentic retained teaching
 // building and candidate buildings. This is not an existing-road proof.
 for(const route of routes)for(let n=1;n<route.points.length;n++)
  if([main,wing,gym].some(r=>clip(r,route.points[n-1],route.points[n],8)))throw Error('blocked proposed campus walk '+route.kind);
 const xmin=Math.min(-6,...Object.values(shapes).map(r=>r[0]/m)),xmax=Math.max(...Object.values(shapes).map(r=>(r[0]+r[2])/m))+3;
 const ymin=Math.min(...Object.values(shapes).map(r=>r[1]/m))-3,ymax=front+2;
 const envelope=rect(xmin,ymin,xmax-xmin,ymax-ymin);
 const outdoorSurface=(r,insetM)=>{
  const [x,y,w,h]=r,i=unit(insetM);
  if(w<=2*i||h<=2*i)throw Error('invalid school play area');
  const playing=[x+i,y+i,w-2*i,h-2*i],walking=[[x,y,w,i],[x,y+h-i,w,i],[x,y+i,i,h-2*i],[x+w-i,y+i,i,h-2*i]];
  const portal=[x+w/2,y+h],mid=[x+w/2,y+h/2];
  return {playingSurface:{localRect:playing,worldProposal:projectedRect(lot,playing),areaM2:area(playing)},
    perimeterWalks:walking.map(q=>({localRect:q,worldProposal:projectedRect(lot,q),areaM2:area(q)})),
    proposedPortalLocal:portal,proposedPortalWorld:fromFloor(lot,portal),markingGeometry:{middleLine:[fromFloor(lot,[playing[0],mid[1]]),fromFloor(lot,[playing[0]+playing[2],mid[1]])]},
    actualSurfaceRights:null,actualPublicAccess:null};
 };
 const spaces=Object.fromEntries(Object.entries(shapes).map(([key,r])=>[key,{localRect:r,worldProposal:projectedRect(lot,r),areaM2:area(r)}]));
 if(spaces.main.worldProposal.some((n,i)=>!close(n,lot.rect[i])))throw Error('retained school footprint moved');
 return freeze({scope:'native-typed-school-campus-candidate-v1',source,originalTeaching:original,
   support:{...support,proposalId:'candidate-school/'+lot.id+'/support',space:spaces.wing},
   sports:{...sports,proposalId:'candidate-school/'+lot.id+'/sports',space:spaces.gym},
   outdoor:{field:{...spaces.field,use:'school-multipurpose-field',sizeM:[fw,fd],surface:outdoorSurface(field,4)},court:{...spaces.court,use:'outdoor-games-court',surface:outdoorSurface(court,2)}},
   campus:{localEnvelope:envelope,worldEnvelopeProposal:projectedRect(lot,envelope),spaces,routes:routes.map(q=>({...q,
    worldProposal:q.points.map(p=>fromFloor(lot,p)),actualAccess:null})),
    geometricEnvelopeM2:area(envelope),mainFootprintM2:area(main),newBuildingFootprintM2:area(wing)+area(gym),
    proposedOutdoorM2:area(field)+area(court),actualCampusLandM2:null},
   existingAcademicSeats:original.pupilSeats,additionalAcademicSeats:0,actualAdmissionCapacity:null,
   actualLandRights:null,actualPlacement:null,actualPublicRoadConnection:null,actualCampusAccess:null,
   actualOperatingCapacity:null,formalWriteAuthorized:false,mayActivate:false});
}
// The national static owner calls this with the retained signed district
// shard; no legacy ID reissued, no official map change by this generator.
export function* schoolCandidatesInView(view){
 for(const block of view.blocks())for(const lot of block.lots)if(lot.spec.kind==='service'&&types.has(lot.spec.type)){
  try{yield {sourceId:lot.id,status:'candidate-pending-siting',sourcePupilSeats:lot.spec.capacity.amount,candidate:schoolCampusCandidate(lot)};}
  catch(error){yield {sourceId:lot.id,status:'blocked-source-or-geometry',sourcePupilSeats:lot.spec.capacity.amount,reason:String(error?.message??error),candidate:null};}
 }
}

export function* schoolCandidatesInDistrict(shard){yield* schoolCandidatesInView(openDistrict(shard));}
