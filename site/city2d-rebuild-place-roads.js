// Street addresses are public aliases. A street, a surveyed junction-to-
// junction segment, a doorway and a flat have different identities. Never
// substitute one of these names for a persistent plot, door or segment id.
import {across,deep,metre,pixelsPerKm,streetRow,blockCoords,coreI,coreJ,anchors} from './city2d-grid.js';
import {streetX,streetY,walkLine,pavement,frontSetback,directions} from './city2d-rebuild-block.js';
import {streetId} from './city2d-rebuild-streets.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {districtScenePolygons} from './city2d-district-infill-polygons.js';
import {territories} from './city2d-territories.js';
import {avenues,section as avenueSection} from './city2d-corridors.js';
import {spines} from './city2d-network.js';
import {roadCenter} from './city2d-streets.js';

const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const names=new Map(territories.map(t=>[t.id,t.name]));
const cities=territories.filter(t=>t.tier==='city');
const mod=(n,d)=>(n%d+d)%d;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pointOn=(axis,n)=>axis?streetY(n):streetX(n);
const rowBefore=y=>{const j=streetRow(y);return y<streetY(j)?j-1:j};

// Keep the named extents of the original avenues, collectors, and the
// hand-made university and government precincts. A name does not construct
// a road where the measured street graph has no edge.
const oldRows=new Map(),oldNames=new Map();
function old(axis,line,start,end,street){
  const key=line*2+axis;
  const row={axis,line,start,end,street,section:'',roadId:'avenue/'+key+'/'+start};
  if(!oldRows.has(key))oldRows.set(key,[]);
  if(!oldNames.has(street))oldNames.set(street,[]);
  oldRows.get(key).push(row);
  oldNames.get(street).push(row);
}
for(const q of avenues)old(0,q.j,q.left,q.left+72,q.road);
for(const q of spines)old(1,q.i,q.top,q.top+60,q.name);
old(0,coreJ,coreI-12,coreI+1,'银杏路');
old(0,coreJ,coreI+1,coreI+13,'大学路');
old(0,coreJ-5,coreI+54,coreI+59,'联邦大道');
const oldLine=(axis,line,along)=>oldRows.get(2*line+axis)?.find(a=>along>=a.start&&along<a.end);

// One district never needs more than 3,115 rows or columns. Pair a local
// toponym stem with a landscape suffix, skipping repetitions and existing
// proper names. Cycling once per axis is injective inside each district.
// Use the official district id, not array position or mutable scenery.
const stems='青白紫朱碧金玉银云天月春夏秋冬梅兰竹菊松柏枫杨柳槐榆杏荷芦桂榕杉桃梨樱蓉桐梧锦瑞景安康丰华永宁清芳东西南北长平和朝静晴晓星旭明远新双翠映绿茶芝莲棠荔橘樟梓藤霞百千丹文禾麦';
const tails='桥溪岭江湖涧潭塘堤湾港洲浦岸滩汀渚津渡岗园苑林台坊里亭榭阁坡泉峰池庄谷原川田埠堰泽井沙河村山圃岩坞坪岚屿径梁畔';
const roots=[],byRoot=new Map();
for(const a of new Set(stems))for(const b of new Set(tails)){
  const root=a+b;
  if(a===b||oldNames.has(root+'街')||oldNames.has(root+'路'))continue;
  byRoot.set(root,roots.length);roots.push(root);
}
function salt(id){
  let n=0;
  for(let k=0;k<id.length;k++)n=(n*131+id.charCodeAt(k))>>>0;
  return n%roots.length;
}
const stride=roots.findIndex((_,n)=>{
  if(n<73)return false;
  let a=n,b=roots.length;
  while(b)[a,b]=[b,a%b];
  return a===1;
});
const unmix=new Uint16Array(roots.length);
for(let n=0;n<roots.length;n++)unmix[n*stride%roots.length]=n;
const areas=new Map();
for(const [district,city,type,coords] of districtScenePolygons){
  const pts=(type==='Polygon'?[coords]:coords).flat(2);
  const min=[],max=[],origin=[],anchor=anchors[cities.findIndex(c=>c.id===city)];
  for(const k of [0,1]){
    const v=pts.map(p=>p[k]*pixelsPerKm/(k?720:840));
    min[k]=Math.floor(Math.min(...v))-2;
    max[k]=Math.ceil(Math.max(...v))+2;
    if(max[k]-min[k]>=roots.length)throw Error('street vocabulary exhausted');
    origin[k]=anchor[k]>=min[k]&&anchor[k]<=max[k]?anchor[k]:Math.floor((min[k]+max[k])/2);
  }
  areas.set(district,{district,city,cityName:names.get(city),districtName:names.get(district),
    min,max,origin,offset:[salt(district+'/0'),salt(district+'/1')]});
}

