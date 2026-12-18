import test from 'node:test';
import assert from 'node:assert/strict';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {ak47DisplayItem,bindOwnerDisplayCollection,fetchOfficialBackpack} from '../site/city2d-official-backpack.js';

const path='/api/world/world63/society/official-backpack';
const owner='display-owner-fixture',other='display-other-fixture';
const epoch={request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:1700000000000};
const legacy={kind:'object',cid_type:null,cid:null,generation_type:null,generation:null,
 incident_stage:null,life_status:null,deceased:null};
const purchased={id:'notes',name:'旅行笔记本',quantity:2};

async function harness(){
 const tokens=new Map(await Promise.all([owner,other].map(async uid=>{
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid));
  const hex=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  return [hex,uid]
 })));
 let person={...legacy},event={...epoch};
 const reads=[];
 const db={prepare(q){
  assert.match(q.trim(),/^(SELECT|WITH)\b/);
  return {async first(){
   assert.match(q,/SELECT request_id,command,world_ms FROM society_receipts/);
   return event
  },bind(...args){
   return {async first(){
    if(q.includes('FROM sessions s JOIN users u'))return {user_id:tokens.get(args[0])};
    if(q.includes('WITH player(body)')){
     reads.push(args[0]);return args[0]===owner?person:{...legacy}
    }
    throw Error('Unexpected fixture query');
   },async all(){
    assert.match(q,/FROM orders o JOIN order_items/);
    assert.equal(args[0],args[1]);
    return {results:args[0]===owner?[{...purchased}]:[]}
   }}
  }}
 }};
 const scope=await world63VisualReturnScope(db,owner,{generation:1},epoch);
 const env={SOCIETY:'enabled',XILE_DB:db,WORLD_CLOCK:{fetch(){throw Error('collection does not advance time')}},
  WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:owner,WORLD63_OWNER_AK47_SCOPE:scope};
 const app=world63OwnerEntry({});
 const request=(session=owner,suffix='',method='GET',bindings=env)=>app.fetch(new Request('https://fixture.invalid'+path+suffix,{method,
  headers:session?{Cookie:'__Host-xile_session='+session}:{}}),bindings);
 return {scope,env,request,reads,setPerson:value=>person=value,setEpoch:value=>event=value};
}

test('one fixed zero-price display only for the configured signed-in owner; reload does not duplicate',async()=>{
 const {request,scope,reads}=await harness();
 const first=await request();
 assert.equal(first.status,200);
 assert.equal(first.headers.get('cache-control'),'private, no-store');
 assert.equal(first.headers.get('vary'),'Cookie');
 const expected={source:'official-owned-sku',access:'read-only',items:[purchased],truncated:false,
  ownerCollection:{scope,items:[ak47DisplayItem]}};
 assert.deepEqual(await first.json(),expected);
 assert.deepEqual(await (await request()).json(),expected);
 assert.deepEqual(reads,[owner,owner]);
 assert.equal((await request('')).status,401);
 const ordinary=await (await request(other)).json();
 assert.deepEqual(ordinary,{source:'official-owned-sku',access:'read-only',items:[],truncated:false});
 assert.deepEqual(reads,[owner,owner],'ordinary read never queries owner role');
});

test('missing or wrong configuration and uninitialized or terminal characters never get the display',async()=>{
 const {request,env,reads,setPerson}=await harness();
 const absent=await (await request(owner,'','GET',{...env,WORLD63_OWNER_AK47_SCOPE:undefined})).json();
 assert.equal(absent.ownerCollection,undefined);
 assert.deepEqual(reads,[]);
 const bad=await (await request(owner,'','GET',{...env,WORLD63_OWNER_AK47_SCOPE:'f'.repeat(64)})).json();
 assert.equal(bad.ownerCollection,undefined);
 setPerson(null);
 assert.equal((await (await request()).json()).ownerCollection,undefined);
 setPerson({...legacy,incident_stage:'dead'});
 assert.equal((await (await request()).json()).ownerCollection,undefined);
 assert.deepEqual((await (await request()).json()).items,[purchased]);
});

test('native CID must match; a different world or life cannot receive the old entitlement',async()=>{
 const {request,env,setPerson,setEpoch}=await harness();
 const native={...legacy,cid:'formal-role-fixture',cid_type:'text',generation_type:'integer',generation:1};
 setPerson(native);
 const withCid={...env,WORLD63_OWNER_AK47_CID:native.cid};
 assert.equal((await (await request()).json()).ownerCollection,undefined);
 assert.equal((await (await request(owner,'','GET',{...withCid,WORLD63_OWNER_AK47_CID:'wrong'})).json()).ownerCollection,undefined);
 assert.equal((await (await request(owner,'','GET',withCid)).json()).ownerCollection.items[0].id,ak47DisplayItem.id);
 setPerson({...native,generation:2});
 assert.equal((await (await request(owner,'','GET',withCid)).json()).ownerCollection,undefined);
 setPerson(native);setEpoch({...epoch,world_ms:epoch.world_ms+1});
 assert.equal((await (await request(owner,'','GET',withCid)).json()).ownerCollection,undefined);
});

