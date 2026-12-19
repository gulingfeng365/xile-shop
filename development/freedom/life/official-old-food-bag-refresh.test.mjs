import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {national} from '../../../site/city2d-grid.js';
import {industries} from '../../../site/city2d-jobs.js';
import {fetchOfficialBackpack,mapBackpackRows} from '../../../site/city2d-official-backpack.js';

const source=readFileSync(new URL('../../../site/city2d-pocket.js',import.meta.url),'utf8');
const fn=source.indexOf(' function renderMapBag(){'),start=source.indexOf('  const data=state();',fn);
const end=source.indexOf("  toolsTitle.textContent='公共器材';",start);
assert.ok(fn>=0&&start>fn&&end>start);
const render=new Function('ctx','with(ctx){'+source.slice(start,end)+'}');
function list(snapshot){
 let result;
 render({state:()=>snapshot,industries,mapBackpackRows,mapItems:{},counts(_target,rows,placeholder){result={rows,placeholder:rows.length?'':placeholder}}});
 return result
}
(national?test:test.skip)('legacy UID without CID reads paid ready-to-use food and stored map goods after a refreshed formal view',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 env.db.exec(readFileSync(new URL('../../../database/migrations/nutrition.sql',import.meta.url),'utf8'));
 const [old,newer,missing]=await Promise.all([guest(env.db,177),guest(env.db,65),guest(env.db,55)]);
 // These are existing paid orders and held items in the isolated starting
 // database; no purchase, consumption, CID grant or inventory action is called.
 const receipt='existing-food-checkout',unit=7,purchased=3,now=21600000,world=create(now);
 env.db.prepare('INSERT INTO orders VALUES(?,?,?,?,?)').run(receipt,old.id,'existing-checkout',purchased*unit,'1995-01-01T06:00:00Z');
 env.db.prepare('INSERT INTO order_items VALUES(?,?,?,?,?,?,?)').run('existing-food-order-line',receipt,'whole-wheat-rolls','全麦小餐包',unit,purchased,purchased*unit);
 world.people[old.id]={...newBlankPlayer(),generation:2,bag:{6:2}};
 world.people[newer.id]={...newBlankPlayer(),generation:1,cid:'isolated-newer',bag:{6:0}};
 world.people[missing.id]=newBlankPlayer();delete world.people[missing.id].bag;
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(world));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const origin='https://isolated-old-food.invalid',app=world63OwnerEntry({});
 async function get(instance,who,path){
  return instance.fetch(new Request(origin+path,{
   headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}}),env)
 }
 async function profile(instance,who){
  const r=await get(instance,who,'/api/world/world63/society');assert.equal(r.status,200,await r.clone().text());return r.json()
 }
 const official=(instance,who)=>fetchOfficialBackpack({fetcher:path=>get(instance,who,path)});
 const changes=()=>env.db.prepare('SELECT total_changes() n').get().n,before=changes();
 const existing=await profile(app,old),firstShelf=await official(app,old);
 assert.equal(existing.me.cid,undefined);
 assert.equal(existing.me.generation,2);
 assert.match(existing.visualReturnScope,/^[a-f0-9]{64}$/);
 assert.deepEqual(list(existing),{rows:[{name:'营养餐',quantity:2}],placeholder:''});
 assert.deepEqual(firstShelf.items,[{id:'whole-wheat-rolls',name:'全麦小餐包',quantity:3}]);
 const refreshed=world63OwnerEntry({});
 assert.deepEqual(await official(refreshed,old),firstShelf);
 assert.deepEqual(list(await profile(refreshed,old)),list(existing));
 assert.deepEqual((await official(refreshed,newer)).items,[]);
 assert.match(list(await profile(refreshed,newer)).placeholder,/地图背包暂无商品/);
 const unknown=await profile(refreshed,missing);
 assert.equal(unknown.me.bag,undefined);
 assert.match(list(unknown).placeholder,/存档暂未核实/);
 assert.doesNotMatch(list(unknown).placeholder,/暂无商品/);
 assert.match(list({...unknown,me:{...unknown.me,bag:{6:'0'}}}).placeholder,/存档暂未核实/);
 assert.match(list({...unknown,me:{...unknown.me,bag:[]}}).placeholder,/存档暂未核实/);
 assert.equal(changes(),before);
 assert.equal((await profile(app,old)).account.deposit,177);
});
