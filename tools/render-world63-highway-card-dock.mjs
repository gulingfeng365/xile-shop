// HOLD / offline layout fixture only. Derivation: see companion checkpoint document.
 // node tools/render-world63-highway-card-dock.mjs > /path/to/isolation.html
 // Use 320×568 coarse portrait, menu closed/open, no account or game. No external assets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const markup=read('open-world.html'), css=read('city2d.css'), road=read('city2d-highway.js');
assert.doesNotMatch(css,/@import\s|url\(\s*['"]?(?:https?:|\/\/)/i);
const body=markup.match(/<main>\s*([\s\S]*?)<dialog id="streetPhoneDialog"/)?.[1];
const bottom=markup.match(/(<div class="directions">[\s\S]*?)<\/main>/)?.[1];
const stop=road.match(/export (function stopPanel[\s\S]*?)(?=\n\/\/ A|\n\/\/ Only the short connection)/)?.[1].trim();
assert.ok(body&&bottom&&stop,'exact R129/R132 markup or stopPanel is missing');
const draft="@media (pointer:coarse) and (orientation:portrait) and (max-width:360px){\n body[data-world63-owner-play][data-post-map-dock] .frame:not([data-map-presentation]) > main:has(> #routeCard > #roadStop:not([hidden]) > button[data-stop=\"lane\"]):not(:has(> #routeCard > #transport.aboard[open])){\n   grid-template-areas:\"map\" \"task\" \"places\" \"play\" \"keys\";\n   grid-template-rows:minmax(296px,1fr) auto auto auto auto\n }\n body[data-world63-owner-play][data-post-map-dock] .frame:not([data-map-presentation]) > main > #routeCard:not(:has(> #transport.aboard[open])) > #roadStop:not([hidden]):has(> button[data-stop=\"lane\"]){\n   display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px\n }\n body[data-post-map-dock] .frame:not([data-map-presentation]) #routeCard:not(:has(> #transport.aboard[open])) > #roadStop:not([hidden]):has(> button[data-stop=\"lane\"]) > :is(strong,p){grid-column:1/-1;margin:0}\n body[data-post-map-dock] .frame:not([data-map-presentation]) #routeCard:not(:has(> #transport.aboard[open])) > #roadStop:not([hidden]):has(> button[data-stop=\"lane\"]) > button{min-width:44px;min-height:44px;margin:0;padding:6px;white-space:normal}\n }";
function run(){
 const route=document.querySelector('#routeCard'), map=document.querySelector('.world'), game=document.querySelector('#game');
 document.querySelector('#zoom').insertAdjacentHTML('beforebegin','<button id="viewToolsToggle">视角</button>');
 map.insertAdjacentHTML('beforeend','<button id="mapPresentationEnter">全屏游戏</button>');
 const rect=n=>{const {x,y,width,height}=n.getBoundingClientRect();return {x,y,width,height}};
 let click=null;const set=stopPanel(route,id=>{click=id});
 const intersect=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
 const sample=(floating,opened,expanded)=>{
  document.body.toggleAttribute('data-post-map-dock',floating);window.scrollTo(0,0);
  map.toggleAttribute('data-view-tools-open',expanded);
  set(opened?'lane':null,52);
  // All reads are browser layout. The separate screenshot/user click test remains manual.
  const box=rect(route),w=rect(map),controls=['#viewToolsToggle','#zoom','#orbit','#mapPresentationEnter','#stick','#thumb','#tools'];
  const visible=n=>!!(n&&n.getClientRects().length);
  const isHit=(b,r)=>document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
  const btns=[...route.querySelectorAll('button[data-stop]')];
  const inView=r=>r.x>=0&&r.x+r.width<=innerWidth&&r.y>=0&&r.y+r.height<=innerHeight;
  const actions=btns.map(b=>{const r=rect(b);return {id:b.dataset.stop,label:b.textContent,box:r,w:r.width,h:r.height,insidePanel:r.x>=box.x&&r.x+r.width<=box.x+box.width&&r.y>=box.y&&r.y+r.height<=box.y+box.height,inViewport:inView(r),tapCenter:isHit(b,r),textNotClipped:b.scrollHeight<=b.clientHeight&&b.scrollWidth<=b.clientWidth}});
  const clipping=route.scrollHeight>route.clientHeight;
  const warning=route.querySelector('#roadStop:not([hidden]) > p');
  const warningVisible=warning?inView(rect(warning))&&warning.scrollHeight<=warning.clientHeight&&warning.scrollWidth<=warning.clientWidth:null;
  return {w,canvas:rect(game),card:box,clipping,actions,warningVisible,coveredControls:controls.map(s=>document.querySelector(s)).filter(n=>visible(n)&&intersect(box,rect(n))).map(n=>n.id)};
 };
 const tests=[false,true].map(expanded=>{
  const originalOff=sample(false,false,expanded), originalOn=sample(false,true,expanded);
  const candidateOff=sample(true,false,expanded), candidateOn=sample(true,true,expanded);
  window.scrollTo(0,0);
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  return {expanded,originalOff,originalOn,candidateOff,candidateOn,
   fixedMap:eq(candidateOff.canvas,candidateOn.canvas),
   allFourVisible:candidateOn.actions.map(a=>a.id).join(',')==='exit,shoulder,lane,stay'&&candidateOn.actions.every(a=>a.insidePanel&&a.inViewport&&a.tapCenter&&a.h>=44&&a.w>=44&&a.textNotClipped)&&candidateOn.warningVisible,
   controlsClear:!candidateOn.coveredControls.length,
   cardBelowCanvas:candidateOn.card.y>=candidateOn.canvas.y+candidateOn.canvas.height,
   noInternalScrollNeeded:!candidateOn.clipping};
 });
 const valid=matchMedia('(pointer:coarse) and (orientation:portrait)').matches&&innerWidth===320&&innerHeight===568;
 const result={method:'offline actual CSS and stopPanel; no real game/Android acceptance',valid320Touch:valid,viewport:[innerWidth,innerHeight],tests};
 document.querySelector('pre').textContent=JSON.stringify(result,null,2);
 console.log(result);
}
console.log('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Highway below-map dock preflight only</title><style>'+css+'\n'+draft+'\npre{white-space:pre-wrap}</style><body data-world63-owner-play><div class="frame"><header>隔离布局预检</header><main>'+body+bottom+'</main></div><pre></pre><script>'+stop+'\n('+run.toString()+')();</script></body></html>');