// Adjacent segments share the street name. Address sections keep numbers
// compact over long distances. Their boundaries are fixed grid junctions,
// independent of how many houses have actually been built on either side.
const span=128;
const localSections=' 苑园桥林溪湖堤津湾城坡泉坊台岭塘港村亭谷岸河川渡田坪岗'.split('');
function suffix(axis,n){
  if(!n)return '';
  const side=(axis?'北南':'西东')[+(n>0)];
  return side+(Math.abs(n)===1?'':localSections[Math.abs(n)-1])+'段';
}
function basic(axis,line,along,area){
  const origin=area?.origin[axis]??0;
  const n=Math.floor((along-origin+span/2)/span);
  const start=origin-span/2+n*span;
  const root=roots[mod(line*stride+(area?.offset[axis]??0),roots.length)];
  const street=root+(axis?'路':'街');
  return {axis,line,street,start,end:start+span,
    roadId:'road/'+(area?.district??'edge')+'/'+axis+'/'+line,
    section:area?suffix(axis,n):''};
}
function label(row,area,segmentId){
  const {axis,street,section,roadId}=row;
  return {street,section,label:street+section,roadId,segmentId,axis,
    district:area?.district??null,city:area?.city??null,cityName:area?.cityName??'',districtName:area?.districtName??''};
}
function segmentArea(i,j,axis){
  const x=streetX(i)+(1-axis)*420,y=axis?(streetY(j)+streetY(j+1))/2:streetY(j);
  return areas.get(districtAtKm([x/pixelsPerKm,y/pixelsPerKm]));
}
function edge(i,j,axis){
  if(i<0||j<0||i+1-axis>=across||j+axis>=deep)return null;
  const area=segmentArea(i,j,axis);
  const line=axis?i:j,along=axis?j:i;
  return label(oldLine(axis,line,along)??basic(axis,line,along,area),area,streetId(i,j,axis));
}

// Also accepts a permanent segment id from an existing walk or drive. Its
// endpoints identify a section, never a right to traverse or cross that road.
export function roadSection(segment){
  const id=typeof segment==='string'?segment:segment?.id;
  if(typeof id!=='string'||id.length>100)return null;
  const m=/^street\/junction-(\d+)\/junction-(\d+)$/.exec(id);
  if(!m)return null;
  const a=blockCoords(+m[1]),b=blockCoords(+m[2]);
  if(!a||!b||Math.abs(a.i-b.i)+Math.abs(a.j-b.j)!==1)return null;
  const row=edge(Math.min(a.i,b.i),Math.min(a.j,b.j),+(a.i===b.i));
  if(row?.segmentId!==id)return null;
  const kind=segment?.bridge?'桥面':segment?.connector?'接驳路段':'街道';
  return {...row,kind};
}

// A frontage is at least 13 m wide (two 5.5 m bays plus clearance).
// Reserve one number per 12 m and side, so infill never renumbers its
// neighbours. Start at west/north. Left side is odd, right side is even.
const pitch=12*metre;
export function addressOf(lot){
  const area=areas.get(lot?.district),dir=directions[lot?.facing],p=lot?.point;
  if(!area||!dir||!xy(p)||!xy(lot.sidewalk))return null;
  const axis=+!!dir[0],other=1-axis;
  const normal=lot.sidewalk[other]+dir[other]*walkLine;
  const line=axis?Math.floor(normal/840):streetRow(normal);
  const along=axis?rowBefore(p[1]):Math.floor((p[0]-420)/840);
  if(pointOn(other,line)!==normal||p[axis]!==lot.sidewalk[axis]||
    p[other]+dir[other]*(frontSetback-metre)!==normal||
    line<area.min[other]||line>area.max[other]||along<area.min[axis]||along>area.max[axis])return null;
  const row=oldLine(axis,line,along)??basic(axis,line,along,area);
  const id=axis?streetId(line,along,1):streetId(along,line,0);
  const odd=lot.facing==='S'||lot.facing==='W';
  const number=Math.floor((p[axis]-pointOn(axis,row.start))/pitch)*2+(odd?1:2);
  const address=row.street+row.section+number+'号';
  return {...label(row,area,id),number,address,fullAddress:area.cityName+area.districtName+address};
}

