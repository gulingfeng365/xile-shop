// A floor is already expressed in game units, south-facing and camera-local.
// Neither renderer allocates rooms or changes collision, keys, or permissions.
import {metre} from './city2d-grid.js';
import {overlaps} from './city2d-rebuild-block.js';

const palette={
  residential:['#984e34','#bc7752','#edcb97'],
  education:['#22584c','#4a9073','#edd9ad'],
  healthcare:['#206c72','#6cb5b6','#d4e4d9'],
  retail:['#813e29','#c9793c','#f2d7ae'],
  office:['#34526b','#69889b','#dee1d6'],
  civic:['#335b57','#57938a','#e7ddc7']
};
const cream='#fff5d8',ink='#234c45',teal='#2e705f',wood='#975637',oak='#dda45d';
const linens=['#51897d','#7197b7','#c57c53','#6d9970'];
export const interiorFont='"Noto Sans CJK SC","Microsoft YaHei",system-ui,sans-serif';
const goods=['#c95638','#74a55b','#e9a334','#568b9b','#b64647','#f6cc77'];
const wet=new Set(['bathroom','sanitary','clean','soiled','laundry','wash','changing']);
const timber=new Set(['living','kitchen','bedroom','study','suite','reading','playroom']);
const industrial=new Set(['production','equipment','garage','handling','loading','warehouse']);
const privateKey=o=>o.room??o.unit??'home';

export function interiorScope({spec,visibleUnits}) {
  if(spec.kind!=='housing')return '';
  if(visibleUnits===undefined)return spec.type==='detached'?(spec.unnumbered?'home':'101'):'';
  if(!Array.isArray(visibleUnits))return '';
  return visibleUnits.filter(n=>typeof n==='string'&&/^(home|[1-9]\d{0,2}0[1-4])$/.test(n)).sort().join(',');
}

// Reconstruct openings only between collinear wall ends. Cross-walls must
// stay intact. Keep the actual width of every room and exterior door.
function openings(plan,spec,level,allowed) {
  const rows=new Map(),doors=[];
  for(const [x,y,w,h] of plan.walls) {
    const vertical=h>=w;
    const [line,size,from,to]=vertical?[x,w,y,y+h]:[y,h,x,x+w];
    const index=[vertical,line,size].join('/');
    if(!rows.has(index))rows.set(index,{vertical,line,size,spans:[]});
    rows.get(index).spans.push([from,to]);
  }
  for(const {spans,vertical,line,size} of rows.values()) {
    spans.sort((a,b)=>a[0]-b[0]);
    for(let i=1;i<spans.length;i++) {
      const start=spans[i-1][1],gap=spans[i][0]-start;
      if(gap<metre||gap>3*metre)continue;
      const rect=vertical?[line,start,size,gap]:[start,line,gap,size];
      if(plan.walls.some(w=>overlaps(rect,w)))continue;
      const x=rect[0]+rect[2]/2,y=rect[1]+rect[3]/2;
      const room=plan.rooms.find(r=>r.door?.[0]===x&&r.door[1]===y);
      const unit=vertical&&plan.units?.find(u=>u.entry[1]===y&&Math.abs(u.entry[0]-x)<=metre);
      const main=!vertical&&level===1&&line+size===spec.depth;
      if(spec.kind==='service'&&!main&&!room)continue;
      const hidden=!!unit&&!allowed.has(privateKey(unit));
      const face=main?'N':room?(y<spec.depth/2?'S':'N'):unit?(unit.entry[0]<x?'E':'W'):null;
      const label=main?'出口':room?.label??(unit&&!hidden?privateKey(unit):null);
      doors.push({rect,x,y,vertical,main,face,label,hidden});
    }
  }
  return doors;
}

