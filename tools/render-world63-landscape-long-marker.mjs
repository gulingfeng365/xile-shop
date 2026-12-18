// Isolated 520×200 coarse-landscape fixture. No account, requests or live actions.
// node tools/render-world63-landscape-long-marker.mjs > /path/to/isolated-marker-520.html
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const asset=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const fullCSS=asset('city2d.css'),html=asset('open-world.html');
const markerAnchor='/* Short phone fullscreen: use the plaque';
const start=fullCSS.indexOf(markerAnchor);
assert.ok(start>=0&&fullCSS.indexOf(markerAnchor,start+1)<0,'missing unique marker CSS');
const css=fullCSS.slice(0,start);
const markerCSS=fullCSS.slice(start).replaceAll('body[data-world63-owner-play]',
 'body[data-world63-owner-play][data-probe-marker]');
assert.match(css,/grid-template-areas:"map exit" "map task" "map play" "map transit"/);
assert.match(css,/#orbit:not\(\[hidden\]\)\{top:104px\}/);
assert.doesNotMatch(css,/@import\s|url\(\s*['"]?(?:https?:|\/\/)/i);
const map=html.match(/<main>\s*([\s\S]*?)<dialog id="streetPhoneDialog"/)?.[1];
const bottom=html.match(/(<div class="directions">[\s\S]*?)<\/main>/)?.[1];
assert.ok(map&&bottom&&map.includes('id="quick"')&&map.includes('id="turnRight"')&&map.includes('id="bearing"'));
const scope='body[data-world63-owner-play][data-probe-draft] .frame[data-map-presentation] .world[data-view-tools-open]:not(.eye-level,.flying,.riding,.onHighway)';
const draft=[
 '@media (pointer:coarse) and (orientation:landscape) and (width:520px) and (height:200px){',
 scope+'::after{content:none}',
 scope+' :is(#zoom,#orbit){right:106px;background:#f8f3e6f5;border-radius:8px}',
 scope+' #zoom{top:55px}',
 scope+' #orbit:not([hidden]){top:100px}',
 '}'
].join('\n');
function fixture(){
 const $=id=>document.getElementById(id),rect=e=>{const {x,y,width,height}=e.getBoundingClientRect();return {x,y,width,height}};
 const w=document.querySelector('.world'),frame=document.querySelector('.frame');
 const range=document.createRange();
 const textBounds=e=>{range.selectNodeContents(e);return [...range.getClientRects()].map(r=>({x:r.x,y:r.y,width:r.width,height:r.height}))};
 const inside=(a,b)=>a.x>=b.x-.1&&a.y>=b.y-.1&&a.x+a.width<=b.x+b.width+.1&&a.y+a.height<=b.y+b.height+.1;
 const view=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';$('zoom').before(view);
 const exit=document.createElement('button');exit.id='mapPresentationExit';exit.textContent='退出全屏';frame.append(exit);
 const defaultZoom=$('zoomReset').textContent,counts={right:0,quick:0,zoom:0,cancel:0};
 view.onclick=()=>w.toggleAttribute('data-view-tools-open');
 $('turnRight').onclick=()=>counts.right++;
 $('quick').onclick=()=>counts.quick++;
 $('bearing').onclick=()=>counts.cancel++;
 // Test-only label change; this fixture does not run game zoom.
 $('zoomOut').onclick=()=>{counts.zoom++;$('zoomReset').textContent='90%'};
 const active=n=>!!n.getClientRects().length&&getComputedStyle(n).visibility==='visible';
 const hit=n=>{const r=rect(n);return active(n)&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===n};
 const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
 const ids=['turnLeft','turnRight','facadeFade','north','zoomOut','zoomReset','zoomIn','quick'];
 const render=(draft,open,marker,zoomed,markerFix=false)=>{
  document.body.toggleAttribute('data-probe-marker',markerFix);
  document.body.toggleAttribute('data-probe-draft',draft);
  w.toggleAttribute('data-view-tools-open',open);
  const bearing=$('bearing');bearing.hidden=marker==='none';
  const copy=$('bearingCopy');
  bearing.toggleAttribute('data-walking',marker==='walking');
  $('bearingCopy').textContent=marker==='ordinary'?'→ 喜乐城市政厅（附近） · 直线 128 米':'→ 总统府 · 直线 128 米';
  $('zoomReset').textContent=zoomed?'90%':defaultZoom;
  const controls=Object.fromEntries(ids.map(id=>[id,{...rect($(id)),hit:hit($(id))}]));
  const fixed=['bearing','stick','thumb','tools','mapPresentationExit'].filter(id=>active($(id)));
  const collisions=['zoom','orbit'].filter(id=>active($(id))).flatMap(id=>fixed.filter(k=>overlap(rect($(id)),rect($(k)))).map(k=>[id,k]));
  const text=marker==='none'?[]:textBounds(copy),mark=rect(bearing),visibleMarker=text.length>0&&text.every(r=>inside(r,rect(copy))&&inside(r,mark));
  const textCover=['zoom','orbit','viewToolsToggle','eyeToggle','quick','stick'].filter(id=>active($(id)))
   .filter(id=>text.some(r=>overlap(r,rect($(id)))));
  return {draft,markerFix,open,marker,zoomed,canvas:rect($('game')),side:rect($('routeCard')),controls,
   mark,visibleMarker,text,textCover,markerHit:hit(bearing),pinVisible:active($('pin')),exitHit:hit(exit),scroll:[scrollX,scrollY],
   order:[...w.querySelectorAll('button')].map(e=>e.id),collisions};
 };
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const original=render(false,true,'none',false),closed=render(true,false,'none',false),
   expanded=render(true,true,'none',false),walkZoom=render(true,true,'walking',true),otherZoom=render(true,true,'ordinary',true),
   fixedZoom=render(true,true,'ordinary',true,true),fixedNormalTools=render(false,true,'ordinary',true,true),
   unchangedWalk=render(true,true,'walking',true,true),unchangedClosed=render(true,false,'ordinary',true,true),
   baseClosed=render(true,false,'ordinary',true);
 const unchanged=(a,b)=>['canvas','side','order','controls','mark','pinVisible'].every(k=>eq(a[k],b[k]));
 const audit=[expanded,walkZoom,otherZoom].map(o=>({
  marker:o.marker,quickAndTurnHit:['quick','turnRight'].every(id=>o.controls[id].width>=44&&o.controls[id].height>=44&&o.controls[id].hit),
  allEightHit:Object.values(o.controls).every(r=>r.width>=44&&r.height>=44&&r.hit),
  canvasUnchanged:eq(closed.canvas,o.canvas)&&eq(original.canvas,o.canvas),
  sideUnchanged:eq(closed.side,o.side)&&eq(original.side,o.side),
  domOrderUnchanged:eq(closed.order,o.order)&&eq(original.order,o.order),collisions:o.collisions
 }));
 const target=innerWidth===520&&innerHeight===200&&matchMedia('(pointer:coarse) and (orientation:landscape)').matches;
 const fixedOK=o=>o.visibleMarker&&o.textCover.length===0&&o.markerHit&&o.exitHit&&o.collisions.every(([,id])=>id!=='bearing')&&
  !o.pinVisible&&eq(o.canvas,otherZoom.canvas)&&eq(o.side,otherZoom.side)&&eq(o.order,otherZoom.order)&&
  ['quick','turnRight'].every(id=>o.controls[id].width>=44&&o.controls[id].height>=44);
 const pass={oldIntersects:otherZoom.collisions.some(([,id])=>id==='bearing'),draft:fixedOK(fixedZoom),
  standard:fixedOK(fixedNormalTools),close:unchanged(unchangedClosed,baseClosed),walking:unchanged(unchangedWalk,walkZoom),
  oldButtonRectangles:Object.keys(fixedZoom.controls).every(k=>{
   const a=fixedZoom.controls[k],b=otherZoom.controls[k];
   return ['x','y','width','height'].every(field=>a[field]===b[field]);
  })};
 const report={target,viewport:[innerWidth,innerHeight],original,closed,expanded,walkZoom,otherZoom,fixedZoom,fixedNormalTools,audit,pass};
 document.querySelector('pre').textContent=JSON.stringify(report,null,2);
 window.inspect520=()=>({report,clickCounts:{...counts}});
 window.select520=(opt={})=>render(opt.draft!==false,opt.open!==false,opt.marker??'none',!!opt.zoomed,opt.markerFix!==false);
 render(true,true,'walking',false);
}
console.log('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Isolated 520 map HUD fixture only</title><style>'+css+'\n'+draft+'\n'+markerCSS+'\npre{display:none}</style><body data-world63-owner-play><div class="frame" data-map-presentation="immersive"><header>隔离前置</header><main>'+map+bottom+'</main></div><pre></pre><script>('+fixture.toString()+')();</script></body></html>');
