// Fullscreen-only entry. The host dynamically imports this file after the
// browser confirms fullscreen, then disposes the view on exit. No animation
// loop, external assets, input authority, or second collision model.
import * as T from './three-walk/vendor/three.module.min.js';
import {metre} from './city2d-grid.js';
import {storeyMetres} from './city2d-towers.js';
import {isRetailStore} from './city2d-rebuild-services.js?v=w63owner3-nation296';
import {floorClear} from './city2d-rebuild-physics.js?v=w63owner3-nation296';
import {verifiedRetailPublicModel} from './city2d-sealed-shop-threshold.js?v=retail-foyer-gait-v1';
import {interiorFont,interiorLayout,interiorScope,paintInteriorFloor} from './city2d-rebuild-interior.js';

const eyeHeight=1.64;
const teal='#286454',cream='#fff1cc',wood='#995433',oak='#e2aa62',metal='#476369';
const linen=['#51897d','#7197b7','#c57c53','#6d9970'];
const packs=['#ebba55','#559678','#c56148','#f3d49b','#71a9bb'];

// All horizontal dimensions are original floor rectangles. Vertical sizes
// and the perspective camera are in metres. Each shape batch is one draw.
function batches(scene) {
  const boxes=[],lights=[],round=[];
  function box(rect,base,h,color,style='solid') {
    const [x,z,w,d]=rect;
    (style==='light'?lights:style==='round'?round:boxes).push([
      (x+w/2)/metre,base+h/2,(z+d/2)/metre,w/metre,h,d/metre,color
    ]);
  }
  function finish() {
    const matrix=new T.Matrix4(),tint=new T.Color();
    for(const group of [boxes,lights,round]) {
      if(!group.length)continue;
      const shape=group===round?new T.SphereGeometry(.5,8,6):new T.BoxGeometry();
      const material=group===lights?new T.MeshBasicMaterial():new T.MeshLambertMaterial();
      const mesh=new T.InstancedMesh(shape,material,group.length);
      for(const [i,[x,y,z,w,h,d,color]] of group.entries()) {
        mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
        mesh.setColorAt(i,tint.set(color));
      }
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
  }
  return {box,finish};
}

function furnish({kind,rect:[x,y,w,d],slot},v,box,height) {
  const south=kind==='desk-chair'&&y>v.depth/2;
  // Fractions are relative to each measured furniture footprint. For
  // instance, the hospital beds run east-west instead of north-south.
  function add(a,b,l,t,base,h,color,style) {
    if(kind==='patient-bed')[a,b,l,t]=[b,a,t,l];
    if(south)b=1-b-t;
    box([x+w*a,y+d*b,w*l,d*t],base,h,color,style);
  }
  const fill=(base,h,color)=>add(0,0,1,1,base,h,color);
  function desk(end=1,top=.76) {
    add(.05,.04,.09,end-.09,0,top-.08,wood);
    add(.86,.04,.09,end-.09,0,top-.08,wood);
    add(0,0,1,end,top-.08,.08,oak);
  }
  switch(kind) {
    case 'bed':case 'patient-bed':case 'exam-couch': {
      const home=kind==='bed',sheet=home?linen[((slot??1)-1)%4]:'#8cc3d4';
      for(const a of [.05,.88])for(const b of [.06,.87])add(a,b,.07,.07,0,.12,home?wood:metal);
      fill(.12,.23,home?wood:metal);
      add(0,0,1,.045,.34,.54,home?oak:'#b7cfc8');
      add(.03,.05,.94,.93,.35,.18,cream);
      add(.13,.08,.74,.23,.5,.16,'#fffbed','round');
      add(.02,.32,.96,.65,.53,.07,sheet);
      add(.02,.32,.96,.085,.6,.025,'#d5eadd');
      add(.02,.86,.96,.02,.6,.008,cream);
      break;
    }
    case 'desk-chair':
      desk(.55,.72);
      add(.28,.62,.44,.31,0,.39,metal);
      add(.22,.57,.56,.39,.39,.06,teal);
      add(.22,.92,.56,.08,.45,.34,'#438770');
      add(.35,.09,.48,.32,.72,.02,cream);break;
    case 'table':case 'child-table':
      desk(1,kind==='table' ? .74 : .55);break;
    case 'medical-desk':case 'workstation':
      desk();add(.4,.21,.17,.08,.76,.31,metal);
      add(.19,.2,.62,.09,.93,.37,'#344e51');
      add(.23,.29,.54,.02,.96,.31,'#77bec1','light');
      add(.22,.57,.51,.23,.76,.04,cream);
      break;
    case 'bench':case 'seat':
      add(.08,.12,.84,.76,0,.38,wood);
      fill(.38,.1,'#639b80');add(0,0,1,.17,.48,.44,teal);break;
    case 'shelf': {
      const count=Math.min(8,Math.ceil(d/19));
      for(const end of [0,.97])add(0,end,1,.03,0,1.85,wood);
      for(let i=0;i<5;i++){
        fill(.085+.43*i,.065,oak);
        if(i<4)for(let j=0;j<count;j++)
          add(.07,.04+j*.92/count,.86,.83/count,.15+.43*i,.21+.05*((i+j)%3),packs[(i+2*j)%5]);
      }
      break;
    }
    case 'wardrobe':
      add(.08,0,.92,1,0,2.1,wood);
      for(const b of [.02,.51])add(.035,b,.045,.47,.12,1.93,oak);
      for(const b of [.45,.53])add(0,b,.035,.02,.91,.28,metal);
      break;
    case 'counter':case 'lectern':case 'stall':
      fill(.02,.88,kind==='counter'?v.light:wood);fill(.9,.09,oak);
      if(kind==='stall'){
        for(let n=0;n<12;n++)add(.04+(n%4)*.23,.06+Math.floor(n/4)*.3,.22,.29,.96,.18,packs[n%3],'round');
      } else if(d>w) {
        add(.1,.15,.8,.36,.99,.02,'#3b5151');
        add(.16,.17,.68,.3,1.01,.02,metal,'round');
        add(.1,.6,.79,.28,.99,.025,cream);
      } else add(.19,.35,.39,.45,.99,.04,cream);
      break;
    case 'washbasin':case 'sanitary':
      fill(0,.74,'#9cc1bd');fill(.74,.1,'#f9fbef');
      add(.12,.08,.76,.74,.84,.1,'#c9e5e0','round');
      add(.43,.04,.13,.09,.84,.24,metal);add(.43,.04,.13,.22,1.08,.05,metal);break;
    case 'equipment':
      fill(0,.21,metal);add(.02,.02,.96,.96,.21,1.09,'#6897a1');
      add(.1,.12,.6,.76,1.3,.49,'#355863');
      for(let i=0;i<6;i++)add(.14+i*.09,.13,.045,.74,1.79,.04,'#87a4a5');
      add(.76,.19,.16,.36,1.3,.14,'#ebad42');
      add(.78,.7,.13,.14,1.3,.17,'#ce533d');break;
    case 'stairs': {
      const steps=Math.ceil(height/.19);
      for(let n=0;n<steps;n++){
        const top=(steps-n)*height/steps;
        add(0,n/steps,1,1/steps,0,top-.035,'#81938b');
        add(0,n/steps,1,1/steps,top-.035,.035,cream);
        if(n%2)for(const a of [.02,.94]) {
          const rail=Math.min(height-top,.83);
          if(rail>0)add(a,n/steps,.04,.95/steps,top,rail,wood);
        }
      }
      break;
    }
    case 'lift':
      add(0,0,1,.98,0,height,metal);
      for(const a of [.07,.51])add(a,.98,.42,.02,.04,2.19,'#b1c8c1');
      add(.36,.98,.28,.02,2.38,.15,'#fdd16b','light');break;
    case 'planter':
      fill(0,.52,wood);
      for(let i=0;i<6;i++)add(i/6,0,1/6,.98,.4,.43+i%3*.12,i%2?'#5d9158':teal,'round');
      break;
    case 'pallet':
      for(let i=0;i<6;i++)add(i/6,0,.15,1,0,.19,oak);
      add(.08,.1,.53,.78,.19,.71,'#bf8746');add(.32,.1,.065,.78,.9,.012,cream);break;
    case 'training-mat':fill(0,.075,'#488e9a');break;
    case 'vehicle-bay':
      fill(0,.01,metal);for(const a of [0,.95])add(a,0,.05,1,.01,.01,cream);break;
  }
}

function texture(doc,width,height,paint) {
  const canvas=doc.createElement('canvas');
  canvas.width=width;canvas.height=height;
  paint(canvas.getContext('2d'));
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

const normal={S:[0,1],N:[0,-1],E:[1,0],W:[-1,0]};
// One atlas for all door and lift plaques. Quads face the approaching
// visitor, so text is neither mirrored from the hall nor visible through walls.
function plaques(doc,scene,signs) {
  if(!signs.length)return;
  const columns=4,rows=Math.ceil(signs.length/columns),vertices=[],uv=[],indices=[];
  const map=texture(doc,256*columns,64*rows,c=>{
    c.textAlign='center';c.textBaseline='middle';c.font='bold 36px '+interiorFont;
    signs.forEach(({label,color,rect:[x,y,w,d],face,base=2.29},i)=>{
      const col=i%columns,row=Math.floor(i/columns),a=col*256,b=row*64;
      c.fillStyle=color;c.fillRect(a,b,256,64);
      c.fillStyle=cream;c.fillText(label,a+128,b+31,228);
      const [nx,ny]=normal[face];
      const cx=(x+w/2+nx*(w/2+.45))/metre,cz=(y+d/2+ny*(d/2+.45))/metre;
      const half=Math.max(.49,Math.min(.85,label.length*.15));
      for(const [side,up] of [[-1,0],[1,0],[1,1],[-1,1]]) {
        vertices.push(cx+side*ny*half,base+up*.32,cz-side*nx*half);
        uv.push((col+(side===1 ? .99 : .01))/columns,1-(row+(up ? .04 : .96))/rows);
      }
      const k=i*4;indices.push(k,k+1,k+2,k,k+2,k+3);
    });
  });
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({map})));
}


