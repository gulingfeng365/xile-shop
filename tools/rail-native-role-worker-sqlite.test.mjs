import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';

const source=path=>patchOwner(path,readFileSync(new URL('../'+path,import.meta.url),'utf8'));
function patchOwner(path,code){
 if(path!=='development/society/world63-owner-entry.mjs')return code;
 const anchor="   if(isApi&&request.method==='GET')return read.fetch(request,env);";
 assert.equal(code.split(anchor).length,2);
 return code.replace(anchor,"   if(isApi&&request.method==='GET'&&url.searchParams.get('feed')==='rail-purchase-preview')return preview(request,env);\n"+anchor)
}
const onlyJS=s=>s.replace(/^import .*;\n/mg,'').replace(/^export /mg,'');
function fields(path,exports,params={}){
 return new Function(...Object.keys(params),onlyJS(source(path))+'\nreturn { '+exports+' }')(...Object.values(params))
}
const nation=source('site/city2d-nation-data.js').match(/^export const seats=(.+);$/m)[1];
const {placeBlock,blockKey,pixelsPerKm,kilometres,streetTop}=fields('site/city2d-grid.js','placeBlock,blockKey,pixelsPerKm,kilometres,streetTop',{seats:JSON.parse(nation),document:{documentElement:{dataset:{nation:'63'}}}});
const {makeAlignment}=fields('site/city2d-alignment.js','makeAlignment',{km:pixelsPerKm});
const hubs=source('site/city2d-hubs.js').split('\n');
const catalog=onlyJS(hubs.slice(16,20).join('\n')+'\nconst connections=[];\n'+hubs.slice(63,67).join('\n')+
 '\n'+hubs.slice(90,106).join('\n'));
const {connections,terminals,ordinaryRailGate,hasOrdinaryRail}=new Function('placeBlock','makeAlignment','kilometres','width','originY','national',
 catalog+'\nreturn {connections,terminals,ordinaryRailGate,hasOrdinaryRail}')(placeBlock,makeAlignment,kilometres,840,streetTop,true);
const rail=fields('site/city2d-rail-resume.js','railMotionProtocol,railwayPassage,legacyRailArrival');
const {metro2Gate}=new Function(onlyJS(source('site/city2d-corridors.js').match(/^export const metro2Gate=.*;$/m)[0])+'\nreturn {metro2Gate}')();
const life=fields('development/society/world63-life-policy.mjs','continuationBlocked,continuationBlockedMessage,world63LifePolicy,world63LifeSnapshot,world63LifeUnchanged');
const scope=fields('development/society/world63-visual-return.mjs','world63VisualReturnScope',life);
const {railAction}=fields('development/society/rail-life.mjs','railAction',{...rail,connections,terminals,ordinaryRailGate,
 blockKey,metro2Gate,habits:{tobacco:{limit:5}},passTime:()=>{},habitView:()=>({mood:100}),profile:()=>({impulse:0}),statute:()=>({enabled:false})});
const guard=fields('development/society/rail-native-role-binding.mjs','freshOfficialRailJourneyBinding',{connections,...rail});
const boundary=fields('development/society/world63-boundary.mjs','existingWorld63,validWorld63');
const storage=fields('development/society/storage.mjs','readState,writeState');
const worker=source('development/society/worker.mjs');
const start='export async function processWorld(',end='\nexport default {';
const actLine='    delta=act(s,user,command,(actor,amount,offer)=>{payout={actor,amount,offer}},at,peers,lifeRule,clock,railBoardReceipt,env[existingWorld63]===true);';
assert.equal(worker.split(actLine).length,2,'candidate must be applied to the unique existing board write boundary');
const body=onlyJS(worker.slice(worker.indexOf(start),worker.indexOf(end))).replace(actLine,
 `    const formalRailBoard=env[existingWorld63]===true&&command.type==='railLife'&&command.op==='board';
    const previousRailJourney=formalRailBoard?(s.people[user]?.railJourney??null):undefined;
${actLine}
    if(formalRailBoard){
     const role=s.people[user];
     const worldScope=await world63VisualReturnScope(db,user,role);
     const binding=freshOfficialRailJourneyBinding({formal:true,role,previous:previousRailJourney,action:command,worldScope});
     if(binding)Object.assign(role.railJourney,binding)
    }`);
