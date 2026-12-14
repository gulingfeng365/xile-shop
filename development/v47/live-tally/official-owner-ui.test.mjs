import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const id='c38-ref-00000000-0000-4000-8000-000000000001', tag='a'.repeat(64), digest='b'.repeat(64);
const values={title:'图书馆延长开放',opens:'2027-01-05T12:00',closes:'2027-01-05T18:00'};
class Element {
 constructor(){this.children=new Map();this.listeners=new Map();}
 querySelector(k){if(!this.children.has(k))this.children.set(k,new Element());return this.children.get(k);}
 addEventListener(k,f){this.listeners.set(k,f);}
 reset(){}
 emit(k,data={}){this.listeners.get(k)({preventDefault(){},...data});}
}
function fixture(){
 const page=new Element(), calls=[], responses=[];
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 runInNewContext(readFileSync(process.env.XILE_OWNER_UI??new URL('../../../site/referendum-admin.js',import.meta.url),'utf8'),{
  document:{addEventListener:page.addEventListener.bind(page),getElementById:k=>page.querySelector(k)},
  FormData:class {get(k){return values[k]}},crypto:{randomUUID:()=>id.slice(8)},AbortSignal,
  window:{confirm:()=>true},fetch:async (url,o)=>{calls.push({url,o});return responses.shift();}
 });
 const pane=page.querySelector('referendum-admin');return {pane,page,calls,responses,settle,
  form:pane.querySelector('form'), review:pane.querySelector('[data-review-action]'),approve:pane.querySelector('[data-approve-action]'),publish:pane.querySelector('[data-publish-action]')};
}
const draft={id,status:'draft',published:false,title:values.title,opensAt:'2027-01-05T04:00:00.000Z',closesAt:'2027-01-05T10:00:00.000Z'};
test('owner can save, review, approve, then explicitly publish; draft never posts to the old endpoint',async()=>{
 const x=fixture();
 x.page.emit('xile-election-session',{detail:{tag}});
 assert.equal(x.pane.hidden,false);
 x.responses.push(Response.json(draft)); x.form.emit('submit'); await x.settle();
 assert.equal(x.calls[0].url,'/api/admin/governance/referendums/drafts');
 assert.equal(JSON.parse(x.calls[0].o.body).sessionTag,tag);
 assert.equal(JSON.parse(x.calls[0].o.body).opensAt,draft.opensAt);
 assert.equal(x.approve.hidden,true);assert.equal(x.publish.hidden,true);
 x.responses.push(Response.json({...draft,reviewDigest:digest,player:2,politicalNpc:25_000_000}));
 x.review.emit('click');await x.settle();assert.equal(x.approve.hidden,false);assert.equal(x.publish.hidden,true);
 x.responses.push(Response.json({id,approved:true,reviewDigest:digest}));x.approve.emit('click');await x.settle();
 assert.equal(x.calls[2].o.headers['X-Xile-Civic-Review'],digest);
 assert.equal(x.publish.hidden,false);assert.equal(x.calls.length,3);
 x.responses.push(Response.json({id,opensAt:1,closesAt:2}));x.publish.emit('click');await x.settle();
 assert.equal(x.calls[3].url,'/api/admin/governance/referendums/'+id+'/publish');assert.equal(x.publish.hidden,true);
});
test('unauthorized account and wrong review never enable approval or publication',async()=>{
 const x=fixture();x.page.emit('xile-election-session',{detail:{tag:null}});x.form.emit('submit');
 await x.settle();assert.equal(x.pane.hidden,true);assert.equal(x.calls.length,0);
 x.page.emit('xile-election-session',{detail:{tag}});
 x.responses.push(Response.json(draft));x.form.emit('submit');await x.settle();
 x.responses.push(Response.json({...draft,title:'changed',reviewDigest:digest,player:2,politicalNpc:25_000_000}));
 x.review.emit('click');await x.settle();x.approve.emit('click');x.publish.emit('click');await x.settle();
 assert.equal(x.approve.hidden,true);assert.equal(x.publish.hidden,true);assert.equal(x.calls.length,2);
});
