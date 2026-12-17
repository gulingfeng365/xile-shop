import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {incidentView} from '../development/society/incidents.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {privateRecoveryReadout} from '../site/city2d-scene-condition.js';

const now=1_760_000_000_000;
const saved=(actor)=>({...actor,sceneCondition:sceneCondition(actor,now)});

test('legacy profile data can claim 100 health for a malformed record, but the official private readout agrees with the scene HUD',()=>{
 const person=Object.freeze({display:'读数用角色',health:null,energy:61,fitness:50,vitals:{natural:13}});
 const legacy=incidentView({now,people:{fixture:person}},person,'fixture').life;
 assert.equal(legacy.health,100,'reproduces the misleading legacy display value');
 const snapshot=saved(person);
 assert.equal(snapshot.sceneCondition.health,null);
 assert.equal(privateRecoveryReadout(snapshot),'生命未核对 · 护盾 13/30 · 体力 61/100');
});

test('show only the returned numbers after ordinary rest or care, and keep shield separate from energy and life',()=>{
 const initial={health:35,energy:65,fitness:50,vitals:{natural:7,protection:{key:'fictional-worn-item',max:12,durability:0}}};
 const confirmedRest={...initial,energy:95},confirmedCare={...initial,energy:100,health:70};
 assert.equal(privateRecoveryReadout(saved(initial)),'生命 35/100（重伤） · 护盾 7/42 · 体力 65/100');
 assert.equal(privateRecoveryReadout(saved(confirmedRest)),'生命 35/100（重伤） · 护盾 7/42 · 体力 95/100');
 assert.equal(privateRecoveryReadout(saved(confirmedCare)),'生命 70/100（轻伤） · 护盾 7/42 · 体力 100/100');
 assert.equal(initial.health,35);
 assert.equal(initial.vitals.protection.durability,0);
});

test('actual zero survives; bad values and unconfirmed health never become full gauges or an injury stage',()=>{
 assert.equal(privateRecoveryReadout(saved({health:0,energy:0,vitals:{natural:0}})),
  '生命 0/100 · 护盾 0/30 · 体力 0/100');
 assert.equal(privateRecoveryReadout(saved({health:'12',energy:Infinity,vitals:{natural:999}})),
  '生命未核对 · 护盾未核对 · 体力未核对');
 assert.equal(privateRecoveryReadout(saved({health:100,energy:99.99})),
  '生命 100/100 · 护盾 30/30 · 体力 99.9/100');
});

test('the private tab uses only the confirmed official view; rest labels identify the affected resource',()=>{
 const page=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 const errands=readFileSync(new URL('../site/city2d-trades.js',import.meta.url),'utf8');
 assert.match(page,/confirmedOwnCondition=!document\.hidden&&!sessionRejected&&/);
 assert.match(page,/confirmedOwnCondition\?privateRecoveryReadout\(me\):recoveryUnknown/);
 assert.match(page,/pagehide',clearPrivateRecovery/);
 assert.match(page,/visualReturnScope=null;npcAgeOrigin=null;clearPrivateRecovery\(\)/);
 assert.match(page,/医院护理可恢复生命和体力，不补护盾/);
 assert.match(page,/休息 · 补体力','rest'/);
 assert.match(errands,/最多补 30 体力/);
});