const clockProtocol=fields('development/society/world-clock-contract.mjs','admittedWorldClock,trafficClockProjection',{readWorldCalendar:()=>null});
const workerClock=new Function('admittedWorldClock',onlyJS(worker.slice(worker.indexOf('const reply='),worker.indexOf(start)))+
 '\nreturn {hash,reply,readClock,sample}')(clockProtocol.admittedWorldClock);
const compiled={...life,...scope,...guard,...boundary,...storage,...clockProtocol,...workerClock,RuleError:class RuleError extends Error{},advance:()=>false,
 view:(s,user)=>({me:s.people[user],associations:{groups:[]}}),
 // The unrelated full society scheduler is not involved; railAction is the original implementation.
 act:(s,user,a,payout,spot,peers,lifeRule,clock,receipt)=>railAction(s,s.people[user],a,(ok,msg)=>{if(!ok)throw new compiled.RuleError(msg)},spot,clock,receipt)[0]};
const processWorld=new Function(...Object.keys(compiled),body+'\nreturn processWorld')(...Object.values(compiled));
const inner=new Function('processWorld','hash','sample','reply','RuleError','existingWorld63','return ({'+worker.slice(worker.indexOf(end)+end.length).trim()+')')
 (processWorld,workerClock.hash,workerClock.sample,workerClock.reply,compiled.RuleError,boundary.existingWorld63);
const auth=source('development/society/world63-auth-entry.mjs');
const authPreamble=auth.slice(auth.indexOf('export const ownerAk47DisplayPath='),auth.indexOf('async function readAdmission'));
const {authorizeWorld63,ownerAk47DisplayPath}=new Function('national','hash',onlyJS(authPreamble)+'\nreturn {authorizeWorld63,ownerAk47DisplayPath}')(true,workerClock.hash);
const {readAuthority}=fields('development/society/authority-read.mjs','readAuthority',{readClock:workerClock.readClock});
const panel=fields('site/city2d-rail-purchase-panel.js','attachRailPurchasePreview',{connections});
const terminalSource=source('site/city2d-terminal.js');
const termFrom=terminalSource.indexOf('export const hasTerminalGuide='),termTo=terminalSource.indexOf('export function terminalAccessStatus');
assert.ok(termFrom>=0&&termTo>termFrom);
const wayfinding=new Function('hasOrdinaryRail',onlyJS(terminalSource.slice(termFrom,termTo))+'\nreturn terminalWayfinding')(hasOrdinaryRail);
const {createRailPurchasePreview}=fields('development/society/rail-purchase-preview.mjs','createRailPurchasePreview',{
 connections,terminals,hasOrdinaryRail,railMotionProtocol:rail.railMotionProtocol});
const preview=createRailPurchasePreview({authorize:authorizeWorld63,readClock:workerClock.readClock});
const {world63OwnerEntry}=fields('development/society/world63-owner-entry.mjs','world63OwnerEntry',{
 worker:inner,authorizeWorld63,ownerAk47DisplayPath,readAuthority,preview,...storage,...boundary,
 ownerAk47Display:()=>()=>{throw Error('unexpected display')},
 world63AuthEntry:()=>({fetch:()=>{throw Error('GET not part of post test')}})
});
const officialEntry=world63OwnerEntry({});

