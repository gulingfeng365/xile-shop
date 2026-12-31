// Compile a visibility index over an already approved city bus bundle.
// This is neither a new dispatcher nor a second copy of the trajectories.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {metre} from '../../../../site/city2d-grid.js';
import {busDwellMs,busFleet,clockTag,validBusClock} from '../../../../site/city2d-rebuild-link-bus.js';
import {busBinMs,busWindowFormat,busWindowRoot,withinBusWindow} from './bus-window.mjs';
import {verifiedBusBundle} from './bus-increment.mjs';
import {tableCounts} from './bus-subset.mjs';
import {readService} from './bus-tram-build.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=q=>Buffer.from(JSON.stringify(q));
const empty=()=>[Infinity,Infinity,-Infinity,-Infinity];
const merge=(a,b)=>{
  for(let i=0;i<2;i++){
    a[i]=Math.min(a[i],b[i]);a[i+2]=Math.max(a[i+2],b[i+2]);
  }
};

export function urbanBinGroup(g){
  assert.ok(validBusClock(g)&&!g.vehicles&&g.vehicleId&&Number.isSafeInteger(g.city)&&g.city>=0&&g.city<63);
  const fleet=busFleet(g.fleet),body=Math.hypot(fleet.length,fleet.width)/2;
  const {siteId,street:[x,y]}=g.stations[0];
  const n=Math.ceil(g.period/busBinMs);
  assert.ok(n>=2&&n<=2000);
  const ticks=Array.from({length:n},empty),bounds=empty();
  let last=0;
  function add(t,end,a,b){
    assert.ok(end>t&&Math.abs(t-last)<.00001&&t>=0);
    const lo=Math.min(n-1,Math.floor(t/busBinMs)),hi=Math.min(n-1,Math.floor(end/busBinMs));
    for(let i=lo;i<=hi;i++){
      for(const s of [Math.max(t,i*busBinMs),Math.min(end,(i+1)*busBinMs)]){
        const f=(s-t)/(end-t),u=a[1]+(b[1]-a[1])*f,v=a[2]+(b[2]-a[2])*f;
        // A circle about the axle bounds both the body and a turning corner.
        // All integer rounding is outward; bin lookup never cuts a route.
        const box=[u-body,v-body,u+body,v+body];
        merge(bounds,box);
        merge(ticks[i],box);
      }
    }
    last=end;
  }
  for(const c of g.calls){
    const departure=c.offset+busDwellMs;
    add(c.offset,departure,c.rows[0],c.rows[0]);
    for(let i=1;i<c.rows.length;i++){
      const a=c.rows[i-1],b=c.rows[i];
      add(departure+a[0],departure+b[0],a,b);
    }
  }
  assert.ok(Math.abs(g.period-last)<.00001);
  const round=(v,i)=>(i<2?Math.floor:Math.ceil)(v);
  const bins=ticks.flatMap(t=>t.map((q,i)=>round((q-(i%2?y:x))/metre,i)));
  assert.ok(bins.every(Number.isSafeInteger));
  const group={key:g.key,siteId,vehicleId:g.vehicleId,tag:clockTag(g),period:g.period,x,y,bins};
  // Independent no-omission check against every published temporal knot.
  for(const c of g.calls){
    for(const r of c.rows){
      const t=c.offset+busDwellMs+r[0];
      assert.ok(withinBusWindow(group,[r[1],r[2]],0,t,0),'missing vehicle knot');
    }
  }
  return {group,bounds:bounds.map(round)};
}

export function buildBusWindows({read,anchor,write,proof,digest}){
  const {m}=verifiedBusBundle(read,anchor);
  assert.equal(sha(proof),digest);
  const approval=JSON.parse(proof);
  assert.deepEqual(approval.pin,m.pin);assert.equal(approval.digest,anchor.digest);
  assert.ok(['protected-subset','tram-priority'].includes(approval.scope));
  assert.deepEqual(approval.errors,[]);assert.deepEqual(approval.counts,tableCounts(m));
  const put=(name,q)=>{
    const key=busWindowRoot+name,data=raw(q);
    assert.ok(data.length>0&&data.length<=1_000_000);
    write(key,data);return {key,bytes:data.length,digest:sha(data)};
  };
  const index=new Map(),tableDigest=anchor.digest;
  let bins=0;
  for(const r of m.routes){
    const {g}=readService(read,r),{group,bounds}=urbanBinGroup(g);
    const page=index.get(g.city)??{groups:[],bounds:empty()};
    merge(page.bounds,bounds);page.groups.push(group);
    bins+=group.bins.length/4;
    index.set(g.city,page);
  }
  const cities=[];
  for(const [city,{groups,bounds}] of [...index].sort((a,b)=>a[0]-b[0])){
    const ref=put('c-'+String(city).padStart(2,'0')+'.json',{tableDigest,city,groups});
    cities.push({...ref,city,bounds,groups:groups.length});
  }
  const stats={cities:cities.length,groups:m.routes.length,bins};
  const manifest=put('manifest.json',{pin:m.pin,format:busWindowFormat,tableDigest,binMs:busBinMs,cities,stats});
  return {busWindowPin:{pin:m.pin,...manifest,tableDigest},busTablePin:anchor,stats,approvalDigest:digest};
}
if(import.meta.main){
  const [root,pin,proof,digest,out,...extra]=process.argv.slice(2);
  assert.ok(root&&pin&&proof&&digest&&out&&!extra.length,'bus-window-build.mjs ROOT PIN AUDIT SHA OUTPUT');
  const anchor=JSON.parse(readFileSync(pin));
  assert.deepEqual(anchor.pin,JSON.parse(readFileSync(new URL('../rail-map/pin.json',import.meta.url))));
  mkdirSync(join(out,busWindowRoot),{recursive:true});
  const receipt=buildBusWindows({read:key=>readFileSync(join(root,key)),anchor,
    proof:readFileSync(proof),digest,write:(k,b)=>writeFileSync(join(out,k),b,{flag:'wx'})});
  const bytes=raw(receipt);
  writeFileSync(join(out,'windows.json'),bytes,{flag:'wx'});
  console.log(JSON.stringify({...receipt,sha256:sha(bytes)}));
}