// Windows are inset finishes on the existing exterior wall, never passages.
function windows(spec,rooms,walls) {
  const glass=[],wall=spec.kind==='housing'?8:6;
  for(const {rect:[x,y,w,h],kind} of rooms) {
    if(wet.has(kind)||industrial.has(kind))continue;
    const top=y===wall,bottom=y+h===spec.depth-wall;
    if(w>=72&&(top||bottom)) {
      // Split a living room or lobby at the street doorway first. A pane
      // fitted across the full room width could cover an open threshold.
      const line=top?0:y+h;
      for(const [u,v,a,b] of walls) {
        if(v!==line||b!==wall)continue;
        const start=Math.max(x,u),length=Math.min(x+w,u+a)-start;
        if(length<2*metre)continue;
        const count=Math.max(1,Math.floor(length/100));
        for(let n=0;n<count;n++) {
          const span=Math.min(54,length/count*.54),cx=start+length*(n+.5)/count;
          glass.push({rect:[cx-span/2,line,span,wall],face:top?'S':'N'});
        }
      }
    } else if(h>92&&(x===wall||x+w===spec.frontage-wall)) {
      const span=Math.min(48,h/2),left=x===wall;
      glass.push({rect:[left?0:x+w,y+(h-span)/2,wall,span],face:left?'E':'W'});
    }
  }
  return glass;
}

export function interiorLayout({spec,plan,level,visibleUnits}) {
  if(!plan||!spec||!Number.isInteger(level)||level<1||level>spec.levels)throw Error('invalid interior');
  const scope=interiorScope({spec,visibleUnits}),allowed=new Set(scope.split(','));
  const visible=item=>!Object.hasOwn(item,'unit')||allowed.has(item.unit??'home');
  const rooms=plan.rooms.filter(visible),fixtures=plan.fixtures.filter(visible);
  const concealed=(plan.units??[]).filter(u=>!allowed.has(privateKey(u))).map(u=>u.rect);
  if(spec.type==='detached'&&!rooms.length&&!concealed.length)
    concealed.push([8,8,spec.frontage-16,spec.depth-16]);
  // A running visit seals each hidden unit and its threshold for collision.
  // Draw the privacy panel and closed door once, without any internal walls.
  const locked=plan.locked??[];
  const masks=new Set(locked.flatMap(q=>[q.rect,q.door.rect]));
  const walls=locked.length?plan.walls.filter(w=>!masks.has(w)):plan.walls;
  const doors=openings(plan,spec,level,allowed);
  for(const q of locked){concealed.push(q.rect);doors.push(q.door)}
  const [accent,light,base]=palette[spec.use]??palette.civic;
  return {width:spec.frontage,depth:spec.depth,level,entry:plan.entry,core:plan.core,
    auxCore:plan.auxCore,walls,fixtures,rooms,concealed,accent,light,base,
    windows:windows(spec,rooms,walls),doors};
}

function fill(c,color,x,y,w,h,r=0) {
  c.fillStyle=color;
  if(!r){c.fillRect(x,y,w,h);return}
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function oval(c,color,x,y,a,b) {
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,2*Math.PI);c.fill();
}
function tiles(c,rect,color,boards=false) {
  const [x,y,w,h]=rect,dx=boards?70:32,dy=boards?13:32;
  fill(c,color,x,y,w,h);
  for(let v=0,row=0;v<h;v+=dy,row++) {
    const height=Math.min(dy,h-v);
    fill(c,'#422e2412',x,y+v,w,.85);
    for(let u=boards&&row%2?-dx/2:0;u<w;u+=dx) {
      const z=Math.max(0,u),width=Math.min(w,u+dx)-z;
      if(u>=0)fill(c,'#422e2411',x+u,y+v,.8,height);
      if((row+Math.floor(u/dx))%2)fill(c,'#fff9df21',x+z,y+v,width,height);
      if(boards&&width>22&&height>6)fill(c,'#fff5d83a',x+z+3,y+v+2,width*.66,1);
    }
  }
}

function mat(c,rect,color) {
  const [x,y,w,h]=rect;
  fill(c,color,x,y,w,h,2);
  fill(c,'#fff3c559',x+2,y+2,w-4,h-4,1);
  fill(c,color,x+3,y+3,w-6,h-6,1);
}