const legacy={id:'old-ride',line:'G101',from:'云埠东站',to:'喜乐西站',generation:4,motionProtocol:rail.railMotionProtocol,departMotion:500,arriveMotion:40500};
function fixture({previous,withCid=true,abort=false,badGate=false}={}){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE users(id PRIMARY KEY,balance INTEGER NOT NULL); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL)');
 db.exec(source('database/migrations/youdan-bank.sql'));
 db.exec(source('database/migrations/city2d-society.sql'));
 const stmt=(sql,...args)=>db.prepare(sql).run(...args);
 const head={format:2,now:4000,tick:4000},role={generation:4,bag:{lamp:1},wallet:173,...(withCid?{cid:'synthetic-role-4'}:{}),...(previous?{railJourney:previous}:{})};
 stmt('INSERT INTO users VALUES(?,?)','qa-rail',173);
 stmt('INSERT INTO bank_accounts VALUES(?,?,?,?,?)','qa-rail',800,'synthetic-bank-token',0,'2000-01-01');
 for(let i=0;i<63*12;i++)stmt('INSERT INTO society_entities VALUES(?,?,?,?)','firms',String(i),2,JSON.stringify({city:Math.floor(i/12),sector:i%12}));
 stmt('INSERT INTO society_entities VALUES(?,?,?,?)','people','qa-rail',2,JSON.stringify(role));
 stmt('INSERT INTO society_world VALUES(1,1,?)',JSON.stringify(head));
 stmt('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','','national-initial-world.formal.v2','initial-national-world',0,2,4000);
 stmt('UPDATE society_world SET version=2 WHERE singleton=1');
 const [station]=terminals;
 stmt('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)','qa-rail','qa-alias','metro-'+blockKey(station.i,station.j)+':1',metro2Gate.x+(badGate?80:0),metro2Gate.y,0,Date.now());
 const adapter={prepare(sql){const bind=(...args)=>{const s=db.prepare(sql);return {
  first:async()=>s.get(...args)??null,all:async()=>({results:s.all(...args)}),run:()=>s.run(...args)
 }};return {bind,...bind()}} ,async batch(items){db.exec('BEGIN');try{for(const i of items)i.run();if(abort)throw Error('synthetic batch abort');db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
 const clock={protocol:rail.railMotionProtocol,paused:false,motionMs:1000,worldMs:4001,rate:1.5,revision:1};
 const env={XILE_DB:adapter,SOCIETY:'enabled',[boundary.existingWorld63]:true,
  WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:async request=>{
   assert.equal(new URL(request.url).pathname,'/api/world/clock');
   return Response.json(clock)
  }}};
 const register=async(token,user,expires)=>stmt('INSERT INTO sessions VALUES(?,?,?)',await workerClock.hash(token),user,expires);
 const cmd={type:'railLife',op:'board',request:'synthetic-board',line:'G101',from:'喜乐西站',to:'云埠东站',cid:'not-authority',worldScope:'b'.repeat(64)};
 return {call:()=>processWorld(env,'qa-rail',cmd),cmd,env,register,
  stored:()=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id='qa-rail'").get().body),
  receipts:()=>db.prepare("SELECT request_id,delta FROM society_receipts WHERE actor='qa-rail'").all(),
  stamp:()=>db.prepare('SELECT version FROM society_world').get().version,
  balances:()=>[db.prepare('SELECT balance FROM users').get().balance,db.prepare('SELECT deposit FROM bank_accounts').get().deposit],
  expected:()=>scope.world63VisualReturnScope(adapter,'qa-rail',role)}
}
test('new rail board binds the persisted ride to the server CID and epoch, with one zero receipt and no replay write',async()=>{
 const f=fixture(); const before=f.stored();
 const res=await f.call();const saved=f.stored(),{railJourney,...rest}=saved;
 assert.deepEqual(rest,before); assert.equal(railJourney.cid,before.cid);
 assert.equal(railJourney.worldScope,await f.expected());
 assert.equal(railJourney.generation,before.generation); assert.deepEqual(res.me.railJourney,railJourney);
 assert.equal(f.stamp(),3);assert.deepEqual(f.balances(),[173,800]);
 assert.deepEqual(f.receipts().map(r=>[r.request_id,r.delta]),[['synthetic-board',0]]);
 assert.equal((await f.call()).replay,true);assert.equal(f.stamp(),3);assert.deepEqual(f.stored(),saved)
});
test('invalid physical gate and in-flight old records do not write or rebind',async()=>{
 for(const options of [{badGate:true},{previous:legacy}]){
  const f=fixture(options),before=f.stored();
  await assert.rejects(f.call(),options.badGate?/检票口/:/列车尚未到站/);
  assert.equal(f.stamp(),2);assert.deepEqual(f.stored(),before);assert.equal(f.receipts().length,0)
 }
});
test('missing native CID keeps old valid zero-fee boarding behavior without a display binding',async()=>{
 const f=fixture({withCid:false});await f.call();const j=f.stored().railJourney;
 assert.equal(j.id,'synthetic-board');assert.ok(!Object.hasOwn(j,'cid'));assert.ok(!Object.hasOwn(j,'worldScope'));
 assert.equal(f.receipts()[0].delta,0);assert.deepEqual(f.balances(),[173,800])
});
test('failed existing transaction rolls back both binding and receipt',async()=>{
 const f=fixture({abort:true}),before=f.stored();
 await assert.rejects(f.call(),/synthetic batch abort/);
 assert.deepEqual(f.stored(),before);assert.equal(f.stamp(),2);assert.equal(f.receipts().length,0);assert.deepEqual(f.balances(),[173,800])
});

test('loopback HTTP to the actual official POST entry: active session and natural gate bind the new rail ride once',async()=>{
 const f=fixture();
 const token='synthetic-session-only',expired='synthetic-expired-only';
 const relative=(offset)=>new Date(Date.now()+offset).toISOString();
 await f.register(token,'qa-rail',relative(60000));
 await f.register(expired,'qa-rail',relative(-60000));
 const {server,origin,path}=await liveFixture(f.env);
 const post=(cookie,overrides={},action=f.cmd)=>fetch(origin+path,{method:'POST',headers:{
  'content-type':'application/json','origin':origin,'x-xile-map-mode':'national-63',
  ...(cookie?{cookie:'__Host-xile_session='+cookie}:{}),...overrides
 },body:JSON.stringify(action)});
 try{
  assert.equal((await post(null)).status,401);
  assert.equal((await post(expired)).status,401);
  assert.equal((await post(token,{origin:'http://different.invalid'})).status,403);
  assert.equal((await post(token,{'x-xile-map-mode':'not-national'})).status,403);
  assert.equal(f.stamp(),2);assert.equal(f.receipts().length,0);
  const response=await post(token),data=await response.json();
  assert.equal(response.status,200,JSON.stringify(data));
  assert.equal(data.me.railJourney.cid,'synthetic-role-4');
  assert.equal(data.me.railJourney.worldScope,await f.expected());
  assert.deepEqual(data.me.railJourney,f.stored().railJourney);
  assert.deepEqual(f.balances(),[173,800]);
  assert.deepEqual(f.receipts().map(r=>[r.request_id,r.delta]),[['synthetic-board',0]]);
  assert.equal((await (await post(token)).json()).replay,true);assert.equal(f.stamp(),3);
  assert.equal((await post(token,{}, {type:'railLife',op:'purchase',request:'synthetic-purchase'})).status,409);
  assert.equal(f.stamp(),3);assert.deepEqual(f.balances(),[173,800]);
 } finally {
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve))
 }
});

