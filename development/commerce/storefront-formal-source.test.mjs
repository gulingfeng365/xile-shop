import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readCurrentCommercialSites,commercialSiteReadAuthority as A} from './storefront-formal-source.mjs';
import {directory} from './storefront-lease.mjs';
import {towns,cities,address,frontage} from '../../site/city2d-jobs.js';
import {territories} from '../../site/city2d-territories.js';
import {byDoor} from '../../site/city2d-development.js';
import {mapFormat,buildingSpace} from '../../site/city2d-map-contract.js';
import {layoutBlock,streetRect} from '../../site/city2d-rebuild-block.js';

const licenseDoor=[...byDoor.values()].find(p=>p.city===0).id,district=territories.find(t=>t.tier==='district'&&t.parentId===cities[0].id).id;
const pin={...mapFormat,revision:'test-map',manifestDigest:'a'.repeat(64)};
const scope={district,pin,worldVersion:1,worldMs:500,elapsedMs:100};
const base=address(0,6).id,front=frontage(0,45).id,duplicate=frontage(0,46).id,planned='synthetic-planned-retail';
const unknownGeometry='non-retail-or-stale';
const doors=[base,front,duplicate,licenseDoor,planned,unknownGeometry];
const spec={kind:'service',type:'shop',use:'retail',frontage:288,depth:240,levels:1,
 capacity:{unit:'customers',amount:12},grossM2:120,usableM2:90,freeM2:76,walkableM2:66};
