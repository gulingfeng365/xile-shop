// Physical assets only. The caller supplies a current urban lot and handles
// access, street entry, lifts/stairs, saves and any existing home editor.
import {dwellingFloors, residentialCapacity, residence} from './city2d-residential-units.js';

// North-facing bays, a cross hall and a south-facing living area.
// Facade variants select artwork only. No rent, eligibility or tenancy here.
const styles = {
  affordable: {label:'保障房', bays:[9,7], depth:6, height:15, bath:4, accent:'#39766e', wood:'#aa7550'},
  standard:   {label:'普通公寓', bays:[8,7,6], depth:7, height:17, bath:5, accent:'#426b89', wood:'#99603e'},
  improved:   {label:'改善型住房', bays:[8,7,6,5], depth:8, height:19, bath:5, accent:'#48634f', wood:'#845241'},
  luxury:     {label:'高档住宅', bays:[9,7,6,6,5], depth:9, height:21, bath:6, accent:'#344b58', wood:'#684737'}
};
const facadeStyles = ['affordable','standard','improved','luxury'];
const towerStyles = ['standard','affordable','improved','improved','luxury'];
function defaultStyle(lot) {
  const variant = lot?.tower?.variant ?? lot?.variant;
  if (!Number.isInteger(variant)) return 'standard';
  return (lot.tower ? towerStyles : facadeStyles)[variant] ?? 'standard';
}

// Legacy rural blocks lack the newer settlement markers. A named *urban*
// ward can also use farmland artwork, so keep the actual ward classification.
function ruralLot(lot) {
  if (lot.rural || lot.ruralSettlement || lot.ruralExistingResidential ||
      lot.address?.area?.village || lot.terrain==='village') return true;
  return !lot.address?.area && lot.city==null &&
    (lot.terrain==='forest' || lot.terrain==='waterfront' || lot.terrain==='farmland');
}

// Retain the existing 01–04 scheme and any partial last storey. Never expand
// other floors into rooms or keep a world-sized cache of interior objects.
function doorCount(lot, floor) {
  if (!Number.isSafeInteger(floor) || floor < 1 || typeof lot?.plotId !== 'string' ||
      !lot.plotId.trim() || ruralLot(lot) || lot.residentialRegistrationPending ||
      (lot.tower && !Number.isSafeInteger(lot.tower.floors))) return 0;
  const floors = dwellingFloors(lot), index = floors.indexOf(floor);
  return index < 0 ? 0 : Math.max(0, Math.min(4, residentialCapacity(lot, floors) - 4*index));
}

const box = (x,y,w,h) => ({x,y,w,h});
const unitStop = room => 'urban-unit-' + room;
function shell(width, height) {
  const mid = (width-1)/2;
  return {
    width, height, entry:{x:mid,y:height-2}, exit:{x:mid,y:height-1},
    walls:[box(0,0,width,1), box(0,1,1,height-2), box(width-1,1,1,height-2),
           box(0,height-1,mid,1), box(mid+1,height-1,mid,1)],
    rooms:[], furniture:[]
  };
}

export function urbanResidentialFloor(lot, floor) {
  const count = doorCount(lot, floor);
  if (!count) return null;
  const hall = shell(33,13);
  hall.walls.push(box(1,1,31,2));
  hall.id = lot.plotId + ':' + floor;
  hall.floor = floor;
  hall.door = lot.plotId;
  hall.doors = [];
  for (let slot=1; slot<=count; slot++) {
    const unit = residence(lot.plotId, floor, slot);
    hall.doors.push({...unit, stop:unitStop(unit.room), x:slot*8-4, y:3});
  }
  hall.furniture.push({kind:'bench',...box(3,9,5,2)}, {kind:'bench',...box(25,9,5,2)});
  return hall;
}

