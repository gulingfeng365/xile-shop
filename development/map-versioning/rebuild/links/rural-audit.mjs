// CITY_NATIONAL=1 node links/rural-audit.mjs ROOT TRUSTED_SURVEY [start] [end]
// Independent passenger replay over the read-only, measured feeder package.
// This does not establish business rights or change any ticket or asset.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {linksFixture} from './fixture.mjs';
import {linkStep} from './host.mjs';
import {linkGround} from './net.mjs';
import {seats} from '../../../../site/city2d-nation-data.js';
import {linkPose} from '../../../../site/city2d-rebuild-link-visit.js';
import {busFleet,busCall,busVehicle,busLeg,busOptions} from '../../../../site/city2d-rebuild-link-bus.js';
import {stopApproach} from '../../../../site/city2d-rebuild-link-guide.js';
import {ruralDirectory,ruralManifest,ruralSiteId,verifyRuralStop} from '../corridors/rural/reader.mjs';

const localScope='f'.repeat(64);
const subject={epochId:'offline-links',epochAt:0,cid:'sample',generation:1};
const stamp=ms=>({motionMs:ms,worldMs:ms*50,revision:1,protocol:'world63-dual-phase-v1',paused:false});
const hash=b=>createHash('sha256').update(b).digest('hex');
async function replay(group,leg,run,options){
  const ground={scene:'street',pin:options.pin,seq:1,district:group.district,point:leg.origin.street,motionMs:0};
  const mockGrant=Object.freeze({payable:true,amount:1,currency:'联邦币',free:false});
  let state=null,billed=0;
  const tickets={quote:()=>mockGrant,authorize:o=>{
    assert.deepEqual(o.operatorData,{source:'rural',originCity:group.city,destinationCity:group.city,
      originalTrial:false,dispatchTag:group.dispatchTag,fleet:group.fleet,capacity:busFleet(group.fleet).capacity,
      departMs:run.departMs,arriveMs:run.arriveMs,vehicleId:run.vehicleId});
    billed++;return {ok:true,...mockGrant,receipt:{id:'fixture',amount:1,...o}};
  }};
  async function step(nowMs,id,fields={}){
    const body=id?{id,seq:state?.seq??0,...fields}:null;
    const r=await linkStep({...options,subject,scope:localScope,clock:stamp(nowMs),nowMs,ground,tick:1,
      record:state,body,tickets});
    assert.ok(r.ok,group.key+'/'+leg.service+'/'+id+'/'+r.reason);
    if(r.changed)state=JSON.parse(JSON.stringify(r.state));
    return r;
  }
  const {siteId,service,to}=leg;
  const start=await step(run.dockMs,'wait',{siteId,service,to});
  assert.equal(start.reply.pose.run.runId,run.runId);
  const {actions}= (await step(run.openMs)).reply;
  const {runId,offer,disabled}=actions.find(a=>a.id==='board');
  assert.equal(runId,run.runId);assert.ok(!disabled&&offer);
  await step(run.openMs,'board',{runId,offer});
  const t=Math.floor((run.departMs+run.arriveMs)/2);
  const {pose,model}=(await step(t)).reply;
  assert.deepEqual(linkPose(model.leg,model.visit,t),pose);
  assert.equal(pose.stage,'ride');assert.equal(pose.vehicle.vehicleId,run.vehicleId);
  const off=await step(run.alightMs,'alight');
  const at=off.reply.pose.stageEndsMs;
  const exit=await step(at,'exit');
  assert.equal(exit.reply.pose.stage,'outside');
  const done=await step(at,'ack');
  assert.deepEqual(done.land,leg.destination.street);
  assert.equal(billed,1);
}
export async function auditRuralLinks(root,ruralTablePin,{start=0,end=Infinity}={}){
  const fixture=await linksFixture(),{pin,view,original}=fixture;
  assert.deepEqual(ruralTablePin.pin,pin);assert.equal(ruralTablePin.key,ruralManifest);
  const read=k=>readFileSync(join(root,k)),bytes=read(ruralManifest);
  assert.equal(bytes.byteLength,ruralTablePin.bytes);assert.equal(hash(bytes),ruralTablePin.digest);
  const manifest=JSON.parse(bytes);
  const options={...fixture,read,ruralTablePin,busTablePin:null};
  const directory=ruralDirectory(options),groundAt=linkGround(fixture);
  end=Math.min(end,manifest.routes.length);
  assert.ok(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&0<=start&&start<end);
  const counts={groups:0,stops:0,services:0,vehicles:0,slots:0,journeys:0,replayed:0,through:0,
    maxApproachM:0,longestKm:0};
  const errors=[];
  for(const ref of manifest.routes.slice(start,end)){
    try{
      const group=await directory.group(ruralSiteId(ref.group,0));
      const fleet=busFleet(group.fleet);
      assert.ok(fleet&&group.district.startsWith(seats[group.city].id+'-'));
      const seen=new Set();
      for(const s of group.stations){
        assert.ok(await verifyRuralStop(original,s,groundAt,group),'unverified ground '+s.anchorId);
        const g=await groundAt(s.street);
        const session={world:{ground:()=>g},pin,street:()=>s.anchor,scene:()=>'street',locked:()=>false};
        const station={...s,source:'rural',point:s.street};
        const access=await stopApproach(session,station,0,{walkOnly:true});
        assert.ok(access?.leg&&!access.leg.transfer&&access.walkM<=40,'curb path '+s.anchorId);
        assert.deepEqual(access.leg.points.at(-1),s.street);
        counts.maxApproachM=Math.max(counts.maxApproachM,access.walkM);
        const choices=busOptions(group,s.siteId);
        assert.ok(choices.length>0);
        for(const option of choices){
          const leg=busLeg(group,option);
          assert.ok(leg&&leg.origin.siteId===s.siteId&&leg.source==='rural');
          assert.equal(leg.fleet,fleet.id);assert.equal(leg.capacity,fleet.capacity);
          const vehicleIds=new Set();
          let now=17_610_789,run;
          for(const _ of group.vehicles){
            run=busCall(leg,now);
            assert.ok(busVehicle(leg,run,run.openMs)?.canBoard);
            assert.ok(busVehicle(leg,run,run.alightMs)?.canAlight);
            vehicleIds.add(run.vehicleId);
            now=run.boardUntilMs+1;counts.slots++;
          }
          assert.equal(vehicleIds.size,group.vehicles.length);
          if(option.stops===1)seen.add(leg.service);
          else counts.through++;
          counts.journeys++;counts.longestKm=Math.max(counts.longestKm,leg.km);
          await replay(group,leg,run,options);
          counts.replayed++;
        }
        counts.stops++;
      }
      assert.equal(seen.size,group.calls.length);
      counts.vehicles+=group.vehicles.length;counts.services+=seen.size;counts.groups++;
    }catch(e){errors.push({group:ref.group,reason:String(e.message).slice(0,240)})}
  }
  return {pin,digest:ruralTablePin.digest,start,end,counts,errors};
}
if(import.meta.main){
  const [root,survey,start='0',end='Infinity']=process.argv.slice(2);
  assert(root&&survey,'supply local package root and independent timetable pin');
  const q=JSON.parse(readFileSync(survey));
  const report=await auditRuralLinks(root,q.ruralTablePin??q,{start:Number(start),end:Number(end)});
  console.log(JSON.stringify(report));
  if(report.errors.length)process.exitCode=1;
}
