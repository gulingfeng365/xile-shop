import assert from 'node:assert/strict';
import test from 'node:test';
import {encode,sha} from '../../artifact.mjs';
import {approved} from '../evidence.mjs';
import {ruralManifest,ruralSiteId} from './reader.mjs';
import {motionBounds} from './window-build.mjs';
import {ruralSliceMs,ruralWindowManifest,ruralWindowFormat,ruralWindowRoot,
  ruralWindow,selectWindow,windowStats} from './window.mjs';

const district='YD-JH-01-D01',key='f0123456789abcdef',tag='da123456789abcdef';
const period=80001,phase=3751,vehicles=['vehicle-1','vehicle-2'];
const paths=[
  [[0,0,0],[21000,6300,0],[23000,6900,0]],
  [[0,6900,0],[11000,5400,2600],[19501,3200,3000],[30001,800,1000],[39001,0,0]]
];
function route(){
  const legs=paths.map((rows,i)=>{
    const travel=rows.at(-1)[0],boxes=motionBounds(rows,travel,20);
    return {service:'section-'+i,siteId:ruralSiteId(key,i),offset:phase+i*32000,travel,boxes};
  });
  return {key,tag,period,vehicles:vehicles.slice(),bounds:[-20,-20,6940,3040],legs};
}
function at(ms,vehicleIndex){
  const at=(ms-phase+2*period-vehicleIndex*period/vehicles.length)%period,i=Number(at>=32000);
  const elapsed=at-i*32000-9000,rows=paths[i];
  if(elapsed<=0)return {p:rows[0].slice(1),i};
  const n=rows.findIndex(r=>r[0]>=elapsed),a=rows[n-1],b=rows[n];
  return {p:[1,2].map(j=>a[j]+(b[j]-a[j])*(elapsed-a[0])/(b[0]-a[0])),i};
}
function fixture(){
  const pin={...approved},assets=new Map(),reads=[];
  const view={pin,districtAt:(x,y)=>x<10000?district:'YD-JH-02-D02'};
  const ruralTablePin={key:ruralManifest,digest:'0'.repeat(64),pin};
  const groups=[route()],stats=windowStats(groups);
  const write=(key,data)=>{
    const bytes=encode(data);
    assets.set(key,bytes);
    return {key,bytes:bytes.length,digest:sha(bytes)};
  };
  const format=ruralWindowFormat,tableDigest=ruralTablePin.digest;
  const page=ruralWindowRoot+'d-0000.json';
  const ref=write(page,{format,district,groups});
  const m={format,pin,tableDigest,sliceMs:ruralSliceMs,stats:{...stats,districts:1},districts:[{id:district,...ref,stats}]};
  const ruralWindowPin={...write(ruralWindowManifest,m),pin,tableDigest};
  const options={read:async key=>{reads.push(key);return assets.get(key)},view,pin,ruralTablePin,ruralWindowPin};
  return {options,reads,page,assets,write,m};
}

test('body bounds include exact interpolation cuts, corners and the arrival turn',()=>{
  const [a,b]=route().legs;
  assert.deepEqual(a.boxes,[[-20,-20,40,40],[-20,-20,3040,40],[2980,-20,3040,40],[5980,-20,940,40]]);
  assert.equal(b.boxes[2][1]+b.boxes[2][3],3020);
  assert.equal(b.boxes.at(-1)[0],-20);
  assert.deepEqual(windowStats([route()]),{groups:1,vehicles:2,calls:2,boxes:9});
  const rows=[[0,-10,-10],[10000,0,0],[20000,10,10]];
  assert.deepEqual(motionBounds(rows,20000,1),[[-11,-11,2,2],[-11,-11,12,12],[-1,-1,12,12]]);
});