// All dimensions in local grid cells. Each plan owns even its nested geometry.
// Mirrored pairs have their kitchens on opposite sides of the party wall.
export function urbanResidentialInterior(lot, home, tier=defaultStyle(lot)) {
  if (typeof home !== 'string' || typeof lot?.plotId !== 'string' ||
      typeof tier !== 'string' || !Object.hasOwn(styles,tier)) return null;
  const match = /#([1-9]\d{0,2})0([1-4])$/.exec(home);
  if (!match) return null;
  const floor = Number(match[1]), slot = Number(match[2]);
  if (slot > doorCount(lot,floor)) return null;
  const unit = residence(lot.plotId,floor,slot);
  if (home !== unit.home) return null;

  const {bays, depth, height, bath, label} = styles[tier];
  const width = bays.reduce((sum,w)=>sum+w+1,1);
  const plan = shell(width,height);
  Object.assign(plan,unit,{id:home, tier, label,
    returnTo:{id:lot.plotId+':'+floor, stop:unitStop(unit.room)}});
  const {walls,rooms,furniture} = plan;
  const put = (kind,x,y,w,h) => furniture.push({kind,...box(x,y,w,h)});
  let x=1;
  for (const [i,w] of bays.entries()) {
    const kitchen = i===bays.length-1, study = bays.length>=4 && i===bays.length-2;
    const name = kitchen ? '厨房' : study ? '书房' : ['主卧','次卧','客卧'][i];
    // Two-cell clear opening onto the common passage in every bay.
    const gap = Math.floor((w-2)/2);
    rooms.push({name,...box(x,1,w,depth), at:{x:x+gap,y:depth}});
    if (i) walls.push(box(x-1,1,1,depth+1));
    walls.push(box(x,depth+1,gap,1), box(x+gap+2,depth+1,w-gap-2,1));
    // The two end pairs share the service wall but differ in furniture
    // orientation. Keep the clear circulation strip at the foot of each bay.
    const furnish = (kind,offset,y,a,b) => put(kind,x+(slot>2 ? w-offset-a : offset),y,a,b);
    if (kitchen) {
      furnish('counter',0,1,w,1);
      furnish('fridge',w-2,2,2,2);
    } else if (study) {
      furnish('desk',1,1,3,2);
      furnish('bookshelf',w-1,2,1,3);
    } else {
      furnish('bed',0,1,i ? 2 : 3,4);
      furnish('wardrobe',w-2,1,2,2);
      if (w>=7) furnish('nightstand',i ? 2 : 3,1,1,1);
    }
    x+=w+1;
  }
  const wetX=width-1-bath, wetY=height-1-bath, south=depth+2;
  walls.push(box(wetX-1,wetY-1,bath+1,1), box(wetX-1,wetY,1,bath-2));
  rooms.push({name:'卫生间',...box(wetX,wetY,bath,bath), at:{x:wetX,y:height-3}});
  put('shower',width-3,wetY,2,2);
  put('basin',wetX,wetY,1,1);
  put('wc',width-3,height-3,2,2);
  rooms.push({name:'客厅',...box(1,south,wetX-2,height-1-south), at:{x:plan.entry.x,y:south+1}});
  put('sofa',2,height-4,5,2);
  put('table',3,height-6,3,1);
  if (tier!=='affordable') put('dining',wetX-5,height-5,3,2);
  if (tier==='improved' || tier==='luxury') put('plant',1,south,1,1);
  if (tier==='luxury') {
    put('island',wetX-9,south+1,5,2);
    put('piano',9,height-4,4,2);
  }
  if (slot%2===0) {
    for (const b of [...walls,...rooms,...furniture]) {
      b.x=width-b.x-b.w;
      if (b.at) b.at.x=width-1-b.at.x;
    }
  }
  return plan;
}

