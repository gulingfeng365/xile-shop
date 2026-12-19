// Exact-R139 asset-anchored, real-browser procedure for one isolated shallow
// invitation + its safety fallback. No browser/host other than local Playwright.
// Usage: CITY_NATIONAL=1 node tools/qa/world63-shore-invite-short-screen-target44.mjs \
//   EXACT_R139_HTML EXACT_R139_CSS EXACT_R139_MAP_JS PATH_TO_1bfc PATH_TO_c912 EXACT_CLIENT_ADAPTER
// Set CHROMIUM_PATH only for an already provisioned binary. No install required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
const recipes={
 html:'0a9e43f78ffd2517230cd1bb251a142283a64e1f47b1e42f186c593dda75f408',
 css:'49bcb0a94a2aed7650735b6a1f31ad29882d0f66884d207da42819f14136e8e1',
 map:'dcffb09ed491641336a04122df3e27025c32ad75715a3460c86c305a950828e8'
};
const hash=(text,kind='sha256')=>createHash(kind).update(text).digest('hex');
const gitBlob=s=>hash(Buffer.concat([Buffer.from('blob '+Buffer.byteLength(s)+'\0'),Buffer.from(s)]),'sha1');
const [htmlFile,cssFile,mapFile,backend,motion,adapterFile]=process.argv.slice(2);
assert.ok(htmlFile&&cssFile&&mapFile&&backend&&motion&&adapterFile,'Supply all six usage arguments');
const sources=Object.fromEntries(Object.keys(recipes).map((asset,i)=>{
 const raw=readFileSync([htmlFile,cssFile,mapFile][i],'utf8');assert.equal(hash(raw),recipes[asset],asset);return [asset,raw]
}));
const fda='fdaefaccac5cb10c9b58ce9d3d8f00be8041bf28',base='1bfcf243cb1253ebf55d683ca65e84aa1e220510';
function pin(dir,rev){
 assert.equal(execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),rev);
 assert.equal(execFileSync('git',['-C',dir,'diff','--no-ext-diff','HEAD','--','development/society','site'],{encoding:'utf8'}),'',
  'Pinned inputs must have no tracked edits');
}
pin(backend,base);pin(motion,'c9125fdf1a61e4467e5da9a0caf26868fb904f3a');
const recipePath='development/release/preflight-r139-optional-shore-practice-seam.json';
const manifest=JSON.parse(execFileSync('git',['show',fda+':'+recipePath],{encoding:'utf8'}));
const [anchor,insert]=manifest.hunks[0];assert.ok(insert.endsWith(anchor));
const seam=insert.slice(0,-anchor.length);
assert.equal(hash(seam),'bd978ccb2bde47635048ae5137354ce5dc41e8dcbb8fc62262157de46d977a54');
assert.equal(sources.map.split(anchor).length,2);
const assessment=(name)=>{
 const i=sources.map.indexOf('function '+name+'('),j=sources.map.indexOf('\n}',i);
 assert.ok(i>=0&&j>i);return sources.map.slice(i,j+2);
};
const adapter=readFileSync(adapterFile,'utf8');
assert.equal(gitBlob(adapter),'eb6dd8349581088dc1cdad18baac84fc7bd94cf8');
const a=await import(pathToFileURL(resolve(backend,'development/society/world63-lake-shore-practice.mjs')));
const b=await import(pathToFileURL(resolve(backend,'development/society/world63-swim-optional-invite.mjs')));
const m=(file)=>import(pathToFileURL(resolve(motion,'development/society',file)));
const mobility={...await m('world63-lake-observation-preview.mjs'),...await m('world63-lake-committed-path-producer.mjs')};
const practiceHtml=readFileSync(resolve(backend,'development/society/world63-swim-practice.html'),'utf8');
const launcherHtml=readFileSync(resolve(backend,'development/society/world63-lake-shore-practice.html'),'utf8');
const scrub=sources.html.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'')
 .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,'');
