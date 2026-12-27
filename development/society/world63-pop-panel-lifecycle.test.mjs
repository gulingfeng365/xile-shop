import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {setImmediate as next} from 'node:timers/promises';
import {pilotPanel} from './world63-pop-multi-service-panel.mjs';
import {insurancePanel} from './world63-pop-social-insurance-panel.mjs';
import {utilityPanel} from './world63-pop-utility-panel.mjs';

// Execute the script actually embedded in the HTTP response. The fake transport
// deliberately ignores cancellation, even while a response is being parsed.
function dom(){
 const nodes=new Map();
 const win=new EventTarget(),doc=new EventTarget();
 function node(){
  return {children:[],textContent:'',dataset:{},disabled:false,
   append(x){this.children.push(x)},replaceChildren(){this.children=[]},
   querySelector:key=>nodes.get(key),contains(x){return this.children.includes(x)}};
 }
 Object.assign(doc,node(),{createElement:node,defaultView:win,hidden:false});
 for(const name of ['main','output','section','pre','button'])nodes.set(name,node());
 return {doc,win,nodes};
}
async function page(sector,initialHidden=false){
 const response=sector==='utility'?utilityPanel():sector==='social-insurance'?insurancePanel():pilotPanel({name:sector});
 const html=await response.text();
 const {nodes,doc,win}=dom(),pending=[];
 doc.hidden=initialHidden;
 const script=html.match(/<script[^>]*>([\s\S]+?)<\/script>/)[1];
 const endpoint='/api/world/world63/pop-multi-service/'+sector;
 runInNewContext(script,{document:doc,window:win,location:{pathname:endpoint+'/ui'},crypto,AbortController,
  fetch:(path,init)=>new Promise(resolve=>pending.push({resolve,init,path}))},{timeout:2000});
 const data=(tag,role=sector==='admin'?'clerk':sector==='media'?'reporter':'resident')=>({
  ok:true,formal:false,synthetic:true,profession:sector,role,
  actions:[sector==='admin'?'walk-clerk':sector==='media'?'start-commute':'walk'],
  view:{site:tag,prompt:tag,seq:2,people:{},formal:false,queue:[],receipts:[],supplies:2,
   grantsFormalBenefit:false,formalJobsCreated:0,actualUtilityNetwork:false,cases:{},duties:{}}
 });
 const answer=async (i,body,status=200)=>{
  assert.equal(pending[i].path,endpoint);
  pending[i].resolve({ok:status===200,status,json:()=>Promise.resolve(body)});
  await next();
 };
 return {pending,data,answer,refresh:nodes.get('button'),state:nodes.get('pre'),buttons:nodes.get('section'),
  hide(){doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'))},
  show(){doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'))},
  leave(){win.dispatchEvent(new Event('pagehide'))},
  restore(){win.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}))}};
}
for(const sector of ['admin','media','utility','social-insurance']){
 test(sector+' clears private details and prevents detached controls and late writes after a page change',async()=>{
  const p=await page(sector);
  await p.answer(0,p.data('old-view'));
  assert.match(p.state.textContent,/old-view/);
  const stale=p.buttons.children[0];
  stale.onclick();stale.onclick();
  assert.equal(p.pending.length,2);
  assert.equal(p.pending[1].init.method,'POST');
  p.hide();
  assert.equal(p.state.textContent,'');
  assert.equal(p.buttons.children.length,0);
  assert.equal(p.refresh.disabled,true);
  stale.onclick();p.refresh.onclick();p.show();
  assert.equal(p.pending.length,2);
  p.refresh.onclick();
  assert.equal(p.pending[2].init.method,'GET');
  await p.answer(2,p.data('fresh-view'));
  await p.answer(1,p.data('obsoleted-receipt'));
  assert.match(p.state.textContent,/fresh-view/);
  stale.onclick();
  assert.equal(p.pending.length,3);
  p.leave();p.restore();
  assert.equal(p.state.textContent,'');
  assert.equal(p.buttons.children.length,0);
  assert.equal(p.refresh.disabled,false);
  assert.equal(p.pending.length,3);
 });
 test(sector+' starts hidden without reading, rejects late bodies and discards access on denial',async()=>{
  const p=await page(sector,true);
  assert.equal(p.pending.length,0);
  p.show();p.refresh.onclick();
  const slow=Promise.withResolvers();
  await p.answer(0,slow.promise);
  p.hide();p.show();p.refresh.onclick();
  await p.answer(1,p.data('second-view'));
  slow.resolve(p.data('first-view'));await next();
  assert.match(p.state.textContent,/second-view/);
  p.refresh.onclick();await p.answer(2,{ok:false},403);
  assert.equal(p.buttons.children.length,0);
  assert.doesNotMatch(p.state.textContent,/second-view/);
  p.refresh.onclick();await p.answer(3,p.data('latest'));
  p.refresh.onclick();await p.answer(4,{...p.data('other'),profession:'wrong-endpoint'});
  assert.equal(p.buttons.children.length,0);
  assert.doesNotMatch(p.state.textContent,/latest|other/);
 });
}

for(const sector of ['admin','utility','social-insurance']){
 test(sector+' rejects a lower revision before enabling any controls',async()=>{
  const p=await page(sector);
  await p.answer(0,p.data('present'));
  assert.ok(p.buttons.children.length>0);
  const old=p.buttons.children[0];
  const stale=p.data('stale');stale.view.seq=1;
  p.refresh.onclick();await p.answer(1,stale);
  assert.equal(p.buttons.children.length,0);
  assert.equal(p.state.textContent,'');
  stale.view.seq=-1;
  p.refresh.onclick();await p.answer(2,stale);
  old.onclick();
  assert.equal(p.pending.length,3);
  assert.equal(p.buttons.children.length,0);
 });
}
for(const [sector,role,action,wrong,choice] of [
 ['media','reporter','listen','review','receive'],
 ['logistics','courier','start-commute','sign','newsdesk'],
 ['manufacturing','operator','mill','inspect','issue']
]){
 test(sector+' refuses unknown roles, mismatched actions and unapproved stations',async()=>{
  const p=await page(sector);
  const data=()=>({...p.data('accepted',role),actions:[action]});
  let i=0;
  for(const changes of [{role:'other'},{role:'__proto__'},{role:'constructor'},{actions:[wrong]},
    {actions:[action,action]},{actions:['service-task'],choices:{'service-task':[choice]}}]){
   if(i)p.refresh.onclick();
   await p.answer(i++,{...data(),...changes});
   assert.equal(p.buttons.children.length,0);
   assert.equal(p.state.textContent,'');
  }
  p.refresh.onclick();await p.answer(i,data());
  assert.equal(p.buttons.children.length,1);
 });
}
test('only the explicit temporary pilot conflict keeps controls, other failures require review',async()=>{
 const p=await page('media');
 await p.answer(0,p.data('first'));
 const click=p.buttons.children[0];
 click.onclick();await p.answer(1,{ok:false,formal:false,code:'pilot-action-unavailable'},409);
 assert.equal(p.buttons.children[0],click);
 click.onclick();await p.answer(2,{ok:false,code:'stale-world'},409);
 assert.equal(p.buttons.children.length,0);
 click.onclick();assert.equal(p.pending.length,3);
 p.refresh.onclick();await p.answer(3,p.data('latest'));
 p.buttons.children[0].onclick();
 const last=p.pending[4];
 last.resolve({status:200,ok:true,json(){throw new Error('interrupted')}});
 await next();
 assert.equal(p.state.textContent,'');
 assert.equal(p.buttons.children.length,0);
 assert.equal(p.pending.length,5);
 assert.equal(p.refresh.disabled,false);
});
