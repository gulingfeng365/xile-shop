import {dwellingFloors,residence} from '../../../site/city2d-residential-units.js';
import {housingEnvelope,housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {measureBuilding} from '../xl-map-02-a-manifest.mjs';
import {newHousingClearPlanningPolicy as policy} from '../xl-map-02-c-new-housing-clear-qualification.mjs';

const templates=new Map();
const range=(x,min,max)=>Number.isSafeInteger(x) && x>=min && x<=max;
const countBits=mask=>(mask&1)+((mask>>1)&1)+((mask>>2)&1)+((mask>>3)&1);

export function towerSlots(levels) {
  const floors=dwellingFloors({use:'residential',tower:{floors:levels}});
  const masks=Array(levels).fill(0);
  for (const f of floors) masks[f-1]=15;
  return masks;
}

// Retain exact room and floor positions, including non-dwelling tower levels.
// Map-only parcels with no old units acquire planned rooms, never lease rights.
export function legacyProfile(source) {
  const {id,levels,keys,dwellingFloors:floors}=source;
  if (!range(levels,1,999) || !Array.isArray(keys) || !Array.isArray(floors) ||
      !floors.every(n=>range(n,1,levels)) || new Set(floors).size!==floors.length)
    throw Error('invalid source floors');
  let masks=Array(levels).fill(0);
  for (const key of keys) {
    const room=typeof key==='string' && key.slice(id.length+1);
    const match=/^([1-9]\d{0,2})0([1-4])$/.exec(room);
    if (!match) throw Error('invalid legacy room number');
    const level=Number(match[1]), slot=Number(match[2]), bit=1<<(slot-1);
    if (!floors.includes(level) || residence(id,level,slot).home!==key || (masks[level-1]&bit))
      throw Error('legacy address mismatch');
    masks[level-1]|=bit;
  }
  if (source.core) {
    if (keys.length || levels!==1) throw Error('unexpected numbered starting door');
    masks[0]=1;
  } else if (!keys.length) {
    for (const f of floors) masks[f-1]=3;
  }
  const units=masks.reduce((s,m)=>s+countBits(m),0);
  if (!units) throw Error('empty residential building');
  const detached=levels<=2 && units===1 && masks[0]===1;
  const type=detached?'detached':source.tower?'tower':levels>3?'midrise':'lowrise';
  const perFloor=detached?1:type==='tower' || masks.some(m=>m>3)?4:2;
  if (masks.every(m=>m===(1<<perFloor)-1)) masks=undefined;
  return {type,levels,perFloor,slotMasks:masks,units,unnumbered:!!source.core};
}

// Build each distinct floor shape once per building profile. No coordinate,
// legacy identifier or household data can enter this reusable template.
export function housingDesign({type,levels,perFloor,grade,householdSize,bedsPerUnit=householdSize,
  slotMasks,unnumbered=false}) {
  if (!['detached','lowrise','midrise','tower'].includes(type) || !range(grade,0,5) ||
      !range(householdSize,1,4) || !range(levels,1,999) || !range(bedsPerUnit,householdSize,6) ||
      ![1,2,4].includes(perFloor) || (type==='detached')!==(perFloor===1) ||
      (type==='detached' && levels>2) || (type==='tower' && (levels<5 || perFloor!==4)) ||
      (bedsPerUnit>4 && (type!=='detached' || levels!==2)))
    throw Error('unsupported housing profile');
  if (type==='detached' && levels===2) slotMasks??=[1,0];
  if (type==='tower') slotMasks??=towerSlots(levels);
  if (slotMasks && (!Array.isArray(slotMasks) || slotMasks.length!==levels ||
      !slotMasks.every(m=>range(m,0,(1<<perFloor)-1))))
    throw Error('invalid housing slot mask');
  const units=slotMasks ? slotMasks.reduce((s,m)=>s+countBits(m),0) : levels*perFloor;
  if (!units || (type==='detached' && (units!==1 || slotMasks?.[0]===0)))
    throw Error('invalid independent housing count');
  const key=[type,levels,perFloor,grade,householdSize,bedsPerUnit,unnumbered,slotMasks?.join('.')].join('/');
  if (templates.has(key)) return templates.get(key);
  const spec={kind:'housing',use:'residential',type,grade,householdSize,bedsPerUnit,levels,perFloor,units,
    people:units*bedsPerUnit};
  if (slotMasks) spec.slotMasks=Object.freeze(slotMasks.slice());
  if (unnumbered) spec.unnumbered=true;
  Object.assign(spec,housingEnvelope(spec));
  const {frontage:w,depth:d}=spec;
  const footprint={type:'Polygon',coordinates:[[[0,0],[w,0],[w,d],[0,d],[0,0]]]};
  let freeM2=0,walkableM2=0,beds=0;
  const floors=[],patterns=new Map();
  for (let f=1;f<=levels;f++) {
    const pattern=f===1 ? 'ground' : slotMasks?.[f-1] ?? (1<<perFloor)-1;
    if (!patterns.has(pattern)) patterns.set(pattern,housingFloor(spec,f));
    const p=patterns.get(pattern);
    freeM2+=p.freeM2;
    walkableM2+=p.walkableM2;
    beds+=p.fixtures.filter(q=>q.kind==='bed').length;
    floors.push({id:String(f),geometry:footprint,nonUsableM2:p.grossM2-p.usableM2});
  }
  const {footprintM2,grossM2,usableM2}=measureBuilding({
    id:key,footprint,floors,geometryValidated:true,floorCoverageComplete:true
  });
  const unitM2=usableM2/units;
  if (beds!==spec.people || unitM2<policy.singleHouseholdMinimumClearM2+(bedsPerUnit-1)*policy.additionalBedClearM2)
    throw Error('insufficient residential beds or private area');
  Object.assign(spec,{footprintM2,grossM2,usableM2,freeM2,walkableM2,unitM2});
  templates.set(key,Object.freeze(spec));
  return spec;
}