function glazing({rect:[x,y,w,d],face},box) {
  const [a,b]=normal[face],vertical=a!==0;
  function pane(from,width,base,height,offset,color,style) {
    const rx=x+w/2+a*(w/2+offset),ry=y+d/2+b*(d/2+offset);
    const r=vertical?[rx-.24,y+d*from,.48,d*width]:[x+w*from,ry-.24,w*width,.48];
    box(r,base,height,color,style);
  }
  pane(0,1,.98,1.37,.25,teal);
  pane(.03,.94,1.04,1.25,.62,'#c4e7ed','light');
  pane(.03,.94,1.04,.32,.74,'#a5d5ce','light');
  pane(.48,.04,1,1.32,1.1,cream);
  pane(.02,.96,2,.045,1.1,cream);
  pane(0,1,.94,.08,1.5,oak);
}

// Jambs sit on the neighbouring walls. They never narrow the measured
// opening. Private door panels and handles face the public corridor only.
function doorway({rect,vertical,hidden,face},box) {
  const [x,y,w,d]=rect;
  for(const offset of [-2,vertical?d:w]) {
    const trim=vertical?[x-.2,y+offset,w+.4,2]:[x+offset,y-.2,2,d+.4];
    box(trim,0,2.26,wood);
  }
  if(!hidden)return;
  box(rect,0,2.18,'#996545');
  const front=face==='E'?x+w:x,sign=face==='E'?1:-1;
  for(const base of [.18,1.14])box([front+sign*.25-.25,y+3,.5,d-6],base,.83,'#b57a52');
  box([front+sign*.56-.56,y+1,1.12,4],.95,.18,'#eec26f');
}

