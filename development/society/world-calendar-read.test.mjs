import test from 'node:test';
import assert from 'node:assert/strict';
import {readWorldCalendar,renderWorldCalendar} from '../../site/city2d-world-calendar.js';
import {processWorld,readClock,sample} from './worker.mjs';
import {sandbox,guest} from './preview.mjs';

const calendar={revision:'xile-era-1995-v1',displayInstantMs:788889600000,localIso:'1995-01-01T00:00:00.000+08:00'};
const liveSample={worldMs:5000,paused:true,rate:0,revision:7,calendar};

test('one paused authority sample yields optional display metadata and keeps write guard',async()=>{
 const env=sandbox();
 const person=await guest(env.db);
 let reads=0;
 env.WORLD_CLOCK.fetch=()=>{reads++;return Response.json(liveSample)};
 assert.deepEqual(await readClock(env),liveSample);
 const data=await processWorld(env,person.id);
 assert.equal(reads,2);
 assert.deepEqual(data.calendar,calendar);
 assert.equal(data.paused,true);
 assert.equal(data.now,liveSample.worldMs);
 await assert.rejects(processWorld(env,person.id,{type:'pulse',request:'fixture-request'}),/世界时钟已暂停/);
});

test('inconsistent or absent calendar is omitted without altering old feed fields',async()=>{
 for(const bad of [undefined,null,{...calendar,localIso:'1995-02-30T00:00:00.000+08:00'},
    {...calendar,displayInstantMs:calendar.displayInstantMs+1},{...calendar,revision:'bad id'},
    {...calendar,localIso:'1994-12-31T16:00:00.000Z'}]){
  const env={WORLD_CLOCK:{fetch:()=>Response.json({...liveSample,calendar:bad})}};
  assert.equal(readWorldCalendar(bad),null);
  assert.deepEqual(await sample(env),{now:5000,paused:true});
 }
});

test('a validated date renders a single native time badge; rejected metadata renders nothing',()=>{
 const children=[];
 const node={ownerDocument:{createElement(tag){return {tag}}},append(value){children.push(value)}};
 renderWorldCalendar(node,{...calendar,revision:''});
 assert.equal(children.length,0);
 renderWorldCalendar(node,calendar);
 assert.deepEqual(children,[{tag:'time',dateTime:calendar.localIso,title:calendar.localIso,textContent:'　游戏日期 1995-01-01'}]);
});
