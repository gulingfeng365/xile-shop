import assert from 'node:assert/strict';
import test from 'node:test';
import {gzipSync} from 'node:zlib';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {junctionAt,capture} from './traffic.mjs';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {cameraAt} from '../../site/city2d-junction.js';
import {fleet} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {roadDutyApproach,roadDutyAcknowledgement,recordedRoadPenalty} from '../../site/city2d-road-duty.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';

test('existing official duty order, real stopped vehicle and preserved fixed camera remain independent of new writes',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const officer=await guest(env.db,1000),driver=await guest(env.db,1000),bystander=await guest(env.db,1000);
 const estate=env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)");
 for(const u of [officer,driver,bystander])estate.run(u.id,JSON.stringify(newBlankPlayer()));
 const start=1802479753842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 assert.equal((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok,true);
 const p=env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?");
 const put=env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?");
 const patch=(u,add)=>put.run(JSON.stringify({...JSON.parse(p.get(u.id).body),...add}),u.id);
 const model=fleet.findIndex(row=>row[4]==='sedan');
 patch(driver,{generation:1,caravan:{city:0,model,plate:'隔离勤务·001',purchased:start-1,deliveries:0,condition:100,income:0,insuredUntil:start+500000}});
 patch(officer,{firm:1,role:0,work:{elapsed:0,last:start,done:false}});
 const node=junctionAt(coreX+160,coreY+200);
 const actual=region(simulate(0));actual.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(actual,0,()=>{});
 const entry=world63OwnerEntry({'/open-world.html':gzipSync('<html lang="zh-CN">隔离交通勤务</html>').toString('base64')});
 const base='https://xn--fjqs1p.shop',api='/api/world/world63/society';
 const rpc=(who,path=api,body)=>entry.fetch(new Request(base+path,{method:body?'POST':'GET',headers:{
  Cookie:'__Host-xile_session='+who.token,'X-Xile-Map-Mode':'national-63',...(body?{Origin:base,'Content-Type':'application/json'}:{})
 },...(body?{body:JSON.stringify(body)}:{})}),env);
 const json=async(who,path=api,body)=>{
  const res=await rpc(who,path,body);assert.equal(res.status,200,await res.clone().text());return res.json()
 };
 assert.equal((await rpc(driver,'/open-world')).status,200);
 Object.assign(clock,{worldMs:start+500,paused:false,rate:50,revision:2});
 await json(officer,api+'/presence',{room:'street',x:node.x-12,y:node.y-12});
 await json(bystander,api+'/presence',{room:'street',x:node.x-22,y:node.y-15});
 assert.equal((await rpc(bystander,api,{type:'traffic',op:'全向停止',request:'unqualified-duty-view'})).status,409);
 await json(officer,api,{type:'traffic',op:'全向停止',request:'isolated-real-duty-order'});
 const balanceAtStart=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(driver.id).deposit;
 clock.worldMs+=175000;
 const view=await json(driver),title=activeDepotTitle(view,()=>true);
 assert.ok(title);
 assert.equal(view.trafficOrders.length,1);
 assert.equal(view.trafficOrders[0].actor,undefined);
 const prepare=(gap,speed=0)=>({world:actual,worldMs:clock.worldMs,orders:view.trafficOrders,scope:view.visualReturnScope,
  title,mounted:title.key,speed,body:{...roadVehicleFootprint({x:node.x-node.bars[0]-models.sedan[0]-gap,
    y:node.y+36,angle:0,style:'sedan'}),level:'surface'}});
 const outside=prepare(120,40),warning=roadDutyApproach(outside);
 assert.equal(warning.state,'approach');
 assert.equal(roadDutyAcknowledgement(warning,warning),null,'a moving car may see the warning, but cannot acknowledge stopped');
 const stopped=prepare(18);
 assert.ok(clearDriveHull(actual,models.sedan,stopped.body.x,stopped.body.y,0));
 const active=roadDutyApproach(stopped);
 assert.equal(active.state,'stopped');assert.equal(active.frontRemaining,18);
 assert.equal(roadDutyAcknowledgement(warning,active).camera,cameraAt(node,0).id);
 assert.equal(roadDutyAcknowledgement(active,{...active,scope:'another-account-scope'}),null);
 assert.equal(roadDutyApproach({...stopped,mounted:'not-entitled'}),null);
 assert.equal(roadDutyApproach({...stopped,title:null}),null);
 assert.equal(roadDutyApproach({...stopped,worldMs:view.trafficOrders[0].until}),null);
 assert.equal(roadDutyApproach({...stopped,body:{...stopped.body,level:'underpass'}}),null);
 assert.equal(roadDutyApproach({...stopped,body:{...stopped.body,y:node.y-36}}),null);
 assert.equal(roadDutyApproach({...stopped,orders:[{...view.trafficOrders[0],x:node.x+6}]}),null);
 assert.equal((await json(driver)).me.roadStop,undefined,'the advisory is not a highway stop or reboarding grant');
 assert.equal((await rpc(driver,api,{type:'highway',op:'board',request:'no-formal-shortcut'})).status,409);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(driver.id).deposit,balanceAtStart);
 assert.equal((await json(driver)).me.tickets,undefined);

 // Feed the existing trusted simulation action directly, not a published
 // position claim and not a forged authority endpoint. This controlled
 // replay verifies that the old fixed camera and receipts still render.
 const earlier={x:node.x-node.bars[0]-16,y:node.y+36,angle:0,style:'sedan',paint:1,at:clock.worldMs-10000};
 const later={...earlier,x:node.x-node.bars[0]+12,at:clock.worldMs};
 const event=capture(earlier,later);assert.ok(event);
 await processWorld({...env,[existingWorld63]:true},driver.id,{type:'camera',request:'existing-trusted-camera-fixture',event});
 const seen=await json(driver),complaint=seen.me.tickets[0];
 assert.deepEqual(complaint.frame.mount,cameraAt(node,0));
 assert.equal(complaint.frame.camera,active.camera);
 assert.match(recordedRoadPenalty(complaint),new RegExp(String(complaint.fine)));
 assert.equal(recordedRoadPenalty({...complaint,frame:null}),null);
 assert.deepEqual((await json(officer)).me.cameraBook[0].frame,complaint.frame);
 assert.equal((await json(bystander)).me.tickets,undefined);
 assert.equal((await json(bystander)).me.cameraBook,undefined);
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(driver.id).deposit,balanceAtStart);
 const pay={type:'traffic',op:'pay',ticket:complaint.id,request:'existing-charge-once'};
 assert.equal((await rpc(bystander,api,pay)).status,409);
 assert.equal((await rpc(driver,api,pay)).status,200);
 assert.equal((await rpc(driver,api,pay)).status,200);
 const settled=await json(driver);
 assert.ok(settled.me.tickets[0].paid);
 assert.equal(settled.account.deposit,balanceAtStart-complaint.fine);
 assert.equal(settled.treasury-seen.treasury,complaint.fine);
 assert.deepEqual(settled.me.tickets[0].frame,complaint.frame,'no live player camera replacement after payment');
});