// The texture used in perspective comes from precisely the same paint pass
// as the overhead view. Soft contact shadows do not affect walkable bounds.
export function paintInteriorFloor(c,v) {
  const {width:w,depth:h}=v;
  tiles(c,[0,0,w,h],'#e3d4b7');
  for(const room of v.rooms) {
    const {kind,rect}=room,boards=timber.has(kind);
    const color=wet.has(kind)?'#afcfcb':industrial.has(kind)?'#b9c4bb':kind==='garden'?'#c0d4aa':v.base;
    tiles(c,rect,color,boards);
    const [x,y,a,b]=rect;
    if(kind==='living'&&a>80&&b>76) {
      const u=x+a*.26,t=y+b*.17,l=a*.57,d=b*.54;
      const color=['#b95e42','#557f73','#ae6e42','#ae5d51'][(room.slot-1)%4];
      mat(c,[u,t,l,d],color);
      for(let i=0;i<4;i++){
        fill(c,'#ffdea944',u+7,t+6+i*2,l-14,1);
        fill(c,'#ffdea944',u+7,t+d-7-i*2,l-14,1);
      }
    }
    if(kind==='lobby'||kind==='lounge'&&room.common)mat(c,[x+a*.34,y+b*.3,a*.32,b*.44],'#407865');
    if(kind==='garden') {
      fill(c,'#86b68a',x+6,y+8,a-12,12,3);
      fill(c,'#699e72',x+6,y+17,a-12,3);
    }
    if(room.door) {
      const [cx,cy]=room.door;
      fill(c,v.light,cx-14,cy+(cy<h/2?5:-8),28,3,1);
    }
    fill(c,'#66402c11',x,y,a,5);fill(c,'#66402c0b',x,y,4,b);
  }
  for(const {rect:[x,y,a,b],face} of v.windows){
    c.save();
    const vertical=face==='E'||face==='W';
    c.translate(x+a/2,y+b/2);
    c.rotate(({S:0,W:Math.PI/2,N:Math.PI,E:-Math.PI/2})[face]);
    const width=vertical?b:a;
    const fade=c.createLinearGradient(0,0,0,52);
    fade.addColorStop(0,'#fff7bd66');fade.addColorStop(1,'#fff7bd00');
    fill(c,fade,-width/2,0,width*.47,52);fill(c,fade,1,0,width*.47,52);
    c.restore();
  }
  for(const [x,y,a,b] of v.walls) {
    fill(c,'#39271312',x+3,y+5,a+1,b+1,1);
    fill(c,'#3927131c',x+1,y+2,a+1,b+1,1);
  }
  for(const {rect:[x,y,a,b]} of v.fixtures) {
    fill(c,'#50362313',x+2,y+4,a+2,b+2,2);
    fill(c,'#462d2030',x+1,y+2,a+1,b+1,2);
  }
  if(v.level===1)mat(c,[v.entry[0]-18,h-25,36,20],teal);
  for(const {rect,main} of v.doors)fill(c,main?'#ecc26c':'#c99559',...rect);
  for(const rect of v.concealed)fill(c,'#677c76',...rect);
}

function plaque(c,label,x,y,w,color,height=14) {
  fill(c,'#312b2152',x-w/2+1,y-height/2+1.5,w,height,3);
  fill(c,color,x-w/2,y-height/2,w,height,3);
  c.fillStyle=cream;c.textAlign='center';c.textBaseline='middle';
  c.font='bold '+(height-4)+'px '+interiorFont;
  c.fillText(label,x,y+.25,w-5);
}