// Match city2d's 840x560 room, 10 px path lattice and 29 px interaction radius.
// Stop rectangles are hit targets, not new plot identifiers or permissions.
const cell=20;
function layout(plan) {
  const left=420-plan.width*cell/2, top=280-plan.height*cell/2;
  const point=({x,y})=>[left+(x+.5)*cell,top+(y+.5)*cell];
  const rect=({x,y,w,h})=>[left+x*cell,top+y*cell,w*cell,h*cell];
  const walls=plan.walls.map(rect);
  const items=plan.furniture.map(b=>({kind:b.kind,box:rect(b)}));
  const blocks=walls.concat(items.map(item=>item.box));
  const canWalk=(x,y)=>Number.isFinite(x) && Number.isFinite(y) &&
    x>=left+8 && x<=840-left-8 && y>=top+8 && y<=560-top-8 &&
    !blocks.some(([u,v,w,h])=>x>=u-7 && x<=u+w+7 && y>=v-7 && y<=v+h+7);
  const [ex,ey]=point(plan.exit);
  const stops={exit:[ex,ey,plan.doors?'楼层出口':'户门',
    plan.doors?'返回本楼公共区':'返回'+plan.floor+'楼走廊',[ex-20,ey-10,40,20]]};
  for (const d of plan.doors ?? []) {
    const [x,y]=point(d);
    stops[d.stop]=[x,y,d.room+'室','查看'+d.room+'室门牌',[x-26,y-63,52,56]];
  }
  for (const [i,room] of plan.rooms.entries()) {
    const [x,y]=point(room.at);
    stops['urban-room-'+i]=[x,y,room.name,'查看'+room.name,[x-18,y-10,36,20]];
  }
  function near(x,y) {
    if (!canWalk(x,y)) return;
    let id, distance=29;
    for (const [key,[u,v]] of Object.entries(stops)) {
      const d=Math.hypot(x-u,y-v);
      if (d<distance) { id=key; distance=d; }
    }
    return id;
  }
  return {plan,entry:point(plan.entry),stops,canWalk,near,left,top,walls,items};
}

// Pass a floor number for the shared landing or the exact plotId#room for a
// unit. Exit a unit at hall.stops[plan.returnTo.stop] on plan.returnTo.id.
// Keep the original street lot: this module does not handle scene changes.
export function makeUrbanResidentialView(lot, floorOrHome, tier) {
  const plan=typeof floorOrHome==='number' ? urbanResidentialFloor(lot,floorOrHome)
    : urbanResidentialInterior(lot,floorOrHome,tier);
  if (!plan) return null;
  const view=layout(plan);
  view.art=typeof document==='undefined' ? null : paint(view,lot.name || lot.plotId);
  return view;
}

// Resolve an architectural doorway link without changing any game state.
// The caller must still enforce admission/ownership and perform scene changes.
// A hall exit belongs to the original building handler; only the hall ↔ unit
// links are returned here. Reconstruct both sides from the original lot so
// foreign home IDs / stale door targets cannot redirect to a different unit.
export function urbanResidentialDoorLink(lot, current, stop, at, tier) {
  if (!Array.isArray(at) || at.length !== 2 || !at.every(Number.isFinite) ||
      typeof stop !== 'string') return null;
  const plan=typeof current==='number' ? urbanResidentialFloor(lot,current)
    : urbanResidentialInterior(lot,current,tier);
  if (!plan) return null;
  const source=layout(plan);
  if (source.near(...at)!==stop) return null;
  if (plan.doors) {
    const door=plan.doors.find(d=>d.stop===stop);
    if (!door) return null;
    const next=urbanResidentialInterior(lot,door.home,tier);
    if (!next) return null;
    const destination=layout(next);
    return {from:plan.id, to:next.id, floor:next.floor, home:next.home,
      entry:destination.entry, returnStop:next.returnTo.stop};
  }
  if (stop!=='exit') return null;
  const next=urbanResidentialFloor(lot,plan.floor);
  const door=next?.doors.find(d=>d.home===plan.home && d.stop===plan.returnTo.stop);
  if (!door || next.id!==plan.returnTo.id) return null;
  const destination=layout(next);
  return {from:plan.id, to:next.id, floor:plan.floor, home:plan.home,
    entry:destination.stops[door.stop].slice(0,2), returnStop:door.stop};
}

