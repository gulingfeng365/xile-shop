import {measureFloor} from './city2d-rebuild-area.js';

// Private plans use the same 24 units per metre as the street. All coordinates
// are in a local frame with an entrance in the centre of the south wall.
const WALL=8, OPENING=32;
const maskAt=(spec,level)=>spec.slotMasks?.[level-1] ?? (1<<spec.perFloor)-1;

function requireLevel(spec,level) {
  if (spec.kind!=='housing' || !Number.isInteger(level) || level<1 || level>spec.levels)
    throw Error('invalid housing level');
}

// A dwelling can extend across levels. Only its primary level issues a number.
// The original unnumbered starting home keeps its door without acquiring #101.
export function housingSlots(spec,level) {
  requireLevel(spec,level);
  const slots=[], mask=maskAt(spec,level);
  for (let slot=1;slot<=spec.perFloor;slot++) if (mask & (1<<(slot-1))) {
    slots.push({floor:level,slot,room:spec.unnumbered ? null : level+'0'+slot,
      people:spec.bedsPerUnit,usableM2:spec.unitM2});
  }
  return slots;
}

// Width and depth of a private unit measured inside the perimeter walls.
// Grade is a design index, never the income of an identifiable resident.
// A duplex shares one street door and one stair between both floors.
function shape({type,perFloor,bedsPerUnit,levels,grade}) {
  const detached=type==='detached', duplex=detached && levels===2;
  const size=duplex ? Math.ceil(bedsPerUnit/2) : bedsPerUnit;
  const w=duplex ? 200+8*(bedsPerUnit-1)+8*grade : Math.min(296,[144,184,224,264][size-1]+8*grade);
  const d=duplex ? 204+8*(bedsPerUnit-1)+12*grade : [176,204,220,232][size-1]+12*grade;
  const hall=detached ? (duplex ? 48 : 0) : levels>=5 ? 112 : 64;
  const frontage=detached ? 2*WALL+w+(duplex ? WALL+hall : 0) : 4*WALL+2*w+hall;
  const depth=perFloor===4 ? 3*WALL+2*d : 2*WALL+d;
  return {frontage,depth,w,d,hall,detached,duplex};
}

export function housingEnvelope(profile) {
  const {frontage,depth}=shape(profile);
  return {frontage,depth};
}

// A unit's partitions, doors, furniture, room areas and walk targets all use
// one geometry. Mirror the right-hand dwellings to face the common corridor.
function fitUnit(plan,spec,address,x,y,mirror,beds,entry) {
  const {w,d}=shape(spec), {slot,room:unit}=address;
  const rect=(a,b,width,height)=>[x+(mirror?w-a-width:a),y+b,width,height];
  const point=(a,b)=>[x+(mirror?w-a:a),y+b];
  const zone=(name,kind,bounds,target)=>plan.rooms.push({
    id:(unit??'home')+'/'+name,kind,slot,unit,rect:bounds,point:target
  });
  const fixture=(kind,...args)=>plan.fixtures.push({kind,slot,unit,rect:rect(...args)});
  const wall=(...args)=>plan.walls.push(rect(...args));
  const studio=beds===1 && d<200;
  const bedroomDepth=studio ? 76 : (beds>2 ? 112 : 96)+Math.max(0,spec.grade-2)*4;
  const dayStart=bedroomDepth+(studio?0:WALL);
  const left=beds===3 ? 128 : beds<=1 ? w : (w-WALL)/2;
  const shares=beds<=1 ? [beds] : [Math.ceil(beds/2),Math.floor(beds/2)];
  for (const [i,n] of shares.entries()) {
    const offset=i===0 ? 0 : left+WALL;
    const width=i===0 ? left : w-offset;
    if (i) wall(left,0,WALL,bedroomDepth);
    const mid=offset+width/2;
    if (!studio) {
      const jamb=(width-OPENING)/2;
      wall(offset,bedroomDepth,jamb,WALL);
      wall(mid+OPENING/2,bedroomDepth,jamb,WALL);
    }
    // Use the existing family plan's 52×68 world-unit bed envelopes. Do not
    // shrink furniture to make the calculated capacity fit.
    if (n) fixture('bed',offset,0,52,68);
    if (n===2) fixture('bed',offset+width-52,0,52,68);
    zone('bedroom'+(i+1), n?'bedroom':'study',rect(offset,0,width,bedroomDepth),
      point(mid,studio ? 40 : bedroomDepth-12));
  }
  // An open kitchen adjoins a separate bathroom. Net room rectangles exclude
  // both structural wall strips and thresholds, even at an open door.
  wall(0,d-60,56,WALL);
  wall(48,d-52,WALL,8);
  wall(48,d-12,WALL,12);
  fixture('sanitary',0,d-52,16,52);
  fixture('counter',0,dayStart,16,d-60-dayStart);
  if (w>=224 && d-dayStart>=104) fixture('table',w-88,dayStart+32,36,20);
  zone('bathroom','bathroom',rect(0,d-52,48,52),point(32,d-28));
  zone('kitchen','kitchen',rect(0,dayStart,56,d-60-dayStart),point(36,(dayStart+d-60)/2));
  zone('living','living',rect(56,dayStart,w-56,d-dayStart),point((w+56)/2,d-40));
  if (entry) plan.units.push({...address,rect:[x,y,w,d],entry});
}

