import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetTop,streetRow} from '../site/city2d-grid.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {civicDestination} from '../site/city2d-destination-search.js';
import {schools,schoolPanel} from '../site/city2d-schools.js';
import {currentSchoolVisit} from '../site/city2d-society.js';
import {serverDoorSearch} from '../development/map-versioning/rebuild/official/search.mjs';
import {finderDoor} from '../site/city2d-rebuild-guide.js';
import {sandbox,guest} from '../development/society/preview.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {schooling} from '../development/society/qualifications.mjs';

const root=process.env.XILE_ACTUAL_CIVIC_MAP;
const fixture=JSON.parse(readFileSync(new URL('./fixtures/YD-XL-XLC-YX-civic-door-moved.json',import.meta.url)));
const native=expand(region(simulate(0)),0,()=>{});let world,view,district,index;
if(root){
 const bytes=readFileSync(join(root,'districts',fixture.district+'.json'));assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);district=openDistrict(raw);view=await openMapSnapshot({pin:fixture.pin,read:p=>readFileSync(join(root,p)),acceptCandidate:true});
 assert.equal(view.ref(fixture.district).digest,fixture.sourceDigest);await view.district(fixture.district);
 index=serverDoorSearch({view,rows:new Map(),readDistrict:async id=>{assert.equal(id,fixture.district);return raw}});
 const area=combineRebuildDistricts([district]),legacy=new Set(raw.legacy.map(q=>q[0])),retained=nativeProjection({isLegacy:id=>legacy.has(id)}).streets(native),ground=streetGround(area,retained);
 world=Object.assign(Object.create(retained),{at(u,v){const i=Math.floor(u/840),j=streetRow(v),q=ground.lookup(i,j);return q.changed?measuredTile(ground,area,i,j):q.tile}});
}
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const old=process.env.XILE_SCHOOL_CITY_OLD_UI?readFileSync(process.env.XILE_SCHOOL_CITY_OLD_UI,'utf8'):null;
function route(source=src,{measured=true,map=world,missing=false}={}){
 const a=source.indexOf('function openCivicRoute(target,driving=false){'),b=source.indexOf('// Only Finder display/search',a);assert.ok(a>0&&b>a);
 const calls=[],lookup=[];
 const run=Function('env',`
 const {world,rebuilt,schools,blocker,pedestrianRoadPlace,civicDestination,streetTop,calls}=env;
 const width=840,originY=streetTop,walkable=(u,v)=>!blocker('street',u,v,world,true),publicAreaGround=()=>true;
 const tell=text=>calls.push({tell:text}),openDestinationFinder=(shortcut,term='',driving=false)=>calls.push({shortcut,term,driving});
 ${source.slice(a,b)}
 return openCivicRoute
 `)({world:Object.assign(Object.create(map),{at:(x,y)=>{lookup.push([x,y]);return map.at(x,y)}}),rebuilt:measured?{measuredKey:key=>!missing&&!!view.districtFor(key.slice(5))}:null,
 schools,blocker,pedestrianRoadPlace,civicDestination,streetTop,calls});
 return {run,calls,lookup}
}
test('all 18 actual signed original city schools moved; old map entry misses, current exact same original index/door opens existing measured Finder',{skip:!root||!old},async()=>{
 for(const q of schools.filter(q=>q.city===0)){
  const lot=district.locate(q.id);assert.ok(lot);assert.equal(lot.source.schoolIndex,q.index);assert.equal(lot.source.schoolStage,q.stage);
  const former=world.at(q.i*840,streetTop(q.j));assert.equal(former?.stops?.[q.id],undefined,q.id);
  const current=world.at(...lot.point);assert.deepEqual(current.stops[q.id].slice(0,2),lot.point);
  const oldMenu=route(old);assert.equal(oldMenu.run(q,false),false);assert.match(oldMenu.calls[0].tell,/未核对到/);
  const now=route();assert.equal(now.run(q,false),true);assert.deepEqual(now.calls,[{shortcut:null,term:q.id,driving:false}]);assert.deepEqual(now.lookup,[]);
  const rows=await index.search(q.id,{point:[7900000,8320000],limit:12});assert.equal(rows.length,1);assert.equal(rows[0].id,q.id);assert.deepEqual(rows[0].point,lot.point);
  assert.equal(finderDoor(rows[0]).measured,q.id)
 }
});
test('unrelated road or adulterated school catalogue identity never gets the new measured shortcut; original old map is preserved',{skip:!root},()=>{
 const q=schools[0],wrong=route();assert.equal(wrong.run({...q,index:1},false),false);assert.match(wrong.calls[0].tell,/未核对到/);
 const generic=route();assert.equal(generic.run({id:q.id,name:q.name,i:q.i,j:q.j},false),false);assert.match(generic.calls[0].tell,/未核对到/);
 const missing=route(src,{missing:true});assert.equal(missing.run(q,false),false);
 const prior=route(src,{measured:false,map:native});assert.equal(prior.run(q,true),true);assert.equal(prior.calls[0].shortcut.selected.id,q.id);assert.equal(prior.calls[0].shortcut.driving,true)
});
async function owner(t,key){
 const env=sandbox();t.after(()=>env.db.close());const user=await guest(env.db,100),now=0;
 const clock={worldMs:now,motionMs:0,rate:1.5,paused:false,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const s=create(now);s.people[user.id]={...newBlankPlayer(),cid:'fixture-school-'+key,generation:1};
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 const app=world63OwnerEntry({}),host='https://isolated-school.invalid',path='/api/world/world63/society';
 async function request(command){
  const response=await app.fetch(new Request(host+path,{method:command?'POST':'GET',headers:{Cookie:'__Host-xile_session='+user.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(command?{body:JSON.stringify(command)}:{})}),env);
  const q=await response.json();assert.equal(response.status,200,q.error);return q
 }
 return {read:()=>request(),send:(cmd,id)=>request({...cmd,request:id}),balance:()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit,
 receipts:()=>env.db.prepare("SELECT json_extract(command,'$.op') op,delta FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='school' ORDER BY rowid").all(user.id)};
}
const society=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
function panel(initial,student='self'){
 let body={children:[],contains:n=>body.children.some(x=>x===n||x.children?.includes(n))};const notice={},routes=[],actions=[];
 function el(parent,tag,text=''){const n={tag,text,children:[],isConnected:true};parent.children.push(n);return n}
 const card=(title,detail)=>{const n=el(body,'article',title);el(n,'p',detail);return n};
 const button=(host,label,click)=>{const n=el(host,'button',label);n.click=click;return n};
 const a=society.indexOf('  if(tab===11){\n   const role=volunteerScope(),snapshot=data,openingCity=city;'),z=society.indexOf('\n  }',a)+4;
 assert.ok(a>0&&z>a);
 const result=Function('env',`
 const {initial,student,body,notice,routes,actions,schoolPanel,currentSchoolVisit,el,button,card}=env;
 let data=initial,studentId=student,city=0,tab=11,state='confirmed';
 const educationIdentity=t=>JSON.stringify([t.scope,t.cid,t.generation]);
 let studentOwner=JSON.stringify([data.visualReturnScope,data.me.cid,data.me.generation]);
 const world63OwnerPlay=true,world63ReadOnly=false,visualReturnPending=false,sceneWakePending=false,sceneAsleep=false;
 const sendEducation=(role,command)=>actions.push(command),mapScopeReadState='confirmed';
 const dialog={open:true,close(){this.open=false}};
 const action=(...args)=>actions.push(args),show=()=>{};
 const travel=q=>routes.push(q);
 const volunteerScope=()=>({scope:data.visualReturnScope,cid:data.me.cid,generation:data.me.generation});
 const cityShopRoleCurrent=t=>dialog.open&&state==='confirmed'&&t.scope===data.visualReturnScope&&t.cid===data.me.cid&&t.generation===data.me.generation;
 function render(){${society.slice(a,z)}}
 return {render,replace:q=>data=q,person:q=>studentId=q,city:q=>city=q,unavailable:()=>state='transient',dialog}
 `)({initial,student,body,notice,routes,actions,schoolPanel,currentSchoolVisit,el,button,card});
 return {...result,body,notice,routes,actions,buttons:()=>body.children.flatMap(q=>q.children.filter(x=>x.tag==='button'))};
}
test('actual isolated original school enrollment creates only original student record; current enrolled and admissions clicks do not settle or record attendance',async t=>{
 const f=await owner(t,'A'),before=await f.read();
 let p=panel(before);p.render();const browse=p.buttons().find(q=>q.text==='查看校址');assert.ok(browse);browse.click();
 assert.equal(p.routes[0],schools[0]);assert.deepEqual(f.receipts(),[]);assert.equal(f.balance(),100);
 await f.send({type:'school',op:'enroll',person:'self',target:0},'isolated-school-enroll-a');const enrolled=await f.read();
 assert.equal(enrolled.me.students.self.school,0);assert.equal(enrolled.me.students.self.mastery,10);
 p=panel(enrolled);p.render();const own=p.buttons().find(q=>q.text==='前往学校');assert.ok(own);own.click();assert.equal(p.routes[0],schools[0]);
 assert.equal(f.balance(),100);assert.deepEqual(f.receipts().map(q=>[q.op,q.delta]),[['enroll',0]]);assert.equal((await f.read()).me.students.self.mastery,10);
 // Existing original coursework guard still needs the correct physical floor.
 const s=create(0),person=structuredClone(enrolled.me),beforePerson=JSON.stringify(person);
 const check=(ok,msg)=>assert.ok(ok,msg);assert.throws(()=>schooling(s,person,{type:'school',op:'attend',person:'self'},{room:'street',x:0,y:0},check),/所读学校一楼/);
 assert.equal(JSON.stringify(person),beforePerson);
});
test('changed role, person, selected city, original academic record or pending/unverified read cannot route stale school controls',async t=>{
 const f=await owner(t,'A'),g=await owner(t,'B');await f.send({type:'school',op:'enroll',person:'self',target:0},'isolated-school-enroll-a2');
 const a=await f.read(),b=await g.read();
 for(const change of [p=>p.replace(b),p=>p.person('child'),p=>p.city(1),p=>p.unavailable(),p=>p.replace({...a,me:{...a.me,students:{self:{...a.me.students.self,school:1}}}})]){
  const p=panel(a);p.render();const own=p.buttons().find(q=>q.text==='前往学校');assert.ok(own);change(p);own.click();assert.deepEqual(p.routes,[]);assert.match(p.notice.textContent,/已变化/);assert.equal(p.dialog.open,true)
 }
 assert.equal(currentSchoolVisit(a,'self',0,schools[0],true),true);
 assert.equal(currentSchoolVisit(a,'self',0,schools[1],true),false);
 assert.equal(currentSchoolVisit(a,'self',0,schools[3],false),true);
 assert.equal(currentSchoolVisit(a,'self',0,schools[0],false),false);
 const child=panel(a,'child');child.render();child.buttons().find(q=>q.text==='查看校址').click();assert.equal(child.routes[0],schools[0]);
 assert.equal(f.receipts().length,1);assert.equal(g.receipts().length,0);
});
test('mixed school browser assets keep the original exports and read-only legacy navigation without a new required import',{skip:!process.env.XILE_SCHOOL_OLD_UI},()=>{
 const oldSchoolSource=readFileSync(process.env.XILE_SCHOOL_OLD_UI,'utf8');
 assert.match(oldSchoolSource,/export const schools=\[\]/);
 assert.match(oldSchoolSource,/export function schoolPanel/);
 const oldPanel=Function('env',`const {schools,stages,tracks,subjects,cityNames}=env;
 ${oldSchoolSource.slice(oldSchoolSource.indexOf('export function schoolPanel')).replace('export function schoolPanel','function schoolPanel')}
 return schoolPanel`)({schools,stages:['小学','初中','高中','大学','硕士','博士'],tracks:[],subjects:[],cityNames:['喜乐城']});
 for(const [render,options] of [[schoolPanel,{}],[oldPanel,{travelSchool:()=>assert.fail('old asset cannot call a new optional hook')}]]){
  const buttons=[],routes=[],writes=[],dialog={open:true,close(){this.open=false}},body={};
  const el=()=>({}),card=()=>({}),button=(_host,label,click)=>{const q={label,click};buttons.push(q);return q};
  render({el,body,button,card,action:(...q)=>writes.push(q),data:{me:{students:{}}},city:0,travel:q=>routes.push(q),dialog,show(){},person:'self',setPerson(){},...options});
  // Constructing original enrollment action controls is not a submission.
  buttons.find(q=>q.label==='查看校址').click();assert.equal(routes[0],schools[0]);assert.equal(dialog.open,false)
 }
});
test('a pupil selection belongs to the verified character and stale admissions cannot switch or submit',()=>{
 const original={me:{cid:'qa-a',generation:1},visualReturnScope:'a'.repeat(64),preview:false};
 const p=panel(original);p.render();
 const get=name=>p.buttons().find(b=>b.text===name);
 const enroll=get('登记入学'),child=get('孩子');
 child.click();enroll.click();assert.deepEqual(p.actions,[]);
 p.body.children=[];p.render();assert.ok(get('✓ 孩子'));
 p.replace({...original,me:{cid:'qa-a',generation:2}});
 p.body.children=[];p.render();assert.ok(get('✓ 本人'));
 child.click();enroll.click();assert.deepEqual(p.actions,[]);
 get('登记入学').click();assert.equal(p.actions.length,1);
 assert.equal(p.actions[0].person,'self');assert.equal(p.actions[0].op,'enroll');
});
