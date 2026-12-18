import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {mapBackpackProductCount,mapBackpackRows} from '../../../site/city2d-official-backpack.js';
import {industries} from '../../../site/city2d-jobs.js';
import {national} from '../../../site/city2d-grid.js';

const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const display=source.match(/    const owned=world63OwnerPlay[^\n]+\n    if\(owned!==null\)[^\n]+/);
assert.ok(display,'exact small-shop entry display');
const render=new Function('world63OwnerPlay','visualReturnScope','sessionRejected','data','industries','mapBackpackProductCount','f','el','box',display[0]);
function small(data,sector,{scope=data.visualReturnScope,official=true,rejected=false}={}){
 const labels=[];render(official,scope,rejected,data,industries,mapBackpackProductCount,{sector},(_box,_tag,text)=>labels.push(text),{});
 return labels
}
(national?test:test.skip)('the existing official farm shop displays its current buyer bag count, never its stock or a website SKU',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [a,b]=await Promise.all([guest(env.db,100),guest(env.db,100)]);
 const now=6*60*60*1000,clock={worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const world=create(now);
 for(const who of [a,b])world.people[who.id]=newBlankPlayer();
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(world));
 const app=world63OwnerEntry({}),origin='https://mall-bag-fixture.invalid',route='/api/world/world63/society',sector=10;
 const call=async(who,command=null,suffix='',status=200)=>{
  const r=await app.fetch(new Request(origin+route+suffix,{
   ...(command?{method:'POST',body:JSON.stringify(command)}:{}),
   headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}
  }),env);
  assert.equal(r.status,status,await r.clone().text());return r.json()
 };
 const start=await call(a);assert.match(start.visualReturnScope,/^[a-f0-9]{64}$/);
 assert.equal(industries[sector].product,'小麦');
 assert.equal(start.firms[sector].open,true);assert.ok(start.firms[sector].stock>2);
 assert.deepEqual(small(start,sector),['人物背包 · 本人持有 0 份']);
 assert.deepEqual(small(start,sector,{scope:null}),[]);
 assert.deepEqual(small(start,sector,{official:false}),[]);
 assert.deepEqual(small(start,sector,{rejected:true}),[]);
 assert.deepEqual(small({...start,me:{...start.me,bag:null}},sector),[]);
 await call(a,{room:'district-0-10:1',x:420,y:250,vehicle:false},'/presence');
 const buy={type:'shop',firm:sector,price:start.firms[sector].price};
 await call(a,{...buy,request:'bag-read-exact-unit-1'});
 const prior=await call(a);
 assert.deepEqual(small(prior,sector),['人物背包 · 本人持有 1 份']);
 await call(a,{...buy,request:'bag-read-stale-quote',price:buy.price+1},'',409);
 assert.deepEqual(small(await call(a),sector),['人物背包 · 本人持有 1 份']);
 const second={...buy,request:'bag-read-exact-unit-2'};
 const accepted=await call(a,second);
 assert.deepEqual(small(accepted,sector,{scope:prior.visualReturnScope}),['人物背包 · 本人持有 2 份']);
 const repeated=await call(a,second);assert.equal(repeated.replay,true);
 const after=await call(a),other=await call(b);
 assert.deepEqual(small(after,sector),['人物背包 · 本人持有 2 份']);
 assert.deepEqual(mapBackpackRows(after,industries).filter(row=>row.name==='小麦'),[{name:'小麦',quantity:2}]);
 assert.deepEqual(small({...other,items:[{id:'whole-wheat-rolls',quantity:44}]},sector),['人物背包 · 本人持有 0 份']);
 assert.notEqual(after.visualReturnScope,other.visualReturnScope);
 assert.equal(start.account.deposit-after.account.deposit,buy.price*2);
 assert.equal(start.firms[sector].stock-after.firms[sector].stock,2);
});