// Narrow a literal street query to one or more grid intervals. A worker
// must still open the signed district and match the actual entrance. This
// inverse has no dependence on user data or a global list of buildings.
export function streetIntervals(district,term){
  const area=areas.get(district);
  if(!area||typeof term!=='string'||term.length>80)return [];
  const m=/^([\p{Script=Han}]+?)(?:([1-9]\d{0,3})号?)?$/u.exec(term);
  if(!m)return [];
  const title=m[1],number=m[2]?Number(m[2]):null,rows=[];
  function push(row){
    const {axis,line,street,section}=row;
    if(line<area.min[1-axis]||line>area.max[1-axis])return;
    if(street+section!==title&&(number||street!==title))return;
    const start=pointOn(axis,row.start),end=pointOn(axis,row.end);
    const from=number?start+Math.floor((number-1)/2)*pitch:start;
    const to=number?Math.min(from+pitch,end):end;
    if(from>=to||to<pointOn(axis,area.min[axis])||from>pointOn(axis,area.max[axis]))return;
    rows.push({axis,normal:pointOn(1-axis,line),from,to,street,section,number});
  }
  for(const q of oldNames.get(title)??[])push(q);
  const key=byRoot.get(title.slice(0,2)),axis=title[2]==='路'?1:title[2]==='街'?0:null;
  if(key!==undefined&&axis!==null){
    let line=unmix[mod(key-area.offset[axis],roots.length)];
    line+=Math.ceil((area.min[1-axis]-line)/roots.length)*roots.length;
    if(line<=area.max[1-axis]){
      for(let t=area.min[axis];t<=area.max[axis];){
        const row=basic(axis,line,t,area);
        push(row);
        t=row.end;
      }
    }
  }
  return rows;
}

// Retained native streets sometimes bend or widen, and some T-junction
// arms do not exist. Respect the surviving signs and centerlines. Do not
// assign synthetic segment ids to a cul-de-sac or an unverified tile.
function originalRoad(tile,x,y){
  if(!tile||tile.rebuild||!Number.isFinite(tile.x)||!Number.isFinite(tile.y))return null;
  const i=Math.floor(x/840),j=streetRow(y),u=x-tile.x,v=y-tile.y;
  const avenue=tile.avenue&&avenueSection(tile.avenue,u);
  const dx=u-roadCenter(tile,v),dy=v-(avenue?avenue.mid:(tile.dy??0)+280);
  const canTurn=!tile.place?.promenade&&!(tile.network?.closed*dy>0);
  const axis=+(canTurn&&Math.abs(dx)<Math.abs(dy));
  const distance=Math.abs(axis?dx:dy);
  if(distance>(axis||!avenue?walkLine+pavement:avenue.half+pavement))return null;
  const line=axis?i:j,along=axis?j:i;
  const area=areas.get(districtAtKm([x/pixelsPerKm,y/pixelsPerKm]));
  const row=oldLine(axis,line,along)??basic(axis,line,along,area);
  const street=axis?tile.network?.spine?.name:tile.avenue?.road??tile.place?.street;
  return {...label(street?{...row,street,section:''}:row,area,null),distanceM:distance/metre,kind:'原街道'};
}

export function roadAt(world,point){
  if(!world?.at||!xy(point))return null;
  const [x,y]=point;
  if(world.ready&&!world.ready(x,y))return null;
  const tile=world.at(x,y);
  if(!tile?.rebuild)return originalRoad(tile,x,y);
  let best=null;
  for(const s of tile.rebuild.segments){
    const [a,b]=s.points;
    const d=Math.hypot(x-clamp(x,a[0],b[0]),y-clamp(y,a[1],b[1]));
    if(d>walkLine+pavement||best&&d>=best.distanceM*metre)continue;
    const row=roadSection(s);
    if(row)best={...row,distanceM:d/metre};
  }
  return best;
}

// A historical named corridor can be found outside the visitor's district.
// Ordinary street names are local. Qualify them with a city or district
// for an unambiguous remote search.
export function historicalStreet(term){
  return typeof term==='string'&&oldNames.has(term.replace(/[0-9]+号?$/u,''));
}
