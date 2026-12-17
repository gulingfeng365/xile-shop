import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FARE_PROPOSALS_ENDPOINT,fareProposalView,mountFareProposal,proposeFare,decideFare} from '../../site/city2d-fare-proposals.js';
import {FARE_ADMIN_ENDPOINT,editableFareLines,lineFareChange,mountFareAdmin} from '../../site/city2d-fare-admin.js';

const record=(id,extra={})=>({id,name:'公交 '+id,mode:'公交',editable:true,revision:1,fareCoins:1,...extra});
class Element{
 constructor(tag){this.tag=tag;this.nodes=[];this.value=''}
 querySelectorAll(){return []}
 get isConnected(){return Boolean(this.parent?.isConnected??this.root)}
 append(...nodes){for(const v of nodes){v.parent=this;this.nodes.push(v)}}
 replaceChildren(...nodes){
  this.nodes=[];this.append(...nodes);if(this.tag==='select')this.value=nodes[0]?.value??'';
 }
 setAttribute(){}
}
const root=()=>Object.assign(new Element('body'),{root:true});
const flush=()=>new Promise(r=>setImmediate(r));
const reply=(status,data)=>({status,ok:status>=200&&status<300,json:async()=>data});

test('permissions are projected from editable rows; zero, unset and revision stay distinct',()=>{
 const rows=editableFareLines({lines:[record('A'),record('B',{editable:false}),record('C',{fareCoins:null})]});
 assert.deepEqual(rows.map(r=>[r.id,r.fareCoins]),[['A',1],['C',null]]);
 assert.equal(lineFareChange(rows[0],'0.1'),null);
 assert.equal(lineFareChange(rows[0],'-1'),null);
 assert.equal(lineFareChange(rows[0],'9007199254740992'),null);
 assert.deepEqual(lineFareChange(rows[0],'0'),{lineId:'A',fareCoins:0,expectedRevision:1});
});
test('denied roles see no form; 409 refreshes one version without repeating POST',async()=>{
 globalThis.document={createElement:tag=>new Element(tag)};
 const forbidden=mountFareAdmin(root(),{fetcher:async()=>reply(403,{lines:[record('X')]})});
 await flush();
 assert.equal(forbidden.hidden,true);assert.equal(forbidden.nodes[3].hidden,true);
 const seen=[];
 const responses=[reply(200,{lines:[record('A'),record('B',{editable:false})]}),
  reply(409,{}),reply(200,{lines:[record('A',{fareCoins:2,revision:2})]}),
  reply(200,{}),reply(200,{lines:[record('A',{fareCoins:0,revision:3})]})];
 const allowed=mountFareAdmin(root(),{fetcher:async(url,options)=>{
  assert.equal(url,FARE_ADMIN_ENDPOINT);assert.equal(options.credentials,'same-origin');
  seen.push({method:options.method??'GET',body:options.body?JSON.parse(options.body):null});return responses.shift()
 }});
 await flush();
 const form=allowed.nodes[3],select=form.nodes[0].nodes[0],price=form.nodes[2].nodes[0];
 assert.equal(allowed.hidden,false);
 assert.deepEqual(select.nodes.map(n=>n.value),['A']);
 assert.equal(form.hidden,false);
 price.value='0';await form.onsubmit({preventDefault(){}});
 assert.match(allowed.nodes[2].textContent,/核对新版本/);assert.equal(price.value,'2');
 assert.deepEqual(seen.map(x=>x.method),['GET','POST','GET']);
 price.value='0';await form.onsubmit({preventDefault(){}});
 assert.deepEqual(seen.map(x=>x.method),['GET','POST','GET','POST','GET']);
 assert.deepEqual(seen[1].body,{lineId:'A',fareCoins:0,expectedRevision:1});
 assert.deepEqual(seen[3].body,{lineId:'A',fareCoins:0,expectedRevision:2});
 assert.match(form.nodes[1].textContent,/当前免费/);
});
test('an old async reply cannot reveal fares after account/view invalidation',async()=>{
 globalThis.document={createElement:tag=>new Element(tag)};
 let active=true,resolve;
 const waiting=new Promise(r=>resolve=r);
 const edit=mountFareAdmin(root(),{active:()=>active,fetcher:()=>waiting});
 active=false;resolve(reply(200,{lines:[record('A')]}));await flush();
 assert.equal(edit.hidden,true);assert.equal(edit.nodes[3].hidden,true);
});

test('operator proposals are separate, scoped and cannot directly change a live fare',async()=>{
 const A=record('A',{canPropose:true}), B=record('B',{canApprove:true,revision:2});
 const pending={id:'p',lineId:'B',fareCoins:4,baseRevision:2,status:'pending',canDecide:true};
 const view=fareProposalView({lines:[A,B,record('other')],proposals:[pending,{...pending,id:'other',lineId:'other'}]});
 assert.deepEqual([...view.lines.keys()],['A','B']);assert.deepEqual(view.proposals,[pending]);
 assert.deepEqual(proposeFare(A,'0','节日公交'),{action:'propose',lineId:'A',fareCoins:0,expectedRevision:1,reason:'节日公交'});
 assert.equal(proposeFare(B,'4','不可提案'),null);
 assert.equal(decideFare({...pending,canDecide:false},B,'approve','不可自批'),null);
 assert.equal(decideFare(pending,{...B,revision:3},'approve','不可对旧版本审批'),null);
 assert.deepEqual(decideFare(pending,B,'reject','依据不足'),{action:'reject',proposalId:'p',expectedRevision:2,reason:'依据不足'});
 globalThis.document={createElement:tag=>new Element(tag)};
 const urls=[];
 const box=mountFareProposal(root(),{fetcher:async url=>{
  urls.push(url);return reply(200,{lines:[B],proposals:[pending]})
 }});
 await flush();assert.equal(box.hidden,false);assert.deepEqual(urls,[FARE_PROPOSALS_ENDPOINT]);
 assert.ok(!urls.includes(FARE_ADMIN_ENDPOINT));
});