function detail(c,{kind,rect,slot,room},v) {
  const [x,y,w,h]=rect;
  c.save();c.translate(x,y);c.scale(w/100,h/100);
  if(kind==='desk-chair'&&room&&y>v.depth/2){c.translate(100,100);c.rotate(Math.PI)}
  const box=(color,a,b,d,e,r=0)=>fill(c,color,a,b,d,e,r);
  const desk=()=>{
    box(wood,0,0,100,100,6);box(oak,2,2,96,84,4);
    box('#ffde96',4,3,92,6);box('#ab683a',6,73,88,4);
  };
  switch(kind) {
    case 'stairs':
      box(ink,0,0,100,100);
      for(let i=0;i<10;i++) {
        box('#98aca0',6,10*i+1,88,9);box('#eef0d6',6,10*i+1,88,3);
      }
      box(wood,0,0,5,100);box(wood,95,0,5,100);break;
    case 'lift':
      box(ink,0,0,100,100);box('#67857f',5,5,90,89);
      for(let i=0;i<2;i++){box('#c7d5cd',10+41*i,30,39,58);box('#f5f0db',13+41*i,30,5,58)}
      box('#f6c050',40,10,20,9,3);break;
    case 'bed':case 'patient-bed':case 'exam-couch': {
      if(kind==='patient-bed'){c.translate(100,0);c.rotate(Math.PI/2)}
      const color=kind==='bed'?linens[((slot??1)-1)%4]:'#6dacc0';
      box(kind==='bed'?wood:'#4d7f85',0,0,100,100,5);
      box(cream,4,5,92,90,6);box('#e4d6b9',19,11,62,19,5);
      box('#fffdf1',19,8,62,19,5);box(color,4,37,92,55,5);
      box('#ffffff35',9,38,6,49,3);box('#c7e4ce',4,33,92,9,3);
      box('#193c371e',5,42,90,3);box('#fff7db5a',5,80,90,3);box('#fff7db7a',5,85,90,1.5);break;
    }
    case 'bench':case 'seat':
      box(ink,0,0,100,100,8);box('#4e8b79',4,7,92,82,8);
      box('#8abd9b',6,10,88,11,5);box(teal,7,25,86,7);
      if(kind==='bench')box(ink,49,34,2,58);break;
    case 'shelf':case 'wardrobe':
      box(wood,0,0,100,100);
      if(kind==='wardrobe'){box(oak,4,1,92,46);box(oak,4,49,92,46);break}
      for(let i=0,n=Math.max(2,Math.floor(h/17));i<n;i++){
        box(oak,5,100*i/n+1,90,92/n);
        for(let j=0;j<2;j++)box(goods[(i*3+j*2)%6],10+42*j,(100*i+8)/n,37,70/n);
        box(cream,10,(100*i+26)/n,80,13/n);
      }
      break;
    case 'desk-chair':
      box(teal,23,48,54,51,10);box('#8fc0a2',27,66,46,20,5);
      box(wood,0,0,100,61,5);box(oak,2,2,96,49,4);box(cream,35,7,46,30);break;
    case 'workstation':case 'medical-desk':
      desk();box('#415451',27,15,46,26,3);box('#9bd6d1',31,16,38,11);
      box(cream,31,55,37,15);box('#6a8e7f',73,52,8,15,2);break;
    case 'equipment':
      box('#405a61',0,0,100,100,6);box('#79979d',4,3,92,79,5);
      box('#304745',9,13,50,53,4);oval(c,'#a3bdbe',34,39,17,21);
      for(let i=0;i<4;i++)box(ink,66,17+i*12,19,6);
      box('#f6bd52',12,84,50,9);box('#cf6545',76,84,12,9);break;
    case 'sanitary':case 'washbasin':
      box('#8db3b6',0,0,100,100,7);box('#fffef1',4,3,92,89,8);
      oval(c,'#c3dcda',50,kind==='sanitary'?28:51,32,kind==='sanitary'?16:30);
      if(kind==='sanitary')oval(c,'#c3dcda',50,74,34,16);
      box('#547778',43,4,14,15);break;
    case 'planter':
      box('#87583b',0,0,100,100,12);
      for(let i=0;i<5;i++){
        oval(c,'#326550',12+19*i,48,11,40);
        oval(c,i%2?'#85b556':'#60a873',11+19*i,38,8,28);
      }
      break;
    case 'stall':
      desk();
      for(let i=0;i<12;i++)oval(c,goods[i%3],18+(i%4)*21,17+Math.floor(i/4)*25,10,11);
      break;
    case 'training-mat':box('#285869',0,0,100,100,4);box('#57979b',4,2,92,94,4);break;
    case 'pallet':desk();for(let i=0;i<3;i++)box('#a86939',13+i*29,2,4,88);break;
    case 'vehicle-bay':box('#71827e',0,0,100,100);box(cream,5,4,90,92);box('#748580',8,5,84,90);break;
    case 'counter':
      desk();
      if(h>w){box('#4b6566',9,12,80,36,3);oval(c,ink,49,30,21,10);box(cream,9,54,79,32,3)}
      else {box(cream,11,14,32,40);box(teal,58,24,30,23,2)}
      break;
    default:desk();box('#fff3cb',20,19,36,39);box(v.light,61,26,16,22,5);
  }
  c.restore();
}


