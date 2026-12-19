// Existing ordinary notebook: authenticate both read paths in an isolated
// world. Exercise actual input/route ownership; do not repeat terrain tests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {createOfficialNotebook} from '../../site/city2d-official-backpack.js';
import {createJournalReader} from '../../site/city2d-personal-journal.js';
import {journeyGuide,pocketModalOpen,walkingOverlaySuspends} from '../../site/city2d-journey-guide.js';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const map=read('../../site/city2d.js'),society=read('../../site/city2d-society.js'),pocket=read('../../site/city2d-pocket.js');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)}
const short=(s,p)=>s.split('\n').find(l=>l.startsWith(p));
const overlay=part(map,map.includes('let readingWalkMarker=null;')?'let readingWalkMarker=null;':'const walkingSheetOpen=','const transitGuide=');
const clear=short(map,'function clearInput(){'),stop=short(map,'function stop(){'),paused=short(map,'const paused=');
const canWalk=short(map,' canWalk:()=>!document.hidden&&!!world&&!footRoutePaused()').trim().slice('canWalk:'.length,-1);
const openOwned=part(map,' openOwnedJournal:',' state:()=>society?.tradeSnapshot()');
const generalOpen=part(society,' function open(c,k,index,section=1,stand',' towns.forEach');
const journalOpen=part(society,' function openPersonalJournal(',' return {open,openPersonalJournal');
const toolBody=part(pocket," const notebookKey='owned-notebook';",' const intro=dialog.querySelector');
const notesOption='if(false){}'+part(pocket,"   else if(row.id==='notes'&&notebook){",'   }else if(nutrition)')+'}';
const use=part(pocket,' function use(){',"  if(key==='rod')")+'}';
const operate=short(pocket,' pad.onclick=e=>');

const instant=1700000000000,origin='https://notebook-walking-test.invalid',api='/api/world/world63/society';
async function isolatedGame(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 db.exec(read('../../database/migrations/nutrition.sql'));
 const own=await guest(db),other=await guest(db),s=create(instant);
 for(const [i,user] of [own,other].entries()){
  act(s,user.id,{type:'stride',run:false});
  Object.assign(s.people[user.id],{cid:'notebook-walk-test-'+i,generation:1})
 }
 // A seed of an already-owned real SKU; the test never creates a purchase
 // through gameplay or spends money, and starts measurement after the seed.
 db.prepare("INSERT INTO orders VALUES(?,?,?,1,'2000-01-01')").run('fixture-notebook-order',own.id,'fixture-notebook');
 db.prepare('INSERT INTO order_items VALUES(?,?,?,?,?,?,?)').run('fixture-notebook-item','fixture-notebook-order','notes','旅行笔记本',1,1,1);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:instant,motionMs:1200,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,instant-60_000),...writeState(XILE_DB,s,1)]);
 const endpoint=world63OwnerEntry({}),trace=[];
 async function receive(user,url,options={}){
  const allowed=[api,api+'/official-backpack?sku=notes',api+'?feed=personal-journal'];
  assert.ok(allowed.includes(url),'only the existing three game read routes');
  assert.equal(options.method??'GET','GET');
  trace.push(url);
  const r=await endpoint.fetch(new Request(origin+url,{headers:{Origin:origin,Cookie:'__Host-xile_session='+user.token,'X-Xile-Map-Mode':'national-63'},signal:options.signal}),env);
  assert.equal(r.status,200);return r;
 }
 const funds=()=>db.prepare('SELECT deposit FROM bank_accounts ORDER BY user_id').all();
 const inventory=()=>db.prepare('SELECT quantity FROM order_items ORDER BY id').all();
 const readAt=async user=>(await receive(user,api)).json();
 return {own,other,receive,view:await readAt(own),otherView:await readAt(other),trace,assertUnchanged:async(before,money,items)=>{
  assert.deepEqual(await readState(XILE_DB),before);assert.deepEqual(funds(),money);assert.deepEqual(inventory(),items)
 },head:()=>readState(XILE_DB),funds,inventory};
}