test('legacy role must actually exist and exact notes read remains separate; no grant POST is allowed',async()=>{
 const {request,env,scope,setPerson}=await harness();
 assert.equal((await request(owner,'?sku='+ak47DisplayItem.id)).status,400);
 assert.equal((await request(owner,'','POST')).status,405);
 const old=await (await request(owner,'?sku=notes')).json();
 assert.equal(old.actorScope,scope);
 assert.deepEqual(old.items,[purchased]);
 assert.equal(old.ownerCollection,undefined);
 setPerson({...legacy,generation_type:'integer',generation:2});
 assert.equal((await (await request()).json()).ownerCollection,undefined);
 setPerson({...legacy,cid_type:'null'});
 assert.equal((await (await request()).json()).ownerCollection,undefined);
 setPerson(legacy);
 assert.equal((await (await request(owner,'','GET',{...env,WORLD63_OWNER_AK47_CID:'unverified-cid'})).json()).ownerCollection,undefined);
});

test('private collection can neither replace purchases nor enter the SKU or consumable path',async()=>{
 const {scope}=await harness(),item=ak47DisplayItem;
 const purchasedOnly={source:'official-owned-sku',access:'read-only',items:[purchased],truncated:false};
 const good={...purchasedOnly,ownerCollection:{scope,items:[item]}};
 const fetcher=body=>()=>Response.json(body);
 assert.deepEqual(await fetchOfficialBackpack({fetcher:fetcher(good)}),{
  items:[purchased],truncated:false,ownerCollection:{scope,items:[item]}});
 for(const bad of [
  {...good,ownerCollection:{scope:'unknown',items:[item]}},
  {...good,ownerCollection:{scope,items:[item,item]}},
  {...good,ownerCollection:{scope,items:[{...item,quantity:2}]}},
  {...good,ownerCollection:{scope,items:[{...item,id:'ground-visual'}]}}
 ])assert.deepEqual(await fetchOfficialBackpack({fetcher:fetcher(bad)}),{items:[purchased],truncated:false});
 const exact=await fetchOfficialBackpack({sku:'notes',fetcher:fetcher({...good,actorScope:scope})});
 assert.equal(exact.ownerCollection,undefined);
 assert.deepEqual(exact.items,[purchased]);
});

test('backpack shows actual local artwork; hidden page and late other-role responses never keep a display',async()=>{
 const {scope}=await harness();
 const {node,painted}=canvasDOM();
 const host=node('div');host.hidden=true;
 let current=scope,visible=true;
 const card=bindOwnerDisplayCollection(host,{identity:()=>current,visible:()=>visible});
 const payload={scope,items:[ak47DisplayItem]};
 assert.equal(card.set(payload),true);
 assert.equal(host.first.children[0].textContent,'AK-47 × 1');
 const art=host.first.children[1];
 assert.equal(art.tag,'canvas');
 assert.match(art.attributes['aria-label'],/AK-47/);
 assert.ok(painted()>=5,'visible artwork generates at least five canvas fills');
 assert.equal(host.first.children.some(element=>element.tag==='button'),false);
 const first=host.first;
 assert.equal(card.reconcile(),true);
 assert.equal(host.first,first,'existing artwork should not redraw each tick');
 visible=false;card.clear();
 assert.deepEqual(host.children,[]);assert.equal(host.hidden,true);
 visible=true;assert.equal(card.reconcile(),false);
 current='e'.repeat(64);
 assert.equal(card.set(payload),false);
 current=scope;assert.equal(card.reconcile(),false,'late prior-scope receipt was discarded');
 assert.equal(card.set(payload),true);
});

function canvasDOM(){
 let fills=0;
 const c={createLinearGradient:()=>({addColorStop(){}}),fillRect(){fills++},
  beginPath(){},closePath(){},moveTo(){},lineTo(){},ellipse(){},fill(){fills++},stroke(){}};
 const doc={createElement:node};
 function node(tag){return {tag,ownerDocument:doc,dataset:{},style:{},attributes:{},children:[],
  append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children},
  get first(){return this.children[0]},
  setAttribute(k,v){this.attributes[k]=v},getContext(){return c}}}
 return {node,painted:()=>fills}
}
