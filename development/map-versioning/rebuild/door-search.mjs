// In-memory lookup for one verified map. The only data source is readArtifact.
// No actor, tenancy, room, residential roster or game save enters this index.
// Serial ranges replace millions of strings. Reconstruct shortlisted blocks
// with the same readBlock that the street uses, including half-unit positions.
import {across,deep,national,streetTop} from '../../../site/city2d-grid.js';
import {buildingPrefix,requirePin,sameRevision} from '../../../site/city2d-map-contract.js';
import {streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {checkDistrictHeader,readBlock} from '../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {territories} from '../../../site/city2d-territories.js';

const areaNames=new Map(territories.map(a=>[a.id,a.name]));
const housing={detached:'独立住宅',lowrise:'低层住宅',midrise:'多层公寓',tower:'高层公寓'};
const uses={residential:'住宅 住房 民居',healthcare:'医疗',civic:'公共服务',education:'教育',
  retail:'零售',office:'办公'};
const aliases={
  detached:'独栋 独立房屋',lowrise:'低层公寓',midrise:'多层住宅',tower:'高层住宅',
  'manufacturing-workshop':'工厂 厂房 工业 制造业',shop:'商店 商铺 店铺',
  'multi-tenant-shopping-centre':'购物中心 商城',terminal:'车站 铁路 火车站',
  'bus-terminal':'汽车站 客运站',lodging:'旅馆 酒店 民宿',pharmacy:'药店',
  'primary-school':'学校','lower-secondary-school':'学校 中学','upper-secondary-school':'学校 中学',
  university:'学校 高校','vocational-school':'学校 职校',clinic:'门诊 诊所',
  'hospital-outpatient-and-ward':'医院 门诊 住院部','public-library':'图书馆',
  'municipal-service':'政府 市政厅','produce-market-agricultural-service':'菜市场 农贸市场',
  'community-police-service':'派出所 公安', 'fire-rescue-public-service':'消防站'
};
const plain=s=>s.normalize('NFKC').trim().toLowerCase();
const fold=s=>plain(s).replaceAll(' ','');
const permitted=/^[\p{Script=Han}a-z0-9·() /-]+$/u;
const privateKey=/(?:\d+(?:号)?(?:室|房间|单元|床位)|房号|室号|户主|租户|产权人|身份证)/u;
function publicName(name) {
  if(typeof name!=='string'||!name||name.length>160||!permitted.test(plain(name))||privateKey.test(name))
    throw Error('invalid public building name');
  return name;
}
function requireIndex(condition) {
  if(!condition)throw Error('inconsistent door index');
}

function category(spec,index) {
  const label=housing[spec.type]??spec.label??spec.type;
  const use=spec.use==='retail'&&!isRetailStore(spec)?null:spec.use;
  const words=[publicName(label),spec.type,use,...(uses[use]??'').split(' '),
    ...(aliases[spec.type]??'').split(' ')].filter(Boolean).map(fold);
  // Cheap prefilters for broad national queries. A future 65th style
  // may share a bit, but the final match always compares the full style.
  const bit=1<<(index%32);
  return {words,low:index%64<32?bit:0,high:index%64<32?0:bit};
}

function pack(shard,ref,styles,old,prefixes) {
  checkDistrictHeader(shard);
  const {district:id,city,state,specs,places}=shard;
  const {blocks,buildings}=ref.summary.streets;
  requireIndex(id===ref.id&&city===ref.city&&state===ref.state&&places.length===ref.settlements&&
    Number.isSafeInteger(blocks)&&blocks>=places.length&&Number.isSafeInteger(buildings)&&buildings>=blocks);
  const kinds=specs.map(spec=>{
    const key=[spec.type,spec.use,spec.label].join('/');
    if(!styles.has(key))styles.set(key,category(spec,styles.size));
    return styles.get(key);
  });
  // The lot code is a design number, or -(old door index+1). Never copy a
  // source object into a search response or retain it in the long-lived view.
  const legacy=shard.legacy.map(([key,design,name])=>{
    requireIndex(typeof key==='string'&&/^([a-z0-9]+-)*[a-z0-9]+$/.test(key)&&
      !key.startsWith('xlb-')&&kinds[design]&&Number.isInteger(design));
    return [key,design,publicName(name)];
  });
  const x=new Uint16Array(blocks),y=new Uint16Array(blocks),dims=new Uint8Array(blocks);
  const first=new Uint32Array(blocks),offset=new Uint32Array(blocks+1),split=new Uint8Array(blocks);
  const codes=specs.length<=32767&&legacy.length<=32768?new Int16Array(buildings):new Int32Array(buildings);
  const low=new Uint32Array(blocks),high=new Uint32Array(blocks);
  const data={district:id,specs,legacy};
  const district={id,city,labels:[state,city,id].map(k=>fold(areaNames.get(k)??k)),places:[],old:[],
    bytes:[x,y,dims,first,offset,split,codes,low,high].reduce((n,a)=>n+a.byteLength,0),
    first,
    render(place,n){
      const a=offset[n],b=a+split[n],d=dims[n];
      return readBlock(data,place,[x[n],y[n],(d&3)+1,((d>>2)&3)+1,d>>4,
        Array.from(codes.subarray(a,b)),Array.from(codes.subarray(b,offset[n+1])),first[n]]).lots;
    },
    distance(n,point){
      const d=dims[n];
      return boundsDistance(point,streetX(x[n]),streetY(y[n]),
        streetX(x[n]+(d&3)+1),streetY(y[n]+((d>>2)&3)+1));
    },
    matches(n,group){return (low[n]&group.low)||(high[n]&group.high)}
  };
  let n=0,slot=0;
  for(const row of places){
    const {id:key,highWater,blocks:records}=row;
    const prefix=buildingPrefix(key),name=publicName(row.name);
    requireIndex(!prefixes.has(prefix)&&records.length>0);
    const place={id:key,prefix,name,folded:fold(name),key:fold(key),district,highWater,lo:n,hi:n+records.length};
    district.places.push(place);prefixes.set(prefix,place);
    let serial=1,l=Infinity,t=Infinity,r=-Infinity,b=-Infinity,partA=0,partB=0;
    for(const [i,j,w,h,vertical,a,z,start] of records){
      requireIndex(n<blocks&&start===serial&&[i,j,w,h].every(Number.isInteger)&&i>=0&&j>=0&&
        i+w<across&&j+h<deep&&w>=1&&w<=4&&h>=1&&h<=4&&(vertical===0||vertical===1)&&
        Array.isArray(a)&&Array.isArray(z)&&a.length<=255&&a.length+z.length>0);
      x[n]=i;y[n]=j;dims[n]=w-1|((h-1)<<2)|(vertical<<4);
      first[n]=serial;offset[n]=slot;split[n]=a.length;
      l=Math.min(l,i);t=Math.min(t,j);r=Math.max(r,i+w);b=Math.max(b,j+h);
      for(const side of [a,z])for(const k of side){
        requireIndex(Number.isInteger(k)&&k<specs.length&&k>=-legacy.length);
        if(k<0){
          const [door,,title]=legacy[-k-1];
          requireIndex(!old.has(door));
          const ref={title:fold(title),place,n,slot:slot-offset[n]};
          old.set(door,ref);district.old.push(ref);
        }else serial++;
        const tag=kinds[k<0?legacy[-k-1][1]:k];
        low[n]|=tag.low;high[n]|=tag.high;
        codes[slot++]=k;
      }
      partA|=low[n];partB|=high[n];
      n++;
    }
    requireIndex(highWater===serial-1);
    place.low=partA;place.high=partB;
    place.left=streetX(l);place.top=streetY(t);place.right=streetX(r);place.bottom=streetY(b);
  }
  offset[n]=slot;
  requireIndex(n===blocks&&slot===buildings&&district.old.length===legacy.length);
  return district;
}

function boundsDistance([x,y],left,top,right,bottom) {
  const dx=Math.max(0,left-x,x-right),dy=Math.max(0,top-y,y-bottom);
  return dx*dx+dy*dy;
}
function serialBlock(place,serial) {
  if(!Number.isSafeInteger(serial)||serial<1||serial>place.highWater)return null;
  let lo=place.lo,hi=place.hi;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(place.district.first[mid]<=serial)lo=mid+1;
    else hi=mid;
  }
  return lo-1;
}
function expose(place,lot) {
  const {type,use,kind}=lot.spec;
  return Object.freeze({id:lot.id,name:lot.name,district:lot.district,city:place.district.city,
    settlementId:place.id,settlementName:place.name,point:Object.freeze([...lot.point]),type,use,kind});
}

