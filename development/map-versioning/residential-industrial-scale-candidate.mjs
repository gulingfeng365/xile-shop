// Static signed-map design audit; no game runtime, rights, registration or write authority.
const U=24,A=U*U;
const fail=m=>{throw Error(m)};
const assert=(v,m)=>{if(!v)fail(m)};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(finite)&&r[2]>0&&r[3]>0;
const within=(r,p)=>r[0]>=p[0]-1e-7&&r[1]>=p[1]-1e-7&&r[0]+r[2]<=p[0]+p[2]+1e-7&&r[1]+r[3]<=p[1]+p[3]+1e-7;
const overlaps=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const m2=r=>r[2]*r[3]/A;
const same=(a,b)=>Math.abs(a-b)<1e-6;
// Explicit game design assumptions, not statutory standards or measured built heights.
export const scalePolicy=Object.freeze({
  source:'proposed-scope-specific-building-envelope-v1',
  housingStoreyM:3.05,
  commercialGroundM:Object.freeze({'shop':3.8,'bookshop':3.8,'cafe':3.8,'food-retail-production':4.2,'supermarket':5,'produce-market-agricultural-service':5,'office':3.8,'lodging':3.45}),
  freightGroundM:Object.freeze({'manufacturing-workshop':6.5,'freight-logistics-terminal':8,'industrial-support':4.8,'freight-dispatch':3.8}),
  upperM:3.45,upperProductionM:4.8,
  stallM:Object.freeze([2.5,5.5]),aisleM:6,
  loadingM:Object.freeze([3.5,12]),maneuverM:Object.freeze([16,16])
});
const H=new Set(['detached','lowrise','midrise','tower']);
const S=new Set([...Object.keys(scalePolicy.commercialGroundM),...Object.keys(scalePolicy.freightGroundM)]);
const heavy=new Set(['manufacturing-workshop','freight-logistics-terminal']);
function bbox(points){const x=points.map(p=>p[0]),y=points.map(p=>p[1]);return [Math.min(...x),Math.min(...y),Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y)]}
function transform(r,f){return bbox([[r[0],r[1]],[r[0]+r[2],r[1]],[r[0],r[1]+r[3]],[r[0]+r[2],r[1]+r[3]]].map(f))}
function emptyStrips(parcel,obstacles) {
  // Union of distinct coordinate-aligned strips, never claim the whole parcel free.
  const clipped=obstacles.map(r=>[Math.max(r[0],parcel[0]),Math.max(r[1],parcel[1]),Math.min(r[0]+r[2],parcel[0]+parcel[2]),Math.min(r[1]+r[3],parcel[1]+parcel[3])]).filter(r=>r[2]>r[0]&&r[3]>r[1]);
  const xs=[...new Set([parcel[0],parcel[0]+parcel[2],...clipped.flatMap(r=>[r[0],r[2]])])].sort((a,b)=>a-b);
  const ys=[...new Set([parcel[1],parcel[1]+parcel[3],...clipped.flatMap(r=>[r[1],r[3]])])].sort((a,b)=>a-b);
  const result=[];
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++)
    for(let k=i+1;k<xs.length;k++)for(let l=j+1;l<ys.length;l++){
      const r=[xs[i],ys[j],xs[k]-xs[i],ys[l]-ys[j]];
      if(!obstacles.some(o=>overlaps(r,o)))result.push(r);
    }
  return result.sort((a,b)=>m2(b)-m2(a)||a[0]-b[0]||a[1]-b[1]);
}
function candidateParking(parcel,obstacles,max) {
  if(!max)return null;
  const [sw,sd]=scalePolicy.stallM.map(n=>n*U),aw=scalePolicy.aisleM*U;
  let best=null;
  for(const r of emptyStrips(parcel,obstacles))for(const rotate of [false,true]){
    const [x,y,w,h]=r,wide=rotate?h:w,deep=rotate?w:h;
    const n=Math.min(max,Math.floor(wide/sw));
    if(n<1||deep<sd+aw)continue;
    const local=(i,j,a,b)=>rotate?[x+j,y+i,b,a]:[x+i,y+j,a,b];
    const stall=Array.from({length:n},(_,i)=>local(i*sw,0,sw,sd));
    const aisle=local(0,sd,n*sw,aw);
    const p={stall,aisle,n};
    if(!best||n>best.n)best=p;
  }
  if(!best)return null;
  const rs=[...best.stall,best.aisle];
  assert(rs.every(r=>within(r,parcel)&&!obstacles.some(o=>overlaps(r,o)))&&!rs.some((r,i)=>rs.some((q,j)=>j<i&&overlaps(r,q))),'parking geometry collision');
  return {...best,actualVehicleAccess:null,otherMapFeaturesAndRightsVerified:false,operatingCapacity:null,registeredParkingIds:[],mayActivate:false};
}
function candidateFreight(parcel,obstacles){
  // One loading envelope plus separate turning strip. No swept path or new gate assumed.
  const [lw,ld]=scalePolicy.loadingM.map(n=>n*U),[mw,md]=scalePolicy.maneuverM.map(n=>n*U);
  for(const r of emptyStrips(parcel,obstacles))for(const rotate of [false,true]){
    const [x,y,w,h]=r,wide=rotate?h:w,deep=rotate?w:h;
    if(wide<Math.max(lw,mw)||deep<ld+md)continue;
    const local=(i,j,a,b)=>rotate?[x+j,y+i,b,a]:[x+i,y+j,a,b];
    const berth=local(0,0,lw,ld),maneuver=local(0,ld,mw,md);
    assert([berth,maneuver].every(q=>within(q,parcel)&&!obstacles.some(o=>overlaps(q,o)))&&!overlaps(berth,maneuver),'loading geometry collision');
    return {berth,maneuver,actualTruckAccess:null,actualSweptPath:null,otherMapFeaturesAndRightsVerified:false,mayActivate:false};
  }
  return null;
}
function nativeRoomKeys(spec,level,plan){
  return plan.rooms.map(q=>({floor:level,roomId:q.id,unitNumber:spec.kind==='housing'?(q.unit??null):null,unitSlot:spec.kind==='housing'?(q.slot??null):null,common:q.common===true}));
}
function inspectSpec(spec,readFloor){
  assert(positive(spec.levels)&&positive(spec.frontage)&&positive(spec.depth)&&finite(spec.grossM2)&&same(spec.grossM2,spec.frontage*spec.depth*spec.levels/A),'invalid native specification');
  assert(spec.kind==='housing'?H.has(spec.type)&&positive(spec.units)&&finite(spec.unitM2):S.has(spec.type),'out-of-scope specification');
  let actualUnits=0;const floors=[];const keys=new Set(),unitKeys=new Set();let measuredGrossM2=0,measuredPrivateUsableM2=0;
  for(let level=1;level<=spec.levels;level++){
    const floor=readFloor(spec,level),roomKeys=nativeRoomKeys(spec,level,floor);
    for(const q of roomKeys){const key=JSON.stringify([q.floor,q.roomId]);assert(typeof q.roomId==='string'&&!keys.has(key),'duplicate actual floor/room identity');keys.add(key);}
    const units=spec.kind==='housing'?floor.units.map(q=>({floor:level,room:q.room,slot:q.slot})):[];
    for(const q of units){assert((q.room===null||typeof q.room==='string')&&!unitKeys.has(q.room),'duplicate native unit number');unitKeys.add(q.room);}
    if(spec.kind==='housing'){
      actualUnits+=units.length;
      const actualUsableM2=floor.rooms.filter(q=>q.common!==true).reduce((n,q)=>n+m2(q.rect),0);
      assert(same(floor.grossM2,spec.frontage*spec.depth/A)&&same(actualUsableM2,floor.usableM2),'native housing floor area mismatch');
      measuredGrossM2+=floor.grossM2;measuredPrivateUsableM2+=actualUsableM2;
    }
    const kinds=Object.fromEntries(['production','handling','warehouse','loading','sales','tenant','office'].map(kind=>[kind,floor.rooms.filter(q=>q.kind===kind).reduce((n,q)=>n+m2(q.rect),0)]));
    const originalStoreyM=spec.kind==='housing'?3.05:3.45;
    let candidateStoreyM=originalStoreyM;
    if(spec.kind==='service')candidateStoreyM=level===1?(scalePolicy.freightGroundM[spec.type]??scalePolicy.commercialGroundM[spec.type]):(heavy.has(spec.type)&&(kinds.production||kinds.handling||kinds.warehouse)?scalePolicy.upperProductionM:scalePolicy.upperM);
    floors.push({level,originalStoreyM,candidateStoreyM,roomKeys,units,kinds,carriesExistingWorkProgramme:level<=spec.programLevels,
      loadBearingAndFireReviewRequired:candidateStoreyM!==originalStoreyM||heavy.has(spec.type)&&(kinds.production+kinds.handling>0),newCapacity:null});
  }
  assert(spec.kind!=='housing'||actualUnits===spec.units&&same(measuredGrossM2,spec.grossM2)&&same(measuredPrivateUsableM2,spec.usableM2),'native dwelling address or measured area changed');
  const sumHeight=key=>floors.reduce((n,f)=>n+f[key],0);
  return {floors,actualUnits,measuredFootprintM2:spec.frontage*spec.depth/A,measuredGrossM2:spec.kind==='housing'?measuredGrossM2:null,measuredPrivateUsableM2:spec.kind==='housing'?measuredPrivateUsableM2:null,originalHeightM:sumHeight('originalStoreyM'),candidateHeightM:sumHeight('candidateStoreyM')};
}
export function inspectBuildingScale(lot,{verifyLot,readFloor,toFloor,fromFloor,specCache}){
  verifyLot(lot);const spec=lot.spec;
  if(spec.kind==='housing'?!H.has(spec.type):!S.has(spec.type))return null;
  assert(rect(lot.rect)&&rect(lot.parcel)&&rect(lot.approach)&&within(lot.rect,lot.parcel),'native lot geometry invalid');
  const local=r=>transform(r,p=>toFloor(lot,p)),world=r=>transform(r,p=>fromFloor(lot,p));
  const parcel=local(lot.parcel),footprint=local(lot.rect),approach=local(lot.approach);
  assert(same(footprint[0],0)&&same(footprint[1],0)&&same(footprint[2],spec.frontage)&&same(footprint[3],spec.depth),'native frame mismatch');
  const obstacles=[footprint,approach,...lot.bays.map(local)];
  let detail=specCache?.get(spec);
  if(!detail){detail=inspectSpec(spec,readFloor);specCache?.set(spec,detail)}
  const housing=spec.kind==='housing',nativeBays=lot.bays.length;
  const onePerUnitShort=housing?Math.max(0,spec.units-nativeBays):null;
  const parking=housing?candidateParking(parcel,obstacles,onePerUnitShort):null;
  const freight=heavy.has(spec.type)?candidateFreight(parcel,obstacles):null;
  const convert=p=>p&&({...p,stall:p.stall?.map(world),aisle:p.aisle&&world(p.aisle),berth:p.berth&&world(p.berth),maneuver:p.maneuver&&world(p.maneuver)});
  return {id:lot.id,district:lot.district,type:spec.type,kind:spec.kind,existingDoor:lot.point.slice(),
    existingThreshold:lot.threshold.slice(),existingFootprint:lot.rect.slice(),existingParcel:lot.parcel.slice(),
    existingUnits:housing?spec.units:null,existingPrivateUnitM2:housing?spec.unitM2:null,existingGrossM2:spec.grossM2,existingUsableM2:spec.usableM2,
    existingCurbBays:nativeBays,existingCurbBayRects:lot.bays.map(r=>r.slice()),parkingScenarioOnePerUnitShort:onePerUnitShort,
    parkingCandidate:convert(parking),freightCandidate:convert(freight),
    freightEnvelopeNeededM2:heavy.has(spec.type)?scalePolicy.loadingM[0]*scalePolicy.loadingM[1]+scalePolicy.maneuverM[0]*scalePolicy.maneuverM[1]:null,
    freightContiguousBoundingM:heavy.has(spec.type)?[Math.max(scalePolicy.loadingM[0],scalePolicy.maneuverM[0]),scalePolicy.loadingM[1]+scalePolicy.maneuverM[1]]:null,
    vertical:detail,approvedOperatingCapacity:null,approvedHousingRights:null,actualOccupancy:null,actualVehicleAccess:null,mayActivate:false};
}
export function auditSignedDistrictScale(shard,manifestRow,native,{emitCandidate}={}){
  assert(shard.district===manifestRow.id&&shard.state===manifestRow.state&&shard.city===manifestRow.city,'district pin mismatch');
  native.checkDistrictHeader(shard);
  const specCache=new Map(),total={district:shard.district,buildings:0,curbBays:0,housingBuildings:0,units:0,residentialCurbBays:0,onePerUnitShort:0,offStreetDrawings:0,offStreetDrawingStalls:0,heavyBuildings:0,heavySiteEnvelopeFits:0,heavySiteEnvelopeMissing:0,measuredHousingFootprintM2:0,measuredHousingGrossM2:0,measuredHousingPrivateUsableM2:0,byType:{}};
  for(const place of shard.places)for(const record of place.blocks){
    const block=native.readBlock(shard,place,record);
    for(const lot of block.lots){
      total.buildings++;total.curbBays+=lot.bays.length;
      const p=inspectBuildingScale(lot,{...native,specCache});
      if(!p)continue;
      const r=total.byType[p.type]??={buildings:0,footprintM2:0,grossM2:0,usableM2:0,levelsMin:Infinity,levelsMax:0,units:0,curbBays:0,unitMin:null,unitMax:null,onePerUnitShort:0,groundHeightChange:0,upperProgrammeReview:0,offStreetDrawings:0,offStreetDrawingStalls:0,freightEnvelopeFits:0};
      const s=lot.spec;
      r.buildings++;r.footprintM2+=m2(p.existingFootprint);r.grossM2+=p.existingGrossM2;r.usableM2+=p.existingUsableM2;r.levelsMin=Math.min(r.levelsMin,s.levels);r.levelsMax=Math.max(r.levelsMax,s.levels);r.curbBays+=p.existingCurbBays;
      if(p.kind==='housing'){
        total.housingBuildings++;total.measuredHousingFootprintM2+=p.vertical.measuredFootprintM2;total.measuredHousingGrossM2+=p.vertical.measuredGrossM2;total.measuredHousingPrivateUsableM2+=p.vertical.measuredPrivateUsableM2;total.units+=p.existingUnits;total.residentialCurbBays+=p.existingCurbBays;total.onePerUnitShort+=p.parkingScenarioOnePerUnitShort;
        r.units+=p.existingUnits;r.onePerUnitShort+=p.parkingScenarioOnePerUnitShort;
        r.unitMin=Math.min(r.unitMin??Infinity,p.existingPrivateUnitM2);r.unitMax=Math.max(r.unitMax??0,p.existingPrivateUnitM2);
        if(p.parkingCandidate){total.offStreetDrawings++;total.offStreetDrawingStalls+=p.parkingCandidate.n;r.offStreetDrawings++;r.offStreetDrawingStalls+=p.parkingCandidate.n}
      }else{
        if(p.vertical.floors[0].candidateStoreyM!==p.vertical.floors[0].originalStoreyM)r.groundHeightChange++;
        if(p.vertical.floors.slice(1).some(f=>f.loadBearingAndFireReviewRequired))r.upperProgrammeReview++;
        if(heavy.has(p.type)){total.heavyBuildings++;if(p.freightCandidate){total.heavySiteEnvelopeFits++;r.freightEnvelopeFits++;}else total.heavySiteEnvelopeMissing++;}
      }
      emitCandidate?.(p); // direct caller may retain only public geometry; no owner/household records present.
    }
  }
  const h=manifestRow.summary.housing,st=manifestRow.summary.streets;
  assert(total.buildings===st.buildings&&total.housingBuildings===h.buildings&&total.units===h.units,'native building or dwelling counts do not reconcile');
  const curbSummaryMismatch=total.curbBays-st.parking;
  const parkingParity=curbSummaryMismatch===0;
  const housingAreaDifferences={footprintM2:total.measuredHousingFootprintM2-h.footprintM2,grossM2:total.measuredHousingGrossM2-h.grossM2,privateUsableM2:total.measuredHousingPrivateUsableM2-h.usableM2};
  // Summing independently measured native rectangular areas millions of times can accumulate IEEE754 rounding. 0.01m² floor, 1e-10 relative cap.
  const areaParity=Object.entries(housingAreaDifferences).every(([k,v])=>Math.abs(v)<=Math.max(.01,Math.abs(k==='privateUsableM2'?h.usableM2:h[k])*1e-10));
  return {...total,manifestCurbBays:st.parking,curbSummaryMismatch,parkingParity,housingAreaDifferences,areaParity,physicalSummaryParity:parkingParity&&areaParity,actualOccupancy:null,actualParkingAssignment:null,actualVehicleAccess:null,operatingCapacity:null,authorizesWrite:false,writes:0};
}
