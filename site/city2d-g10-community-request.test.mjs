import test from 'node:test';
import assert from 'node:assert/strict';
import {mountCommunityRequest} from './city2d-g10-community-request.js';
import {communityRequestAuthority,communityRequestView,createCommunityRequestAction}
 from '../development/society/world63-g10-community-request.mjs';

// DOM contract scaffold, not a browser or an official-site test. The tested
// source uses createElement/textContent and real asynchronous server adapter calls.
class Element{
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.attributes={};this.events={};this.textContent=''}
 append(...items){this.children.push(...items)}
 replaceChildren(...items){this.children=items}
 setAttribute(k,v){this.attributes[k]=v}
 addEventListener(k,listener){this.events[k]=listener}
 click(){return this.disabled?undefined:this.events.click?.()}
 text(){return this.textContent+this.children.map(c=>c.text()).join('|')}
 scan(f){return f(this)?this:this.children.map(c=>c.scan(f)).find(Boolean)}
}
const surface=()=>{const doc={createElement:tag=>new Element(tag,doc)};return new Element('section',doc)};
const button=(root,label)=>root.scan(x=>x.tag==='button'&&x.textContent===label);
const click=(root,label)=>{const b=button(root,label);assert.ok(b,label);return b.click()};
const later=()=>{let release;return {promise:new Promise(it=>{release=it}),release}};
const keyed=(a,nearby=true)=>({session:'session-private-'+a,role:'role-private-'+a,target:'target-private-'+a,peerLabel:a==='a'?'周阿姨':'罗同学',nearby});
const world=10000,real=1_800_000_000_000;
const clock={verified:true,epochId:'fixture-epoch',epochAt:0,worldMs:world,realMs:real,paused:false};
const fixture=(a)=>{const id={actorKey:'visible-fixture-user-'+a,cid:'private-fixture-cid-'+a,generation:1};
 return {...id,kind:a==='a'?'player':'npc',verified:true,record:{cid:id.cid,generation:1,health:100},
  presence:{...id,verified:true,room:'street',x:a==='a'?200:230,y:200,vehicle:false,observedRealMs:real}};
};
const decision=(a,p,c)=>({...a,decision:{actorKey:a.actorKey,cid:a.cid,generation:a.generation,actorKind:a.kind,verified:true,
 peerActorKey:p.actorKey,peerCid:p.cid,peerGeneration:p.generation,peerKind:p.kind,
 source:a.kind==='npc'?'npc-routine':'game-session',epochId:clock.epochId,epochAt:clock.epochAt,
 op:c.op,request:c.request,kind:c.kind,offer:c.offer,observedRealMs:real}});
const pass=view=>({ok:true,view});

test('two visible participants actually invoke the existing server adapter with explicit responses',async()=>{
 const ui=[surface(),surface()],a=fixture('a'),b=fixture('b');
 let state=null,seq=0;const committed=[];
 const actor=c=>c.session===keyed('a').session?a:b;
 const load=async(c,command)=>{
  const me=actor(c);
  return {actor:decision(me,me===a?b:a,command),peer:me===a?b:a,clock,prior:state,fence:state?.revision??0,newOffer:'server-opaque-offer'};
 };
 const commit=async({fence,next,request})=>{
  assert.equal(fence,state?.revision??0);committed.push(request);state=JSON.parse(JSON.stringify(next));
  return {status:'committed',offer:state.offer,revision:state.revision};
 };
 const act=createCommunityRequestAction({load,commit}),bind=(root,c)=>mountCommunityRequest(root,{
  context:()=>keyed(c),read:async scope=>pass(communityRequestView(communityRequestAuthority,state,actor(scope),clock)),
  send:(scope,cmd)=>act(communityRequestAuthority,scope,cmd),requestId:()=> 'request-ui-'+ ++seq
 });
 bind(ui[0],'a');bind(ui[1],'b');
 assert.equal(button(ui[0],'请求同行'),undefined);
 await click(ui[0],'刷新状态');await click(ui[0],'请求同行');
 assert.match(ui[0].text(),/发出「请求同行」 · 等待答复/);
 assert.equal(button(ui[0],'同意'),undefined);
 await click(ui[1],'刷新状态');
 assert.match(ui[1].text(),/收到「请求同行」 · 等待答复/);
 await click(ui[1],'同意');
 await click(ui[0],'刷新状态');await click(ui[0],'确认结束');
 assert.equal(button(ui[0],'确认结束'),undefined);
 await click(ui[1],'刷新状态');await click(ui[1],'确认结束');
 await click(ui[0],'刷新状态');
 assert.match(ui[0].text(),/双方已确认结束/);
 assert.match(ui[1].text(),/双方已确认结束/);
 assert.equal(committed.length,4);
 assert.doesNotMatch(ui[0].text()+ui[1].text(),/private-|request-ui-|opaque-offer/);
});

