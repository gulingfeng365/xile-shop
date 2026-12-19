import test from 'node:test';
import assert from 'node:assert/strict';
import {paintIsolatedHumanContinuationPreview} from './world63-human-continuation-preview-isolated.mjs';

const c={ownerId:'isolated-self',eventId:'isolated-life',fromCid:'old-test-cid',worldId:'isolated-world',generation:2};
const row={ownerId:c.ownerId,eventId:c.eventId,fromCid:c.fromCid,worldId:c.worldId,
 generation:3,status:'preview-eligible',source:'select-own',registrar:'owned-role-register',registeredOwnerId:c.ownerId};
const own={...row,nextCid:'mine',label:'隔离甲'};
const created={...row,nextCid:'made',label:'隔离乙',source:'create-own'};
const free={...row,nextCid:'unattended',label:'隔离丙',source:'select-unmanaged',registrar:'permitted-unattended-register',
 registeredOwnerId:null,controllerUid:null,custody:'unassigned',allowsContinuation:true};
const proof={...c,tag:'human-continuation-preview-isolated-v1',readOnly:true,rows:[
 own,created,free,{...free,nextCid:'someone-else',label:'不可见-已托管',controllerUid:'ordinary-owner'},
 {...own,nextCid:'not-self',label:'不可见-他人账户',registeredOwnerId:'other'},
 {...free,nextCid:'generic',label:'不可见-无名录',registrar:'unknown'},
 {...free,nextCid:'stale',label:'不可见-旧代际',generation:2}]};
function make(location={protocol:'http:',hostname:'127.0.0.1'}){
 const d={location,createElement:name=>new El(name)};
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.textContent='';this.ownerDocument=d;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  setAttribute(){}
  all(){return [this,...this.children.flatMap(x=>x.all())];}
 }
 return new El('mount');
}
test('same current scope only renders distinct verified own and permitted unattended preview groups',()=>{
 const mount=make(),tree=paintIsolatedHumanContinuationPreview(mount,c,proof);
 const text=tree.all().map(n=>n.textContent).join('\n');
 assert.match(text,/本账号已登记：隔离甲/);assert.match(text,/本账号自定义候选：隔离乙/);
 assert.match(text,/无人托管且准许接续：隔离丙/);assert.doesNotMatch(text,/不可见/);
 assert.doesNotMatch(tree.all().map(n=>n.tag).join(','),/button|form|input|select/);
});
test('unavailable lists, wrong identity context and non-Loopback site never expose choices',()=>{
 const m=make();
 for(const list of [null,{...proof,readOnly:false},{...proof,generation:1},{...proof,ownerId:'somebody'}]){
  const ui=paintIsolatedHumanContinuationPreview(m,c,list);
  const text=ui.all().map(n=>n.textContent).join('\n');
  assert.match(text,/官网接续未接通/);assert.match(text,/没有可核实的接续名录/);
  assert.doesNotMatch(text,/隔离[甲乙丙]/);
 }
 const foreign=make({protocol:'https:',hostname:'example.invalid'});
 assert.equal(paintIsolatedHumanContinuationPreview(foreign,c,proof),null);
 assert.equal(foreign.children.length,0);
});