function paint(c,v) {
  c.save();
  c.beginPath();c.rect(0,0,v.width,v.depth);c.clip();
  paintInteriorFloor(c,v);
  for(const f of v.fixtures)detail(c,f,v);
  for(const [x,y,w,h] of v.walls) {
    fill(c,'#34473d',x,y,w,h);
    fill(c,'#b48754',x+.7,y+.6,w-1.4,h-1.2);
    fill(c,'#ffedc0',x+.8,y+.65,w-1.6,h-2);
  }
  for(const {rect:[x,y,w,h]} of v.windows) {
    fill(c,teal,x,y,w,h);fill(c,'#96ced1',x+1,y+1,w-2,h-2);
    if(w>h) {
      fill(c,'#e5f7e8',x+2,y+1,w-4,1.5);
      fill(c,cream,x+w/2-1,y,2,h);
    } else {
      fill(c,'#e5f7e8',x+1,y+2,1.5,h-4);
      fill(c,cream,x,y+h/2-1,w,2);
    }
  }
  for(const rect of v.concealed) {
    fill(c,'#617a73',...rect);
    const [x,y,w,h]=rect,cx=x+w/2,cy=y+h/2;
    fill(c,'#718880',x+4,y+4,w-8,h-8);
    fill(c,'#a8b7a6',cx-5,cy-8,10,11,4);
    fill(c,'#718880',cx-3,cy-6,6,8,3);
    fill(c,'#a8b7a6',cx-8,cy-1,16,11,3);
    fill(c,'#617a73',cx-1,cy+2,2,5,1);
  }
  for(const door of v.doors) {
    const {x,y,face,label,hidden,main}=door;
    if(hidden){fill(c,wood,...door.rect);continue}
    if(!label)continue;
    if(main)plaque(c,'出口 ↓',x,v.depth-15,38,ink);
    else if(door.vertical)plaque(c,label,x+(face==='W'?24:-24),y,29,v.accent,13);
    else plaque(c,label,x,y+(face==='N'?12:-12),Math.max(30,11*label.length+10),v.accent);
  }
  for(const f of v.fixtures) {
    const [x,y,w,h]=f.rect;
    if(f.kind==='stairs')plaque(c,v.level+'F',x+w/2,y+h/2,Math.min(32,w-3),ink);
    if(f.kind==='lift')plaque(c,'↕',x+w/2,y+h/2,20,ink,18);
  }
  c.restore();
}

// One static floor per destination canvas, including the authorized scope in
// the cache key. The host still owns the transform, avatar and live overlays.
const last=new WeakMap();
export function drawRebuildInterior(ctx,frame) {
  const {spec,plan,level}=frame,key=interiorScope(frame);
  const owner=ctx.canvas,doc=owner?.ownerDocument;
  if(!doc?.createElement){paint(ctx,interiorLayout(frame));return}
  let art=last.get(owner);
  if(!art||art.plan!==plan||art.spec!==spec||art.level!==level||art.key!==key) {
    const canvas=doc.createElement('canvas');
    const ratio=Math.min(2,2048/Math.max(spec.frontage,spec.depth));
    canvas.width=Math.ceil(spec.frontage*ratio);canvas.height=Math.ceil(spec.depth*ratio);
    const c=canvas.getContext('2d');
    c.scale(canvas.width/spec.frontage,canvas.height/spec.depth);
    paint(c,interiorLayout(frame));
    art={canvas,spec,plan,level,key};
    last.set(owner,art);
  }
  ctx.drawImage(art.canvas,0,0,spec.frontage,spec.depth);
}
