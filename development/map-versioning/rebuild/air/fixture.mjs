// Isolated candidate and synthetic identity only. Never read a login,
// service binding, player file, writable store or running world clock.
import {readFileSync} from 'node:fs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';

const file=name=>new URL(name,import.meta.url);
export const revision=JSON.parse(readFileSync(file('../review/stations/evidence/pin.json')));
export function testMap(){
  return openMapSnapshot({pin:revision,acceptCandidate:true,limit:3,cacheBlocks:16,
    read:path=>readFileSync(file('../rail-map/'+path))});
}

export const clone=value=>JSON.parse(JSON.stringify(value));
export function fakeClock(nowMs,pause=false){
  return {worldMs:1+Math.floor(nowMs*1.5),motionMs:nowMs,paused:pause,rate:pause?0:1.5,
    revision:1,protocol:'world63-dual-phase-v1'};
}
export function practiceContext(view,site){
  const nowMs=10000;
  return {view,pin:view.pin,subject:{epochId:'training-epoch',cid:'trainee',epochAt:1,generation:1},
    scope:'d'.repeat(64),record:null,tick:10,journeyBusy:false,
    rights:{branch:null,assigned:false,vehicle:false,work:null},clock:fakeClock(nowMs),nowMs,
    ground:{pin:view.pin,seq:0,motionMs:nowMs,point:site.point,scene:'street',district:site.district}};
}
