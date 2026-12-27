// CITY_NATIONAL=1 node --test tools/city2d-team3-lights.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {national} from '../site/city2d-grid.js';
import {openRoadView,streetReplay} from '../site/city2d-road-view.js';
import {createRoadClearance,drawTraffic,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {streetLightPoints} from '../site/city2d-streets.js';
import {beamFootprint} from '../site/city2d-vehicle-lights.js';
import {fleet} from '../site/city2d-fleet.js';

// Record actual calls at the 2D canvas boundary, including the vehicle's
// translate and heading before its beam and the two street-light anchors.
function recorder(){
 const stack=[],beams=[],lamps=[],pools=[],colors=[],signals=[];
 const pen={x:0,y:0,angle:0,orbit:0,
  save(){stack.push([this.x,this.y,this.angle,this.fillStyle,this.globalCompositeOperation])},
  restore(){[this.x,this.y,this.angle,this.fillStyle,this.globalCompositeOperation]=stack.pop()},
  translate(x,y){this.x+=x;this.y+=y},rotate(a){this.angle+=a},
  measureText:()=>({width:30}),
  createLinearGradient(a,b,u,v){
   if(u-a===152&&b===0&&v===0)beams.push([this.x,this.y,this.angle,a,u,this.globalCompositeOperation]);
   return {addColorStop(){}}
  },
  createRadialGradient(x,y,r,u,v,reach){
   if(r===4&&x===u&&y===v)pools.push([this.x+x,this.y+y,reach]);
   return {addColorStop(){}}
  },
  fill(){colors.push(this.fillStyle)},
  fillRect(x,y,w,h){
   if(w===14&&h===3)lamps.push([this.x+x+7,this.y+y+1.5,this.fillStyle])
  },
  arc(x,y,r){if(r===3.35)signals.push([this.x+x,this.y+y,this.fillStyle])},
  ellipse(x,y,w,h){if(w===3.2&&h===3.2)signals.push([this.x+x,this.y+y,this.fillStyle])}
 };
 const ctx=new Proxy(pen,{get:(o,k)=>k in o?o[k]:()=>{}});
 return {ctx,beams,lamps,pools,signals,colors,reset(){for(const a of [beams,lamps,pools,signals,colors])a.length=0}}
}

test('a near approach starts one courtesy message on the first actual braking hold',()=>{
 const clear=createRoadClearance(),text=[],{ctx:c}=recorder();
 c.fillText=message=>text.push(message);
 const row=x=>({x,y:125,angle:0,shape:'sedan',color:'#317865',route:'eastbound'});
 const foot={x:200,y:125,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface',roadPlace:'zebra'};
 drawTraffic(c,clear([{...row(145),brake:true}],[foot],0),0);
 assert.ok(!text.includes('您先过'));
 drawTraffic(c,clear([row(180)],[foot],50),50);
 // The finite approach still has room at 50 ms. The bumper reaches
 // the pedestrian on the next frame, and the courtesy window starts there.
 assert.ok(!text.includes('您先过'));
 const held=clear([row(180)],[foot],100);
 assert.ok(held[0].brake&&held[0].x<150);
 drawTraffic(c,held,100);
 assert.equal(text.filter(s=>s==='您先过').length,1);
 drawTraffic(c,clear([row(195)],[foot],2300),2300);
 drawTraffic(c,clear([row(205)],[],2350),2350);
 assert.equal(text.filter(s=>s==='您先过').length,1);
});

function fixture(t){
 const nodes=[],jobs=new Map(),listeners=new Set(),canvases=[];
 let serial=0;
 const media={matches:false,addEventListener:(k,f)=>listeners.add(f),removeEventListener:(k,f)=>listeners.delete(f)};
 const doc={...media,hidden:false,body:{append(){}},createElement(tag){
  const el={tag,value:0,style:{},children:[],setAttribute(k,v){this[k]=v},append(...a){this.children.push(...a)},
   replaceChildren(...a){this.children=a},click(){if(!this.disabled)this.onclick()},
   showModal(){this.open=true},close(){this.open=false;this.onclose()},remove(){}};
  if(tag==='canvas'){
   const record=recorder();canvases.push(record);el.getContext=()=>record.ctx
  }
  nodes.push(el);return el
 }};
 const queue=fn=>{jobs.set(++serial,fn);return serial},cancel=id=>jobs.delete(id);
 for(const [k,v] of Object.entries({document:doc,requestAnimationFrame:queue,cancelAnimationFrame:cancel,
  clearTimeout:cancel,setTimeout:queue,matchMedia:()=>media})){
  const old=Object.getOwnPropertyDescriptor(globalThis,k);
  globalThis[k]=v;t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k])
 }
 const press=name=>{
  const button=nodes.find(el=>el.tag==='button'&&el.textContent===name);
  assert.ok(button&&!button.disabled,name);button.click()
 };
 const step=ms=>{
  assert.equal(jobs.size,1);
  const [[id,fn]]=jobs;jobs.delete(id);fn(ms)
 };
 const select=(kind,value)=>{
  const el=nodes.find(el=>el['aria-label']==='选择演练'+kind);
  el.value=value;el.onchange()
 };
 openRoadView(0);
 const [view,bg]=canvases,progress=nodes.find(n=>n.tag==='progress');
 const state=()=>[progress.value,[...jobs.keys()],...nodes.filter(el=>/^(进入 |最长等候 |人车接触|路边等候|正在过街)/.test(el.textContent)).map(el=>el.textContent)];
 return {press,select,step,state,view,bg,progress,nodes,listeners,jobs,reset(){view.reset();bg.reset()}}
}