// Keep the current best k doorsteps. Bounding boxes can only eliminate
// candidates strictly farther than that cutoff. A plaza centre is never
// substituted for a door, even for a very broad nationwide category.
function closest(limit,point) {
  const rows=[];
  function accepts(rank,distance) {
    if(rows.length<limit)return true;
    const tail=rows.at(-1);
    return rank<tail.rank||rank===tail.rank&&distance<tail.distance;
  }
  function add(place,lot,rank) {
    const distance=point?(point[0]-lot.point[0])**2+(point[1]-lot.point[1])**2:0;
    if(!accepts(rank,distance))return;
    const old=rows.findIndex(r=>r.lot.id===lot.id);
    if(old!==-1){
      if(rows[old].rank<=rank)return;
      rows.splice(old,1);
    }
    const item={rank,distance,place,lot};
    let n=rows.length;
    while(n&&((rows[n-1].rank>rank)||(rows[n-1].rank===rank&&rows[n-1].distance>distance)))n--;
    rows.splice(n,0,item);
    if(rows.length>limit)rows.pop();
  }
  return {accepts,add,results:()=>rows.map(r=>expose(r.place,r.lot))};
}

// The public lookup object stays read-only. A validated host can reuse
// immutable tables across one exact parent/child revision in either direction.
const packed=new WeakMap();
export function reviseDoorSearch(previous,artifact) {
  const stored=packed.get(previous),{manifest}=artifact;
  const parent=(manifest.stationReview??manifest.amendment)?.parent;
  requireIndex(stored&&((parent&&sameRevision(parent,previous.pin))||
    (stored.parent&&sameRevision(stored.parent,artifact.pin))));
  return index(artifact,stored);
}

