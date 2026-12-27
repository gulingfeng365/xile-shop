import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {create,view} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {guest,sandbox} from './preview.mjs';
import {nearestPoliceDistance} from '../../site/city2d-armory.js';
import {confinement,inCustody,custodyExpired} from '../../site/city2d-law.js';
import {ownerPoliceCaseSceneChildren as project} from './world63-g10-owner-police-scene.mjs';

const now=1700000000000,marker='fixture-private-only';
const unit=(n,x,y)=>({id:marker+'-draw-'+n,x,y,health:82,fitness:62,armed:false,role:'patrol',
 vitals:{natural:24,combatRecoveryClock:{generation:1,dueMotionMs:999,revision:3,proof:marker}},
 privateReceipt:{value:marker},arbitraryFutureField:[marker],cid:marker+'-resident'});
const fixture=()=>({number:7,stage:'pursuit',room:'street',arrival:now-5000,level:1,
 origin:{x:100,y:100},target:{x:200,y:200},units:[unit(1,140,150)],leadOfficer:unit(2,155,160),
 leadId:marker+'-legacy-reference',offences:[],seized:[],legalStatement:false,appealed:false});
const actor=()=>({energy:80,bag:{},firm:null,role:null,xp:{},history:[],review:[],
 armory:{items:{},case:fixture()}});
const permitted=['x','y','health','shield','shieldMax','injury','down','recoverAt','recoverRealMs','armed','role'].sort();

test('the independent fragment uses actual game public summary and keeps native SQLite owner state unchanged',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const guestActor=await guest(env.db);
 const state=create(now);state.people[guestActor.id]=actor();
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
 const saved=()=>env.db.prepare("SELECT body,revision FROM society_entities WHERE kind='people' AND entity_id=?").get(guestActor.id);
 const before=saved(),{state:loaded,version}=await readState(env.XILE_DB);
 assert.equal(version,1);
 const response=view(loaded,guestActor.id,[1]),current=response.me.armory.case;
 const projected=project(current);
 assert.equal(projected.ok,true);assert.equal(projected.displayOnly,true);
 assert.equal(projected.requiresReferenceAdapter,true);
 assert.deepEqual(Object.keys(projected.children).sort(),['leadOfficer','units']);
 const pairs=[projected.children.units[0],projected.children.leadOfficer];
 const publicPairs=response.policeUnits.filter(p=>!p.cruiser);
 assert.equal(publicPairs.length,2);
 for(const [i,item] of pairs.entries()){
  assert.deepEqual(Object.keys(item).sort(),permitted);
  for(const k of ['x','y','health','shield','shieldMax','injury','down','recoverAt','recoverRealMs','armed','role'])
   assert.deepEqual(item[k],publicPairs[i][k],k);
  assert.ok(!('id' in item));assert.ok(!('vitals' in item));
 }
 assert.ok(!JSON.stringify(projected).includes(marker));
 // Only the alternate child projection is considered. Existing public
 // scene identity transport and owner authorization are untouched.
 assert.deepEqual(saved(),before);
 assert.deepEqual(current,loaded.people[guestActor.id].armory.case);
 assert.deepEqual((await readState(env.XILE_DB)).state.people[guestActor.id],loaded.people[guestActor.id]);
});

test('actual existing proximity and court read helpers agree for valid coordinates; the owner case is not modified',()=>{
 const source=fixture(),before=structuredClone(source);
 const result=project(source);
 assert.equal(result.ok,true);
 const copied={...source,...result.children};
 const scope={x:146,y:154};
 const distance=file=>nearestPoliceDistance(file,now,scope,[file.leadOfficer,...file.units]);
 assert.equal(distance(copied),distance(source));
 assert.deepEqual(source,before);
 const court={...fixture(),stage:'sentence',city:1,until:now+300,judgment:{term:30},legalStatement:true};
 const narrow=project(court),alternate={...court,...narrow.children};
 for(const p of [alternate,court]){
  assert.equal(confinement(p),true);assert.equal(inCustody(p),true);
  assert.equal(custodyExpired(p,now),false);assert.equal(custodyExpired(p,now+301),true);
  assert.deepEqual(p.judgment,{term:30});assert.equal(p.legalStatement,true);
 }
});

test('malformed and uncertain children fail closed, never falling back to raw members',()=>{
 const cases=[null,{}, {units:[],leadOfficer:null},{units:Array(1)},
  {units:[{x:NaN,y:1,receipt:marker}]},{units:Array(129).fill(unit(1,1,1))},
  {units:{}},{leadOfficer:{receipt:marker}}];
 assert.equal(project(cases[0]).ok,false);
 assert.deepEqual(project(cases[1]).children,{});
 assert.deepEqual(project(cases[2]).children,{units:[],leadOfficer:null});
 for(const item of cases.slice(3))
  assert.deepEqual(project(item),{ok:false,displayOnly:true,requiresReferenceAdapter:true,children:null});
 const corrupt={...unit(1,1,1),health:{proof:marker},role:marker,
  combatRecoverAt:{proof:marker},unknown:{proof:marker}};
 const answer=project({units:[corrupt]});
 assert.equal(answer.ok,true);
 assert.equal(answer.children.units[0].health,null);
 assert.equal(answer.children.units[0].recoverAt,null);
 assert.ok(!('role' in answer.children.units[0]));
 assert.ok(!JSON.stringify(answer).includes(marker));
});

test('existing client reference consumers are explicitly an integration gate, not silently replaced',()=>{
 const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const panel=readFileSync(new URL('../../site/city2d-armory-ui.js',import.meta.url),'utf8');
 assert.match(map,/for\(const unit of data\?\.me\?\.armory\?\.case\?\.units\|\|\[\]\)\s*add\(\{id:unit\.id,x:unit\.x,y:unit\.y/);
 assert.match(panel,/nearestPoliceDistance\(c,now,pos,\[c\.leadOfficer,\.\.\.\(c\.units\|\|\[\]\)/);
 const read=project(fixture());
 assert.equal(read.requiresReferenceAdapter,true);
 // Never manufacture substitute reference IDs or exercise actual actions.
 assert.ok(read.children.units.every(u=>!Object.hasOwn(u,'id')));
});