function serviceDetails(v,spec,box,signs) {
  const {width:w,depth:d,level}=v;
  // A reversible wayfinding sign at the end of each hall points towards
  // the south exit on the ground floor and the north stairs upstairs.
  for(const face of ['E','W']) {
    const left=face==='E',target=level===1?'出口':'楼梯';
    const label=left===(level===1)?'← '+target:target+' →';
    const rect=[left?0:w-6,d/2-24,6,48];
    signs.push({rect,face,base:1.4,label,color:teal});
    signs.push({rect,face,base:1.76,label:level+'F · '+spec.label,color:v.accent});
  }
  if(!v.core)signs.push({rect:[w/2-32,0,64,6],face:'S',base:1.52,label:spec.label,color:v.accent});
  for(const room of v.rooms) {
    if(!['classroom','small-classroom','seminar','graduate','research','practice','training'].includes(room.kind))continue;
    const [x,y,a,b]=room.rect,north=y<d/2,wall=north?y:y+b;
    const margin=v.windows.find(q=>q.face===(north?'S':'N')&&q.rect[0]>=x&&q.rect[0]<x+a);
    const width=Math.min(64,(margin?.rect[0]??x+a)-x-12);
    if(width<32)continue;
    const z=wall+(north?.3:-.3);
    // The board shares the lectern end of the room and stops at the first
    // window. All surfaces stay inside the solid wall's collision margin.
    box([x+7,z-.3,width,.6],1.08,1.2,wood);
    box([x+8,z+(north?.2:-.6),width-2,.4],1.13,1.1,'#255e52');
    const chalk=z+(north?.62:-.82);
    for(let i=0;i<3;i++)
      box([x+11,chalk,(width-7)*[.6,.84,.37][i],.2],2-.21*i,.022,'#ecedc9');
    box([x+7,z-.95,width,1.9],1.08,.05,oak);
  }
}

