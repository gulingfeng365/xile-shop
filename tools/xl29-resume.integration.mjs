import test from 'node:test';
import assert from 'node:assert/strict';
import {mountTransitTicket} from '../site/city2d-transit-ticket.js';

const wait={x:1,y:2,ok:true,state:'waiting',seq:8,route:'apricot-city-v2/7/5',from:'甲',to:'乙'};
const quote={...wait,state:'quoted',sequence:8,currency:'federal-coins',amount:2,offer:'first'};
const receipt={...quote,state:'issued',leaseId:'seat'};
function setup(t,...responses){
 const previous=Object.getOwnPropertyDescriptor(globalThis,'location');
 Object.defineProperty(globalThis,'location',{value:new URL('https://example.test/'),configurable:true});
 t.after(()=>previous?Object.defineProperty(globalThis,'location',previous):delete globalThis.location);
 class Element extends EventTarget{
  style={};setAttribute(){} append(...items){this.items=items}
  remove(){this.removed=true}
  click(){this.dispatchEvent(new Event('click'))}
 }
 const win=new EventTarget();
 const doc=Object.assign(new EventTarget(),{defaultView:win,createElement:()=>new Element()});
 const root={ownerDocument:doc,replaceChildren(box){this.box=box}};
 const log=[],issued=[];
 const ticket=mountTransitTicket(root,{endpoint:'/ticket',onIssued:r=>issued.push(r),
  request:async(_,options)=>{
   log.push(JSON.parse(options.body));
   return Response.json(await responses.shift())
  }});
 t.after(()=>ticket.destroy());
 ticket.update(wait);
 const box=root.box,[,button]=box.items;
 const hide=hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'))};
 return {doc,ticket,log,issued,win,box,button,hide}
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
import {confirmedBusPanel} from '../site/city2d-confirmed-bus.js';
for(const boarded of [true,false])test('bus + ticket after lost confirm: boarded='+boarded,async t=>{
 const late=Promise.withResolvers();
 const {doc,button,hide,ticket,log,issued,box,win}=setup(t,quote,late.promise);
 const container={ownerDocument:doc,replaceChildren(){}};
 const reads=[];
 const bus=confirmedBusPanel({container,scope:()=> 'a',endpoint:'/bus',onPosition:ticket.update,
 request:async(_,o)=>{
  reads.push(o.method);
  return Response.json(boarded&&reads.length===2?{...wait,state:'riding',leaseId:'seat',vehicleId:'A',cycle:2}:wait)
 }});
 t.after(()=>bus.close());
 await bus.read();button.click();await flush();button.click();
 hide(true);win.dispatchEvent(new Event('pagehide'));win.dispatchEvent(new Event('pageshow'));hide(false);
 await flush();late.resolve(receipt);await flush();
 assert.deepEqual(reads,['GET','GET']);assert.deepEqual(log.map(x=>x.op),['quote','confirm']);
 assert.deepEqual(issued,[]);assert.equal(box.style.display,boarded?'none':'grid');
 if(!boarded)assert.equal(button.textContent,'查询票价')
});