async function liveFixture(env){
 const server=createServer(async(req,res)=>{
  try{
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const url='http://127.0.0.1:'+server.address().port+req.url;
   const request=new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
   const reply=await officialEntry.fetch(request,env);
   res.writeHead(reply.status,Object.fromEntries(reply.headers));
   res.end(Buffer.from(await reply.arrayBuffer()))
  }catch(e){res.statusCode=599;res.end(String(e))}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port,path='/api/world/world63/society';

 return {server,origin,path}
}

test('official preview GET exposes actual G101/G102 stations, not invented departures, fare or stock',async()=>{
 const f=fixture(),token='synthetic-preview-session';
 await f.register(token,'qa-rail',new Date(Date.now()+60000).toISOString());
 const {server,origin,path}=await liveFixture(f.env);
 const previewAPI=origin+path+'?feed=rail-purchase-preview';
 const get=(query='',tokenValue=token)=>fetch(previewAPI+query,{headers:{
  'x-xile-map-mode':'national-63',...(tokenValue?{cookie:'__Host-xile_session='+tokenValue}:{})
 }});
 try{
  assert.equal((await get('',null)).status,401);
  const initial=await get(),data=await initial.json();
  assert.equal(initial.status,200);assert.equal(initial.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(data.routes.map(r=>[r.line,r.from,r.to]),[
   ['G101','喜乐西站','云埠东站'],['G101','云埠东站','喜乐西站'],
   ['G102','喜乐西站','松泽湖站'],['G102','松泽湖站','喜乐西站']
  ]);
  assert.deepEqual(data.routes.map(r=>r.entrance.label),['进入铁路候车厅','进入高铁候车厅','进入铁路候车厅','进入铁路候车厅']);
  assert.ok(data.routes.every(r=>r.entrance.purchase==='not-open'&&!r.entrance.onsiteGateIsPurchase));
  assert.deepEqual(data.clock,{state:'current',worldMs:4001,motionMs:1000,revision:1,rate:1.5});
  assert.deepEqual(data.departures,[]);assert.ok(!Object.hasOwn(data,'fare'));assert.ok(!Object.hasOwn(data,'stock'));
  assert.equal(data.saleStatus,'not-on-sale');
  assert.deepEqual(data.reasons.map(r=>r.code),['departure-unpublished','fare-unpublished','inventory-unavailable']);
  const q='&line=G102&from='+encodeURIComponent('松泽湖站');
  const selected=await (await get(q)).json();assert.equal(selected.routes.length,1);assert.equal(selected.routes[0].to,'喜乐西站');
  assert.equal((await get('&line=G101&from='+encodeURIComponent('松泽湖站'))).status,404);
  assert.equal((await get('&line=K102')).status,404);assert.equal((await get('&fare=0')).status,400);
  f.env.WORLD_CLOCK={fetch:async()=>Response.json({protocol:rail.railMotionProtocol,worldMs:4001,motionMs:1000,revision:1,rate:0,paused:true})};
  const paused=await (await get()).json();assert.equal(paused.clock.state,'paused');assert.equal(paused.reasons[0].code,'clock-paused');
  f.env.WORLD_CLOCK={fetch:async()=>{throw Error('unavailable')}};
  const unknown=await (await get()).json();assert.deepEqual(unknown.clock,{state:'unavailable'});assert.equal(unknown.reasons[0].code,'clock-unavailable');
  assert.equal(f.stamp(),2);assert.deepEqual(f.balances(),[173,800]);assert.equal(f.receipts().length,0);
 } finally{
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve))
 }
});

class FixtureElement extends EventTarget{
 constructor(tag,ownerDocument){super();this.tagName=tag.toUpperCase();this.ownerDocument=ownerDocument;this.children=[];
  this.dataset={};this.attributes={};this.style={};this.open=false;this.isConnected=true;this.ownText=''}
 set textContent(value){this.ownText=value;this.children=[]}
 get textContent(){return [this.ownText,...this.children.map(c=>c.textContent)].join(' ')}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=children;this.ownText=''}
 setAttribute(k,v){this.attributes[k]=v}
 find(tag){return this.children.flatMap(c=>[...(c.tagName===tag?[c]:[]),...c.find(tag)])}
}
const fixtureDoc={createElement(tag){return new FixtureElement(tag,fixtureDoc)}};
function drawerScene(){
 const station=terminals.find(s=>s.name==='喜乐西站'),choices=fixtureDoc.createElement('div'),modal=fixtureDoc.createElement('dialog');
 const realWalk=fixtureDoc.createElement('button');realWalk.textContent='步行到01 高铁检票口';
 const map={service:[420,220],ordinaryRail:[420,305],exit:[420,470]};
 const rows=wayfinding(station,map);
 modal.open=true;choices.append(realWalk);
 return {modal,station,choices,rows,realWalk,current:()=>true};
}

