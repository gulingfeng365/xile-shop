import test from 'node:test';
import assert from 'node:assert/strict';
import {mountTransitTicket} from '../site/city2d-transit-ticket.js';

const wait={ok:true,state:'waiting',seq:8,route:'apricot-city-v2/7/5',from:'甲',to:'乙'};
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
 return {ticket,log,issued,win,box,button,hide}
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('visibility resume needs fresh waiting status and a new quote',async t=>{
 const {button,box,hide,ticket,log}=setup(t,quote,{...quote,amount:3});
 button.click();await flush();assert.match(button.textContent,/2 联邦币/);
 hide(true);ticket.update(wait);button.click();hide(false);button.click();
 assert.equal(box.style.display,'none');assert.equal(log.length,1);
 ticket.update(wait);button.click();await flush();
 assert.deepEqual(log.map(x=>x.op),['quote','quote']);assert.match(button.textContent,/3 联邦币/)
});
test('late quote cannot enable purchase after restoration from page cache',async t=>{
 const late=Promise.withResolvers();
 const {button,win,ticket,box,log}=setup(t,late.promise);
 button.click();win.dispatchEvent(new Event('pagehide'));ticket.update(wait);
 win.dispatchEvent(new Event('pageshow'));assert.equal(box.style.display,'none');
 ticket.update(wait);late.resolve(quote);await flush();
 assert.equal(button.textContent,'查询票价');assert.equal(log.length,1)
});
test('hide during confirmation never replays purchase or delivers old receipt',async t=>{
 const late=Promise.withResolvers();
 const {button,hide,ticket,log,issued}=setup(t,quote,late.promise);
 button.click();await flush();button.click();button.click();
 hide(true);hide(false);ticket.update({state:'riding',ok:true});
 late.resolve(receipt);await flush();button.click();
 assert.deepEqual(log.map(x=>x.op),['quote','confirm']);assert.deepEqual(issued,[])
});
test('visible purchase still delivers once and destruction is final',async t=>{
 const {button,box,ticket,hide,log,issued}=setup(t,quote,receipt);
 button.click();await flush();button.click();await flush();button.click();
 assert.deepEqual(issued,[receipt]);ticket.destroy();hide(true);hide(false);ticket.update(wait);
 button.click();assert.equal(log.length,2);assert.ok(box.removed)
});
