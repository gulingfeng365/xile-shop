import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {districtSites} from '../../../site/city2d-development.js';
import {address} from '../../../site/city2d-jobs.js';

const source=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('function desk(){'),end=source.indexOf('\n}',start);
assert.ok(start>=0&&end>start);
const render=new Function('ctx','with(ctx){'+source.slice(start,end+2)+'desk()}');
function desk(lot,floor,data,mode='official'){
 const out={controls:[],sections:[],creditReads:0};
 const {plotId}=lot,dom={title:{},body:{textContent:''},visit:{},rides:{replaceChildren(){out.controls=[]}}};
 const ctx={world:{venues:new Map([[plotId,lot]])},here:()=>plotId,floor,
  world63OwnerPlay:mode==='official',world63ReadOnly:mode==='read-only',
  room:{},$:name=>dom[name],sunnyMallFloor:()=>false,officialHomeBuild:true,officialHomeBinding:()=>false,
  society:{live:()=>true,tradeSnapshot:()=>data,open:(...q)=>out.sections.push(q),npcWorldTime:()=>null},development:data.development??{},
  dialogAt:()=>{dom.body.textContent='原有展台服务';},modal:{showModal(){}},online:{refresh(){assert.fail('read-only render made a request')}},
  button:(title)=>title,shifts:{retail:['活动室','排放展品','店员']},hour:()=>null,npcSceneSample:()=>null,
  indoorCrowd:()=>[{name:'值班员'}],
  book:{get credit(){out.creditReads++;assert.equal(mode,'trial','formal desk must not read browser coupon storage');return 29}}};
 dom.rides.append=(title)=>out.controls.push(title);
 render(ctx);return {...out,text:dom.body.textContent,title:dom.title.textContent}
}
(nationalRequired()?test:test.skip)('actual formal account projection preserves legacy/native balances; service desk never converts or spends browser coupons',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const old=await guest(env.db,87),native=await guest(env.db,139),now=21600000,world=create(now);
 world.people[old.id]={...newBlankPlayer(),generation:2,bag:{10:3}};
 world.people[native.id]={...newBlankPlayer(),generation:1,cid:'isolated-native-role-01',bag:{10:1}};
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(world));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const app=world63OwnerEntry({});
 async function get(who){
  const res=await app.fetch(new Request('https://isolated-old-roles.invalid/api/world/world63/society',{
   headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}}),env);
  assert.equal(res.status,200,await res.clone().text());return res.json()
 }
 const before=env.db.prepare('SELECT total_changes() n').get().n;
 const original=[await get(old),await get(native)],site=address(0,6);
 assert.deepEqual(original.map(v=>[v.me.cid??null,v.me.generation,v.account.deposit,v.me.bag[10]]),
  [[null,2,87,3],['isolated-native-role-01',1,139,1]]);
 assert.notEqual(original[0].visualReturnScope,original[1].visualReturnScope);
 const physical={plotId:site.id,name:site.name,use:'retail',city:0,sector:6};
 for(const data of original)for(const mode of ['official','read-only']){
  const lobby=desk(physical,1,data,mode);
  assert.ok(lobby.controls.includes('岗位与企业'));
  assert.ok(lobby.controls.includes('上楼查看'));
  assert.match(lobby.text,/尚未开放正式购买鲜花或出售渔获/);
  assert.equal(lobby.creditReads,0);
  assert.ok(!lobby.controls.some(x=>/券|出售渔获/.test(x)));
  const upper=desk(physical,2,data,mode);
  assert.deepEqual(upper.controls,['岗位与企业']);
  assert.match(upper.text,/尚未接入正式岗位或联邦币结算/);
  assert.doesNotMatch(upper.text,/12 券|\b87\b|\b139\b/);
  const school=desk({plotId:'school',schoolIndex:0,city:0},2,data,mode);
  assert.deepEqual(school.sections,[[0,5,undefined,11]],'real school entry stays put');
  const licensedSite=districtSites[0],l=desk({...physical,plotId:licensedSite.id},1,
   {...data,development:{[licensedSite.id]:{phase:'open',kind:1}}},mode);
  assert.ok(l.controls.includes('营业执照与柜台'));
 }
 const trial=desk(physical,1,original[0],'trial'), upstairs=desk(physical,2,original[0],'trial');
 assert.ok(trial.controls.includes('买花 · 5 券')&&trial.controls.includes('出售渔获'));
 assert.match(upstairs.text,/获得 12 券/);
 assert.deepEqual((await Promise.all([get(old),get(native)])).map(v=>[v.account.deposit,v.me.bag[10]]),[[87,3],[139,1]]);
 assert.equal(env.db.prepare('SELECT total_changes() n').get().n,before,'no identity, grants, wallet or inventory writes');
});
function nationalRequired(){return process.env.CITY_NATIONAL==='1'}