test('both moving slots and stationary intervals survive startup, half ms, turns and cycle seams',()=>{
  const routes=[route()];
  const offsets=[0,1,8999,9000,9001,18999,19000,29000,31999,32000,41000,52000,60501,71001,80000];
  const times=[0,1,30000,period-1,period,period+1,period*50000+phase+1];
  for(const offset of offsets)for(const d of [-1,0,1])for(const i of [0,1])
    times.push(Math.floor(phase+period*i/2+offset)+d);
  for(const t of times)for(const j of [0,1]){
    const {p,i}=at(t,j);
    for(const lead of [0,1,Math.min(30000,t)]){
      const horizon=Math.min(lead,t);
      for(const delta of [0,19]){
        const found=selectWindow(routes,[p[0]-delta,p[1]],0,t-horizon,horizon);
        assert.equal(new Set(found.map(s=>s.vehicleId)).size,found.length);
        const q=found.find(s=>s.vehicleIndex===j);
        assert(q?.services.includes('section-'+i),'miss '+[t,j,i,horizon,delta]);
        assert.equal(q.vehicleId,vehicles[j]);assert.equal(q.tag,tag);
      }
    }
  }
  const visible=(p,r,ms,h)=>selectWindow(routes,p,r,ms,h).some(q=>q.vehicleIndex===0);
  assert.equal(visible([6900,0],0,phase,0),false);
  assert.equal(visible([6900,0],0,phase,30000),true);
  assert.equal(visible([-20-240*24,0],240,phase,0),true);
  assert.equal(visible([-21-240*24,0],240,phase,0),false);
  assert.deepEqual(selectWindow(routes,[1e8,-1e8],240,0),[]);
});

test('key/pin-bound pages deduplicate reads without leaking mutable records or other districts',async()=>{
  const {options,reads,page}=fixture();
  assert.equal(ruralWindow({...options,ruralWindowPin:null}),null);
  const api=ruralWindow(options),call=()=>api.nearby([0,0],0,phase,district,0);
  const [a,b]=await Promise.all([call(),call()]);
  assert.deepEqual(a,b);
  // At the exact cycle seam the two adjacent calls describe the same vehicle.
  assert.deepEqual(a,[{key,tag,service:'section-1',siteId:ruralSiteId(key,1),vehicleId:vehicles[0],
    vehicleIndex:0,services:['section-1','section-0']}]);
  a[0].services.length=0;a[0].vehicleId='fake';
  assert.deepEqual(await call(),b);
  assert.deepEqual(reads,[ruralWindowManifest,page]);
  await assert.rejects(api.nearby([0,0],0,0,'YD-JH-02-D02'));
  assert.deepEqual(await api.nearby([10000,0],0,0,'YD-JH-02-D02'),[]);
  assert.deepEqual(reads,[ruralWindowManifest,page]);
  options.view.pin={...approved,revision:'stale'};
  await assert.rejects(call());
});

test('faulted reads, hash substitutions and changed map revisions cannot become trusted',async()=>{
  for(const target of ['page','manifest']){
    const {options,page,assets}=fixture(),k=target==='page'?page:ruralWindowManifest;
    const api=ruralWindow(options),call=()=>api.nearby([0,0],0,phase+10,district);
    const copy=Buffer.from(assets.get(k));
    assets.get(k)[1]^=1;
    await assert.rejects(call());assets.set(k,copy);
    assert((await call()).length>0);
    options.ruralWindowPin.digest='f'.repeat(64);
    await assert.rejects(call());
  }
  const fake=fixture(),{options}=fake;
  fake.m.stats.vehicles++;
  Object.assign(options.ruralWindowPin,fake.write(ruralWindowManifest,fake.m));
  await assert.rejects(ruralWindow(options).nearby([0,0],0,0,district));
  assert.throws(()=>ruralWindow({...options,ruralTablePin:{...options.ruralTablePin,digest:'a'.repeat(64)}}));
  const flip=fixture();
  const api=ruralWindow({...flip.options,read:async k=>{
    if(k===flip.page)flip.options.view.pin.revision='changed';
    return flip.assets.get(k);
  }});
  await assert.rejects(api.nearby([0,0],10,0,district));
});

test('rejects oversize or malformed queries and inconsistent clocks or identities',async()=>{
  const f=fixture(),api=ruralWindow(f.options);
  for(const [p,r,t,h] of [[[0],0,0,0],[[0,0],241,0,1],[[0,0],0,-1,0],[[0,0],0,10,30001],
    [[0,0],0,Number.MAX_SAFE_INTEGER,3],[[0,0],Infinity,0,2],[[0,0],0,1.2,1],[[0,0],0,0,-1]])
    await assert.rejects(api.nearby(p,r,t,district,h));
  assert.equal(f.reads.length,0);
  for(const mutate of [q=>q.period=0,q=>q.vehicles[1]=q.vehicles[0],q=>q.legs[0].offset++,
    q=>q.legs[1].boxes.pop(),q=>q.legs[0].boxes[0][1]--,q=>q.legs[0].siteId='invalid']){
    const q=route();mutate(q);assert.throws(()=>windowStats([q]));
  }
});