export function createDoorSearch(artifact) {
  return index(artifact);
}

// A request-scoped search can narrow the already pinned national catalogue
// to a few complete districts. The returned index cannot act as the parent
// of a map revision. Full builds still require the complete directory.
export function createDistrictDoorSearch(artifact,ids) {
  const selected=new Set(ids);
  requireIndex(selected.size>0&&selected.size===ids.length&&selected.size<=8);
  return index(artifact,null,selected);
}

function index(artifact,prior,selected=null) {
  const pin=Object.freeze({...requirePin(artifact.pin)}),{manifest}=artifact;
  requireIndex(national&&pin.revision===manifest.revision&&manifest.districts.length===296);
  const old=new Map(prior?.old),prefixes=new Map(prior?.prefixes),styles=new Map(prior?.styles),byDistrict=new Map();
  const digests=new Map(manifest.districts.map(d=>[d.id,d.digest]));
  const directory=artifact.directory().filter(row=>!selected||selected.has(row.id));
  if(prior){
    requireIndex(manifest.directory?.digest&&prior.directoryDigest===manifest.directory.digest);
    // Only declared land edits are eligible. A changed door directory
    // requires a new address / ownership reconciliation, not a local swap.
    for(const d of directory)if(digests.get(d.id)!==prior.digests.get(d.id)){
      for(const id of d.doors)old.delete(id);
      for(const id of d.places)prefixes.delete(buildingPrefix(id));
    }
  }
  let bytes=0;
  for(const ref of manifest.districts){
    if(selected&&!selected.has(ref.id))continue;
    const reuse=prior&&ref.digest&&ref.digest===prior.digests.get(ref.id);
    const entry=reuse?prior.byDistrict.get(ref.id):pack(artifact.district(ref.id),ref,styles,old,prefixes);
    byDistrict.set(entry.id,entry);bytes+=entry.bytes;
  }
  const all=[...byDistrict.values()],categories=[...styles.values()];
  const required=selected?.size??296;
  requireIndex(byDistrict.size===required&&directory.length===required&&new Set(directory.map(d=>d.id)).size===required);
  for(const d of directory){
    const current=byDistrict.get(d.id);
    requireIndex(current&&current.places.length===d.places.length&&current.old.length===d.doors.length&&
      new Set(d.doors).size===d.doors.length&&new Set(d.places).size===d.places.length&&
      d.doors.every(key=>old.get(key)?.place.district===current)&&
      d.places.every(key=>prefixes.get(buildingPrefix(key))?.district===current));
  }
  const sum=k=>manifest.districts.reduce((n,d)=>byDistrict.has(d.id)?n+d.summary.streets[k]:n,0);
  const info=Object.freeze({districts:all.length,settlements:prefixes.size,legacy:old.size,
    buildings:sum('buildings'),blocks:sum('blocks'),packedBytes:bytes});
  const cache=new Map();
  function lots(place,n) {
    const key=place.district.id+'/'+n;
    if(cache.has(key))return cache.get(key);
    const rows=place.district.render(place,n);
    if(cache.size>=64)cache.delete(cache.keys().next().value);
    cache.set(key,rows);
    return rows;
  }
  function search(term,options={}) {
    if(!options||typeof options!=='object'||Array.isArray(options))return [];
    const {district=null,point=null,limit=16}=options;
    if(typeof term!=='string'||term.length>128||/[\u0000-\u001f\u007f]/.test(term)||!Number.isSafeInteger(limit)||limit<1||
      district!==null&&!byDistrict.has(district)||point!==null&&
      (!Array.isArray(point)||point.length!==2||!Number.isFinite(point[0])||!Number.isFinite(point[1])||
        point[0]<0||point[0]>=across*840||point[1]<0||point[1]>=streetTop(deep)))return [];
    const input=plain(term),text=fold(input);
    if(!text||!permitted.test(input)||privateKey.test(text)||/^[0-9]+$/.test(text))return [];
    const direct=old.get(input);
    if(direct){
      const {place,n,slot}=direct;
      return district&&place.district.id!==district?[]:[expose(place,lots(place,n)[slot])];
    }
    if(input.startsWith('xlb-')){
      const sep=input.lastIndexOf('-')+1,place=prefixes.get(input.slice(0,sep));
      if(!place||district&&place.district.id!==district)return [];
      const n=serialBlock(place,parseInt(input.slice(sep),36));
      const lot=n===null?null:lots(place,n).find(l=>l.id===input);
      return lot?[expose(place,lot)]:[];
    }
    const regions=district?[byDistrict.get(district)]:all;
    const best=closest(Math.min(limit,40),point),candidates=[];
    const groups=new Map();
    function selected(word) {
      if(!groups.has(word)){
        const tags=new Set(categories.filter(g=>g.words.some(s=>s.includes(word))));
        let low=0,high=0;
        for(const g of tags){low|=g.low;high|=g.high}
        groups.set(word,{tags,low,high});
      }
      return groups.get(word);
    }
    const numbered=/^(.+?)[ ]+([1-9]\d{0,7})号?$/.exec(input)??/^(.+?[^0-9])([1-9]\d{0,7})号$/.exec(input);
    const number=numbered?Number(numbered[2]):null;
    const stem=numbered?fold(numbered[1]):text;
    for(const area of regions){
      let q=stem;
      for(const name of area.labels)if(q.startsWith(name))q=q.slice(name.length);
      const group=q?selected(q):null;
      const scope=q!==stem&&q&&number===null?q:text;
      for(const address of area.old){
        const exact=address.title===text||address.title===scope;
        const rank=exact?(group?.tags.size?1:0):address.title.includes(scope)?2:null;
        if(rank===null||!best.accepts(rank,0))continue;
        const {place,n,slot}=address;
        if(point&&!best.accepts(rank,area.distance(n,point)))continue;
        best.add(place,lots(place,n)[slot],rank);
      }
      if(group?.tags.size===0&&q===stem&&!/[\p{Script=Han}/]/u.test(q))continue;
      for(const place of area.places){
        const label=place.folded;
        let rank=1,filter=group;
        if(label===stem||place.key===stem||!q)filter=null;
        else if(label.includes(stem)||label.includes(q)){rank=2;filter=null}
        else if(stem.startsWith(label))filter=selected(stem.slice(label.length));
        else if(q!==stem&&q.startsWith(label))filter=selected(q.slice(label.length));
        if(filter&&!(place.low&filter.low)&&!(place.high&filter.high))continue;
        if(number!==null&&number>place.highWater)continue;
        const distance=point?boundsDistance(point,place.left,place.top,place.right,place.bottom):0;
        if(number!==null)rank=0;
        if(best.accepts(rank,distance))candidates.push({place,rank,distance,filter});
      }
    }
    if(point)candidates.sort((a,b)=>a.rank-b.rank||a.distance-b.distance);
    for(const {place,rank,distance,filter} of candidates){
      if(!best.accepts(rank,distance))continue;
      const area=place.district;
      const from=number===null?place.lo:serialBlock(place,number);
      const end=number===null?place.hi:from+1;
      for(let n=from;n<end;n++){
        if(!best.accepts(rank,0))break;
        if(point&&!best.accepts(rank,area.distance(n,point)))continue;
        if(filter&&!area.matches(n,filter))continue;
        for(const lot of lots(place,n)){
          if(number!==null&&lot.id!==place.prefix+number.toString(36))continue;
          const s=lot.spec;
          if(filter&&!filter.tags.has(styles.get([s.type,s.use,s.label].join('/'))))continue;
          best.add(place,lot,rank);
        }
      }
    }
    return best.results();
  }
  const result=Object.freeze({pin,info:()=>info,search});
  if(!selected)packed.set(result,{old,prefixes,styles,byDistrict,digests,
    parent:(manifest.stationReview??manifest.amendment)?.parent,directoryDigest:manifest.directory?.digest});
  return result;
}
