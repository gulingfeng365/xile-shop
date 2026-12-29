// CITY_NATIONAL=1 node corridors/chain.test.mjs
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {hash,readArtifact} from '../artifact.mjs';
import {retirementInventory} from '../official/journey-inventory.mjs';
import {auditRailClearance} from '../rail-link-check.mjs';
import {approved,corridorSource,reviewedScreen} from './evidence.mjs';
import {sequences,sensible} from './chain-shape.mjs';
import {classify,terrain} from './survey.mjs';
import {verifyGates} from './chain-district.mjs';
import {proposal} from './trial.mjs';
import {trialHash} from './proof.mjs';
import {tariff} from './fare.mjs';

const receipt=JSON.parse(readFileSync(new URL('chain-summary.json',import.meta.url)));
const {route}=receipt.plan;
const map=readArtifact(resolve(import.meta.dirname,'../rail-map'),approved);
const area=map.district(route.district),members=route.members.map(id=>area.metro.lines.find(q=>q.id===id));

test('proposed entrance groups use every existing gate once and keep a direct ride between each original pair',()=>{
  const orders=[...sequences(...members)].filter(q=>sensible(q.groups,members));
  const pick=orders.find(q=>q.groups.every((g,i)=>g.every((s,j)=>route.stops[i]?.[j]===s.id)));
  assert(pick);
  assert.deepEqual(pick.groups.map(g=>g.map(s=>s.id)),route.stops);
  assert.equal(route.stops.flat().length,4);
  assert.equal(route.stops.length,3);
  assert.equal(sensible(pick.groups.slice(1),members),false);
  assert.equal(classify(receipt.plan),'efficiency');
  assert.equal(classify({report:{...receipt.plan.report,fleet:5}}),'service-investment');
  assert.equal(receipt.activation,false);
});

test('the exact old transit inventory blocks busy lines, both entrance aliases and inconsistent evidence',()=>{
  const {sql,params}=retirementInventory(approved,members);
  const db=new DatabaseSync(':memory:');
  try{
    db.exec('CREATE TABLE world63_map_journeys_v1(revision TEXT, state_json TEXT)');
    function insert(guide,saved=null,pin=approved){
      const row={guide,pin,ground:{pose:{pin}},transit:{pin,saved}};
      db.prepare('INSERT INTO world63_map_journeys_v1 VALUES (?,?)').run(approved.revision,JSON.stringify(row));
    }
    const stats=()=>db.prepare(sql).get({'?1':params[0],'?2':params[1],'?3':params[2]});
    assert.equal(stats().total,0);
    insert(null,{stage:'ride',lineId:members[0].id,proof:{...approved,lineId:members[0].id}});
    insert(members[0].stations[1].id);
    insert('station/'+members[1].stations[1].id);
    insert(null,null,{...approved,manifestDigest:'0'.repeat(64)});
    const r=stats();
    assert.equal(r.total,4);
    assert.deepEqual(JSON.parse(r.blockedLines),route.members.toSorted());
    assert.deepEqual([r.affectedActive,r.affectedGuides,r.inconsistent],[1,2,1]);
  }finally{db.close()}
});

const fareRoot=process.env.CORRIDOR_FARE_ROOT??resolve(import.meta.dirname,'../../../..');
test('fares apply to the actual ride only, never bill a card or extend a free interchange twice',
  {skip:!existsSync(resolve(fareRoot,'site/city2d-rebuild-fares.js'))},async()=>{
    const f=await tariff();
    assert.equal(f.metro([9900,100.2]),1);
    assert.equal(f.metro([9900,100.8]),2);
    const card={month:'2026-01',spent:0,lastMs:0,connection:null};
    const {total,quotes}=f.urban(['tram','metro','bus'].map((mode,i)=>({mode,metres:4200,atMs:1000*i})),{card});
    assert.equal(total,2);assert.deepEqual(quotes.map(q=>q.transfer),[0,1,0]);
    assert.deepEqual(card,{month:'2026-01',spent:0,lastMs:0,connection:null});
  });

const {CORRIDOR_DOORS,CORRIDOR_PAIRS,CORRIDOR_SCREEN}=process.env;
test('measured proposal replays both maps. Straightening the secondary gallery hits an active transfer',
  {skip:!CORRIDOR_DOORS},async()=>{
    const c=corridorSource(CORRIDOR_DOORS,CORRIDOR_PAIRS),s=reviewedScreen(CORRIDOR_SCREEN);
    const proposed=await proposal(c,s,route.district,route.id);
    assert.equal(hash(proposed),trialHash);
    assert.equal(proposed.verified.hostTrips,676);
    assert.equal(proposed.verified.pricing.higher,0);
    const {trial,plan}=proposed,ctx=terrain()(trial.district);
    const line=trial.metro.lines.find(l=>l.id===route.id);
    const {links}=plan.geometry;
    auditRailClearance(trial,ctx,links);
    const station=line.stations.find(s=>s.exits?.length),exit=station.exits[0];
    assert(exit.access.length>4);
    exit.access=[exit.point,exit.shaft,station.shaft,station.platform];
    assert.throws(()=>auditRailClearance(trial,ctx,links),/same-level passage/);
    exit.point=[exit.point[0]+1,exit.point[1]];
    assert.throws(()=>verifyGates(c.district(route.district),members,line,trial));
    assert.deepEqual(c.artifact.district(route.district),area);
  });