function paint(view,name) {
  const art=document.createElement('canvas');
  art.width=1680; art.height=1120;
  const c=art.getContext('2d');
  c.scale(2,2);
  const {left,top,plan,stops,walls,items}=view;
  const {accent,wood}=styles[plan.tier ?? 'standard'];
  const w=cell*plan.width, h=cell*plan.height;
  const fill=(x,y,w,h,color)=>{ c.fillStyle=color; c.fillRect(x,y,w,h); };
  function label(s,x,y,size,color,maxWidth) {
    c.fillStyle=color;
    c.font='600 '+size+'px sans-serif';
    c.textAlign='center'; c.textBaseline='middle';
    c.fillText(s,x,y,maxWidth);
  }
  function disc(x,y,r,color) {
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  }
  function floor(x,y,w,h,tile) {
    fill(x,y,w,h,tile?'#cedad6':'#e7cda9');
    for (let v=0;v<h;v+=20) {
      fill(x,y+v,w,1,tile?'#adbfbb':'#d5b892');
      for (let u=tile?0:(v%60)*1.5;u<w;u+=tile?20:90)
        fill(x+u,y+v,1,20,tile?'#adbfbb':'#d5b892');
    }
  }
  fill(0,0,840,560,'#263c3c');
  fill(left-5,top-5,w+10,h+14,'#172e30');
  floor(left,top,w,h,!!plan.doors);
  for (const r of plan.rooms) {
    if (r.name==='卫生间'||r.name==='厨房') floor(left+r.x*cell,top+r.y*cell,r.w*cell,r.h*cell,true);
  }
  if (plan.doors) {
    fill(left+28,top+95,w-56,68,'#9d7355');
    fill(left+31,top+98,w-62,62,accent);
    for (const y of [top+103,top+154]) fill(left+36,y,w-72,2,'#d8b783');
    for (let u=left+50;u<left+w-40;u+=20) {
      fill(u,top+121,2,16,'#ffffff21');
      fill(u-4,top+128,10,2,'#ffffff21');
    }
  } else {
    const sofa=items.find(o=>o.kind==='sofa').box;
    fill(sofa[0]-10,sofa[1]-45,120,96,'#c58d6a');
    fill(sofa[0]-6,sofa[1]-41,112,88,'#f2dec2');
  }
  for (const [x,y,a,b] of walls) {
    fill(x,y+4,a,b,'#3a292544');
    fill(x,y,a,b,'#54473e');
    fill(x+1,y+1,a-2,b-5,'#82715e');
    fill(x+1,y+1,a-2,2,'#a9967d');
  }
  for (const room of plan.rooms) if (room.y===1) {
    const x=left+(room.x+room.w/2)*cell-30;
    fill(x,top+3,60,14,'#466668');
    fill(x+2,top+5,56,10,'#bce5e8');
    fill(x+29,top+4,2,12,'#fffae8');
    const light=c.createLinearGradient(0,top+20,0,top+100);
    light.addColorStop(0,'#ffffdf99'); light.addColorStop(1,'#ffffdf00');
    fill(x,top+20,60,80,light);
  }
  for (const d of plan.doors ?? []) {
    const [x,y]=stops[d.stop];
    fill(x-29,y-68,58,58,'#573a2a');
    fill(x-24,y-65,48,53,wood);
    fill(x-19,y-59,38,24,'#fff1ce');
    label(d.room,x,y-47,15,'#48342a',36);
    disc(x+16,y-23,3,'#ffdf8e');
    fill(x-23,y-9,46,16,'#ab7754');
    for (let j=-18;j<=18;j+=6) fill(x+j,y-7,2,12,'#895c40');
    for (const side of [-1,1]) {
      fill(x+side*44-5,y-45,10,22,'#574132');
      fill(x+side*44-4,y-43,8,16,'#ffe4a5');
    }
  }
  for (const {kind,box:[x,y,a,b]} of items) {
    fill(x+2,y+3,a,b,'#44332340');
    fill(x,y,a,b,wood);
    fill(x+2,y+2,a-4,b-6,'#ca9968');
    switch (kind) {
      case 'bed':
        fill(x+3,y+3,a-6,b-8,'#faf4e9');
        fill(x+7,y+6,a-14,13,'#e5dcc9');
        if (a>40) fill(x+a/2-1,y+6,2,13,'#faf4e9');
        fill(x+3,y+24,a-6,b-29,accent);
        fill(x+3,y+26,a-6,6,'#ffffff66');
        for (let j=0;j<3;j++) fill(x+3,y+b-14+j*3,a-6,1,'#ffffff4d');
        break;
      case 'nightstand':
        disc(x+10,y+9,7,'#815541'); disc(x+10,y+9,6,'#ffdf96');
        disc(x+10,y+9,4,'#fff7d2');
        break;
      case 'bench': case 'sofa':
        fill(x+2,y+2,a-4,b-6,accent);
        for (let i=0;i<3;i++) fill(x+6+i*30,y+4,28,b-17,'#ffffff40');
        break;
      case 'counter':
        fill(x+2,y+2,a-4,b-4,'#e3e3d4');
        fill(x+7,y+4,24,12,'#829899');
        for (const off of [12,25]) disc(x+a-off,y+10,5,'#384b4e');
        break;
      case 'basin': case 'shower': case 'fridge': case 'wc':
        fill(x,y,a,b,'#99b1b2');
        fill(x+2,y+2,a-4,b-4,'#f5f5e9');
        if (kind==='fridge') fill(x+3,y+14,a-6,2,'#94a7a9');
        else if (kind==='shower') {
          fill(x+4,y+4,a-8,b-8,'#b4d5d6'); disc(x+a/2,y+b/2,3,'#637a7e');
        } else disc(x+a/2,y+b/2,a*.25,'#b4d5d6');
        break;
      case 'bookshelf':
        for (let i=0;i<7;i++) fill(x+3,y+3+i*8,a-6,6,[accent,'#eed8aa','#a85c3e'][i%3]);
        break;
      case 'desk':
        fill(x+10,y+6,25,17,'#f7eccd'); fill(x+39,y+6,10,14,accent);
        break;
      case 'table':
        fill(x+8,y+4,17,10,'#fff0d2'); fill(x+17,y+4,1,10,'#b48c65');
        disc(x+a-12,y+9,6,'#f2ddd0'); disc(x+a-12,y+9,4,'#7f533e');
        break;
      case 'piano':
        fill(x,y,a,b,'#3f3935'); fill(x+4,y+4,a-8,16,'#fff9e9');
        for (let i=8;i<a-5;i+=8) fill(x+i,y+10,4,10,'#2a2925');
        break;
      case 'island': case 'dining':
        for (const off of [13,a-13]) disc(x+off,y+b/2,8,'#f7eed8');
        break;
      case 'plant':
        disc(x+10,y+10,10,'#456e52'); disc(x+6,y+8,5,'#89a15e');
        break;
      case 'wardrobe':
        fill(x+a/2-1,y+3,2,b-8,wood);
        for (const off of [-5,5]) disc(x+a/2+off,y+b-10,2,'#ffe1a2');
        break;
    }
  }
  for (const [i,room] of plan.rooms.entries()) {
    const [x,y]=stops['urban-room-'+i];
    const width=room.name.length*13+10;
    fill(x-width/2,y-9,width,18,'#fff8e8dc');
    label(room.name,x,y,13,'#443b33',width-6);
  }
  const [ex,ey]=stops.exit;
  fill(ex-10,ey-10,20,20,'#dec19b');
  label('▼',ex,ey,13,'#48372d',18);
  label(name+'  ·  '+plan.floor+'F  ·  '+(plan.doors?'住宅走廊':plan.room+'室  /  '+plan.label),
        420,top-31,18,'#fff0d1',760);
  label(stops.exit[3],420,ey+41,15,'#f8e6c4',480);
  return art;
}