async function waitFor(check,why=()=>({})){
 const limit=Date.now()+4000;
 while(!check()&&Date.now()<limit)await new Promise(r=>setTimeout(r,8));
 assert.ok(check(),'current game callback completed '+JSON.stringify(why()));
}
function originalAsset(path,text){
 const m=JSON.parse(read('../release/r136-notebook-keeps-walk-preflight.json'));
 for(const h of [...m.assets.find(x=>x.path===path).edits].reverse()){
  assert.equal(text.split(h.after).length,2,'reverse anchor for '+path);
  text=text.replace(h.after,h.before);
 }
 return text;
}
function mount(game,{mode='步行',publicTrip=false,oldAsset=null}={}){
 const mapVariant=oldAsset==='/city2d.js'?originalAsset(oldAsset,map):null;
 const societyVariant=oldAsset==='/city2d-society.js'?originalAsset(oldAsset,society):null;
 const boundOverlay=mapVariant?part(mapVariant,'const walkingSheetOpen=','const transitGuide='):overlay;
 const boundOwned=mapVariant?part(mapVariant,' openOwnedJournal:',' state:()=>society?.tradeSnapshot()'):openOwned;
 const boundGeneral=societyVariant?part(societyVariant,' function open(c,k,index,section=1,stand',' towns.forEach'):generalOpen;
 const boundJournal=societyVariant?part(societyVariant,' function openPersonalJournal(',' return {open,openPersonalJournal'):journalOpen;
 const listeners={},dialog={open:false,showModal(){this.open=true},close(){this.open=false;listeners.close?.()},addEventListener(k,f){listeners[k]=f}};
 const personal=createJournalReader((url,options)=>game.receive(game.own,url,options));
 const slots={society:dialog,contest:{hidden:true},incident:{hidden:true}};
 const $=id=>slots[id]??{open:false};
 const connectToReader=stopAndClear=>new Function('ctx','with(ctx){let selectedStand,city=0,firm=0,sector=0,tab=0;'+boundGeneral+boundJournal+
  'return {open,openPersonalJournal,tradeSnapshot:()=>data};}')({
   dialog,journal:personal,data:game.view,document:{hidden:false},associationPage:{},towns:[],localCity:null,notice:{},
   clear:stopAndClear,show(){},sync(){},render(){}
  });
 // Exact v136 handlers own the path, modal and cancellation. The geometry
 // segment is a controlled already-validated route, with no transport or fees.
 const deps={$,document:{hidden:false},mapEntryPainted:true,talk:null,growth:{},worksDialog:null,modal:{open:false},
  world63OwnerPlay:true,publicTrip,mode,world:{},inDetention:()=>false,manualLakeFooting:()=>null,indoor:()=>false,
  car:null,cycleRide:null,cab:null,passage:null,bridgeRide:null,silverRide:null,coastRide:null,roadTrip:null,
  gear:{release(){}},release(){},down:new Set(),refresh(){},connectToReader,journeyGuide,pocketModalOpen,walkingOverlaySuspends};
 const app=new Function('f','with(f){let waypoint,path=[],nav="",autoTrip=publicTrip?{}:null,plans=0,routeState;'+
  stop+'\n'+clear+'\n'+paused+'\n'+boundOverlay+'\nconst society=connectToReader(()=>{stop();clearInput()});\n'+
  'const callbacks={'+boundOwned+'};const guide=journeyGuide({suspended:walkingSheetOpen,canWalk:'+canWalk+
  ',atPlatform:()=>false,currentPosition:()=>[10,10],startWalk(){plans++;return path=[[18,10],[30,10]]},walkActive:p=>p===path&&p.length>0,stopWalk:p=>{if(p===path)stop()},setMarker:p=>{waypoint=p},clearMarker:p=>{if(p===waypoint)waypoint=null},publish:v=>{routeState=v?.state}});'+
  'guide.start({name:"本地目的地"},mode,{x:30,y:10});return {guide,callbacks,path:()=>path,marker:()=>waypoint,plans:()=>plans,paused:footRoutePaused,state:()=>routeState,openGeneral:society.open};}')(deps);
 let actor=game.own,view=game.view,click,report=[];
 const pocketDialog={open:true,close(){this.open=false}};
 const pDeps={official:true,officialIdentity:()=>view.visualReturnScope,state:()=>view,free:()=>true,notebookAllowed:()=>!view.paused,
  document:{hidden:false},dialog:pocketDialog,canvas:{dataset:{},focus(){}},pad:{firstElementChild:{style:{}}},
  score:{},open:{},tell:s=>report.push(s),notice:s=>report.push(s),row:{id:'notes',quantity:1},kind:null,
  createOfficialNotebook:({identity,eligible})=>createOfficialNotebook({identity,eligible,load:async signal=>{
   const r=await game.receive(actor,api+'/official-backpack?sku=notes',{signal});return r.json()
  }}),useButton:(item,label,fn)=>{click=fn},item:{},openOwnedJournal:()=>app.callbacks.openOwnedJournal(),
  allowed:()=>!app.paused(),release(){},setTimeout:()=>{}};
 const notebook=new Function('f','with(f){let cutUntil;\n'+toolBody+'\nfunction offer(){'+notesOption+'}\n'+use+'\n'+operate+
  '\noffer();return {held:()=>key==="owned-notebook",play:()=>pad.onclick({detail:0})}}')(pDeps);
 return {app,dialog,personal,notebook,click:()=>click({currentTarget:{isConnected:true}}),report,switchToOther(){actor=game.other;view=game.otherView}};
}

