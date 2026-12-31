import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {fileURLToPath,pathToFileURL} from 'node:url';import {spawnSync} from 'node:child_process';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {bootstrapSectorScene,approvedSectorSceneBootstrap} from '../development/society/world63-pop-media-bootstrap.mjs';import {logisticsScope,initLogisticsManifest,logisticsBootstrap} from '../development/society/world63-pop-logistics-depot.mjs';
const split=s=>{const p=spawnSync('python3',['-c',"import sys,sqlite3,json\ns=sys.stdin.read();a=0;rows=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[a:i+1]):rows.append(s[a:i+1]);a=i+1\nprint(json.dumps(rows))"],{input:s,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);};
import {MEDIA_SCOPE} from '../development/society/world63-pop-media-desk.mjs';
export async function setupSectorBrowser(t,sector){
 const isMedia=sector==='media';assert.ok(isMedia||sector==='logistics');
 const roles=isMedia?['reporter','editor','reader']:['warehouse','courier','dispatcher'],scope=isMedia?MEDIA_SCOPE:logisticsScope,srcdir=fileURLToPath(new URL('../development/society/',import.meta.url)),path='/api/world/world63/pop-multi-service/'+sector,tag=sector.toUpperCase(),name=isMedia?'createMediaServiceOwner':'createLogisticsServiceOwner',cookies=['opaque-a','opaque-b','opaque-c'],map=Object.fromEntries(cookies.map((c,i)=>['synthetic='+c,roles[i]]));
 const fixture=`import {multiServiceGateway} from './world63-pop-multi-service-gateway.mjs';import {${name} as owner} from './world63-pop-${sector}-owner.mjs';export default {fetch(req,env){return multiServiceGateway({authorize:r=>(${JSON.stringify(map)})[r.headers.get('cookie')]??null,owners:{${sector}:owner}})(req,env)}}`;
 const built=await build({stdin:{contents:fixture,resolveDir:srcdir},bundle:true,format:'esm',platform:'browser',target:'es2022',write:false,define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})}});
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:built.outputFiles[0].text,d1Databases:{XILE_DB:'unrelated-formal-canary',['POP_'+tag+'_PILOT_DB']:'private-'+sector},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',['WORLD63_POP_MULTI_'+tag+'_ACTIVE']:scope.mode,...Object.fromEntries(roles.map(r=>['WORLD63_POP_MULTI_'+tag+'_'+r.toUpperCase()+'_UID',r]))}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('POP_'+tag+'_PILOT_DB'),formal=await mf.getD1Database('XILE_DB');await formal.prepare('CREATE TABLE canary(value INTEGER)').run();await formal.prepare('INSERT INTO canary VALUES(73)').run();
 await db.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)').run();await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode).run();
 for(const f of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-pilot-scene-v2.sql',isMedia?'world63-pop-media-desk.sql':'world63-pop-logistics-depot.sql'])await db.batch(split(readFileSync(srcdir+f,'utf8')).map(x=>db.prepare(x)));
 assert.ok((await bootstrapSectorScene(db,isMedia?11:8,approvedSectorSceneBootstrap)).ok);if(!isMedia)assert.ok((await initLogisticsManifest(db,logisticsBootstrap)).ok);
 const {chromium}=await import(process.env.PLAYWRIGHT_PACKAGE?pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href:'playwright');const br=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});t.after(()=>br.close());
 const origin=(await mf.ready).origin,ctx=[],pg=[],metres=[];const anon=await br.newContext();assert.equal((await (await anon.newPage()).goto(origin+path+'/ui')).status(),404);await anon.close();
 for(let i=0;i<3;i++){const c=await br.newContext({viewport:[{width:390,height:844},{width:844,height:390},{width:1440,height:900}][i]});ctx.push(c);await c.addCookies([{name:'synthetic',value:cookies[i],url:origin}]);const p=await c.newPage();pg.push(p);await p.goto(origin+path+'/ui');if(i!==2||!isMedia)await p.getByRole('button',{name:'开始通勤',exact:true}).waitFor();assert.equal(await p.title(),(isMedia?'传媒采编':'物流转运站')+' · 独立试点');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 async function act(i,label,want=200){const p=pg[i],wait=p.waitForResponse(r=>r.url()===origin+path&&r.request().method()==='POST',{timeout:10000});await p.getByRole('button',{name:label,exact:true}).click({timeout:10000});const r=await wait,o=await r.json();assert.equal(r.status(),want,label+':'+JSON.stringify(o));if(want===200)assert.equal(o.ok,true);
  if(want===409){
   await p.locator('output').filter({hasText:'请刷新核对回执'}).waitFor();
   await p.locator('section:empty').waitFor({state:'attached'});
   assert.equal(await p.locator('pre').textContent(),'');
   await p.getByRole('button',{name:'刷新',exact:true}).click();
   await p.locator('section button').first().waitFor();
  }
  return o.view;
 }
 async function arrival(i,label){let v=await act(i,label);for(let j=0;j<95&&v.scene.phase!=='arrived';j++)v=await act(i,'继续通勤');assert.equal(v.scene.phase,'arrived',JSON.stringify({role:i,label,phase:v.scene.phase,walked:v.scene.walkedMetres,route:v.scene.routeMetres,x:v.scene.x,y:v.scene.y,seq:v.scene.seq,blocked:v.scene.blocked,keys:Object.keys(v.scene)}));return v;}
 return {act,arrival,pg,ctx,db,formal,metres,br};
}