function openThroughWayfinding(ui,install){
 const mapSource=source('site/city2d.js');
 const start=mapSource.indexOf('function showTerminalWayfinding(){');
 const end=mapSource.indexOf('function showTerminalAccess(){',start);
 const actual=mapSource.slice(start,end);
 const anchor=' stop();clearInput();modal.showModal();return true';
 assert.ok(start>=0&&end>start&&actual.split(anchor).length===2);
 const connected=actual.replace(anchor,' attachRailPurchasePreview({choices,station,rows,modal,current});\n'+anchor);
 const ids={body:fixtureDoc.createElement('p'),title:fixtureDoc.createElement('h2'),rides:ui.choices,visit:fixtureDoc.createElement('a')};
 const ctx={
  metro:ui.station,room:{service:[420,220],ordinaryRail:[420,305],exit:[420,470]},roomKey:()=>'synthetic-station:1',
  world63OwnerPlay:true,document:{hidden:false},passage:null,inMetro:()=>true,near:()=>'transfer',
  terminalWayfinding:wayfinding,walkable:()=>true,$:id=>ids[id],modal:ui.modal,
  button:(name,run)=>{const b=fixtureDoc.createElement('button');b.textContent=name;b.addEventListener('click',run);return b},
  stop:()=>{},clearInput:()=>{},plan:id=>{ui.planned=id},attachRailPurchasePreview:install
 };
 ui.modal.showModal=()=>{ui.modal.open=true};
 ui.modal.close=()=>{ui.modal.open=false;ui.modal.dispatchEvent(new Event('close'))};
 const fn=new Function(...Object.keys(ctx),connected+'\nreturn showTerminalWayfinding;')(...Object.values(ctx));
 assert.equal(fn(),true);
 return ui.choices.find('DETAILS')[0];
}

