import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {national} from '../../../site/city2d-grid.js';
import {counters as produceCounters} from '../../../site/city2d-market.js';
const produceNames=new Set(produceCounters.flatMap(({goods})=>goods));
const source=readFileSync(new URL('../../../site/city2d-pocket.js',import.meta.url),'utf8');
const start=source.indexOf('  const me=data?.me,basket=me?.basket;'),end=source.indexOf('  if(me?.servings>0){',start);
assert.ok(start>=0&&end>start,'original formal ordinary pocket renderer');
const draw=new Function('ctx','with(ctx){'+source.slice(start,end)+'}');
function ownBasket(data,scope=data.visualReturnScope){
 const result=[];
 draw({data,mapItems:{},produceNames,officialIdentity:()=>scope,make(_host,kind,text){assert.equal(kind,'li');result.push(text)}});
 return result
}
(national?test:test.skip)('market basket in an older personal save remains personal over a legacy rail and lease view',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [old,other]=await Promise.all([guest(env.db,173),guest(env.db,104)]),now=21600000,s=create(now);
 s.people[old.id]={...newBlankPlayer(),generation:2,bag:{10:1},basket:{蜜橘:2,黄豆:1,青梨:0,陌生商品:70,土豆:'2'},
  lease:{city:0,unit:0,until:s.tick+42},
  railJourney:{line:'K102',from:0,to:1,route:'K102/0/1',departedAt:now-20000,until:now+100000}};
 s.people[other.id]={...newBlankPlayer(),basket:{蜜橘:9}};
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const request=who=>new Request('https://isolated-map-basket.invalid/api/world/world63/society',{
   headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}});
 const get=async who=>{const r=await world63OwnerEntry({}).fetch(request(who),env);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const changes=()=>env.db.prepare('SELECT total_changes() n').get().n,before=changes();
 const [first,second]=await Promise.all([get(old),get(other)]);
 assert.equal(first.me.cid,undefined);
 assert.deepEqual(first.me.lease,s.people[old.id].lease);
 assert.deepEqual(first.me.railJourney,s.people[old.id].railJourney);
 assert.deepEqual(first.me.bag,{10:1},'sector stock remains a different source');
 assert.notEqual(first.visualReturnScope,second.visualReturnScope);
 assert.deepEqual(ownBasket(first),['自带食材 · 蜜橘 × 2','自带食材 · 黄豆 × 1']);
 assert.deepEqual(ownBasket(second),['自带食材 · 蜜橘 × 9']);
 assert.deepEqual(ownBasket(first,null),[]);
 const reopened=await get(old);
 assert.deepEqual(ownBasket(reopened),ownBasket(first));
 assert.equal(reopened.account.deposit,173);
 assert.equal(changes(),before,'only original GET; nothing bought, moved, renewed, placed or harvested');
});
