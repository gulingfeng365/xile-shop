// Actual Worker static module graph + native SQLite formal owner GET; no production interactions.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {homeMarketView,settleHome} from '../development/society/home-market.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
const [file,sha]=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(readFileSync(file)),sha);
const {default:app}=await import(pathToFileURL(resolve(file))),env=sandbox();
const initial=shiftMs*120,origin='https://housing-valid.invalid',path='/api/world/world63/home-build',dir=mkdtempSync(join(tmpdir(),'housing532-')),visited=new Set();
const clock={protocol:'world63-dual-phase-v1',worldMs:initial,motionMs:0,revision:11,rate:1.5,paused:false};
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
try{
 writeFileSync(join(dir,'package.json'),'{"type":"module"}');
 async function fetchModule(name){
  if(visited.has(name))return;
  assert.match(name,/^[\w.-]+\.m?js$/);visited.add(name);
  const r=await app.fetch(new Request(origin+'/world63-assets/'+name),env);
  assert.equal(r.status,200,name);const s=await r.text();writeFileSync(join(dir,name),s);
  for(const m of s.matchAll(/(?:from\s+|import\s*)['"]\.\/([\w.-]+\.m?js)(?:\?v=[\w.-]+)?['"]/g))await fetchModule(m[1]);
 }
 for(const name of ['city2d-housing-return.js','city2d-region.js','city2d-roam.js','city2d-geometry.js','city2d-grid.js','city2d-atlas.js','city2d-home-interior.js','city2d-world-calendar.js'])await fetchModule(name);
 // Execute the existing all-home map restoration suite against actual candidate HTTP module graph.
 const test=readFileSync(new URL('./city2d-housing-return.test.mjs',import.meta.url),'utf8').replaceAll('../site/','./');
 const testFile=join(dir,'actual-housing-return.test.mjs');writeFileSync(testFile,test);
 assert.equal(spawnSync(process.execPath,['--test',testFile],{stdio:'inherit'}).status,0);
 const {activeHousing,matchesHomeAddress,homeReturnFeet}=await import(pathToFileURL(join(dir,'city2d-housing-return.js')));
 const {apartment,wards}=await import(pathToFileURL(join(dir,'city2d-atlas.js')));
 const {homeLeaseTiming}=await import(pathToFileURL(join(dir,'city2d-world-calendar.js')));
 const {homeInterior,readHome}=await import(pathToFileURL(join(dir,'city2d-home-interior.js')));
 // Verify every current listing's own issued floor and exact door/room without retaining any acquisition.
 const flat=()=>({tick:120,people:{actor:{}},firms:Array.from({length:63*12},()=>({open:true,cash:100000}))});
 const quotes=homeMarketView(flat(),'actor').quotes;assert.equal(quotes.length,1890);
 for(const [unit,rent] of quotes){
  const s=flat();settleHome(s,'actor',{type:'homeMarket',op:'rent',unit,revision:0,price:rent});
  const record=activeHousing({me:s.people.actor}),address=apartment(unit);
  assert.ok(matchesHomeAddress(address,record,record.floor));
  for(const fields of [{door:'road-9'},{room:record.floor+'02'},{home:''},{floor:0},{city:-1}])assert.ok(!matchesHomeAddress(address,{...record,...fields},record.floor));
 }
 // Synthetic actors enter the fixture already lawfully titled/leased via the existing model; no formal purchase or money transfer.
 const owner=await guest(env.db,100),tenant=await guest(env.db,100),none=await guest(env.db,100);
 const s=create(initial);
 for(const user of [owner,tenant,none])s.people[user.id]={...newBlankPlayer(),cid:'housing-fixture-'+user.id,generation:1};
 function issue(user,unit,op){
  const q=homeMarketView(s,user.id).quotes.find(x=>x[0]===unit);assert.ok(q);
  settleHome(s,user.id,{type:'homeMarket',op,unit,revision:0,price:op==='buy'?q[2]:q[1]});
 }
 issue(owner,6,'buy');issue(tenant,0,'rent');
 Object.assign(s.people[owner.id],{energy:30,bag:{6:1},servings:1});
 assert.equal(s.people[owner.id].homeTitle.floor,4);assert.equal(s.people[tenant.id].lease.floor,1);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','national-initial-world.formal.v2','initial-national-world',0,2,initial),...writeState(env.XILE_DB,s,2)]);
 const worldBefore=await readState(env.XILE_DB),bankBefore=env.db.prepare('SELECT count(*) n,sum(deposit) d FROM bank_accounts').get(),receiptBefore=env.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n;
 async function req(user,suffix=''){
  const r=await app.fetch(new Request(origin+path+suffix,{headers:{'X-Xile-Map-Mode':'national-63',Origin:origin,...(user?{cookie:'__Host-xile_session='+user.token}:{})}}),env);
  return {status:r.status,data:await r.json()}
 }
 const [o,t,n,guestResult,wrong]=await Promise.all([req(owner),req(tenant),req(none),req(null),req(tenant,'?unit='+encodeURIComponent(apartment(6).id+':4'))]);
 assert.equal(o.status,200,JSON.stringify(o.data));assert.equal(t.status,200,JSON.stringify(t.data));assert.equal(n.status,403);assert.equal(guestResult.status,401);assert.equal(wrong.status,400);
 assert.equal(o.data.unit,apartment(6).id+':4');assert.equal(t.data.unit,apartment(0).id+':1');assert.notEqual(o.data.layoutScope,t.data.layoutScope);
 const ordinary={exit:[420,490,'出口'],stairs:[630,450,'楼梯'],service:[420,250,'值班台']};
 const scope='a'.repeat(64),data={me:s.people[owner.id],tick:s.tick,paused:false,trafficClock:clock};
 const city=await app.fetch(new Request(origin+'/world63-assets/city2d.js'),env);assert.equal(city.status,200);const src=await city.text();
 const code=src.slice(src.indexOf('function officialHomeBinding(){'),src.indexOf('function officialRentalExit(){'));
 const getBinding=Function('verifiedHousing','matchesHomeAddress','society','floor','wards','apartment','homeLeaseTiming','here','roomKey','const world63OwnerPlay=true,indoor=()=>true,inStore=()=>false,inMetro=()=>false,inDetention=()=>false;'+code+'\nreturn officialHomeBinding();');
 const bindView=(d,room=o.data.unit,floor=4)=>getBinding(activeHousing,matchesHomeAddress,{live:()=>true,sessionRejected:()=>false,tradeSnapshot:()=>d,visualReturnScope:()=>scope},floor,wards,apartment,homeLeaseTiming,()=>room.split(':')[0],()=>room);
 const binding=bindView(data);assert.equal(binding.unit,o.data.unit);assert.equal(binding.until,'owner-1');
 assert.equal(bindView({...data,me:{...data.me,homeRevision:7,lease:s.people[tenant.id].lease}}),null);
 assert.equal(bindView({...data,me:{...data.me,homeTitle:{...data.me.homeTitle,room:'402'}}}),null);
 assert.equal(bindView(data,apartment(0).id+':1',1),null);
 const valid=readHome(o.data,binding,ordinary);assert.ok(valid);
 const noPaint=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
 globalThis.document={createElement(){return {getContext:()=>noPaint}}};
 const view=homeInterior(valid,ordinary),[x,y]=view.stops['home-furn-sofa'];
 // Actual authenticated plan and candidate HTTP-loaded adapter.
 const use=kind=>{const key='home-furn-'+kind;return view.use(key,...view.stops[key].slice(0,2))};
 assert.equal(view.use('home-furn-sofa',420,490),undefined);
 assert.equal(view.seated(x,y),false);
 assert.match(use('sofa'),/坐下/);assert.equal(view.seated(x,y),true);
 view.drawUse(noPaint,x,y);assert.equal(view.seated(x+1,y),false);assert.equal(view.seated(x,y),false);
 assert.match(use('chair'),/坐下/);assert.match(use('chair'),/结束/);
 assert.match(use('lamp'),/关灯/);assert.match(use('lamp'),/开灯/);
 assert.match(use('plant'),/花开/);assert.match(use('plant'),/已经/);
 assert.match(use('tv'),/看电视/);
 view.drawUse(noPaint,...view.stops['home-furn-tv'].slice(0,2),performance.now()+2000);
 assert.match(src,/officialHomeBuild\.room===room&&officialHomeBuild\.view\.seated\(x,y\)/);
 for(const [id,[u,v]] of Object.entries(view.stops))assert.equal(view.near(u,v),id);
 assert.equal(view.use('home-furn-chair',0,0),undefined);
 console.log('Exact authenticated official plan: sofa/chair posture, lamp, TV, watering, legal use feet + move-cancel all pass; no transaction command.');

 const saved={scene:'indoor',locationId:apartment(6).id,floor:4,x,y};
 assert.deepEqual(homeReturnFeet(saved,view,420,490),[x,y]);assert.equal(homeReturnFeet(saved,view,419,490),null);
 assert.equal(homeReturnFeet({...saved,locationId:apartment(0).id},view,420,490),null);
 assert.equal(homeReturnFeet({...saved,x:NaN},view,420,490),null);
 const applyCode=src.slice(src.indexOf('function applyOfficialHome(data,ctx){'),src.indexOf('async function loadOfficialHomeBuild('));
 const apply=Function('sameOfficialHome','homeReturnFeet','data','ctx','start','valid',`let [x,y]=start,room=ctx.ordinary,roomArt,path=[],nav='',officialHomeBuild,lastPaint='';
 const locNames={},guideLines={},destinations=()=>{},refresh=()=>{};
 ${applyCode}
 const ok=applyOfficialHome(data,ctx);return {ok,feet:[x,y],pending:officialHomeBuild?.returnPose}`);
 const context={binding,ordinary,room:ordinary,module:{homeInterior:()=>view},returnPose:saved};
 assert.deepEqual(apply(()=>true,homeReturnFeet,valid,context,[420,490]),{ok:true,feet:[x,y],pending:null});
 assert.deepEqual(apply(()=>false,homeReturnFeet,valid,context,[420,490]).feet,[420,490]);
 const moved=apply(()=>true,homeReturnFeet,valid,context,[x+1,y]);assert.notDeepEqual(moved.feet,[x,y]);
 assert.match(src,/if\(officialHomeRead\?\.returnPose&&officialHomeRead\.ordinary===room\)officialHomeRead\.returnPose=null/);
 assert.match(src,/if\(path\.length\|\|x!==ordinary\.exit\[0\]\|\|y!==ordinary\.exit\[1\]\)read\.returnPose=null/);
 // The original read/UI proof passed; now exercise the actual signed Worker
 // backing the existing rest/eat/eatServing UI, not invented state updates.
 assert.match(src,/const ui=placeSession\(k,\(\)=>officialHomeBuild===home&&sameOfficialHome\(home.binding\)\)/);
 const api='/api/world/world63/society';
 const call=async(path,payload)=>{
  const r=await app.fetch(new Request(origin+path,{headers:{Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',cookie:'__Host-xile_session='+owner.token},...(payload?{method:'POST',body:JSON.stringify(payload)}:{})}),env);
  const data=await r.json();assert.equal(r.status,200,JSON.stringify({path,status:r.status,error:data.error}));return data;
 };
 let actual=await call(api),foot,confirmed=false,validSpot=true,requestPayload;const commands=[],receipts=[];
 const ui={
  society:{tradeSnapshot:()=>actual,visualReturnScope:()=>scope,live:()=>true,sessionRejected:()=>false,
   async compete(cmd){commands.push(cmd.type);requestPayload={...cmd,request:crypto.randomUUID()};actual=await call(api,requestPayload);return actual;}},
  online:{async refresh(){const data=await call(api+'/presence',{room:o.data.unit,x:foot[0],y:foot[1]});confirmed=true;actual=await call(api);return true},confirmedFooting:()=>confirmed},
  modal:{showModal(){this.open=true},addEventListener(_,fn){this.onclose=fn},close(){this.open=false;this.onclose?.();this.onclose=null}},
  body:{},title:{},visit:{},actions:{replaceChildren(...nodes){this.buttons=nodes},contains(b){return this.buttons.includes(b)}},
  button:(label,click)=>({label,click}),tell:s=>receipts.push(s),current:()=>validSpot,clearInput(){}
 };
 const show=kind=>{const key='home-furn-'+kind;foot=view.stops[key].slice(0,2);confirmed=false;view.use(key,...foot,ui);return ui.actions.buttons};
 const select=(kind,pattern)=>show(kind).find(b=>pattern.test(b.label));
 assert.equal(actual.me.energy,30);assert.equal(actual.me.bag[6],1);assert.equal(actual.me.servings,1);
 select('table',/离开/).click();assert.deepEqual(commands,[]);
 const stale=select('table',/分餐/);validSpot=false;await stale.click();assert.equal(commands.length,0);ui.modal.close();validSpot=true;
 const part=select('table',/分餐/);await Promise.all([part.click(),part.click()]);assert.deepEqual(commands,['eatServing']);assert.equal(actual.me.energy,48);assert.equal(actual.me.servings,0);
 const dup=await call(api,requestPayload);assert.equal(dup.me.energy,48);assert.equal(dup.me.servings,0);
 await select('bed',/休息/).click();assert.equal(actual.me.energy,78);assert.equal(actual.me.rested,actual.tick);assert.equal(show('bed').length,1);ui.modal.close();
 await select('table',/营养餐/).click();assert.equal(actual.me.energy,100);assert.equal(actual.me.bag[6],0);assert.equal(show('table').length,1);
 assert.deepEqual(commands,['eatServing','rest','eat']);assert.equal(receipts.length,3);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,receiptBefore+3);
 assert.deepEqual(env.db.prepare('SELECT count(*) n,sum(deposit) d FROM bank_accounts').get(),bankBefore);
 console.log(JSON.stringify({signedActualCommands:commands,energy:actual.me.energy,rested:actual.me.rested,servings:actual.me.servings,meal:actual.me.bag[6],duplicateBlocked:true,bank:bankBefore}));
 const after=await readState(env.XILE_DB);assert.equal(after.version,worldBefore.version+3);
 assert.deepEqual(env.db.prepare('SELECT count(*) n,sum(deposit) d FROM bank_accounts').get(),bankBefore);assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,receiptBefore+3);
 console.log(JSON.stringify({httpModules:visited.size,mapListings:quotes.length,ownerFourthFloor:o.status,tenantFirstFloor:t.status,noHome:n.status,guest:guestResult.status,wrongQuery:wrong.status,savedFeet:[x,y],snapshotVersion:after.version,receipts:receiptBefore,bank:bankBefore,scope:'synthetic only'}));
}finally{delete globalThis.document;env.db.close();rmSync(dir,{recursive:true,force:true})}