function locate(d,id){
 if(d!==district||id===unknownGeometry)return null;
 return buildingSpace(layoutBlock(streetRect(310,1001,2,2),true,[{id,district,spec}],[]).lots[0]);
}
function fixture(t,{open=true,phase='open',counterOpen=true}={}){
 assert.equal(towns.length,63);
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 for(const f of ['schema','migrations/youdan-bank','migrations/city2d-society'])db.exec(readFileSync(new URL('../../database/'+f+'.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({format:2,now:500,
   development:{[licenseDoor]:{phase,kind:1,owner:'PRIVATE-BUILDER'}},
   enterprises:{[licenseDoor]:{kind:1,open:counterOpen,owner:'PRIVATE-OPERATOR',cash:9999,journal:['PRIVATE']}}}));
 const stmt=db.prepare("INSERT INTO society_entities VALUES('firms',?,1,?)");
 for (const [key,city,sector,opened,sites] of [['6',0,6,false,[]],['800',0,6,open,[45,46]],['801',0,10,false,[46]],['802',1,6,true,[45]]]){
   stmt.run(key,JSON.stringify({city,sector,open:opened,sites,owner:'PRIVATE-OWNER',cash:8415,staff:['PRIVATE-WORKER']}));
 }
 db.exec('PRAGMA query_only=ON');
 const read={prepare(sql){const p=db.prepare(sql);return {bind(...args){return {first:()=>p.get(...args)}},first(){return p.get()}}}};
 return {db,read,args:{scope,doors,locate,readPin:()=>pin}};
}
test('same-head read-only SQLite returns existing shop-site status, closed retains registration and planned unknown',async t=>{
 const {db,read,args}=fixture(t),p=await readCurrentCommercialSites(read,args,A);
 assert.equal(p.ok,true);assert.deepEqual(p.rows.map(r=>r.registration),[
  'registered-firm-closed','registered-firm-open','conflicting-registration','licensed-counter-open','no-verified-operator','geometry-unverified']);
 assert.ok(p.rows.slice(0,5).every(r=>r.usableM2===90&&r.rent===null&&r.legalVacancy===null&&r.commercialTitle===null));
 assert.equal(p.commercialListingSource,'unavailable');assert.equal(p.verifiedVacantCount,null);
 assert.equal(p.complete,false);assert.equal(p.elapsedMs,100);
 assert.deepEqual(directory({district,now:p.elapsedMs,listings:p.listings,locate}),[]);
 assert.equal(p.authorizesLease,false);assert.equal(p.writes,0);assert.equal(db.prepare('SELECT version FROM society_world').get().version,1);
 assert.doesNotMatch(JSON.stringify(p),/PRIVATE|9999|8415/);
});
test('closed private counter remains registered; a development not actually built is not a commercial offer',async t=>{
 let f=fixture(t,{open:false,counterOpen:false}),p=await readCurrentCommercialSites(f.read,f.args,A);
 assert.equal(p.rows[1].registration,'registered-firm-closed');assert.equal(p.rows[3].registration,'licensed-counter-closed');
 f=fixture(t,{phase:'vacant'});p=await readCurrentCommercialSites(f.read,f.args,A);
 assert.equal(p.rows[3].registration,'counter-registration-unverified');assert.equal(p.verifiedVacantCount,null);
});
test('no scope, stale world, wrong district, duplicate IDs, excess page or changed map fails closed',async t=>{
 const f=fixture(t);
 for(const [args,authority] of [[f.args,Symbol('bad')],[{...f.args,scope:{...scope,worldVersion:2}},A],
  [{...f.args,scope:{...scope,district:'invalid'}},A],[{...f.args,doors:[base,base]},A],
  [{...f.args,doors:Array.from({length:129},(_,i)=>'door-'+i)},A],
  [{...f.args,readPin:()=>({...pin,revision:'wrong'})},A]]){
    const p=await readCurrentCommercialSites(f.read,args,authority);
    assert.equal(p.ok,false);assert.deepEqual(p.rows,[]);assert.deepEqual(p.listings,[]);
 }
});
test('discard actual changed head while awaiting map lookup, no stale candidate exposed',async t=>{
 const f=fixture(t);let changed=false;
 const p=await readCurrentCommercialSites(f.read,{...f.args,locate:async(d,id)=>{
  if(!changed){f.db.exec('PRAGMA query_only=OFF; UPDATE society_world SET version=2; PRAGMA query_only=ON');changed=true;}
  return locate(d,id);
 }},A);
 assert.equal(p.ok,false);assert.deepEqual(p.rows,[]);assert.equal(p.reason,'head-changed');
});
import {mountCommercialSiteStatus} from './storefront-formal-source-panel.mjs';
class N {
 constructor(tag){this.tag=tag;this.children=[];this.ownerDocument={createElement:t=>new N(t)};this.actions={};}
 append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}setAttribute(k,v){this[k]=v}
 addEventListener(k,f){this.actions[k]=f}find(t){return [...(t===this.tag?[this]:[]),...this.children.flatMap(x=>x.find(t))]}
}
test('read-only game panel does not describe zero vacancy; closed sites remain registered, no rent action',async t=>{
 const f=fixture(t),root=new N('root'),inspected=[];let role='A';
 const p=mountCommercialSiteStatus(root,{read:()=>readCurrentCommercialSites(f.read,f.args,A),roleScope:()=>role,onInspectDoor:d=>inspected.push(d)});
 await p.ready;
 const text=root.find('p').map(v=>v.textContent).join(' ');
 assert.match(text,/实际空置数量未知/);assert.match(text,/停业（不等于空置）/);
 assert.equal(root.find('button').length,5);assert.ok(root.find('button').every(b=>b.textContent==='查看原门址'));
 root.find('button')[0].actions.click();assert.deepEqual(inspected,[{district,buildingId:base}]);
 role='B';root.find('button')[1].actions.click();assert.equal(inspected.length,1);
 p.dispose();assert.equal(root.children.length,0);
});
// Historical regression definitions only; official runtime acceptance is separate.
test('reject map change during asynchronous final world head read',async t=>{
 const f=fixture(t);let livePin=pin;
 const read={prepare(sql){
  const q=f.read.prepare(sql);
  if(!sql.startsWith('SELECT version worldVersion'))return q;
  return {async first(){const result=await q.first();livePin={...pin,revision:'after-final-await'};return result;}};
 }};
 const p=await readCurrentCommercialSites(read,{...f.args,readPin:()=>livePin},A);
 assert.equal(p.reason,'head-changed');
 assert.deepEqual(p.rows,[]);
});
test('in-flight owner request keeps its original scope and requested doors',async t=>{
 const f=fixture(t),pending={...f.args,scope:{...scope,pin:{...pin}},doors:[...doors]};
 const p=await readCurrentCommercialSites(f.read,{...pending,locate:async(d,id)=>{
  pending.scope.district='wrong-district';
  pending.scope.pin.revision='caller-mutated';
  pending.doors.splice(0,pending.doors.length,'foreign-door');
  return locate(d,id);
 }},A);
 assert.equal(p.ok,true);
 assert.deepEqual(p.rows.map(row=>row.buildingId),doors);
 assert.equal(p.district,district);
 assert.equal(p.pin.revision,pin.revision);
 assert.equal(p.authorizesLease,false);
});