function openDrawer(draw){draw.open=true;draw.dispatchEvent(new Event('toggle'))}
async function until(check){
 for(let i=0;i<50;i++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10))}
 assert.fail('drawer did not settle');
}

test('actual station drawer module uses only the read-only endpoint and keeps original walking actions',async()=>{
 const f=fixture(),token='synthetic-ui-session';await f.register(token,'qa-rail',new Date(Date.now()+60000).toISOString());
 const {server,origin}=await liveFixture(f.env),ui=drawerScene(),requests=[];
 try{
  const draw=openThroughWayfinding(ui,args=>panel.attachRailPurchasePreview({...args,send:(path,options)=>{
   requests.push({path,method:options.method});
   return fetch(origin+path,{...options,headers:{...options.headers,cookie:'__Host-xile_session='+token}})
  }}));
  assert.ok(draw);assert.equal(draw.style.gridColumn,'1 / -1');assert.equal(requests.length,0);openDrawer(draw);
  await until(()=>draw.textContent.includes('没有可购买班次')||draw.textContent.includes('暂无可购买班次'));
  assert.deepEqual(requests.map(r=>r.method),['GET']);
  assert.equal(new URL(origin+requests[0].path).searchParams.get('from'),'喜乐西站');
  assert.match(draw.textContent,/G101.*云埠东站.*G102.*松泽湖站/);
  assert.match(draw.textContent,/运行时钟已确认/);
  assert.match(draw.textContent,/站内导览牌 → 01 高铁检票口/);
  assert.match(draw.textContent,/原现场核验入口不变；现场检票不是购票/);
  assert.equal(draw.find('BUTTON').length,0);
  const [walk]=ui.choices.find('BUTTON');assert.equal(walk.textContent,'步行到01 高铁检票口');
  walk.dispatchEvent(new Event('click'));assert.equal(ui.planned,'service');assert.equal(ui.modal.open,false);
  assert.equal(f.receipts().length,0);assert.deepEqual(f.balances(),[173,800]);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
});

test('drawer failures or closed/replaced view never modify the normal station controls',async()=>{
 const ui=drawerScene();
 const flight=[...terminals].find(s=>s.mode==='航空');
 assert.equal(panel.attachRailPurchasePreview({...ui,station:flight,send:()=>assert.fail('unexpected read')}),null);
 assert.equal(panel.attachRailPurchasePreview({...ui,rows:[],send:()=>assert.fail('unexpected read')}),null);
 assert.equal(panel.attachRailPurchasePreview({...ui,station:{mode:'高铁',name:'未接入此两条线路的车站'},send:()=>assert.fail('unexpected read')}),null);
 const draw=panel.attachRailPurchasePreview({...ui,send:async()=>Response.json({}, {status:503})});
 openDrawer(draw);await until(()=>draw.textContent.includes('暂时无法查看班次'));
 assert.deepEqual(ui.choices.find('BUTTON'),[ui.realWalk]);
 let late;
 const other=drawerScene(),pending=panel.attachRailPurchasePreview({...other,send:()=>new Promise(resolve=>late=resolve)});
 openDrawer(pending);
 other.modal.open=false;other.modal.dispatchEvent(new Event('close'));
 late(Response.json({kind:'rail-purchase-preview',routes:[],departures:[],saleStatus:'not-on-sale'}));
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(!pending.textContent.includes('暂时无法查看班次'));
 assert.deepEqual(other.choices.find('BUTTON'),[other.realWalk])
});
