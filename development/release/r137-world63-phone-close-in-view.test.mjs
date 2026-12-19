import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';

const proof=JSON.parse(readFileSync(new URL('./r137-world63-phone-close-in-view.preflight.json',import.meta.url),'utf8'));
const patch=proof.immutablePackage.hunks[0];
const htmlChange=proof.immutablePackage.hunks[1];
const stamp='-r137-phone-close-in-view-v1';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const once=(s,needle)=>s.split(needle).length===2;
function gamePhoneMarkup(html){return html.split('\n').find(l=>l.includes('id="streetPhoneDialog"')&&l.includes('<form method="dialog">'))}

test('scope: short, open official phone only; preserve legacy, large and closed dialogs',()=>{
 assert.ok(patch.next.startsWith(patch.old+'\n\n@media (max-height:480px)'));
 assert.doesNotMatch(patch.next,/display:none|aria-hidden|pointer-events|position:fixed/);
 const declarations=[...patch.next.slice(patch.old.length).matchAll(/(body\[data-world63-owner-play\][^{]+)\{([^}]+)\}/g)];
 assert.equal(declarations.length,4);
 for(const [,selector] of declarations) assert.match(selector,/#streetPhoneDialog\[open\]/);
 assert.ok(declarations.slice(0,3).every(([,s])=>s.includes(':has(> #world63PolicePanel)')));
 assert.match(declarations[3][1],/>#world63PolicePanel\s*$/);
});
test('header remains in flow, content scrolls separately, and minimum close button is not shrunk',()=>{
 assert.match(patch.next,/display:flex;flex-direction:column;overflow:hidden/);
 assert.match(patch.next,/position:sticky;inset-block-start:0;flex:none/);
 assert.match(patch.next,/min-block-size:0;overflow-y:auto/);
 assert.match(patch.next,/margin-block-start:0/);
 assert.doesNotMatch(patch.next,/min-height:[0-9]|max-height:[0-9]+px[^)]/);
});
test('short baseline lower bound has completely off-screen close; candidate leaves >44px of content at 130px',()=>{
 const button=50,originalMargin=12,formPadding=8,borders=2;
 const panelPadding=30,trackCount=2,track=44+12,reasonRowGap=6,visibleGridGaps=5*8;
 const buttonBottom=4+originalMargin+button; // within the root scrolling area
 const contentMin=button+originalMargin+formPadding+panelPadding+44+trackCount*track+reasonRowGap+56+visibleGridGaps;
 assert.equal(contentMin,358);
 assert.ok(contentMin-320*.88>buttonBottom);
 assert.ok(130*.88-borders-button-formPadding>=44);
});
test('anchored official cache update does not retag E6, touch JS or alter assets outside the two entries',()=>{
 assert.equal(proof.immutablePackage.hunks.length,2);
 assert.equal(htmlChange.next,htmlChange.old.replace('">',stamp+'">'));
 assert.equal(proof.verifiedPackage.nAssets,135);assert.equal(proof.verifiedPackage.unchanged,133);
 assert.equal(proof.verifiedPackage.original,proof.verifiedPackage.rollback);
 for(const h of proof.verifiedPackage.report) assert.ok(h.oneAnchor&&h.byteExactTextRollback);
});

const exercise=async () => {
 const out=document.querySelector('pre'),delay=()=>new Promise(r=>setTimeout(r,50)),round=n=>Math.round(n*10)/10;
 const specs=[['small old',320,320,false,true],['small new',320,320,true,true],['extra shallow new',480,130,true,true],['tall old',390,844,false,true],['tall new',390,844,true,true],['wide old',980,800,false,true],['wide new',980,800,true,true],['small compatibility',320,320,true,false]];
 const inside = (scope) => {
  const dialog=document.getElementById('streetPhoneDialog'),opener=document.getElementById('world63PhoneLink'),frame=document.getElementById('streetPhoneFrame');
  const counts={read:0,submit:0,presence:0,external:0};
  document.addEventListener('click',e=>{if(e.target.closest?.('a')?.id!=='world63PhoneLink'&&e.target.closest?.('a')){counts.external++;e.preventDefault();}});
  if(scope) installWorld63Phone({
   link:opener,dialog,frame,button,scope:()=> 'synthetic-offline-game-role',
   fetchDesk:async()=>{counts.read++;return {paused:false,atScene:false,revision:1,call:null};},
   submit:()=>{counts.submit++;throw Error('No permission for any submit');},
   refreshPosition:()=>{counts.presence++;throw Error('No permission for any presence update');}
  });
  opener.focus();if(scope)opener.click();else dialog.showModal();
  window.offlineCounts=counts;window.focusOnOpen=document.activeElement===dialog.querySelector('form button');
 };
 const inspect=(f,vision,applyPatch,scope) => {
  const w=f.contentWindow,doc=f.contentDocument,dialog=doc.querySelector('#streetPhoneDialog'),header=dialog.querySelector('form'),close=header.querySelector('button'),panel=doc.querySelector('#world63PolicePanel');
  const a=dialog.getBoundingClientRect(),b=header.getBoundingClientRect(),c=close.getBoundingClientRect(),r=panel?.getBoundingClientRect(),p=panel?.querySelector('button:last-child:last-of-type');
  const css=w.getComputedStyle(dialog),head=w.getComputedStyle(header).position;
  return{vision,applyPatch,scope,sw:w.innerWidth,sh:w.innerHeight,dialog:[round(a.top),round(a.bottom)],close:[round(c.top),round(c.bottom)],
   header:[round(b.top),round(b.bottom)],panel:r?[round(r.top),round(r.bottom)]:null,
   hit:doc.elementFromPoint(c.x+c.width/2,c.y+c.height/2)===close&&c.top>=a.top,
   mode:[css.display,css.overflowY,head],panelScroll:panel?panel.scrollTop:null,panelClient:panel?.clientHeight??null,
   dialogScroll:dialog.scrollTop,dialogScrollHeight:dialog.scrollHeight,dialogClient:dialog.clientHeight,
   countClose:dialog.querySelectorAll('form button[aria-label="关闭手机"]').length,frame:!!doc.querySelector('#streetPhoneFrame'),
   originalActions:[...(panel?.querySelector('#world63PoliceReasons')?.children??[])].map(e=>[e.textContent,e.disabled]),
   focused:w.focusOnOpen
  };
 };
 let snapshots=[];
 for(const [vision,width,height,apply,scope] of specs) {
  const f=document.createElement('iframe');f.style.width=width+'px';f.style.height=height+'px';f.style.border='0';
  const src='<meta charset="utf-8"><style>'+BASE_CSS+(apply?'\n'+PATCH_CSS:'')+'</style><body data-world63-owner-play><div class="frame"><main><a id="world63PhoneLink" href="#fixture-phone" target="_blank">手机</a>'+NATIVE+'</main></div><scr'+'ipt>'+INSTALL+'\n('+inside.toString()+')('+JSON.stringify(scope)+');</scr'+'ipt>';
  const loaded=new Promise(resolve=>{f.onload=resolve;});f.srcdoc=src;document.body.append(f);await loaded;await delay();
  const doc=f.contentDocument,dialog=doc.querySelector('#streetPhoneDialog'),head=dialog.querySelector('form'),close=head.querySelector('button'),panel=doc.getElementById('world63PolicePanel');
  const before=inspect(f,vision,apply,scope);
  const scrollTarget=apply&&scope&&height<=480?panel:dialog;
  scrollTarget.scrollTop=scrollTarget.scrollHeight;await delay();
  const atBottom=inspect(f,vision,apply,scope);
  const refresh=panel?.lastElementChild;
  if(refresh)refresh.focus({preventScroll:false});await delay();
  const af=inspect(f,vision,apply,scope), rr=refresh?.getBoundingClientRect();const clickCandidate=rr&&doc.elementFromPoint(rr.x+rr.width/2,rr.y+rr.height/2)===refresh;
  if(rr) af.lastAction=[round(rr.top),round(rr.bottom),clickCandidate];
  close.click();await delay();
  af.closed=!dialog.open;
  af.focusReturn=doc.activeElement?.id==='world63PhoneLink';
  af.counts=f.contentWindow.offlineCounts;
  snapshots.push({before,atBottom,focusedLast:af});f.remove();
 }
 out.textContent=JSON.stringify(snapshots);
};

test('Chromium: scroll and native close/focus at 320x320 and 480x130, high portrait/desktop and legacy negative controls',t=>{
 const file=process.env.XILE_R137_WORKER, executable=process.env.XILE_TEST_CHROMIUM;
 if(!file||!executable){t.skip('requires exact archived R137 Worker and an installed offline Chromium executable');return;}
 const bytes=readFileSync(file);
 assert.equal(hash(bytes),proof.immutablePackage.sha256,'Wrong scheduled preliminary/live basis');
 const zipped=new Map([...String(bytes).matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 function readAsset(n){assert.ok(zipped.has(n),n);return gunzipSync(Buffer.from(zipped.get(n),'base64')).toString('utf8')}
 const orig=readAsset('/city2d.css'),html=readAsset('/open-world.html'),map=readAsset('/city2d.js'),pocket=readAsset('/city2d-pocket.js');
 assert.equal(hash(orig),patch.sha256);assert.equal(hash(html),htmlChange.sha256);
 assert.equal(hash(map),proof.immutablePackage.unchangedMap);assert.equal(hash(pocket),proof.immutablePackage.unchangedPocket);
 assert.ok(once(orig,patch.old));assert.ok(once(html,htmlChange.old));
 const native=gamePhoneMarkup(html);
 assert.match(native,/<form method="dialog"><button aria-label="关闭手机">×<\/button><\/form>/);
 const installer=pocket.slice(pocket.indexOf('// Unlike the legacy /life iframe'),pocket.indexOf('// Only disclosure and UI focus.')).replaceAll('export ','')+'\n'+map.slice(map.indexOf('function button(label,action){'),map.indexOf('function transportTime(){'));
 assert.match(installer,/installWorld63Phone/);assert.match(installer,/b\.type='button'/);
 const patchCss=patch.next.replace(patch.old+'\n\n','');
 const parts=[orig,patchCss,native,installer];
 const defs=['BASE_CSS','PATCH_CSS','NATIVE','INSTALL'].map((k,i)=>'const '+k+'='+JSON.stringify(parts[i]).replaceAll('</script','<\\/script')+';').join('\n');
 const inner='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\';frame-src \'self\';"><pre id="result">PENDING</pre>';
 const payload=inner+'<script>\n'+defs+'\n('+exercise.toString()+')().catch(e=>{document.querySelector("pre").textContent="FAILED:"+e.message;});</script>';
 const dir=mkdtempSync(join(tmpdir(),'xile-r137-phone-layout-'));
 try{
  const f=join(dir,'offline.html');writeFileSync(f,payload);
  const stdout=execFileSync(executable,['--headless','--disable-gpu','--disable-background-networking','--disable-sync','--disable-component-update','--no-default-browser-check','--no-first-run','--disable-extensions','--user-data-dir='+join(dir,'profile'),'--virtual-time-budget=10000','--dump-dom',pathToFileURL(f).href],{encoding:'utf8',timeout:25000,maxBuffer:4*1024*1024,env:{...process.env,HOME:dir,XDG_CACHE_HOME:join(dir,'cache'),XDG_CONFIG_HOME:join(dir,'config')}});
  const result=stdout.match(/<pre id="result">([\s\S]*?)<\/pre>/)?.[1];
  assert.ok(result?.startsWith('['),result||'fixture yielded no result');const rows=JSON.parse(result);
  assert.equal(rows.length,8);
  const [a,b,extra,highA,highB,wideA,wideB,legacy]=rows;
  assert.equal(a.atBottom.sw,320);assert.equal(a.atBottom.sh,320);
  assert.ok(a.atBottom.dialogScroll>0&&!a.atBottom.hit,'baseline scrolling should hide close');
  for(const item of [b,extra]){
   const z=item.atBottom,v=item.focusedLast;
   assert.deepEqual(z.mode,['flex','hidden','sticky']);assert.ok(z.panelScroll>0,z.vision+': content must scroll');
   assert.equal(z.dialogScroll,0);assert.ok(z.hit,z.vision+': physical close target not reachably hit');
   assert.deepEqual(z.close,item.before.close);assert.ok(z.panel[0]>=z.header[1]-0.2,'no overlay between header and list');
   assert.ok(v.lastAction?.[2]&&v.lastAction[0]>=v.header[1]-0.2,'last focusable action can be hit below header');
  }
  for(const [original,changed] of [[highA,highB],[wideA,wideB]]){
   for(const k of ['mode','close','dialog','header','panel','originalActions'])assert.deepEqual(original.before[k],changed.before[k],k);
  }
  assert.ok(legacy.atBottom.frame);assert.notEqual(legacy.atBottom.mode[0],'flex');
  for(const r of rows){
   assert.equal(r.before.countClose,1);assert.ok(r.before.focused);assert.ok(r.focusedLast.closed&&r.focusedLast.focusReturn);
   assert.deepEqual(r.focusedLast.counts,{read:r.before.scope?1:0,submit:0,presence:0,external:0});
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
});