function disposeScene(scene) {
  for(const object of scene.children) {
    if(!object.isMesh)continue;
    object.geometry.dispose();
    object.material.map?.dispose();
    object.material.dispose();
    if(object.isInstancedMesh)object.dispose();
  }
  scene.clear();
}

function build(doc,frame) {
  const v=interiorLayout(frame),height=storeyMetres(frame.spec);
  const {width:w,depth:d}=v,signs=[];
  const scene=new T.Scene(),{box,finish}=batches(scene);
  scene.background=new T.Color('#d5e9ec');
  scene.add(new T.HemisphereLight(0xfff9ee,0xf1e1d0,2.64));
  const sun=new T.DirectionalLight(0xffefce,1.06);
  sun.position.set(-4,7,-3);scene.add(sun);
  try {
    const scale=Math.min(2,2048/Math.max(w,d));
    const map=texture(doc,Math.ceil(w*scale),Math.ceil(d*scale),c=>{
      c.scale(c.canvas.width/w,c.canvas.height/d);
      paintInteriorFloor(c,v);
    });
    const floor=new T.Mesh(new T.PlaneGeometry(w/metre,d/metre),new T.MeshLambertMaterial({map}));
    floor.rotation.x=-Math.PI/2;floor.position.set(w/(2*metre),0,d/(2*metre));
    scene.add(floor);
    box([0,0,w,d],height,.1,'#fff8e8');
    const cols=Math.max(1,Math.round(w/95)),rows=Math.max(1,Math.round(d/95));
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++) {
      const x=w*(i+.5)/cols,y=d*(j+.5)/rows;
      box([x-15,y-5,30,10],height-.06,.06,'#adae93');
      box([x-14,y-4,28,8],height-.07,.02,'#fff9e0','light');
    }
    // All parts of each wall have exactly the source plan footprint.
    for(const rect of v.walls) {
      box(rect,0,.13,v.accent);
      box(rect,.13,.73,'#bdcdb9');
      box(rect,.86,.07,v.light);
      box(rect,.93,height-1.03,'#f9ebd1');
      box(rect,height-.1,.1,'#dcc9ab');
    }
    for(const door of v.doors) {
      const {rect,main,label}=door;
      // A header over an opening must not become a wall across it. Only an
      // undisclosed apartment shows a closed leaf, with no private details.
      box(rect,2.18,.09,wood);
      box(rect,2.27,height-2.27,'#fbebd1');
      doorway(door,box);
      if(label)signs.push({...door,color:main?teal:v.accent});
      if(main)box([v.entry[0]-metre,d,metre*2,metre*2],-.08,.08,'#bdc4b7');
    }
    for(const window of v.windows)glazing(window,box);
    for(const f of v.fixtures) {
      furnish(f,v,box,height);
      if(f.kind==='lift')signs.push({rect:f.rect,face:'S',base:1.5,label:v.level+'F',color:metal});
    }
    if(frame.spec.kind==='service')serviceDetails(v,frame.spec,box,signs);
    plaques(doc,scene,signs);
    finish();
    return scene;
  } catch(e) {
    disposeScene(scene);
    throw e;
  }
}

