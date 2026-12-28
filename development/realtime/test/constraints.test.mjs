import test from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {world} from '../fixtures/guests.mjs';
import {footRules} from '../fixtures/terrain.mjs';
import {presence} from '../../society/presence.mjs';
import {junctionAt,capture,issue,progressDrivers,settleDrivers} from '../../society/traffic.mjs';
import {coreX,coreY} from '../../../site/city2d-grid.js';
import {instruction} from '../../../site/city2d-junction.js';
import {apartment} from '../../../site/city2d-atlas.js';
import {generate} from '../../../site/city2d-build-model.js';
import {homeInterior} from '../../../site/city2d-home-interior.js';

test('native presence refuses a submerged vehicle and a path over water, leaving the prior dry point intact',async t=>{
 const w=world();t.after(w.close);
 const a=await w.add(),b=await w.add(),x=7844340,y=8347863,now=Date.now();
 const move=(q,v,i,vehicle=true)=>presence(w.env.XILE_DB,q.id,
  {room:'street',x,y:v,vehicle,style:'sedan',angle:Math.PI/2,driving:true},now+i,3600000+i*50,()=>null);
 const location=who=>w.db.prepare('SELECT x,y,vehicle FROM society_presence WHERE actor=?').get(who.id);
 const initial=location(a);
 await assert.rejects(move(a,y,0),/未获服务器涉水位置确认/);assert.deepEqual(location(a),initial);
 await move(a,y-180,1);
 await assert.rejects(move(a,y+180,200),/未获服务器涉水位置确认/);
 assert.equal(location(a).y,y-180);
 await move(b,y,1,false);assert.equal(location(b).vehicle,0);
});
test('actual home interior and current original near function, furniture collision and floor isolation',t=>{
 const previous=globalThis.document;
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document});
 const art=new Proxy({},{get:(o,k)=>o[k]??(()=>({addColorStop(){}}))});
 const unit=apartment(0).id+':1',plan=generate(unit);
 Object.assign(plan.items.find(item=>item.id==='chair'),{x:390,y:225,r:1});
 globalThis.document={createElement:()=>({getContext:()=>art})};
 const view=homeInterior({unit,revision:1,plan},{exit:[420,490],stairs:[630,450],service:[420,250]});
 const [x,y]=view.stops['home-furn-chair'];
 const frame=createContext({x,y,room:view.stops,indoor:()=>true,world63OwnerPlay:false,ruralInterior:null,
  officialHomeBuild:{room:view.stops,view},local:()=>view.stops,pois:()=>view.stops});
 const src=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
 runInContext(src.slice(src.indexOf('const near=()=>'),src.indexOf('function target(){')),frame);
 assert.equal(runInContext('near()',frame),'home-furn-chair');
 frame.room={};assert.equal(runInContext('near()',frame),'service');
 const rules=footRules({permission:p=>p.room===unit,body:()=>({special:true,maxPace:170,fits:(_,x,y)=>view.canWalk(x,y)})});
 const p={x,y,room:unit},cmd={dx:0,dy:-1};
 assert.ok(rules.step(p,cmd,10));assert.equal(rules.step({...p,y:235},cmd,10),null);
 assert.equal(rules.step({...p,room:unit.replace(/:1$/,':2')},cmd,10),null);
});
const node=junctionAt(coreX+160,coreY+200);
test('all approaches obey current signal times and ticket deduplication at the actual R849 junction',t=>{
 const fixed=[];
 for(let dir=0;dir<4;dir++){
  const axis=dir%2,d=dir>1?-1:1;
  const point=(at,v)=>({x:node.x+d*(axis?-36:v),y:node.y+d*(axis?v:36),at,angle:dir*Math.PI/2,style:'sedan',paint:1});
  let red=0,green=0;
  fixed.push(instruction(node,3800000+axis*250000).lights[axis]);
  for(let at=3600000;at<=4200000;at+=12500){
   const event=capture(point(at,-144),point(at+10000,-116));
   assert.equal(event.dir,dir);
   const s={now:at+10000},actor={history:[]};
   const ticket=issue(s,actor,event);
   const lights=[at,event.at,at+10000].map(ms=>instruction(node,ms).lights[axis]);
   if(lights.every(x=>x===0)){
    red++;assert.equal(ticket.fine,60);assert.equal(issue(s,actor,event),undefined);
   }else{green++;assert.equal(ticket,undefined)}
  }
  assert.ok(red>0&&green>0);
 }
 t.diagnostic('original fixed entry times '+JSON.stringify(fixed)+' (0 = red)');
});
test('sparse vs continuous dispatch, same fine and money even with repeat collection',()=>{
 let charged=0,clear=0;
 for(let arrive=3600000;arrive<4200000;arrive+=12500){
  const create=()=>({now:arrive,tick:1,treasury:300,npcs:[{funds:100}],couriers:[{index:0,node,style:'van',paint:1,arrive,rush:true}]});
  const a=create(),b=create();
  progressDrivers(a,arrive);progressDrivers(a,arrive+80000);
  for(const s of [a,b]){
   progressDrivers(s,arrive+2000000);settleDrivers(s);settleDrivers(s);
   assert.equal(s.treasury+s.npcs[0].funds,400);
  }
  assert.deepEqual(a.npcs,b.npcs);
  if(a.treasury===360)charged++;else{assert.equal(a.treasury,300);clear++}
 }
 assert.ok(charged>0&&clear>0);
});
