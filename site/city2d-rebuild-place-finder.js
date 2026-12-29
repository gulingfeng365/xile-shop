// A street can have no front doors (bridges and the protected old avenues
// in particular). Offer an exact walkable side of the street, never the
// carriageway, a guessed house number, or a remote projection of a door.
import {across,deep,metre,pixelsPerKm,streetRow} from './city2d-grid.js';
import {streetX,streetY} from './city2d-rebuild-block.js';
import {onRoad,pedestrianRoadPlace} from './city2d-streets.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {territories} from './city2d-territories.js';
import {sameRevision} from './city2d-map-contract.js';
import {streetIntervals,roadAt} from './city2d-rebuild-place-roads.js';

const byId=new Map(territories.map(t=>[t.id,t]));
const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const districtAt=p=>districtAtKm([p[0]/pixelsPerKm,p[1]/pixelsPerKm]);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const index=(axis,v)=>axis?streetRow(v):Math.floor((v-420)/840);
const usable=segment=>segment&&!segment.restrictions.some(r=>r==='closed'||r==='no-walk');
const radius=1500*metre;
function aroundStreet(world,here,input,from){
  const district=byId.get(here),city=byId.get(district?.parentId),state=byId.get(city?.parentId);
  if(!district||!city||!state)return [];
  let text=input;
  for(const q of [state,city,district]){
    if(text.startsWith(q.name)&&text.length>q.name.length&&!streetIntervals(here,text).length)
      text=text.slice(q.name.length);
  }
  const rows=new Map();
  function add(i,j,axis){
    const k=[i,j,axis].join('/');
    if(rows.has(k)||i<0||j<0||i+1-axis>=across||j+axis>=deep)return;
    const p=[streetX(i),streetY(j)];
    const d=distance(from,p);
    if(d>radius+840)return;
    rows.set(k,{i,j,axis,d,text});
  }
  for(const {axis,normal,from:a,to:b} of streetIntervals(here,text)){
    const line=index(1-axis,normal),start=index(axis,a),end=index(axis,b);
    const along=clamp(index(axis,from[axis]),start,end-1);
    for(let n=along-2;n<=along+2;n++)if(n>=start&&n<end){
      if(axis)add(line,n,1);
      else add(n,line,0);
    }
  }
  // Original procedural plaques can name a short street on a single
  // native tile. Only inspect the visitor's immediate, loaded streets.
  if(!rows.size){
    const i=Math.floor(from[0]/840),j=streetRow(from[1]);
    for(let y=j-1;y<=j+1;y++)for(let x=i-1;x<=i+1;x++){
      const p=[streetX(x),streetY(y)];
      if(!world.ready(...p))continue;
      const tile=world.at(...p);
      if(!tile||tile.rebuild)continue;
      if([tile.avenue?.road,tile.place?.street].includes(text)){add(x-1,y,0);add(x,y,0)}
      if(tile.network?.spine?.name===text){add(x,y-1,1);add(x,y,1)}
    }
  }
  return [...rows.values()].sort((a,b)=>a.d-b.d).slice(0,12);
}

function stops(world,ground,rows,from,here){
  const result=[];
  for(const {i,j,axis,text} of rows){
    if(!world.ready(streetX(i),streetY(j))||!world.ready(streetX(i+1-axis),streetY(j+axis)))continue;
    const s=ground.segment(i,j,axis);
    if(!usable(s))continue;
    for(const [side,rect] of s.sidewalks.entries()){
      const mid=[rect[0]+rect[2]/2,rect[1]+rect[3]/2];
      const inset=Math.min(rect[2+axis]/2,metre*2);
      mid[axis]=clamp(from[axis],rect[axis]+inset,rect[axis]+rect[2+axis]-inset);
      if(distance(from,mid)>radius||!world.ready(...mid))continue;
      const road=roadAt(world,mid);
      if(!road||road.axis!==axis||road.district!==here||road.street!==text&&road.label!==text||
        road.segmentId&&s.id!==road.segmentId)continue;
      result.push({i,j,axis,point:mid,name:road.label,key:'way:'+s.id+'/'+side,
        area:road.cityName+road.districtName,d:distance(from,mid)});
    }
  }
  return result.sort((a,b)=>a.d-b.d);
}

export function streetFinder(world,term,point,readPoint=()=>point){
  if(!xy(point)||typeof term!=='string'||term.length>80)return [];
  const query=term.normalize('NFKC').replace(/[ ·]/g,'');
  if(!/^[\p{Script=Han}]{1,40}(?:街|路|道|巷|廊|段)$/u.test(query)||!world.ready(...point))return [];
  const pin=world.pin(),ground=world.ground(),here=districtAt(point);
  if(!here)return [];
  const rows=aroundStreet(world,here,query,point);
  let attempts=0;
  for(const target of stops(world,ground,rows,point,here)){
    const {i,j,axis,key,name,area,point:p}=target;
    function route(origin){
      if(!xy(origin)||distance(origin,p)>radius||!sameRevision(pin,world.pin())||
        ground!==world.ground()||!world.ready(...origin)||!world.ready(...p)||
        !usable(ground.segment(i,j,axis))||!ground.clear(p))return null;
      const tile=world.at(...p);
      if(!tile||tile.lake||tile.network?.tunnel||onRoad(tile,...p)||pedestrianRoadPlace(tile,...p)||
        roadAt(world,p)?.label!==name)return null;
      attempts++;
      const path=world.walk(origin,p,{limit:1800});
      if(path?.mode!=='walk'||!path.points.length||!same(origin,path.points[0])||!same(p,path.points.at(-1))||
        !path.points.every((q,n)=>districtAt(q)===here&&world.ready(...q)&&(!n||ground.clear(path.points[n-1],q))))return null;
      return path;
    }
    const path=route(point);
    if(path)return [{key,roadSide:true,name,detail:area+' · 人行道 · 步行 '+Math.ceil(path.distanceM)+' 米',
      near:[...p,name],point:()=>route(readPoint())?[...p,name]:null}];
    if(attempts>=3)break;
  }
  return [];
}