test('夜间按原灯座和车型照明，白天恢复同一帧并保留行人、车主和统计进度',{skip:!national},t=>{
 const {press,select,step,state,view,bg,progress,nodes,listeners,jobs,reset}=fixture(t);
 const slot=17,run=streetReplay(0,slot);
 const {tile,tiles,n,cars}=run.next().value;run.return();
 reset();select('片区',slot);press('暂停');
 assert.equal(view.beams.length,0);assert.equal(bg.pools.length,0);
 const paused=state(),signals=view.signals.slice(-12);
 assert.equal(signals.length,12);
 reset();press('夜间');
 assert.deepEqual(state(),paused);assert.deepEqual(view.signals,signals);
 assert.equal(nodes.find(el=>el.textContent==='夜间')['aria-pressed'],'true');
 let local=0,neighbour=0;
 for(const t of tiles)for(const p of t.streetLights??[]){
  const x=t.x+p.x-n.x+420,y=t.y+p.y-n.y+340;
  if(x< -p.reach||x>840+p.reach||y< -p.reach||y>680+p.reach)continue;
  if(t===tile)local++;else neighbour++;
  const {ground,bulb}=streetLightPoints(p,x,y);
  assert.ok(bg.pools.some(([x,y,r])=>x===ground[0]&&y===ground[1]&&r===p.reach));
  assert.ok(bg.pools.some(([x,y,r])=>x===bulb[0]&&y===bulb[1]&&r===33));
  assert.ok(view.lamps.some(([x,y,color])=>x===bulb[0]&&y===bulb[1]&&color==='#ffd984'))
 }
 assert.ok(local&&neighbour);
 assert.equal(view.lamps.length,local+neighbour);assert.equal(bg.pools.length,2*(local+neighbour));
 const visible=cars.filter(v=>Math.abs(v.x-n.x)<420&&Math.abs(v.y-n.y)<340);
 assert.ok(visible.some(v=>v.bus)&&visible.some(v=>!v.bus));
 for(const v of visible){
  const hull=roadVehicleFootprint(v),beam=beamFootprint('low',hull.halfLength,hull.halfWidth);
  assert.ok(view.beams.some(([x,y,a,start,end,blend])=>Math.abs(x-(420+v.x-n.x))<1e-6&&
   Math.abs(y-(340+v.y-n.y))<1e-6&&a===v.angle&&start===beam.start&&end===beam.end&&blend==='screen'),v.route)
 }
 press('查看车主');
 const labels=visible.map(v=>v.bus?'公交车':fleet.find(row=>row[4]===v.shape)[0]);
 for(const name of labels)assert.ok(nodes.some(el=>el.textContent?.startsWith(name+'　')),name);
 reset();press('白天');
 assert.deepEqual(state(),paused);assert.equal(view.beams.length+bg.pools.length,0);
 assert.ok(view.lamps.some(([, ,color])=>color==='#e8d7aa'));
 press('收起车主');select('片区',0);press('加入行人');press('1×');step(100);step(160);
 assert.equal(progress.value,.12);
 const running=state();press('夜间');assert.deepEqual(state(),running);
 step(180);assert.equal(progress.value,.16);
 press('快速统计');step();const quick=state();press('白天');assert.deepEqual(state(),quick);
 step();press('恢复播放');assert.ok(progress.value>quick[0]);press('重新演练');
 assert.equal(progress.value,0);assert.equal(jobs.size,1);
 select('城市',54);reset();select('片区',3);press('夜间');
 assert.equal(view.signals.length,0,'下穿立交不加地面信号灯');
 select('城市',6);reset();select('片区',12);
 assert.equal(view.signals.length,12,'有轨电车大道保留原有四组信号灯');
 const tram=view.signals.slice();reset();press('白天');assert.deepEqual(view.signals,tram);
 press('返回');assert.equal(jobs.size+listeners.size,0)
});

test('车头入画前能看到近光，尾灯随光照切换，制动灯跟随原车状态',{skip:!national},t=>{
 const {press,step,select,reset,view,nodes,progress}=fixture(t);
 press('夜间');step(100);step(220);reset();step(340);
 // The westbound box truck is still over 190 units off the right edge.
 assert.ok(view.beams.some(([x,y,a,,end])=>x>840+190&&x+Math.cos(a)*end<840&&y>0&&y<680));
 for(let i=1;i<=15;i++)step(340+i*120);
 assert.equal(progress.value,2.04);
 press('查看车主');
 assert.ok(nodes.some(el=>el.textContent?.startsWith('山野越野车　')));
 reset();select('城市',2);
 assert.ok(view.colors.includes('#ff987c'));
 reset();press('白天');
 assert.ok(!view.colors.includes('#ff987c'));
 step(3000);step(3120);reset();step(3240);
 assert.equal(progress.value,.24);
 assert.ok(view.colors.includes('#ff432b'));
 reset();press('夜间');
 assert.ok(view.colors.includes('#ff432b'));
 press('返回')
});