const html=scrub.replace('</head>','<style>'+sources.css+'</style></head>');
const loop=a.serveIsolatedShorePractice;
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const rows=[];
try{
 for(const [width,height,injectOverlap] of [[320,568,false],[360,560,true]]){
  const server=await loop({policy:a.isolatedShorePracticePolicy,mobility,html:launcherHtml,practiceHtml,
   invitationPolicy:b.isolatedShoreSwimInvitePolicy});
  let ctx;
  try{
   const origin=new URL(server.url).origin;assert.equal(new URL(origin).hostname,'127.0.0.1');
   const seed=await fetch(server.url);assert.equal(seed.status,200);
   const cookie=seed.headers.get('set-cookie');assert.ok(cookie?.startsWith('practice_role='));
   ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
   const page=await ctx.newPage();
   await ctx.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/__fixture')return route.fulfill({status:200,contentType:'text/html',headers:{'set-cookie':cookie},body:html});
    if(['/practice/lake/state','/practice/lake/action','/practice','/practice/state'].includes(u.pathname))return route.continue();
    return route.abort();
   });
   // An actual registered shallow approach/offer through the isolated original service.
   await page.goto(origin+'/__fixture');
   const reached=await page.evaluate(async()=>{
    const read=async()=>{const r=await fetch('/practice/lake/state');if(!r.ok)throw Error('fixture state '+r.status);return r.json()};
    let s=await read(),visit=0;
    for(;visit<19&&s.mode!=='observed-shallows';visit++){
     const r=await fetch('/practice/lake/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:s.toward})});
     if(!r.ok)throw Error('normal move '+r.status);s=(await r.json()).state;
    }
    globalThis.loopbackShore={s,visit};
    return {mode:s.mode,offer:!!s.practiceOffer};
   });
   assert.deepEqual(reached,{mode:'observed-shallows',offer:true});
   const script=`
${adapter.replace('export function','function')}
const {s,visit}=globalThis.loopbackShore;
document.body.setAttribute('data-world63-owner-play','');
document.body.removeAttribute('data-world63-map-loading');
document.querySelector('#world63Loading')?.setAttribute('hidden','');
const $=id=>document.getElementById(id),canvas=$('game'),worldFrame=canvas.closest('.frame');
canvas.closest('.world')?.removeAttribute('aria-busy');
const x=s.marker.x,y=s.marker.y,foot={kind:'shore',lake:'local-registered-fixture',x,y};
const snapshot={readOnly:true,visualReturnScope:'9'.repeat(64),me:{cid:'practice-CID-A',generation:1,sceneCondition:{}}};
const hits={assist:0,trusted:0,open:0};
const original=$('world63LakeAssist');
original.addEventListener('click',e=>{hits.assist++;if(e.isTrusted)hits.trusted++});
const gate=createIsolatedShoreInvitation({readCurrent:()=>({active:true,sessionEpoch:'fixture-mounted',scope:'9'.repeat(64),cid:'practice-CID-A',generation:1,visit,foot}),
 consume(body){hits.open++;return fetch('/practice/lake/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}});
const society={shorePracticeOffer:()=>gate.current(),tradeSnapshot:()=>snapshot,pedestrianIntentIdentity:()=>({cid:'practice-CID-A',scope:'9'.repeat(64)}),visualReturnScope:()=>snapshot.visualReturnScope,sessionRejected:()=>false};
const canAssistShore=()=>true,paused=()=>false,manualLakeFooting=()=>foot,world63OwnerPlay=true;
let shoreAssist=null,fit=true;
${assessment('lakeSwimAssessment')}
${assessment('showLakeStatus')}
${seam.replace("space:()=>shorePracticeSpace.matches","space:()=>fit&&shorePracticeSpace.matches")}
showLakeStatus(foot);
function measure(e){
 const r=e.getBoundingClientRect();const v=window.visualViewport;
 let l=Math.max(v?.offsetLeft??0,r.left),t=Math.max(v?.offsetTop??0,r.top);
 let rr=Math.min((v?.offsetLeft??0)+(v?.width??innerWidth),r.right),bb=Math.min((v?.offsetTop??0)+(v?.height??innerHeight),r.bottom);
 for(let n=e.parentElement;n&&n!==document.documentElement;n=n.parentElement){
  const st=getComputedStyle(n),a=n.getBoundingClientRect();
  if(/hidden|clip|auto|scroll/.test(st.overflowX)){l=Math.max(l,a.left);rr=Math.min(rr,a.right)}
  if(/hidden|clip|auto|scroll/.test(st.overflowY)){t=Math.max(t,a.top);bb=Math.min(bb,a.bottom)}
 }
 const w=Math.max(0,rr-l),h=Math.max(0,bb-t),cx=(l+rr)/2,cy=(t+bb)/2;
 const metric=(points)=>points.map(([x0,y0])=>{const hit=document.elementFromPoint(x0,y0);return {x:x0,y:y0,hit:e.contains(hit),id:hit?.id||null}});
 const outer=metric([[cx,cy],[l+3,t+3],[rr-3,t+3],[l+3,bb-3],[rr-3,bb-3]]);
 const center44=w>=44&&h>=44?[cx-22,cy-22,cx+22,cy+22]:null;
 const centerHits=center44?metric([[cx,cy],[cx-21.5,cy-21.5],[cx+21.5,cy-21.5],[cx-21.5,cy+21.5],[cx+21.5,cy+21.5]]):[];
 return {rect:[r.x,r.y,r.width,r.height],visible:[l,t,rr,bb],w,h,cx,cy,center44,outer,centerHits,
  targets:!!center44&&centerHits.every(x=>x.hit)};
}
const mapRect=()=>((r)=>[r.x,r.y,r.width,r.height])(canvas.getBoundingClientRect());
async function execute(injectOverlap){
 // Re-fetch current offer through a new read ticket, time-fenced by 65b.
 const ticket=gate.beginRead(),reply=await fetch('/practice/lake/state');
 if(!reply.ok||!gate.accept(ticket,await reply.json()))throw Error('short-screen fixture lacks legitimate real invitation');
 const before={assist:measure(original),map:mapRect()};
 let shield;
 if(injectOverlap){
  shield=document.createElement('style');
  shield.textContent='#world63ShorePractice{position:fixed!important;left:'+before.assist.rect[0]+'px!important;top:'+before.assist.rect[1]+'px!important;min-height:44px;min-width:44px;z-index:2147483646!important}';
  document.head.append(shield);
 }
 syncShorePracticeOffer();
 const opt=$('world63ShorePractice'),shown=!!opt;
 const trial=opt?{assist:measure(original),practice:measure(opt),map:mapRect()}:null;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const overlap=(a,b)=>Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);
 const blocked=!!trial&&(!before.assist.targets||!trial.assist.targets||!trial.practice.targets||
  !same(trial.map,before.map)||!same(trial.assist.rect,before.assist.rect)||overlap(trial.assist.visible,trial.practice.visible));
 if(blocked){fit=false;syncShorePracticeOffer()}
 shield?.remove();
 return {before,trial,shown,blocked,after:{assist:measure(original),map:mapRect()},sameNode:$('world63LakeAssist')===original,
  practiceVisible:!!$('world63ShorePractice'),oldCount:document.querySelectorAll('#world63LakeAssist').length};
}
globalThis.shortShoreFixture={execute,hits};
`;
   await page.addScriptTag({content:script});
   const data=await page.evaluate(flag=>window.shortShoreFixture.execute(flag),injectOverlap);
   assert.equal(data.sameNode,true);assert.equal(data.oldCount,1);assert.equal(data.practiceVisible,false);
   assert.deepEqual(data.after.map,data.before.map,'optional entry must not move map');
   assert.deepEqual(data.after.assist.rect,data.before.assist.rect,'optional entry must not move original recovery');
   if(injectOverlap){assert.equal(data.shown,true,'360×560 must pass fda normal size gate');assert.equal(data.blocked,true,'injected conflict must hide practice')}
   else {assert.equal(data.shown,false,'small viewport should be rejected by fda before an optional node is made')}
   assert.ok(data.after.assist.targets,'HOLD if center 44×44 is clipped or sampled hit misses: '+JSON.stringify(data.after.assist));
   // A five-point check must reject real coverage of a required point even if the center still hits.
   const blockedPoint=await page.evaluate(({cx,cy})=>{
    const original=document.getElementById('world63LakeAssist');
    const patch=document.createElement('div');
    Object.assign(patch.style,{position:'fixed',zIndex:'2147483647',left:(cx+20.5)+'px',top:(cy-22.5)+'px',width:'2px',height:'2px',pointerEvents:'auto'});
    document.body.append(patch);
    try { return {corner:document.elementFromPoint(cx+21.5,cy-21.5)===patch,center:original.contains(document.elementFromPoint(cx,cy))}; }
    finally { patch.remove(); }
   },data.after.assist);
   assert.deepEqual(blockedPoint,{corner:true,center:true},'occlusion must be detectable away from center');
   await page.touchscreen.tap(data.after.assist.cx,data.after.assist.cy);
   const hits=await page.evaluate(()=>window.shortShoreFixture.hits);
   assert.deepEqual(hits,{assist:1,trusted:1,open:0});
   rows.push({viewport:[width,height],injectedOverlap:injectOverlap,assist:data.after.assist,backupHeld:data.blocked,blockedPoint,hits});
  }finally{await ctx?.close();await server.close()}
 }
 console.log(JSON.stringify({engine:browser.version(),assets:recipes,seamSha256:hash(seam),backend:base,loopbackOnly:true,realRecoveryMovement:false,officialAcceptance:false,qualificationExercised:false,overlapGuard:'fixture-only',source:'6688286-exact-public-assets',rows}));
}finally{await browser.close()}
