import {pixelsPerKm} from '../../../site/city2d-grid.js';
import {housingDemand,distribute} from './housing-quotas.mjs';
import {housingDesign,legacyProfile,towerSlots} from './housing-design.mjs';

const sum=xs=>xs.reduce((a,b)=>a+b,0);
const areaKeys=['footprintM2','grossM2','usableM2','freeM2','walkableM2'];
const placeOrder=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;

function groupSources(places,housing,district) {
  const byId=new Map(places.map(p=>[p.settlement.id,p]));
  const doors=new Set();
  for (const p of places) p.sources=[];
  for (const source of housing) {
    if (!source.id || doors.has(source.id) || source.district!==district.id || source.use!=='residential' ||
        !Array.isArray(source.point) || source.point.length!==2 || !source.point.every(Number.isFinite))
      throw Error('invalid or duplicate residential source');
    doors.add(source.id);
    const explicit=source.ruralSettlement || source.settlementId;
    let place=byId.get(explicit);
    if (explicit && !place) throw Error('source belongs to another settlement');
    if (!place) {
      let best=Infinity;
      for (const p of places) {
        if (p.rural!==source.rural) continue;
        const [x,y]=p.settlement.center;
        const d=(x*pixelsPerKm-source.point[0])**2+(y*pixelsPerKm-source.point[1])**2;
        if (d<best) { best=d; place=p; }
      }
    }
    if (!place) throw Error('no compatible residential settlement');
    place.sources.push(source);
  }
}

// Consume each existing unit once. A building draws from one design cohort
// where possible. An indivisible mixed tail gets the largest required plan,
// and no historical bed count can be lowered. This budgets room sizes, never
// assigns named occupants, rights, leases or market availability.
function redesign(place,source) {
  const profile=legacyProfile(source);
  const capacity=source.sleepingCapacity;
  if (capacity!=null && (!Number.isInteger(capacity) || capacity<1 || capacity>6 || profile.units!==1))
    throw Error('unexpected legacy sleeping capacity');
  let need=profile.units,householdSize=0,grade=0;
  while (need>0 && place.remaining>0) {
    let choice, score=-Infinity;
    for (const g of place.mix) {
      if (!g.remaining) continue;
      const fit=g.remaining>=need?1:0;
      const difference=capacity==null ? 0 : Math.abs(g.householdSize-capacity);
      const value=fit*8-difference+g.remaining/(place.remaining+1);
      if (value>score) {choice=g;score=value;}
    }
    const draw=Math.min(need,choice.remaining);
    householdSize=Math.max(householdSize,choice.householdSize);
    grade=Math.max(grade,choice.grade);
    choice.remaining-=draw;
    place.remaining-=draw;
    need-=draw;
  }
  if (!householdSize) {
    // Old stock beyond the local target is preserved, not removed or treated
    // as an additional household. Use the modal local profile for this stock.
    const usual=place.mix.reduce((a,b)=>a.households>=b.households?a:b);
    householdSize=usual.householdSize;
    grade=usual.grade;
  }
  return housingDesign({...profile,householdSize,grade,bedsPerUnit:Math.max(capacity??0,householdSize)});
}

function infill(place,retained,add) {
  const {settlement:s,mix}=place;
  const scale=place.targetUnits/s.housingUnits;
  const wantedDetached=Math.max(0,Math.round(s.homes[0]*scale)-retained.detached);
  let stackBudget=Math.max(0,place.remaining-wantedDetached);
  function stack(type,levels,perFloor,target) {
    // The historical number format supports four slots per level. A six-
    // unit design ledger therefore needs more buildings, not hidden fifth
    // and sixth addresses. Sky gardens and lobbies carry zero households.
    const perBuilding=type==='tower' ? towerSlots(levels).filter(Boolean).length*4 : levels*perFloor;
    const caps=mix.map(g=>Math.floor(g.remaining/perBuilding));
    const buildings=Math.min(sum(caps),Math.floor(stackBudget/perBuilding),Math.round(target/perBuilding));
    if (!buildings) return;
    const counts=distribute(buildings,mix.map(g=>g.remaining),caps);
    for (const [i,count] of counts.entries()) {
      if (!count) continue;
      const g=mix[i];
      add(housingDesign({...g,type,levels,perFloor}),count);
      g.remaining-=count*perBuilding;
      stackBudget-=count*perBuilding;
    }
  }
  const towerTarget=Math.max(0,Math.round(s.homes[2]*s.floors[2]*s.perFloor[2]*scale)-retained.tower);
  if (towerTarget) stack('tower',s.floors[2],4,towerTarget);
  if (stackBudget) stack(s.floors[1]>3?'midrise':'lowrise',s.floors[1],s.perFloor[1],stackBudget);
  if (stackBudget>=4) stack('lowrise',2,2,stackBudget);
  for (const g of mix) if (g.remaining) {
    add(housingDesign({...g,type:'detached',levels:s.floors[0],perFloor:1}),g.remaining);
  }
}

// One district at a time. Runs share immutable profiles, and preserve every
// old source as a singleton. Supply here is planned physical supply only.
export function planHousing({district,settlements,income,housing}) {
  const {places,urban,rural}=housingDemand({district,settlements,income});
  groupSources(places,housing,district);
  const runs=[];
  const summary={
    households:income.all.households,people:income.all.people,byIncomeAndSize:{urban,rural},
    buildings:0,units:0,bedPlaces:0,targetUnits:0,vacancies:0,retainedSurplus:0,
    legacyBuildings:housing.length,legacyNumbers:0,unnumberedHomes:0,mapOnlyBuildings:0,
    addedBuildings:0,addedUnits:0,byType:{detached:0,lowrise:0,midrise:0,tower:0},
    footprintM2:0,grossM2:0,usableM2:0,freeM2:0,walkableM2:0
  };
  for (const place of places) {
    const retained={detached:0,tower:0,lowrise:0,midrise:0};
    const before=summary.units;
    function add(spec,count,legacy) {
      if (!Number.isSafeInteger(count) || count<1) throw Error('invalid building count');
      const run={settlementId:place.settlement.id,count,spec};
      if (legacy) {
        run.legacy=legacy;
        retained[spec.type]+=spec.units;
        summary.legacyNumbers+=legacy.keys.length;
        if (legacy.core) summary.unnumberedHomes++;
        else if (!legacy.keys.length) summary.mapOnlyBuildings++;
      }
      runs.push(run);
      summary.buildings+=count;
      summary.byType[spec.type]+=count;
      summary.units+=count*spec.units;
      summary.bedPlaces+=count*spec.people;
      for (const key of areaKeys) summary[key]+=count*spec[key];
    }
    // Largest old blocks first avoid fragmenting a tower's design cohort.
    place.sources.sort((a,b)=>b.keys.length-a.keys.length || placeOrder(a,b));
    for (const old of place.sources) add(redesign(place,old),1,old);
    if (place.remaining) infill(place,retained,add);
    const retainedUnits=sum(Object.values(retained));
    if (summary.units-before!==Math.max(retainedUnits,place.targetUnits))
      throw Error('settlement housing count mismatch');
    summary.targetUnits+=place.targetUnits;
    summary.retainedSurplus+=Math.max(0,retainedUnits-place.targetUnits);
  }
  summary.vacancies=summary.units-summary.households;
  summary.addedBuildings=summary.buildings-summary.legacyBuildings;
  summary.addedUnits=summary.units-summary.legacyNumbers-summary.unnumberedHomes;
  return {runs,summary};
}