// A first-person view consumes the exact same already-authorized floor
// projection as the overhead renderer. Reject every other identity, room,
// floor and pose. The cosmetic public route is independently re-derived
// on the current measured floor; the original exact foyer fallback remains.
// no interaction, actor collision, business transaction or network read.
function retailVisualRows({spec,plan,level,retailVenue,retailModels}){
  if(level!==1||!isRetailStore(spec)||typeof retailVenue!=='string'||!retailVenue||
     !Array.isArray(retailModels)||retailModels.length>8||!Array.isArray(plan?.entry))return [];
  const [u,v]=plan.entry,seen=new Set(),out=[];
  for(const p of retailModels){
    if(p?.source!=='sealed-model-retail-threshold-v1'||p.venue!==retailVenue||p.level!==1||
       p.modelOnly!==true||p.formalPresence!==false||p.confirmedVisit!==false||p.formalPurchase!==false||
       p.solid!==false||p.interactable!==false||!/^anon-model-[a-f0-9]{64}$/.test(p.id)||seen.has(p.id)||
       !Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
    const foyer=p.room==='public-retail-foyer'&&p.positionAuthority===undefined&&
      ['entering','in-foyer','leaving'].includes(p.phase)&&p.x===u&&p.y<=v&&p.y>=v-2*metre-1e-7&&floorClear(spec,plan,[u,v],[p.x,p.y]);
    if(!foyer&&!verifiedRetailPublicModel(spec,plan,retailVenue,p))continue;
    seen.add(p.id);out.push(p);
  }
  return out;
}
function createRetailVisualLayer(doc,scene){
  const max=8,group=new T.Group(),mat=new T.Matrix4(),strideMat=new T.Matrix4(),labelMaterials=new Map(),sprites=[];
  group.name='sealed-retail-model-layer';scene.add(group);
  let previous=null,activeLabels=[];
  const mesh=(name,geometry,color,opacity,capacity=max)=>{
    const material=new T.MeshLambertMaterial({color,transparent:true,opacity,depthTest:true,depthWrite:false});
    const out=new T.InstancedMesh(geometry,material,capacity);out.name=name;out.count=0;group.add(out);return out;
  };
  const body=mesh('sealed-retail-model-body',new T.BoxGeometry(.31,.70,.21),'#2b776f',.72),
    head=mesh('sealed-retail-model-head',new T.SphereGeometry(.135,8,6),'#cba78d',.78),
    legs=mesh('sealed-retail-model-legs',new T.BoxGeometry(.13,.60,.15),'#354844',.72,2*max),
    foot=mesh('sealed-retail-model-foot',new T.RingGeometry(.14,.22,20),'#387f73',.72);
  const materials=count=>{
    if(!labelMaterials.has(count)){
      const map=texture(doc,160,40,c=>{
        c.textAlign='center';c.textBaseline='middle';c.font='bold 24px '+interiorFont;
        c.fillStyle='#195d52';c.fillRect(0,0,160,40);
        c.fillStyle=cream;c.fillText(count>1?'非正式×'+count:'非正式模型',80,20,148);
      });
      labelMaterials.set(count,new T.SpriteMaterial({map,transparent:true,opacity:.9,depthTest:true,depthWrite:false}));
    }
    return labelMaterials.get(count);
  };
  const gait=p=>p.phase==='in-foyer'||p.phase==='in-public-area'||!Number.isFinite(p.walkStep)?0:Math.max(-1,Math.min(1,p.walkStep));
  const facing=p=>p.positionAuthority==='sealed-model-retail-public-route-v1'&&Number.isFinite(p.heading)?p.heading:0;
  // The observer may come within centimetres of a non-solid foyer model.
  // Keep its label at the SAME checked horizontal footpoint and native
  // depth, but make the existing text marker legible instead of a giant
  // clipped billboard. Far labels retain exactly the original geometry.
  function placeLabel(sprite,anchor,count,viewer){
    const distance=Math.hypot(anchor.x-viewer.x,anchor.y-viewer.y)/metre;
    const normalWidth=count>1?.8:.72,width=Math.min(normalWidth,distance*.47);
    const height=width===normalWidth?.18:.18*width/normalWidth,y=Math.min(1.78,eyeHeight+distance*.10);
    // At the identical eye/foot xz there is no unambiguous forward view.
    // Keep its true ground marker but never move a billboard into view.
    sprite.visible=distance>0;
    const x=anchor.x/metre,z=anchor.y/metre;
    if(sprite.position.x!==x||sprite.position.y!==y||sprite.position.z!==z)sprite.position.set(x,y,z);
    if(sprite.scale.x!==width||sprite.scale.y!==height)sprite.scale.set(width,height,1);
  }
  function update(rows,viewer){
    // Reuse the same instance data while neither a source footpoint nor
    // camera-near treatment changes. No per-frame GPU rewrite for a stay.
    const signature=JSON.stringify(rows.map(p=>[p.id,p.x,p.y,gait(p),facing(p),Math.hypot(p.x-viewer.x,p.y-viewer.y)<12]));
    if(signature===previous){
      // Camera approach alone updates only anchored label transforms; it
      // never rewrites stable body/leg/foot instance buffers.
      for(const {sprite,anchor,count} of activeLabels)placeLabel(sprite,anchor,count,viewer);
      return;
    }
    previous=signature;activeLabels=[];
    // Distinct models at almost identical points share a small figure and
    // label, while every unique measured footpoint remains anchored in the
    // room. Native Three depth hides every part, including label, behind
    // opaque measured walls/fixtures. Never paint a through-wall overlay.
    const clusters=[],points=new Set(),positions=[];
    for(const p of rows){
      const key=p.x+'|'+p.y;if(!points.has(key)){points.add(key);positions.push(p)}
      const hit=clusters.find(g=>Math.hypot(g.anchor.x-p.x,g.anchor.y-p.y)<18);
      if(hit)hit.members.push(p);else clusters.push({anchor:p,members:[p]});
    }
    let figures=0;
    for(const [i,{anchor,members}] of clusters.entries()){
      const x=anchor.x/metre,z=anchor.y/metre;
      // At near-coincident camera position avoid enclosing the viewer in
      // a non-solid model. Its same ground marker remains, no displacement.
      if(Math.hypot(anchor.x-viewer.x,anchor.y-viewer.y)>=12){
        const yaw=facing(anchor),co=Math.cos(yaw),si=Math.sin(yaw);
        body.setMatrixAt(figures,mat.makeRotationY(yaw).setPosition(x,.95,z));
        head.setMatrixAt(figures,mat.identity().setPosition(x,1.43,z));
        // Opposing leg swings pivot from the same hips. The native
        // floor-level footpoint, depth test and near-viewer suppression
        // remain unchanged; one bounded instanced batch serves all legs.
        for(const [side,index] of [[-1,0],[1,1]]){
          const theta=side*.43*gait(anchor)||0;
          const lateral=side*.08,fore=-.30*Math.sin(theta);
          legs.setMatrixAt(figures*2+index,mat.makeRotationY(yaw).multiply(strideMat.makeRotationX(theta))
            .setPosition(x+lateral*co+fore*si,.6-.30*Math.cos(theta),z-lateral*si+fore*co));
        }
        figures++;
      }
      let sprite=sprites[i];
      if(!sprite){sprite=new T.Sprite(materials(members.length));sprite.name='sealed-retail-model-label';sprites.push(sprite);group.add(sprite)}
      sprite.material=materials(members.length);
      activeLabels.push({sprite,anchor,count:members.length});placeLabel(sprite,anchor,members.length,viewer);
    }
    for(let i=clusters.length;i<sprites.length;i++)sprites[i].visible=false;
    for(const [i,p] of positions.entries())foot.setMatrixAt(i,mat.makeRotationX(-Math.PI/2).setPosition(p.x/metre,.018,p.y/metre));
    for(const [item,count] of [[body,figures],[head,figures],[legs,figures*2],[foot,positions.length]]){
      item.count=count;item.visible=count>0;item.instanceMatrix.needsUpdate=true;if(count)item.computeBoundingSphere();
    }
    // Only live anonymous packets supplied by the same view are represented.
    group.userData={modelIds:rows.map(p=>p.id),footpoints:rows.map(p=>[p.x,p.y])};
  }
  function dispose(){
    scene.remove(group);
    for(const item of [body,head,legs,foot]){item.geometry.dispose();item.material.dispose();item.dispose()}
    for(const m of labelMaterials.values()){m.map?.dispose();m.dispose()}
    sprites.length=0;activeLabels=[];labelMaterials.clear();previous=null;group.userData={};group.clear();
  }
  return {update,dispose,count:()=>group.userData.modelIds?.length??0};
}

function fullscreen(canvas) {
  const root=canvas.ownerDocument?.fullscreenElement;
  return root===canvas||root?.contains(canvas)===true;
}

// Heading matches city2d-perspective: east is zero and south is +π/2.
// The host can lend its existing Three renderer on the same fullscreen canvas.
export function createRebuildInterior3D(canvas,{initial=-Math.PI/2,renderer:shared,pointer=true}={}) {
  if(!fullscreen(canvas))throw Error('confirmed fullscreen required');
  if(!Number.isFinite(initial)||shared&&shared.domElement!==canvas)throw Error('invalid interior camera');
  const doc=canvas.ownerDocument;
  const renderer=shared??new T.WebGLRenderer({canvas,antialias:canvas.clientWidth>=680,powerPreference:'default'});
  const camera=new T.PerspectiveCamera(71,1,.045,150);
  let heading=initial,pitch=-.1,scene=null,cached=null,retailLayer=null,disposed=false;
  let width,height,ratio,drag=null;
  function turn(rad,tilt=0) {
    if(disposed||!Number.isFinite(rad)||!Number.isFinite(tilt))return;
    heading+=rad;
    pitch=T.MathUtils.clamp(pitch+tilt,-1.14,.93);
  }
  function start(e) {
    if(drag||e.button!==0||!fullscreen(canvas))return;
    try {canvas.setPointerCapture(e.pointerId)} catch {return}
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  }
  function move(e) {
    if(e.pointerId!==drag?.id)return;
    turn((e.clientX-drag.x)*.007,(drag.y-e.clientY)*.005);
    drag.x=e.clientX;drag.y=e.clientY;
  }
  function stop(e) {
    if(!drag||drag.id!==e.pointerId)return;
    drag=null;
    if(canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  }
  const listeners=pointer?{pointerdown:start,pointermove:move,pointerup:stop,pointercancel:stop,lostpointercapture:stop}:{};
  for(const [name,fn] of Object.entries(listeners))canvas.addEventListener(name,fn);
  function clearRetailLayer(){retailLayer?.dispose();retailLayer=null}
  function dispose() {
    if(disposed)return;
    disposed=true;
    if(drag)stop({pointerId:drag.id});
    for(const [name,fn] of Object.entries(listeners))canvas.removeEventListener(name,fn);
    clearRetailLayer();
    if(scene)disposeScene(scene);
    if(!shared)renderer.dispose();
    scene=null;cached=null;
  }
  function frame(input) {
    if(disposed)return false;
    if(!fullscreen(canvas)){dispose();return false}
    const {spec,plan,level,x,y}=input;
    if(!Number.isFinite(x)||!Number.isFinite(y)){clearRetailLayer();return false}
    const bounds=canvas.getBoundingClientRect();
    if(bounds.width<1||bounds.height<1){clearRetailLayer();return false}
    const dpr=Math.min(1.5,doc.defaultView?.devicePixelRatio||1);
    if(width!==bounds.width||height!==bounds.height||ratio!==dpr) {
      width=bounds.width;height=bounds.height;ratio=dpr;
      if(!shared) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width,height,false);
      }
      camera.aspect=width/height;
      camera.fov=T.MathUtils.clamp(85/Math.sqrt(camera.aspect),62,96);
      camera.updateProjectionMatrix();
    }
    const key=interiorScope(input);
    if(!cached||cached.plan!==plan||cached.spec!==spec||cached.level!==level||cached.key!==key) {
      const next=build(doc,input);
      clearRetailLayer();
      if(scene)disposeScene(scene);
      scene=next;cached={plan,spec,level,key};
    }
    const rows=retailVisualRows(input);
    if(rows.length){
      retailLayer??=createRetailVisualLayer(doc,scene);
      retailLayer.update(rows,{x,y});
    }else clearRetailLayer();
    camera.position.set(x/metre,eyeHeight,y/metre);
    camera.rotation.set(pitch,-Math.PI/2-heading,0,'YXZ');
    renderer.render(scene,camera);
    return true;
  }
  return Object.freeze({frame,turn,heading:()=>heading,clearRetailModels:clearRetailLayer,retailModelCount:()=>retailLayer?.count()??0,dispose});
}
