import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {transitVehicle,streetBusAccess} from '../site/city2d-vehicles.js';

function paint(mode,heading,orbit,detail={}){
 const fills=[];
 const ctx=new Proxy({orbit,fill(){fills.push(this.fillStyle)}},{
  get(obj,k){return k in obj?obj[k]:()=>{}}
 });
 transitVehicle(ctx,0,0,heading,mode,'#9c642e',100,detail);
 return {decorative: fills.filter(k=>k==='#efbd68').length,physical:fills.filter(k=>k==='#fbcd76').length};
}
test('catalogue coach door is on the chassis right, not chosen by camera or street direction',()=>{
 assert.equal(paint('大巴',0,0).decorative,1,'east chassis / camera on right');
 assert.equal(paint('大巴',0,Math.PI).decorative,0,'east chassis / camera on left');
 assert.equal(paint('大巴',Math.PI,Math.PI).decorative,1,'west chassis / camera on right');
 assert.equal(paint('大巴',Math.PI,0).decorative,0,'west chassis / camera on left');
 assert.equal(paint('大巴',Math.PI*.92,0).decorative,0,'rotatable directory preview');
 assert.equal(paint('公交',0,0).decorative,2,'ordinary bus preview unchanged');
 const curb=(x,y,angle,doorX,doorY)=>({bus:true,stopped:true,atStop:true,x,y,angle,doorX,doorY});
 const e=streetBusAccess(curb(0,0,0,10,30));
 const w=streetBusAccess(curb(0,0,Math.PI,-10,-30));
 assert.equal(e.side,1);
 assert.equal(w.side,1);
 assert.equal(paint('公交',0,0,{streetDoor:e}).physical,1);
 assert.equal(paint('公交',0,Math.PI,{streetDoor:e}).physical,0);
 assert.equal(paint('公交',Math.PI,Math.PI,{streetDoor:w}).physical,1);
 assert.equal(paint('公交',Math.PI,0,{streetDoor:w}).physical,0);
 const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const start=main.indexOf('function matchingBusLine(leg){');
 assert.ok(start>=0);
 const end=main.indexOf('\nconst silverService=',start);
 assert.ok(end>start);
 const matchingBusLine=new Function(main.slice(start,end)+';return matchingBusLine')();
 assert.equal(matchingBusLine({from:'白桦镇',to:'霜河城',line:{mode:'大巴',name:'北境山线'}}),null,'no invented live coach');
});