const state=(stage='pending',availableActions=['accept','decline'],rest={})=>({
 offer:'existing-ticket-1',kind:'deescalate',stage,direction:'incoming',ownConfirmed:false,counterpartConfirmed:false,availableActions,...rest
});

test('lost or mismatched acknowledgement requires an explicit read; nothing automatically resubmits',async()=>{
 const ui=surface();let sent=0,reads=0;
 const view=state(),current={...view,offer:'wrong-ticket-000'};
 mountCommunityRequest(ui,{context:()=>keyed('a'),read:async()=>{reads++;return pass(view)},
  send:async()=>{sent++;return pass(current)},requestId:()=> 'browser-ref-55'});
 await click(ui,'刷新状态');
 await click(ui,'同意');
 assert.equal(sent,1);assert.equal(reads,1);
 assert.match(ui.text(),/尚未确认|先刷新/);
 assert.equal(button(ui,'同意'),undefined);
 await click(ui,'刷新状态');assert.equal(reads,2);
 assert.equal(sent,1);
});

test('role/target changes clear prior display and ignore a late read and a late write',async()=>{
 const ui=surface(),l= later(),w=later();let current=keyed('a'),mode='delayRead';
 const p=mountCommunityRequest(ui,{context:()=>current,read:()=>mode==='delayRead'?l.promise:Promise.resolve(pass(state())),
  send:()=>w.promise,requestId:()=> 'browser-ref-55'});
 const old=click(ui,'刷新状态');
 current=keyed('b');p.contextChanged();
 l.release(pass(state()));
 await old;assert.equal(button(ui,'同意'),undefined);
 assert.match(ui.text(),/罗同学/);
 mode='ready';await click(ui,'刷新状态');const prior=click(ui,'同意');
 current={...keyed('b'),target:'different-selected-target'};p.contextChanged();
 w.release(pass(state('active',['confirm','stop'])));
 await prior;assert.equal(button(ui,'确认结束'),undefined);
 assert.doesNotMatch(ui.text(),/等待双方确认结束/);
 p.destroy();assert.deepEqual(ui.children,[]);
});

test('walking away suppresses offers and accepting but does not suppress voluntary decline',async()=>{
 const ui=surface(),sent=[];let current=keyed('a');
 const p=mountCommunityRequest(ui,{context:()=>current,read:async()=>pass(state()),
   send:async(_c,t)=>{sent.push(t.op);return pass(state('declined',[]))},requestId:()=> 'browser-ref-55'});
 await click(ui,'刷新状态');
 current=keyed('a',false);p.contextChanged();
 assert.equal(button(ui,'同意').disabled,true);
 await click(ui,'同意');
 assert.deepEqual(sent,[]);
 await click(ui,'婉拒');
 assert.deepEqual(sent,['decline']);
 assert.match(ui.text(),/已婉拒/);
 assert.equal(button(ui,'请求同行').disabled,true);
});

test('invalid data never expose internal states or grant a button',async()=>{
 const ui=surface(),c={...keyed('a'),peerLabel:'<仅为显示标签>'};
 mountCommunityRequest(ui,{context:()=>c,read:async()=>pass(state('pending',['confirm'],{privateInternal:'PRIVATE'})),
  send:()=>assert.fail('invalid view must never submit'),requestId:()=> 'browser-ref-55'});
 await click(ui,'刷新状态');
 assert.match(ui.text(),/<仅为显示标签>/);assert.doesNotMatch(ui.text(),/PRIVATE/);
 assert.equal(button(ui,'确认结束'),undefined);
 assert.equal(button(ui,'请求同行'),undefined);
});
