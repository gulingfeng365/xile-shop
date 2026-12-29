import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {busFormat,busManifest,busRoot,busSiteId} from './bus-reader.mjs';
import {protectBusRows} from './bus-protect.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=d=>Buffer.from(JSON.stringify(d));
const pin={revision:'survey-test'};
function sample(){
  const data=new Map(),out=new Map(),source='survey',routes=[],stops=[];
  function put(key,body){
    const b=raw(body);data.set(key,b);
    return {key,digest:sha(b),bytes:b.length};
  }
  for(const [i,group] of ['silver-bus:01','urban:01'].entries()){
    const id='000'+i,n=2+i;
    const stations=Array.from({length:n},(_,i)=>{
      const name='路口'+i;
      return [busSiteId(group,name),name,100+i*40,120+i*30];
    });
    const blob=put(busRoot+'r-'+id+'.json',[{group}]);
    put('survey/'+id+'.json',{id,key:group,source,city:0,legs:n-1,status:'verified',digest:blob.digest,stations});
    routes.push({...blob,group,city:0,calls:(n-1)*2,stops:n});
    for(const s of stations)stops.push([...s,group,'测试线','v-city',90000]);
  }
  const cities=[{...put(busRoot+'c-00.json',{city:0,stops}),city:0,stops:5}];
  const anchor={pin,...put(busManifest,{pin,format:busFormat,source,routes,cities,
    stats:{groups:2,stops:5,calls:6,services:3,journeys:8,unavailable:{}}})};
  const checks=[{group:'urban:01',service:'urban:01-B',tramCity:0,clearanceM:0}];
  const audit={groups:2,checked:2,busPairs:1,tramPairs:126,minBusM:10,tramLaneGapM:2,tramSetGapM:35,
    digest:anchor.digest,pin,checks,errors:checks};
  const run=alter=>{
    const proof=raw({...audit,...alter});
    return protectBusRows({read:key=>data.get(key),write:(key,b)=>out.set(key,b),anchor,
      checks:[{bytes:proof,digest:sha(proof)}]});
  };
  return {data,out,run};
}

test('one contact blocks every call of the same vehicle and retains other routes and fare keys exactly',()=>{
  const {run,out,data}=sample(),q=run();
  assert.equal(q.stats.groups,1);assert.equal(q.stats.services,1);
  assert.equal(q.stats.stops,2);assert.equal(q.stats.journeys,2);
  assert.equal(q.stats.unavailable.clearance,1);
  assert.equal(q.suspended[0].group,'urban:01');
  assert.equal(out.has(busRoot+'r-0001.json'),false);
  assert.deepEqual(out.get(busRoot+'r-0000.json'),data.get(busRoot+'r-0000.json'));
  assert.equal(JSON.parse(out.get('survey/0001.json')).status,'clearance');
  const index=JSON.parse(out.get(busRoot+'c-00.json'));
  assert.deepEqual(index.stops,JSON.parse(data.get(busRoot+'c-00.json')).stops.slice(0,2));
  assert.equal(sha(out.get(busManifest)),q.anchor.digest);
});
test('a partial review, forged release, missing contact or altered vehicle cannot admit a subset',()=>{
  for(const change of [{tramPairs:125},{checked:1},{digest:'missing'},{errors:[]}])
    assert.throws(()=>sample().run(change));
  const {run,data}=sample();
  data.set(busRoot+'r-0000.json',raw({untrusted:true}));
  assert.throws(()=>run());
});
