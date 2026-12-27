// Optional native, synthetic-only test. Installs no remote resource.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {copyFixture} from './world63-statistics-d1-fixture.mjs';
process.env.CITY_NATIONAL='1';
const {guest,sandbox}=await import('./preview.mjs');
const {create,act,advance}=await import('./model.mjs');
import {runInNewContext} from 'node:vm';
const {shiftMs,towns,industries}=await import('../../site/city2d-jobs.js');
const {createWorldSceneClock}=await import('../../site/city2d-world-calendar.js');
class El{
 constructor(tag){this.tag=tag;this.children=[]}
 append(item){this.children.push(item)}
}
function checkLabel(data,script){
 const cut=(start,end)=>{
  const i=script.indexOf(start),j=script.indexOf(end,i+start.length);
  assert.ok(i>=0&&j>i,start);return script.slice(i,j);
 };
 const helper=cut('function districtSupplyNote(','export function world63RecentOverviewCanWait(');
 // The live client carries a separate enterprise clock assignment. The
 // integrated source goes directly to the effort clock after this record.
 const clock='   enterpriseClockAccepted=effortClockAccepted;';
 const verified=cut('   lastVerifiedOverview=!command',script.includes(clock)?clock:'   effortClock=world63OwnerPlay');
 assert.ok(verified.includes('bakeryReadRecord={overview:lastVerifiedOverview'));
 const start=cut(' const el=(root,tag',' let drafting;');
 const accepted=cut(' const overviewCrew=',' const overviewGrace=');
 const details=cut("   const select=el(body,'select');\n   firms.forEach((f,i)=>{if(f.city===city)","   if(f.sites?.length)f.sites.forEach");
 // Extract only the selector. Optional linked tabs can precede show().
 const selection=cut(' const at=f=>','\n');
 assert.ok(selection.includes('firm=data.firms.indexOf(f)'));
 const current=JSON.stringify(data),sceneClock=createWorldSceneClock();
 const now=100;
 assert.equal(sceneClock.observe(data.trafficClock,data.calendar,now),true);
 const ctx={data,city:0,towns,industries,world63OwnerPlay:true,world63ReadOnly:false,sceneClock,sessionRejected:false,
  visualReturnPending:false,document:{hidden:false,createElement:t=>new El(t)},dialog:{open:true},
  sceneAsleep:false,sceneWakePending:false,visualReturnScope:data.visualReturnScope,
  sceneWakeEpoch:1,trafficFocusEpoch:1,localCity:()=>0,performance:{now:()=>ctx.time},time:now,
  effortClockAccepted:true,command:null,result:data,requestScope:data.visualReturnScope,requestEpoch:1,issuedSceneEpoch:1,
  issuedInForeground:true,readCity:0,readCrew:'0,0',last:now,firm:0,sector:0,firms:data.firms,body:new El('section'),
  organization:()=>({kind:'local',size:0,positions:0})};
 const body=[helper,accepted,start,selection,'let lastVerifiedOverview, bakeryReadRecord;',verified,
  'function show(){body.children=[];',details,'}','show();','globalThis.cardSelection=body.children[0];'].join('\n');
 runInNewContext(body,ctx,{timeout:500});
 const choose=i=>{
  const sel=ctx.cardSelection;sel.value=String(i);sel.onchange();
  return ctx.body.children[1].children.find(x=>x.tag==='small')?.textContent;
 };
 const first=choose(6);
 assert.match(first,/面粉从.+发出/);
 ctx.time=3200;
 assert.equal(choose(7),undefined);
 const historical=choose(6);
 assert.match(historical,/第 [0-9]+ 班记录/);
 ctx.sessionRejected=true;assert.equal(choose(6),undefined);ctx.sessionRejected=false;
 ctx.trafficFocusEpoch=2;assert.equal(choose(6),undefined);ctx.trafficFocusEpoch=1;
 ctx.sceneWakePending=true;assert.equal(choose(6),undefined);ctx.sceneWakePending=false;
 ctx.time=31000;assert.equal(choose(6),undefined);
 assert.ok(current===JSON.stringify(data));
 return {first,historical}
}

test('real Workerd + in-memory D1 ordinary overview uses only existing authenticated bakery receipts with no world mutations',{timeout:120000},async t=>{
 const {Miniflare,convertV4MiniflareOptions}=await import('miniflare'),{build}=await import('esbuild');
 const {db}=sandbox();t.after(()=>db.close());
 for(const migration of ['nutrition','practice-rounds'])db.exec(readFileSync(new URL('../../database/migrations/'+migration+'.sql',import.meta.url),'utf8'));
 const g=await guest(db),legacy=await guest(db),now=shiftMs,world=create(0);
 act(world,g.id,{type:'shop',firm:6,price:18});
 act(world,legacy.id,{type:'shop',firm:6,price:18});
 advance(world,now);
 Object.assign(world.people[g.id],{cid:'synthetic-local-viewer',generation:2});
 db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(world));
 for(const actor of [g,legacy])db.prepare("INSERT INTO society_entities VALUES('people',?,7,?)").run(actor.id,JSON.stringify(world.people[actor.id]));
 const contents="import {world63OwnerEntry} from './world63-owner-entry.mjs';"+
  "const app=world63OwnerEntry({});export default {fetch(request,env){return app.fetch(request,{...env,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:"+now+",paused:false,rate:50})}})}};";
 const result=await build({stdin:{contents,resolveDir:fileURLToPath(new URL('.',import.meta.url))},bundle:true,
  write:false,format:'esm',target:'es2022',platform:'browser',minify:true,
  plugins:[{name:'local-paths',setup(b){b.onResolve({filter:/\.m?js\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}],
  define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
 const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:result.outputFiles[0].text,d1Databases:{XILE_DB:'bakery1005-isolated'},d1Persist:false,
  bindings:{XILE_OWNER_UID:'not-a-real-owner',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled'}};
 const mf=new Miniflare(convertV4MiniflareOptions?.(options)??options);t.after(()=>mf.dispose());
 const local=await mf.getD1Database('XILE_DB');await copyFixture(db,local);
 const get=(city,cookie=g.token,mode='national-63')=>mf.dispatchFetch('https://bakery1005.invalid/api/world/world63/society?crew='+city+',0',
  {method:'GET',headers:{Cookie:'__Host-xile_session='+cookie,'X-Xile-Map-Mode':mode}});
 const state=async()=>Promise.all(['society_world','society_receipts','society_entities','society_presence','bank_accounts'].map(async name=>
   (await local.prepare('SELECT * FROM '+name).all()).results));
 const before=await state();
 assert.equal((await get(0,'')).status,401);
 assert.equal((await get(0,g.token,'wrong-mode')).status,403);
 const d=await(await get(0)).json(),first=await(await get(0,legacy.token)).json();
 assert.equal(d.readOnly,true);assert.equal(d.preview,false);assert.match(d.visualReturnScope,/^[0-9a-f]{64}$/);
 assert.equal(Object.hasOwn(first.me,'cid'),false);assert.equal(first.life.generation,1);assert.notEqual(first.visualReturnScope,d.visualReturnScope);
 const source=readFileSync(process.env.BAKERY_PUBLIC_CLIENT||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
 const labels=[checkLabel(first,source),checkLabel(d,source)];assert.deepEqual(labels[0],labels[1]);
 const after=await state();assert.ok(JSON.stringify(before)===JSON.stringify(after),'all five synthetic tables unchanged');
 t.diagnostic(JSON.stringify({queries:2,anonymous:401,wrongMode:403,labels,unchangedTables:5}));
});
