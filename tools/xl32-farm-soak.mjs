import {createHash} from 'node:crypto';
// Real elapsed-time growth, 50x game clock. Private disposable SQLite fixture.
import {setTimeout as delay} from 'node:timers/promises';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {crops} from '../site/city2d-farm-crops.js';
const {default:host}=await import(pathToFileURL(process.env.FARM_CANDIDATE));
const minutes=Number(process.argv[2]||3);
assert.ok(minutes>0&&minutes<=180);
const dir=mkdtempSync(join(tmpdir(),'farm-long-')),file=join(dir,'private.sqlite');
let env=sandbox(file),start=performance.now(),revision=0,balance=1000,cycles=0,restarts=0;
try{
 const a=await guest(env.db,balance);
 let boot=true;
 const world=()=>boot?3600000:14400000+Math.floor((performance.now()-start)*50);
 const clock={fetch:()=>Response.json({worldMs:world(),rate:50,paused:false})};
 env.WORLD_CLOCK=clock;
 await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
 // Complete the sandbox initial population expansion before enabling formal life checks.
 boot=false;start=performance.now();
 await processWorld(env,a.id,{type:"stride",request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 const open=()=>Object.assign(env,{WORLD_CLOCK:clock,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_FARM_PILOT_SHA256:createHash('sha256').update('xile-farm-v1:'+a.id).digest('hex')});
 open();
 const origin='https://farm.invalid';
 const call=async(body,suffix='')=>{
  const r=await host.fetch(new Request(origin+'/api/world/world63/society'+suffix,{
   headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+a.token},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const d=await r.json();
  assert.equal(r.status,200,d.error);return d;
 };
 const scope=(await call()).visualReturnScope;
 assert.ok(scope);
 const end=start+minutes*60000;
 const seen=new Set(),cities=new Set();let retained=0;
 while(performance.now()<end){
  const city=cycles%63,c=crops[cycles%crops.length],item=c.name;
  if(performance.now()+c.minutes*1200+8000>end)break;
  const stand=()=>call({room:'district-'+city+'-10:1',x:420,y:250},'/presence');
  const order=async(fields,amount)=>{
   await stand();
   const command={type:'produce',scope,request:crypto.randomUUID(),slot:0,city,item,revision,...fields};
   const d=await call(command);
   balance+=amount;revision++;
   assert.equal(d.account.deposit,balance);assert.equal(d.me.farmRevision,revision);
   if(cycles%5===0){const duplicate=await call(command);assert.ok(duplicate.replay);assert.equal(duplicate.account.deposit,balance)}
   return d;
  };
  const previous=seen.has(item)?1:0;
  const useBasket=previous&&cycles%3!==1;
  const planted=useBasket?await order({op:'plant',source:'basket',price:0,expected:1},0):
   await order({op:'plant',source:'farm',price:c.cost},-c.cost).catch(async err=>{
    if(previous&&err.message.includes('缺少种苗'))return order({op:'plant',source:'basket',price:0,expected:1},0);
    throw err;
   });
  if(previous&&!planted.me.basket[item])retained++;
  const held=planted.me.basket[item]??0;
  const plot=planted.me.farmBeds[0];
  await delay(Math.max(0,Math.ceil((plot.readyAt-world())/50))+20);
  if(cycles%4===0){env.db.close();env=sandbox(file);open();restarts++}
  const check=await call();
  assert.deepEqual(check.me.farmBeds[0],plot);
  assert.ok(check.trafficClock.worldMs>=plot.readyAt);
  const harvested=await order({op:'reap',batch:plot.batch},0);
  const expected=held+c.yieldUnits,quantity=expected-1;assert.equal(harvested.me.basket[item],expected);
  const sold=await order({op:'deliver',expected,quantity,price:c.bid},c.bid*quantity);
  assert.equal(sold.me.basket[item],1);
  seen.add(item);cities.add(city);cycles++;
  console.log(JSON.stringify({elapsed:Math.round((performance.now()-start)/1000),cycles,crops:seen.size,cities:cities.size,revision,balance,restarts,retained}));
 }
 const receipts=env.db.prepare("SELECT count(*) n,sum(delta) net FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='produce'").get(a.id);
 assert.equal(receipts.n,revision);assert.equal(receipts.net,balance-1000);
 console.log('PASS',cycles,receipts);
}finally{env.db.close();rmSync(dir,{recursive:true,force:true})}