test('opening a verified owned notebook freezes the active #game walking segment, then closing resumes that exact segment',async t=>{
 const g=await isolatedGame(t),before=await g.head(),funds=g.funds(),items=g.inventory(),u=mount(g);
 const path=u.app.path(),marker=u.app.marker();assert.equal(u.app.state(),'walking');assert.equal(path.length,2);
 await u.click();assert.equal(u.notebook.held(),true);
 u.notebook.play();await waitFor(()=>u.dialog.open,()=>({readState:u.personal.state().status,active:u.notebook.held(),trace:g.trace}));
 assert.equal(u.dialog.open,true);assert.equal(u.app.paused(),true);u.app.guide.tick();
 assert.equal(u.app.state(),'walking');assert.equal(u.app.path(),path);assert.equal(u.app.marker(),marker);
 await waitFor(()=>u.personal.state().status==='ready',()=>({readState:u.personal.state().status,trace:g.trace}));
 u.dialog.close();u.app.guide.tick();
 assert.equal(u.app.paused(),false);assert.equal(u.app.path(),path);assert.equal(u.app.plans(),1);
 assert.equal(g.trace.filter(url=>url.includes('feed=personal')).length,1);
 assert.equal(g.trace.filter(url=>url.includes('sku=notes')).length,2);
 await g.assertUnchanged(before,funds,items);
});

test('another unverified reader cannot open old notes or affect the route; normal society retains its old stop',async t=>{
 const g=await isolatedGame(t),u=mount(g),path=u.app.path();
 await u.click();assert.equal(u.notebook.held(),true);
 u.switchToOther();u.notebook.play();await waitFor(()=>!u.notebook.held());
 assert.equal(u.dialog.open,false);assert.equal(g.trace.some(url=>url.includes('feed=personal')),false);
 assert.equal(u.app.path(),path);
 u.app.openGeneral();u.app.guide.tick();assert.equal(u.dialog.open,true);assert.equal(u.app.path().length,0);
});

