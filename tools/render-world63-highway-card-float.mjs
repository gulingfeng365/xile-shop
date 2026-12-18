// Offline layout comparison only. Never loads a game, session or external assets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const markup=read('open-world.html'), css=read('city2d.css'), road=read('city2d-highway.js');
assert.doesNotMatch(css,/@import\s|url\(\s*['"]?(?:https?:|\/\/)/i);
const body=markup.match(/<main>\s*([\s\S]*?)<dialog id="streetPhoneDialog"/)?.[1];
const bottom=markup.match(/(<div class="directions">[\s\S]*?)<\/main>/)?.[1];
const stop=road.match(/export (function stopPanel[\s\S]*?)(?=\n\/\/ A|\n\/\/ Only the short connection)/)?.[1].trim();
assert.ok(body&&bottom&&stop,'exact R129/R132 markup or stopPanel is missing');
const draft=[
 '@media (pointer:coarse) and (orientation:portrait) and (max-width:680px){',
 'body[data-world63-owner-play][data-float] .frame:not([data-map-presentation]) > main:has(> #routeCard > #roadStop:not([hidden])):not(:has(> #routeCard > #transport.aboard[open])){position:relative;grid-template-areas:"map" "places" "play" "keys";grid-template-rows:minmax(296px,1fr) auto auto auto}',
 'body[data-world63-owner-play][data-float] .frame:not([data-map-presentation]) > main > #routeCard:has(> #roadStop:not([hidden])):not(:has(> #transport.aboard[open])){position:absolute;grid-area:map;inset:max(200px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(64px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));z-index:8;align-self:stretch;overflow:auto;overscroll-behavior:contain;min-height:0}',
 '#roadStop:not([hidden]) button{min-height:44px}',
 '}'
].join('\n');
function run(){
 const route=document.querySelector('#routeCard'), map=document.querySelector('.world'), game=document.querySelector('#game');
 document.querySelector('#zoom').insertAdjacentHTML('beforebegin','<button id="viewToolsToggle">视角</button>');
 map.insertAdjacentHTML('beforeend','<button id="mapPresentationEnter">全屏游戏</button>');
 const rect=n=>{const {x,y,width,height}=n.getBoundingClientRect();return {x,y,width,height}};
 let click=null;const set=stopPanel(route,id=>{click=id});
 const intersect=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
 const sample=(floating,opened,expanded)=>{
  document.body.toggleAttribute('data-float',floating);
  map.toggleAttribute('data-view-tools-open',expanded);
  set(opened?'lane':null,52);
  // All reads are browser layout. The separate screenshot/user click test remains manual.
  const box=rect(route),w=rect(map),controls=['#viewToolsToggle','#zoom','#orbit','#mapPresentationEnter','#thumb','#tools'];
  const visible=n=>!!(n&&n.getClientRects().length);
  const isHit=(b,r)=>document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
  const btns=[...route.querySelectorAll('button[data-stop]')];
  const inView=r=>r.x>=0&&r.x+r.width<=innerWidth&&r.y>=0&&r.y+r.height<=innerHeight;
  const actions=btns.map(b=>{const r=rect(b);return {id:b.dataset.stop,label:b.textContent,h:r.height,insidePanel:r.y>=box.y&&r.y+r.height<=box.y+box.height,inViewport:inView(r),tapCenter:isHit(b,r)}});
  const clipping=route.scrollHeight>route.clientHeight;
  return {w,canvas:rect(game),card:box,clipping,actions,coveredControls:controls.map(s=>document.querySelector(s)).filter(n=>visible(n)&&intersect(box,rect(n))).map(n=>n.id)};
 };
 const tests=[false,true].map(expanded=>{
  const originalOff=sample(false,false,expanded), originalOn=sample(false,true,expanded);
  const candidateOff=sample(true,false,expanded), candidateOn=sample(true,true,expanded);
  let scrollReach=[];
  for(const b of route.querySelectorAll('button[data-stop]')){
   b.scrollIntoView({block:'nearest'});
   const r=rect(b);scrollReach.push({id:b.dataset.stop,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b});
  }
  window.scrollTo(0,0);
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  return {expanded,originalOff,originalOn,candidateOff,candidateOn,scrollReach,
   fixedMap:eq(candidateOff.canvas,candidateOn.canvas),
   allFourVisible:candidateOn.actions.length===4&&candidateOn.actions.every(a=>a.insidePanel&&a.inViewport&&a.tapCenter&&a.h>=44),
   controlsClear:!candidateOn.coveredControls.length};
 });
 const valid=matchMedia('(pointer:coarse) and (orientation:portrait)').matches&&innerWidth===320;
 const result={method:'offline actual CSS and stopPanel; no real game/Android acceptance',valid320Touch:valid,viewport:[innerWidth,innerHeight],tests};
 document.querySelector('pre').textContent=JSON.stringify(result,null,2);
 console.log(result);
}
console.log('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Highway card layout preflight only</title><style>'+css+'\n'+draft+'\npre{white-space:pre-wrap}</style><body data-world63-owner-play><div class="frame"><header>隔离布局预检</header><main>'+body+bottom+'</main></div><pre></pre><script>'+stop+'\n('+run.toString()+')();</script></body></html>');
