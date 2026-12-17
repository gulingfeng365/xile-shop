import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {hash} from '../development/society/worker.mjs';
import {dualPhaseV1} from '../development/society/world-clock-contract.mjs';
import {pocket} from '../site/city2d-pocket.js';
import {officialBackpackURL,officialNutritionURL} from '../site/city2d-official-backpack.js';

const origin='https://carried-tool-fixture.invalid',api='/api/world/world63/society',at=1_760_000_000_000;
const account='fixture-tool-holder',other='fixture-other-character';
const tokens={original:'fixture-original-session',fresh:'fixture-new-session',other:'fixture-other-session'};
const flute=Object.freeze({firm:5,tool:'flute',ticket:7,at,packed:false});
const drain=()=>new Promise(resolve=>setImmediate(resolve));

async function fixture(){
 const state=create(at);
 state.people[account]={...newBlankPlayer(),cid:'fixture-tool-life',generation:2,carried:{...flute}};
 state.people[other]={...newBlankPlayer(),cid:'fixture-other-life',generation:1};
 state.firms[flute.firm].loanTool={ticket:flute.ticket,actor:account};
 const actors=new Map(await Promise.all(Object.keys(tokens).map(async k=>[await hash(tokens[k]),k==='other'?other:account])));
 let served={version:5,worldMs:at,body:JSON.stringify(state)};
 const reads=[];
 function selectSavedView({packed,energy}){
  // Authoritative test snapshots are prepared locally, not created by
  // clicking a game control or changing a database.
  served={version:served.version+1,worldMs:served.worldMs+1200,body:JSON.stringify({
   ...state,people:{...state.people,[account]:{...state.people[account],energy,carried:{...flute,packed}}}
  })}
 }
 const single=fn=>({bind(...args){return {first:async()=>fn(...args),all:async()=>({results:fn(...args)})}}});
 const app=world63CutoverRouter(world63OwnerEntry({}));
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:served.worldMs,motionMs:2000,paused:false,rate:1.5,protocol:dualPhaseV1,revision:21})},
  XILE_DB:{
   batch(){assert.fail('these screens may not alter the saved snapshot')},
   prepare(sql){
    assert.match(sql,/^\s*(?:SELECT|WITH)\b/);
    if(sql.includes('FROM sessions s JOIN users'))return single(digest=>{
     const user_id=actors.get(digest);return user_id?{user_id}:null
    });
    if(sql.includes('u.id AS uid, b.deposit, b.frozen, w.version'))return single(uid=>{
     assert.ok([account,other].includes(uid));return {uid,deposit:null,frozen:null,version:served.version,processed_ms:at,law_revision:0}
    });
    if(sql.includes('FROM society_world UNION ALL SELECT revision'))return {all:async()=>({results:[{version:served.version,body:served.body}]})};
    if(sql.includes('SELECT delta,world_ms FROM society_receipts'))return single((uid,version)=>{
     assert.ok([account,other].includes(uid));assert.equal(version,served.version);return [];
    });
    if(sql.includes('FROM society_receipts')&&sql.includes('request_id'))return {first:async()=>({
     request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:at-1000
    })};
    if(sql.includes('WITH purchased AS'))return single((uid,usedFor)=>{
     assert.equal(uid,usedFor);assert.ok([account,other].includes(uid));return []
    });
    assert.fail('Unexpected read-only query: '+sql)
   }
  }};
 function get(client,path){
  assert.ok([api,officialBackpackURL].includes(path));
  reads.push([client,path]);
  return app.fetch(new Request(origin+path,{headers:{Cookie:'__Host-xile_session='+tokens[client],'X-Xile-Map-Mode':'national-63'}}),env)
 }
 async function saved(client){
  const response=await get(client,api);
  assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  return response.json()
 }
 return {get,saved,reads,selectSavedView};
}