test('the special journal pause does not extend to a public transport approach or restart a user-cancelled walk',async t=>{
 const g=await isolatedGame(t),ordinary=mount(g),transit=mount(g,{mode:'公交',publicTrip:true});
 await ordinary.click();ordinary.notebook.play();await waitFor(()=>ordinary.personal.state().status==='ready');
 ordinary.app.guide.cancel();ordinary.dialog.close();ordinary.app.guide.tick();
 assert.equal(ordinary.app.path().length,0);assert.equal(ordinary.app.marker(),null);
 await transit.click();transit.notebook.play();await waitFor(()=>transit.personal.state().status==='ready');
 transit.app.guide.tick();assert.equal(transit.app.path().length,0);
});

test('mixed notebook pair never loses the ability to read, and does not misrepresent cancelled walking as held',async t=>{
 const g=await isolatedGame(t),before=await g.head(),money=g.funds(),items=g.inventory();
 for(const oldAsset of ['/city2d.js','/city2d-society.js']){
  const u=mount(g,{oldAsset}),marker=u.app.marker();
  assert.equal(u.app.state(),'walking');assert.ok(u.app.path().length);
  await u.click();assert.equal(u.notebook.held(),true);
  u.notebook.play();await waitFor(()=>u.personal.state().status==='ready');
  assert.equal(u.dialog.open,true);
  u.app.guide.tick();
  assert.equal(u.app.path().length,0,oldAsset+' lacks the matched pair');
  assert.equal(u.app.state(),'directions',oldAsset+' must not claim the abandoned segment is held');
  assert.equal(u.app.marker(),marker,'no replacement destination');
  u.dialog.close();u.app.guide.tick();
  assert.equal(u.app.path().length,0,'no ghost resume after mismatched assets');
 }
 await g.assertUnchanged(before,money,items);
});

test('notebook module pairing requests traverse one actual namespaced asset router, with no-store on both modules',async t=>{
 const env=sandbox(),{db}=env;t.after(()=>db.close());
 const user=await guest(db);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({
   worldMs:instant,motionMs:1200,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3
  })}});
 const exactURLs=["/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e","/world63-assets/city2d-society.js?v=w63owner2-bridge-walk-1b54df3-federal-market-card-db0e20e"];
 // Standalone Git HTML uses a short route. Mirror the verified official
 // packager's entry URL in this isolated asset table, not a second site.
 const pinnedPage=read('../../site/open-world.html');
 const page=pinnedPage.replace(/(<script type="module" src=")[^"]*\/city2d\.js[^"]*"/,'$1'+exactURLs[0]+'"');
 const bodies={'/open-world.html':page,'/city2d.js':map,'/city2d-society.js':society};
 const pack=Object.fromEntries(Object.entries(bodies).map(([key,body])=>[key,gzipSync(body).toString('base64')]));
 const worker=world63OwnerEntry(pack);
 const request=(url,method='GET')=>worker.fetch(new Request(origin+url,{
  method,headers:{Origin:origin,Cookie:'__Host-xile_session='+user.token,Accept:'text/html'}
 }),env);
 const doc=await request('/open-world');assert.equal(doc.status,200);
 assert.equal(doc.headers.get('Cache-Control'),'private, no-store');
 const html=await doc.text(),href=html.match(/<script type="module" src="([^"]*\/city2d\.js[^"]*)"/)?.[1];
 assert.ok(href);assert.equal(new URL(href,origin).pathname,'/world63-assets/city2d.js');
 for(const [i,url] of exactURLs.entries()){
  const staticPath=i===0?'/city2d.js':'/city2d-society.js';
  for(const requestPath of [url,new URL(url,origin).pathname]){
   const r=await request(requestPath);assert.equal(r.status,200);
   assert.match(r.headers.get('Content-Type'),/text\/javascript/);
   assert.equal(r.headers.get('Cache-Control'),'private, no-store');
   assert.equal(r.headers.get('Vary'),'Cookie');
   assert.equal(await r.text(),bodies[staticPath]);
  }
  const head=await request(url,'HEAD');assert.equal(head.status,200);
  assert.equal(head.headers.get('Cache-Control'),'private, no-store');assert.equal(await head.text(),'');
 }
 const rejects=await request(exactURLs[1],'POST');assert.equal(rejects.status,405);
});
