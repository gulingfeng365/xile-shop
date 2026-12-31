// Build a conservative spatiotemporal index from strictly verified
// operator trajectories. No stop-radius shortcut, route simplification,
// inferred timetable or crop of the body while turning.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {encode,sha,load} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {ruralManifest,ruralFormat,validRuralGroup} from './reader.mjs';
import {ruralSliceMs,ruralWindowManifest,ruralWindowFormat,ruralWindowRoot,windowStats} from './window.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const empty=()=>[Infinity,Infinity,-Infinity,-Infinity];
function cover(bounds,x,y){
  bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);
  bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);
}
function expanded([x,y,u,v],r){
  const left=Math.floor(x-r),top=Math.floor(y-r);
  return [left,top,Math.ceil(u+r)-left,Math.ceil(v+r)-top];
}

export function motionBounds(rows,travel,radius){
  assert(Number.isSafeInteger(travel)&&travel>0&&rows[0][0]===0&&rows.at(-1)[0]===travel);
  let [,x,y]=rows[0],i=0;
  const boxes=[expanded([x,y,x,y],radius)];
  for(let t=0;t<travel;t+=ruralSliceMs){
    const end=Math.min(travel,t+ruralSliceMs),bounds=[x,y,x,y];
    while(rows[i+1][0]<end){
      i++;cover(bounds,rows[i][1],rows[i][2]);
    }
    const a=rows[i],b=rows[i+1],s=(end-a[0])/(b[0]-a[0]);
    assert(s>=0&&s<=1);
    x=a[1]+s*(b[1]-a[1]);y=a[2]+s*(b[2]-a[2]);
    cover(bounds,x,y);
    boxes.push(expanded(bounds,radius));
  }
  return boxes;
}
export function motionGroup(g){
  assert(validRuralGroup(g)&&/^d[0-9a-f]{16}$/.test(g.dispatchTag));
  const model=ruralModel(g.fleet);
  const radius=Math.hypot(model.halfLength,model.halfWidth)+1;
  const bounds=empty();
  const legs=g.calls.map(c=>{
    const boxes=motionBounds(c.rows,c.travel,radius);
    for(const [x,y,w,h] of boxes){cover(bounds,x,y);cover(bounds,x+w,y+h)}
    return {service:c.service,siteId:g.stations[c.from].siteId,offset:c.offset,travel:c.travel,boxes};
  });
  return {key:g.key,tag:g.dispatchTag,period:g.period,vehicles:g.vehicles,bounds:expanded(bounds,0),legs};
}

// Reconstruct the exact signed group once. Its vehicle stamp binds fleet,
// trajectory, all public services and offsets, including the first slot.
export function signedGroup(root,ref){
  assert(/^f[0-9a-f]{16}$/.test(ref.group)&&ref.key==='links/rural-map/g-'+ref.group.slice(1)+'.json');
  assert(ref.raw>0&&ref.raw<=4_000_000&&ref.bytes<=1_000_000);
  const blob=load(join(root,ref.key),ref);assert.equal(blob.codec,'gzip');
  const raw=gunzipSync(Buffer.from(blob.data,'base64'),{maxOutputLength:ref.raw});
  assert.equal(raw.length,ref.raw);
  const {dispatchTag,...g}=JSON.parse(raw);
  assert.equal(dispatchTag,ref.tag);assert.equal(g.key,ref.group);assert.equal(g.city,ref.city);
  assert.equal(dispatchTag,'d'+sha(JSON.stringify(g)).slice(0,16));
  return {...g,dispatchTag};
}
export function compileWindows({root,digest,out,check=false,progress=()=>{}}){
  const scan=checked(join(root,'survey.json'),digest),table=scan.ruralTablePin;
  assert.deepEqual(table.pin,approved);assert.equal(table.key,ruralManifest);
  const source=load(join(root,table.key),table);
  assert.equal(source.format,ruralFormat);assert.deepEqual(source.pin,approved);
  assert.deepEqual(source.stats,scan.stats);assert.equal(source.routes.length,scan.stats.groups);
  const index=new Map(),keys=new Set(),plates=new Set(),services=new Set();
  let calls=0,boxes=0;
  for(const ref of source.routes){
    const g=signedGroup(root,ref);
    assert(!keys.has(g.key));keys.add(g.key);
    for(const id of g.vehicles){assert(!plates.has(id));plates.add(id)}
    for(const c of g.calls){assert(!services.has(c.service));services.add(c.service)}
    if(!index.has(g.district))index.set(g.district,[]);
    const row=motionGroup(g);
    calls+=row.legs.length;
    for(const l of row.legs)boxes+=l.boxes.length;
    index.get(g.district).push(row);
    if(keys.size%500===0)progress({groups:keys.size,calls,boxes});
  }
  const stats={groups:keys.size,vehicles:plates.size,calls,boxes,districts:index.size};
  for(const k of ['groups','vehicles','calls'])assert.equal(stats[k],scan.stats[k]);
  assert(index.size<=296&&index.size>0);
  const assets=new Map();
  function add(key,data){
    assert(!assets.has(key));
    const bytes=encode(data);
    assert(bytes.length<=1_000_000,'oversize '+key);
    assets.set(key,bytes);
    return {key,digest:sha(bytes),bytes:bytes.length};
  }
  const districts=[];
  for(const id of [...index.keys()].sort(cmp)){
    const groups=index.get(id).sort((a,b)=>cmp(a.key,b.key));
    const ref=add(ruralWindowRoot+'d-'+String(districts.length).padStart(4,'0')+'.json',
      {format:ruralWindowFormat,district:id,groups});
    districts.push({id,...ref,stats:windowStats(groups)});
  }
  const body={format:ruralWindowFormat,pin:approved,tableDigest:table.digest,sliceMs:ruralSliceMs,stats,districts};
  const anchor={...add(ruralWindowManifest,body),pin:approved,tableDigest:table.digest};
  const pinFile='links-rural-window-pin.json',receipt=add(pinFile,anchor);
  if(!check){
    mkdirSync(out,{mode:0o700});mkdirSync(join(out,'links'),{mode:0o700});
    mkdirSync(join(out,ruralWindowRoot),{mode:0o700});
  }
  let bytes=0,largest=0;
  for(const [key,b] of assets){
    const path=join(out,key);
    if(check)assert(readFileSync(path).equals(b),'different asset '+key);
    else writeFileSync(path,b,{flag:'wx',mode:0o600});
    if(key!==pinFile){bytes+=b.length;largest=Math.max(largest,b.length)}
  }
  const items=readdirSync(out,{recursive:true,withFileTypes:true});
  assert(items.every(q=>q.isFile()||q.isDirectory()));
  assert.equal(items.filter(q=>q.isFile()).length,assets.size);
  return {ruralWindowPin:anchor,receipt,files:assets.size-1,bytes,largest,stats};
}
if(import.meta.main){
  const [root,digest,out,mode]=process.argv.slice(2);
  assert(out&&(!mode||mode==='--check'),'TABLE SURVEY_SHA OUT [--check]');
  const result=compileWindows({root,digest,out,check:!!mode,
    progress:q=>console.error(new Date().toISOString(),JSON.stringify(q))});
  console.log(JSON.stringify(result));
}
