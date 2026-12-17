import assert from 'node:assert/strict';
import test from 'node:test';
import {charterAirportOrigin,officialCivilCharter,officialTransitPresentation,stops,lines,transport} from '../site/city2d-transit.js';
import {flightPlan} from '../site/city2d-aviation.js';

const origin=stops.get('喜乐银杏机场'),destination=stops.get('云埠海湾机场');

test('registered airport geometry is necessary, but a mapped XL edge is not a scheduled passenger offer',()=>{
 const plane=lines.find(l=>l.mode==='航空'&&l.path.includes(origin.name)&&l.path.includes(destination.name));
 assert.ok(plane);
 const a={line:plane,from:origin.name,to:destination.name};
 const blocked=officialTransitPresentation([a],()=>true,[]);
 assert.equal(blocked.airUnavailable,true);assert.equal(blocked.first,null);assert.deepEqual(blocked.itinerary,[]);
 assert.deepEqual(blocked.gated,[]);
 assert.equal(charterAirportOrigin({...origin,i:origin.i+1},()=>true,()=>true),null);
 assert.equal(charterAirportOrigin(origin,()=>false,()=>true),null);
 assert.equal(charterAirportOrigin(origin,()=>true,()=>false),null);
 assert.equal(charterAirportOrigin(origin,n=>n===origin.name,(t,m)=>t===origin&&m==='航空'),origin);
});

test('formal charter confirmation requires the authenticated flight and the original bank debit, even on replay',()=>{
 const cmd={type:'flight',origin:0,destination:1,model:0};
 const now=1800000000000,old=flightPlan(0,1,0);
 const flight={...cmd,until:now+old.line.seconds*50000};
 const approved={now,me:{flight},ledger:[{delta:-45,world_ms:now}]};
 assert.equal(officialCivilCharter(approved,cmd).paidCivilCharter,true);
 assert.equal(officialCivilCharter({...approved,ledger:[]},cmd),null);
 assert.equal(officialCivilCharter({...approved,ledger:[{delta:-45,world_ms:now-1}]},cmd),null);
 assert.equal(officialCivilCharter({...approved,ledger:[{delta:-1,world_ms:now}]},cmd),null);
 assert.equal(officialCivilCharter(approved,{...cmd,destination:2}),null);
 assert.equal(officialCivilCharter({...approved,now:now+50,replay:true},cmd).paidCivilCharter,true);
});

function fakeUI(t){
 let doc;
 class El{
  constructor(tag){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.attrs={};this.dataset={};this.classList={
   set:new Set(),add(...v){v.forEach(x=>this.set.add(x))},remove(...v){v.forEach(x=>this.set.delete(x))},
   contains(k){return this.set.has(k)},toggle(k,on){if(on??!this.set.has(k))this.set.add(k);else this.set.delete(k)}
  };}
  append(...v){for(const e of v){e.parentElement=this;this.children.push(e)}}
  replaceChildren(...v){this.children=[];this.append(...v)}
  setAttribute(k,v){this.attrs[k]=v}
  toggleAttribute(k,v){if(v)this.attrs[k]='';else delete this.attrs[k]}
  get value(){return this._value??this.children.find(x=>x.tagName==='option')?.value??''}
  set value(v){this._value=String(v)}
  addEventListener(){} focus(){}
  showModal(){this.open=true} close(){this.open=false}
 }
 doc={body:null,createElement:v=>new El(v),addEventListener(){},getElementById:id=>nodes[id]};
 const body=doc.body=new El('body'),dialog=new El('dialog'),panel=new El('section'),canvas=new El('canvas'),
  heading=new El('h2'),nav=new El('nav'),form=new El('form'),close=new El('button'),world=new El('main'),game=new El('canvas'),dock=new El('aside');
 const nodes={transport:dialog,game,routeCard:dock};
 dialog.querySelector=k=>({section:panel,canvas,h2:heading,nav,form,'form button':close}[k]);
 form.append(close);dialog.append(heading,nav,panel,canvas,form);world.append(game,dock);body.append(dialog,world);
 const orig=Object.fromEntries(['document','window','requestAnimationFrame','cancelAnimationFrame'].map(k=>[k,globalThis[k]]));
 Object.assign(globalThis,{document:doc,window:{addEventListener(){},removeEventListener(){}},requestAnimationFrame:()=>1,cancelAnimationFrame(){}});
 t.after(()=>{for(const [k,v] of Object.entries(orig))if(v===undefined)delete globalThis[k];else globalThis[k]=v});
 const tree=(e)=>[e,...e.children.flatMap(tree)];
 return {dialog,panel,heading,world,tree,canvas};
}
test('actual airport gate click opens the existing manual charter, never a fake XL row or an implicit payment',async t=>{
 const ui=fakeUI(t);let gate=false,platform=false,ready=true,reply=null,dispatches=[],opened=0;
 const open=transport({formalVehicles:true,enforcePlatforms:true,atAirportGate:n=>gate&&n===origin.name,
  atTransitStop:(s,mode)=>platform&&s===origin&&mode==='航空',canDepart:()=>ready,clock:()=>123,
  flight:async c=>{dispatches.push(c);return reply},railRecord:()=>({generation:1}),position:()=>[0,0],
  passenger:()=>{opened++;return ()=>{}},garage:()=>({})});
 const panel=()=>ui.tree(ui.panel);
 const action=()=>panel().find(n=>n.tagName==='button'&&n.textContent==='申请起飞');
 const text=()=>panel().map(n=>n.textContent).filter(Boolean).join(';');
 assert.equal(open(origin,'航空'),true);
 assert.match(text(),/普通民航客运尚未开放/);assert.match(text(),/走到该机场的登机口/);
 assert.equal(action(),undefined);assert.equal(ui.canvas.hidden,true);assert.deepEqual(dispatches,[]);
 ui.dialog.close();gate=true;platform=true;ready=false;
 open(origin,'航空');assert.equal(action(),undefined);assert.equal(ui.canvas.hidden,true);
 ui.dialog.close();ready=true;open(origin,'航空');
 assert.equal(ui.heading.textContent,'机场现场服务');
 assert.match(text(),/民用直升机 · 现场通航调度/);
 assert.doesNotMatch(text(),/\bXL[0-9]+\b|驻军|消防/);
 assert.ok(action());assert.deepEqual(dispatches,[]);
 // Missing payment evidence must not turn the existing chart into a scene.
 const now=1800000000000,q=flightPlan(origin.city,destination.city,0);
 const destinationSelector=panel().find(n=>n.attrs['aria-label']==='通航目的机场');
 destinationSelector.value=destination.city;
 reply={now,me:{flight:{origin:origin.city,destination:destination.city,model:0,until:now+q.line.seconds*50000}},ledger:[]};
 await action().onclick();
 assert.equal(dispatches.length,1);assert.equal(opened,0);
 assert.match(text(),/尚未收到起飞确认/);
 reply.ledger=[{delta:-45,world_ms:now}];
 await action().onclick();
 assert.equal(opened,1);
 assert(ui.tree(ui.world).some(e=>e.textContent==='民用直升机 · 已核对原派发扣款'));
});