export function housingFloor(spec,level) {
  requireLevel(spec,level);
  const {frontage,depth,w,d,hall,detached,duplex}=shape(spec);
  if (frontage!==spec.frontage || depth!==spec.depth)
    throw Error('housing envelope does not match plan');
  const slots=housingSlots(spec,level);
  const walls=[[0,0,frontage,WALL],[0,WALL,WALL,depth-2*WALL],[frontage-WALL,WALL,WALL,depth-2*WALL]];
  const mid=frontage/2;
  if (level===1) {
    walls.push([0,depth-WALL,mid-OPENING/2,WALL],
      [mid+OPENING/2,depth-WALL,mid-OPENING/2,WALL]);
  } else walls.push([0,depth-WALL,frontage,WALL]);
  const entry=[mid,depth-24];
  const plan={entry,core:null,walls,fixtures:[],rooms:[],units:[]};
  const start=2*WALL+w;
  if (spec.levels>1) {
    plan.core=[start+hall/2,124];
    plan.fixtures.push({kind:'stairs',rect:[start,WALL,Math.min(hall,64),96]});
    if (hall>64) {
      // Back of the lift shaft is structural, not an isolated pocket of
      // walkable floor behind the cabin.
      walls.push([start+64,WALL,hall-64,48]);
      plan.fixtures.push({kind:'lift',rect:[start+64,56,hall-64,48]});
    }
    if (spec.type==='tower') {
      // A second stair leaves two continuous side aisles. Neither landing
      // adds a unit or counts as proof of a fire-safety approval.
      plan.fixtures.push({kind:'stairs',rect:[mid-24,depth-188,48,96]});
      plan.auxCore=[mid,depth-72];
    }
  }
  function sideDoor(x,y) {
    walls.push([x,y,WALL,d-60],[x,y+d-28,WALL,28]);
  }
  if (detached) {
    const main=housingSlots(spec,1)[0];
    if (duplex) sideDoor(start-WALL,WALL);
    const beds=duplex ? (level===1 ? Math.floor(spec.bedsPerUnit/2) : Math.ceil(spec.bedsPerUnit/2)) : spec.bedsPerUnit;
    fitUnit(plan,spec,main,WALL,WALL,false,beds,level===1 ? entry : null);
  } else if (slots.length) {
    if (spec.perFloor===4) {
      walls.push([WALL,WALL+d,w+WALL,WALL],[start+hall,WALL+d,w+WALL,WALL]);
    }
    for (let n=0;n<spec.perFloor;n++) {
      const mirror=n%2===1, x=mirror ? start+hall+WALL : WALL;
      const y=WALL+(n>>1)*(d+WALL), slot=slots.find(u=>u.slot===n+1);
      sideDoor(mirror ? x-WALL : x+w,y);
      if (slot) fitUnit(plan,spec,slot,x,y,mirror,spec.bedsPerUnit,[mirror?x+20:x+w-20,y+d-44]);
      else plan.rooms.push({id:'shared-'+n,kind:'lounge',rect:[x,y,w,d],point:[x+w/2,y+d-44],common:true});
    }
  } else {
    // Reserved lobby, property-management and sky-garden levels have no
    // private floor area. Their original addresses stay on their own floors.
    const kind=level===1 ? 'lobby' : level===2 ? 'concierge' : 'garden';
    plan.rooms.push({id:'shared-'+level,kind,common:true,
      rect:[WALL,140,frontage-2*WALL,depth-140-WALL],point:[mid,depth-48]});
    for (const x of [WALL+32,frontage-WALL-104])
      plan.fixtures.push({kind:kind==='garden'?'planter':'bench',rect:[x,40,72,32]});
  }
  return {...plan,...measureFloor(spec,plan)};
}
