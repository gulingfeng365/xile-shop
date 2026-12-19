import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {national} from '../../../site/city2d-grid.js';
import {cities} from '../../../site/city2d-jobs.js';
import {districtSites,byDoor} from '../../../site/city2d-development.js';
import {licences,shopCounter} from '../../../site/city2d-enterprise.js';

(national?test:test.skip)('the original four licensed counters accept a current operator at its own door within range and reject another operator',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [operator,other]=await Promise.all([guest(env.db,123),guest(env.db,456)]);
 const now=21600000,world=create(now);
 for(const who of [operator,other])world.people[who.id]=newBlankPlayer();
 const sites=districtSites.slice(0,4).map((plot,kind)=>({id:plot.id,kind,price:licences[kind].price}));
 assert.equal(new Set(sites.map(x=>x.id)).size,4);
 // Existing real permitted lot types and persisted licence shapes in a
 // private fixture; no actual business is created or given stock on-site.
 world.development={};world.enterprises={};
 for(const {id,kind,price} of sites){
  const {city}=byDoor.get(id),firm=city*12+9,license=licences[kind];
  world.development[id]={kind,phase:'open',builder:world.firms[firm].name};
  world.enterprises[id]={owner:operator.id,number:cities[city].id+'/'+license.office+'/'+id,kind,open:true,price,stock:2,cash:180,sales:0,journal:[]};
 }
 const extra=districtSites[4],extraId=extra.id;
 world.development[extraId]={kind:1,phase:'open',builder:world.firms[9].name};
 world.enterprises[extraId]={owner:other.id,number:cities[byDoor.get(extraId).city].id+'/market/'+extraId,kind:1,open:true,price:licences[1].price,stock:2,cash:180,sales:0,journal:[]};
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(world));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const app=world63OwnerEntry({}),origin='https://isolated-license-matrix.invalid';
 let seq=0;
 async function call(who,command,mode=''){
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+mode,{
   ...(command?{method:'POST',body:JSON.stringify({...command,request:'licensed-price-matrix-'+ ++seq})}:{}),
   headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}
  }),env);
  const data=await r.json();return {status:r.status,data}
 }
 async function ok(...args){const r=await call(...args);assert.equal(r.status,200,JSON.stringify(r.data));return r.data}
 const presence=(who,id)=>ok(who,{room:id+':1',x:420,y:250,vehicle:false},'/presence');
 const command=(id,price)=>({type:'enterprise',id,op:'price',price});
 async function card(who,site){
  const actions={children:[],replaceChildren(){this.children=[]},append(b){this.children.push(b)},contains(b){return this.children.includes(b)}};
  const trace=[],body={},screen=await ok(who);
  await shopCounter({...site,society:{tradeSnapshot:()=>screen,async compete(cmd){
   if(!cmd)return ok(who);
   trace.push(cmd);return ok(who,cmd);
  }},actions,title:{},body,modal:{open:true},button:(label,invoke)=>({label,invoke})});
  return {actions,trace,body}
 }
 for(const [ix,site] of sites.entries()){
  const {id,price}=site;
  await presence(operator,id);await presence(other,id);
  const positive=await card(operator,site), outsider=await card(other,site);
  assert.equal(outsider.actions.children.some(b=>/升价|提价|降价/.test(b.label)),false);
  assert.ok(positive.actions.children.some(b=>/提价/.test(b.label)));
  await positive.actions.children.find(b=>/提价/.test(b.label)).invoke();
  assert.deepEqual(positive.trace,[command(id,price+2)]);
  assert.equal((await ok(operator)).enterprises[id].price,price+2);
  assert.equal((await ok(other)).enterprises[id].price,price+2,'ordinary customer reads the real displayed quote');
  const denied=await call(other,command(id,price+4));assert.equal(denied.status,409);
  assert.equal(denied.data.error,'仅经营者可以管理此店');
  const edge=ix%2?price-8:price+8;
  assert.equal((await ok(operator,command(id,edge))).enterprises[id].price,edge,'same valid licensed operator accepts range edge');
  const outside=await call(operator,command(id,price+9));assert.equal(outside.status,409);
  assert.equal(outside.data.error,'报价超出本店价格范围');
  assert.equal((await ok(operator)).enterprises[id].price,edge);
 }
 const own=await ok(operator),foreign=await ok(other);
 assert.equal(own.account.deposit,123);assert.equal(foreign.account.deposit,456);
 const committed=env.db.prepare('SELECT actor,delta,command FROM society_receipts WHERE actor<>?').all('');
 assert.equal(committed.length,8);
 assert.ok(committed.every(x=>x.actor===operator.id&&x.delta===0&&JSON.parse(x.command).op==='price'));
 assert.deepEqual(sites.map(s=>[own.enterprises[s.id].stock,own.enterprises[s.id].sales,own.enterprises[s.id].cash]),
  sites.map(()=>[2,0,180]));
});
