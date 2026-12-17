// CITY_NATIONAL=1 node --test development/society/world63-farm-command-contract.test.mjs
// Direct isolated domain contract; no live command, entitlement, or calendar gate added.
import assert from 'node:assert/strict';
import test from 'node:test';
import {fieldTrial,farmTrialConfig as cfg} from './farm-trial.mjs';
import {outdoorFarmTrial as site} from '../../site/city2d-farm-sites.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

test('an existing field, actual inventory and exact maturity still define the isolated farm command',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const map=expand(region(simulate(0)),0,()=>{});
 assert.equal(map.at(site.x,site.y).lots.find(l=>l.plotId===site.id)?.terrain,'farmland');
 const state={now:600000},p={bag:{[cfg.item]:0}},spot={x:site.x,y:site.y,room:site.room},options={site:site.id};
 const check=(ok,text)=>{if(!ok)throw Error(text)};
 const sow={...options,op:'sow'},harvest={...options,op:'harvest'};
 const apply=(command,place=spot)=>fieldTrial(state,p,command,place,check);
 const refuse=(command,place,reason)=>{
  const before=structuredClone(p);assert.throws(()=>apply(command,place),reason);assert.deepEqual(p,before);
 };
 refuse(sow,spot,/种源/);
 p.bag[cfg.item]=cfg.seedUnits;
 refuse(sow,{...spot,vehicle:true},/步行/);
 refuse(sow,{...spot,x:site.maxX+1},/范围/);
 refuse({...sow,site:'unregistered-field'},spot,/没有开放/);
 assert.equal(apply(sow)[0],0);
 assert.equal(p.bag[cfg.item],0);
 const start=p.farmTrial.startedAt,mature=p.farmTrial.readyAt;
 assert.equal(mature-start,cfg.cropMs);
 refuse(sow,spot,/正在生长/);
 state.now=mature-1;
 refuse(harvest,spot,/没有成熟/);
 state.now=mature;
 refuse({op:'harvest',site:cfg.id},{room:cfg.room,x:cfg.x,y:cfg.y},/原来的示范田/);
 assert.equal(apply(harvest)[0],0);
 assert.equal(p.bag[cfg.item],cfg.harvestUnits);
 assert.equal(p.farmTrial,undefined);
 refuse(harvest,spot,/原来的示范田/);
});
