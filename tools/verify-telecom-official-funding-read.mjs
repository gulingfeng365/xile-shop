import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=new URL('../development/telecom/official-funding-read-v1/',import.meta.url),read=n=>readFileSync(new URL(n,root),'utf8'),manifest=JSON.parse(read('manifest.json')),worker=read('index.mjs');
const carrier=JSON.parse(worker.match(/\bconst carrier\s*=\s*("(?:\\.|[^"\\])*")/)[1]);
const baseline=process.argv.includes('--baseline');let source=read('client.js');
if(baseline)for(const h of manifest.production.clientHunks.slice().reverse()){assert.equal(source.split(h.to).length,2);source=source.replace(h.to,h.from);}
const files=new Map([['/telecom',{bytes:Buffer.from(read('fixture.html')),type:'text/html'}],['/telecom.js',{bytes:Buffer.from(source),type:'text/javascript'}],['/telecom-carriers.js',{bytes:Buffer.from(carrier),type:'text/javascript'}]]);
// Clearly synthetic low-privilege test account and independently issued cards.
// No production host, credentials, actual calls/messages, or wallet writes.
const uid='G-900001',a='SIM-'+'1'.repeat(32),b='SIM-'+'2'.repeat(32);
const card=(simId,number,carrierId)=>({simId,number,carrierId,legacy:false,routable:false,state:'issued'});
const cards=[card(a,'G-F-900001','federal'),card(b,'G-H-900002','huacheng')];
const data={uid,idCard:'demo',sim:uid,messages:[],calls:[],simCards:cards},accounts=cards.map(c=>({simId:c.simId,carrierId:c.carrierId,phoneNumber:c.number,active:true,legacy:false,funding:'secondary',balanceCenti:1000}));
let primary=0,sms=0,billing=0,posts=0,aborts={sms:0,billing:0};
const json=(res,o)=>{res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(o))};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(req.method!=='GET'){posts++;res.writeHead(405);return res.end()}
 if(files.has(u.pathname)){const f=files.get(u.pathname);res.writeHead(200,{'content-type':f.type,'cache-control':'no-store'});return res.end(f.bytes)}
 if(u.pathname==='/api/telecom'){primary++;return json(res,data)}
 if(u.pathname==='/api/telecom/sim-sms'){sms++;if(sms===1){res.on('close',()=>aborts.sms++);return;}return json(res,{enabled:true,messages:[],smsCenti:3});}
 if(u.pathname==='/api/telecom/sim-billing'){billing++;if(billing===1){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.write('{"accounts":');res.on('close',()=>aborts.billing++);return;}return json(res,{accounts});}
 if(u.pathname==='/api/telecom/carriers')return json(res,{carriers:[],providers:[]});
 if(u.pathname==='/api/telecom/billing')return json(res,{policy:{smsActive:true,smsCenti:3}});
 res.writeHead(204);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const observations=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await page.goto(origin+'/telecom',{waitUntil:'domcontentloaded'});
 const choose=page.locator('#telecom-sms-sim'),refresh=page.locator('#telecom-refresh'),fund=page.locator('#telecom-card-funding'),send=page.locator('#telecom-sms-submit');
 await choose.locator('option').last().waitFor({state:'attached',timeout:30000});
 assert.equal(await choose.locator('option').count(),2);
 await choose.selectOption(a);await choose.selectOption(b);assert.equal(await choose.inputValue(),b);
 const before={selected:await choose.inputValue(),fundHidden:!await fund.isVisible(),sendDisabled:await send.isDisabled(),primary,sms,billing,posts};observations.push({before});
 const start=Date.now();while((aborts.sms<1||aborts.billing<1)&&Date.now()-start<15000)await new Promise(r=>setTimeout(r,100));
 const timed={aborts:{...aborts},selected:await choose.inputValue(),fundHidden:!await fund.isVisible(),sendDisabled:await send.isDisabled(),primary,sms,billing,posts};observations.push({timed});assert.equal(timed.aborts.sms,1);assert.equal(timed.aborts.billing,1);if(!baseline)assert.ok(await page.locator('#telecom-card-funding-read').isVisible());
 // Same authenticated synthetic owner, same card roster. The API has
 // recovered after the first hung request. Manual main refresh is safe GET.
 await refresh.waitFor({state:'visible',timeout:30000});const prev=primary;await refresh.click();const wait=Date.now();while(primary===prev&&Date.now()-wait<3000)await new Promise(r=>setTimeout(r,100));
 if(baseline)await new Promise(r=>setTimeout(r,1200));else await fund.waitFor({state:'visible',timeout:15000});await choose.selectOption(a);
 const after={primary,sms,billing,posts,select:await choose.inputValue(),fundHidden:!await fund.isVisible(),sendDisabled:await send.isDisabled(),refreshDisabled:await refresh.isDisabled(),legacyQueryButtonCount:await page.locator('#telecom-secondary-check').count(),pageErrors:errors};observations.push({after});console.log(JSON.stringify(observations));assert.equal(posts,0);assert.ok(primary>prev);assert.equal(after.billing,baseline?1:2);assert.equal(after.fundHidden,baseline);if(!baseline)assert.ok(!(await page.locator('#telecom-card-funding-read').isVisible()));assert.equal(after.legacyQueryButtonCount,0);assert.ok(after.sms>1);
 await context.close();
}finally{await browser.close();server.closeAllConnections?.();server.close();}