function mount(view,server,session){
 const ids=new Map(),documentEvents=new Map(),windowEvents=new Map();
 const brush=new Proxy({createRadialGradient:()=>({addColorStop(){}})}, {get:(target,key)=>target[key]??(()=>{})});
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.handlers=new Map();this.dataset={};this.attrs={};this.style={};this.textContent='';this.open=false;this.hidden=false}
  get isConnected(){return this===body||!!this.parent?.isConnected}
  get firstElementChild(){return this.children[0]}
  get childElementCount(){return this.children.length}
  add(node){this.append(node)}
  setAttribute(key,value){this.attrs[key]=String(value)}
  getAttribute(key){return this.attrs[key]??null}
  append(...nodes){for(const node of nodes){node.remove();node.parent=this;this.children.push(node)}}
  after(...nodes){for(const node of [...nodes].reverse()){node.remove();node.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this)+1,0,node)}}
  remove(){if(this.parent){this.parent.children.splice(this.parent.children.indexOf(this),1);this.parent=null}}
  replaceChildren(...nodes){for(const node of [...this.children])node.remove();this.append(...nodes)}
  querySelectorAll(selector){
   const direct=selector.startsWith(':scope > ');
   const part=direct?selector.slice(9):selector;
   const matches=node=>part.startsWith('.')
    ?node.className?.split(' ').includes(part.slice(1))
    :part.startsWith('[')?(()=>{const [key,value]=part.slice(1,-1).split('=');return Object.hasOwn(node.attrs,key)&&(value===undefined||node.attrs[key]===value)})():node.tag===part;
   return this.children.flatMap(node=>[...(matches(node)?[node]:[]),...(direct?[]:node.querySelectorAll(part))])
  }
  querySelector(s){return this.querySelectorAll(s)[0]??null}
  addEventListener(event,fn){this.handlers.set(event,fn)}
  getContext(){return brush}
  focus(){}
  showModal(){this.open=true}
  close(){if(this.open){this.open=false;this.handlers.get('close')?.()}}
 }
 const body=new Element('body');
 function create(tag,id,parent=body){const node=new Element(tag);parent.append(node);if(id){node.id=id;ids.set(id,node)}return node}
 for(const id of ['kit','kitGrid','kitLoans','armoryOpen','kitNav','carnival','photo','pocket'])create('div',id);
 const dialog=create('dialog','inventory'), pad=create('button','useItem'), canvas=create('canvas','game');
 create('p','intro',dialog);create('section',null,dialog);create('span',null,pad);
 // These are the live map's initial controls; no browser or world is started.
 const doc={hidden:false,createElement:tag=>new Element(tag),getElementById:id=>ids.get(id),
  addEventListener:(event,fn)=>documentEvents.set(event,fn)};
 let current=view;
 const originals={document:globalThis.document,window:globalThis.window,addEventListener:globalThis.addEventListener,fetch:globalThis.fetch,Option:globalThis.Option};
 Object.assign(globalThis,{document:doc,window:{addEventListener:(e,fn)=>windowEvents.set(e,fn)},addEventListener(){},
  Option:function(text,value){const option=new Element('option');option.textContent=text;option.value=value;return option}});
 globalThis.fetch=(url,options)=>{
  assert.equal(options?.method??'GET','GET','background and fresh backpack render must not pack, return or reissue the tool');
  if(url===officialBackpackURL)return server.get(session,url);
  if(url===officialNutritionURL)return Promise.resolve(Response.json({status:{satiation:70,thirst:55,updatedAt:null},rules:{}}));
  assert.fail('unexpected map service: '+url)
 };
 const restore=()=>{
  if(dialog.open)dialog.close();
  for(const [k,v] of Object.entries(originals))if(v===undefined)delete globalThis[k];else globalThis[k]=v
 };
 let model;
 try{
  model=pocket(canvas,()=>true,()=>{},()=>{},{
   official:true,state:()=>current,officialIdentity:()=>current?.visualReturnScope??null,free:()=>true,atCounter:()=>null,homeCity:()=>0,
   post:()=>assert.fail('a passive map lifecycle must not write equipment')
  });
 }catch(e){restore();throw e}
 const update=payload=>{
  current=payload;
  model.enable(!!payload.me&&!payload.paused);model.reconcile(payload.me?.carried)
 };
 update(view);
 return {canvas,model,dialog,update,restore,
  async open(){ids.get('pocket').onclick();await drain();assert.ok(dialog.open)},
  async visibility(hidden){doc.hidden=hidden;model.release();documentEvents.get('visibilitychange')();await drain()},
  page(event){windowEvents.get(event)({persisted:true})},
  equipment(){return dialog.querySelectorAll('p').map(e=>e.textContent).find(s=>/^陶笛 · (手持|已收纳)$/.test(s))??null}};
}

test('a saved ordinary flute stays in hand on background return and a fresh same-role login; only a stored packed state clears the hand',async()=>{
 const server=await fixture();
 const first=await server.saved('original');
 assert.deepEqual(first.me.carried,flute);assert.equal(first.firms[flute.firm].loanTool,true);
 const old=mount(first,server,'original');
 try{
  await old.open();
  assert.equal(old.canvas.dataset.item,'flute');assert.equal(old.equipment(),'陶笛 · 手持');
  const pending=first.worldVersion;
  await old.visibility(true);
  old.page('pagehide');
  server.selectSavedView({packed:false,energy:81});
  const hiddenRead=await server.saved('original');
  assert.ok(hiddenRead.worldVersion>pending);assert.equal(hiddenRead.me.energy,81);
  assert.deepEqual(hiddenRead.me.carried,flute);
  old.page('pageshow');await old.visibility(false);
  old.update(hiddenRead);
  assert.equal(old.canvas.dataset.item,'flute');assert.equal(old.equipment(),'陶笛 · 手持');
 }finally{old.restore()}

 const afterReload=await server.saved('fresh');
 assert.equal(afterReload.visualReturnScope,first.visualReturnScope);
 assert.deepEqual(afterReload.me.carried,flute);
 const fresh=mount(afterReload,server,'fresh');
 try{
  await fresh.open();
  assert.equal(fresh.canvas.dataset.item,'flute');assert.equal(fresh.equipment(),'陶笛 · 手持');
  server.selectSavedView({packed:true,energy:81});
  const stored=await server.saved('fresh');
  assert.deepEqual(stored.me.carried,{...flute,packed:true});
  fresh.update(stored);
  assert.equal(fresh.model.pose().item,'');assert.equal(fresh.equipment(),'陶笛 · 已收纳');
 }finally{fresh.restore()}

 const otherView=await server.saved('other');
 assert.notEqual(otherView.visualReturnScope,first.visualReturnScope);assert.equal(otherView.me.carried,undefined);
 const unrelated=mount(otherView,server,'other');
 try{
  await unrelated.open();
  assert.equal(unrelated.model.pose().item,'');assert.equal(unrelated.equipment(),null)
 }finally{unrelated.restore()}
 assert.ok(server.reads.some(([session,path])=>session==='fresh'&&path===officialBackpackURL));
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(source,/gear\.enable\(society\.live\(\)\);gear\.reconcile\(society\.tradeSnapshot\(\)\?\.me\.carried\)/,
  'the map wires the returned carried item into the same backpack reconcile method');
});
