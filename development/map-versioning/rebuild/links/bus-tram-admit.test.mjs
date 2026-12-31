import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {busFormat,busManifest,busRoot} from './bus-reader.mjs';
import {tableCounts} from './bus-subset.mjs';
import {mergeTimetables,reviewedAdditions} from './bus-tram-admit.mjs';
import {retainedTramProof} from './bus-tram-audit.mjs';

const pin={revision:'approved'},source='survey';
const raw=q=>Buffer.from(JSON.stringify(q));
const sha=b=>createHash('sha256').update(b).digest('hex');
const proof=q=>({bytes:raw(q),digest:sha(raw(q))});
function scenario(){
  const bytes=new Map(),next=new Map();
  function put(map,key,body){
    const b=raw(body);map.set(key,b);
    return {key,bytes:b.length,digest:sha(b)};
  }
  function table(target,group,id,n){
    const site=i=>[group+'/'+i,'路口'+i,100+i*20,140+i*10,group,'联络线','v-city',90000];
    const stops=Array.from({length:n},(_,i)=>site(i)),r=put(target,busRoot+'r-'+id+'.json',{group});
    const cities=[{...put(target,busRoot+'c-00.json',{city:0,stops}),city:0,stops:n,bounds:[100,140,160,170]}];
    const route={...r,group,city:0,calls:(n-1)*2,stops:n};
    const stats={groups:1,stops:n,calls:route.calls,services:n-1,journeys:n*(n-1),unavailable:{}};
    if(id==='0000')stats.unavailable.clearance=2;
    else{stats.rescheduled=1;route.timetableTag='r0123456789abcdef'}
    return {pin,format:busFormat,source,stats,cities,routes:[route]};
  }
  const base=table(bytes,'silver-bus:01','0000',2),extra=new Map(),add=table(extra,'urban:02','0002',3);
  const prev={pin,...put(bytes,busManifest,base)};
  for(const m of [bytes,extra])for(const [key,b] of m)if(key.startsWith(busRoot+'r-'))next.set(key,b);
  const {manifest,anchor}=mergeTimetables(base,add,k=>bytes.get(k),k=>extra.get(k),(k,b)=>next.set(k,b));
  const result={id:'0002',key:add.routes[0].group,name:'r-0002.json',digest:add.routes[0].digest,adjustment:{basis:'clock'}};
  const summary={id:result.id,key:result.key,review:'world63-tram-priority-v1',basis:'clock',asset:result.digest,
    city:0,shortTurn:false,separation:{ok:true,cycles:4,clearanceM:.21},
    surrounding:{busM:3,otherTramM:20,body:{marginM:101.4}}};
  const approval=change=>{
    const s={...summary,...change},item=raw({result,summary:s});
    return {...proof({pin,accepted:[{hash:sha(item),...s}],errors:[]}),read:()=>item};
  };
  const prior={read:k=>bytes.get(k),anchor:prev,proof:proof({
    pin,scope:'protected-subset',counts:tableCounts(base),digest:prev.digest,errors:[]
  })};
  return {approval,prior,next,anchor,manifest,bytes,base,add,extra};
}
test('admission requires signed vehicle bytes, usable clearance and a unique positive review',()=>{
  const {approval}=scenario(),p=approval();
  assert.equal(reviewedAdditions(pin,[p]).size,1);
  for(const change of [
    {separation:{ok:false,cycles:1,clearanceM:1}},
    {separation:{ok:true,cycles:0,clearanceM:1}},
    {separation:{ok:true,cycles:3,clearanceM:0}},
    {surrounding:{busM:3,otherTramM:20,body:{marginM:100}}},
    {basis:'other'},{asset:'other'},{id:'..'}
  ])assert.throws(()=>reviewedAdditions(pin,[approval(change)]));
  assert.throws(()=>reviewedAdditions(pin,[p,p]));
  assert.throws(()=>reviewedAdditions(pin,[{...p,read:()=>raw({})}]));
  assert.throws(()=>reviewedAdditions(pin,[{...p,digest:'stale'}]));
  assert.throws(()=>reviewedAdditions({revision:'other'},[p]));
});
test('only newly approved groups leave the blocked count and the old ride proof stays bound',()=>{
  const {approval,prior,next,anchor,manifest}=scenario();
  const run=(a=approval(),p=prior)=>retainedTramProof(k=>next.get(k),anchor,p,[a]);
  const {accepted,old,target}=run();
  assert.deepEqual([...accepted.keys()],['urban:02']);
  assert.equal(old.counts.replayed,2);assert.equal(target.replayed,8);assert.equal(target.rescheduled,1);
  assert.equal(manifest.stats.unavailable.clearance,1);
  assert.equal(manifest.cities.length,1);assert.equal(manifest.cities[0].stops,5);
  assert.throws(()=>run(approval({asset:'other'})));
  assert.throws(()=>run(approval({shortTurn:true})));
  assert.throws(()=>run(approval(),{...prior,proof:proof({...old,errors:['failure']})}));
  next.set(busRoot+'r-0000.json',raw({changed:true}));
  assert.throws(()=>run());
});
test('another map, an existing line, or a repeated stop cannot replace a working asset',()=>{
  const {base,bytes,add,extra}=scenario();
  const run=q=>mergeTimetables(base,q,k=>bytes.get(k),k=>extra.get(k),()=>{});
  assert.throws(()=>run({...add,pin:{revision:'missing'}}));
  assert.throws(()=>run({...add,source:'new'}));
  assert.throws(()=>run({...add,routes:[{...add.routes[0],group:base.routes[0].group}]}));
  const q=structuredClone(add),c=q.cities[0],row=JSON.parse(extra.get(c.key));
  row.stops[0][0]=JSON.parse(bytes.get(c.key)).stops[0][0];
  const b=raw(row);c.digest=sha(b);c.bytes=b.length;extra.set(c.key,b);
  assert.throws(()=>run(q));
});
