import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html'), css=read('city2d.css');
const baseline=process.argv.includes('--baseline');
const live=read('city2d-pocket.js').match(/^export function installCompactMapTools\([\s\S]*?^}/m)?.[0];
const compact=baseline?"export function installCompactMapTools(view,tools,toggle,inventory){\n if(!view||!tools||!toggle)return;\n const doc=view.ownerDocument,expanded=()=>view.hasAttribute('data-map-tools-open');\n let hiddenOpener=null;\n const set=open=>{\n  view.toggleAttribute('data-map-tools-open',open);\n  toggle.setAttribute('aria-expanded',String(open));\n };\n toggle.addEventListener('click',()=>set(!expanded()));\n tools.addEventListener('click',e=>{\n  const tapped=e.target.closest?.('button');\n  if(!expanded()||!tapped||tapped===toggle)return;\n  // The target click opens inventory before this bubble listener collapses\n  // the tray. The native dialog cannot return focus to a hidden pocket button.\n  if(tapped.id==='pocket'&&inventory?.open)hiddenOpener=tapped;\n  set(false)\n });\n inventory?.addEventListener('close',()=>{\n  const opener=hiddenOpener;\n  hiddenOpener=null;\n  if(!opener||expanded()||doc.hidden||doc.querySelector('dialog:modal')||!toggle.getClientRects().length)return;\n  const at=doc.activeElement;\n  if(!at||at===doc.body||at===opener||inventory.contains(at))toggle.focus({preventScroll:true})\n });\n doc.addEventListener('pointerdown',e=>{\n  if(expanded()&&!tools.contains(e.target))set(false)\n },true);\n tools.addEventListener('keydown',e=>{\n  if(e.key!=='Escape'||!expanded())return;\n  e.preventDefault();e.stopPropagation();set(false);\n  toggle.focus({preventScroll:true})\n });\n}":live?.replace(/^export /,'');
const worldMarkup=html.match(/<section class="world"[^>]*>[\s\S]*?<\/section>\s*<dialog id="streetPhoneDialog"/)?.[0]?.replace(/\s*<dialog id="streetPhoneDialog"$/,'');
if(!worldMarkup||!compact)throw Error('Map widget source anchors not found');
const styles=baseline?css.replace("body[data-world63-owner-play] .world:not([data-map-tools-open]) #tools :is(#pocket,#everyday){","body[data-world63-owner-play] .world:not([data-map-tools-open]) #tools #pocket{"):css;
console.log('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>离线 §29 竖屏地图动作</title><style>'+styles+'</style>'+
 '<body data-world63-owner-play><div class="frame" data-map-presentation="immersive"><main>'+worldMarkup+
 '</main><button id="mapPresentationExit">退出全屏</button></div>'+
 '<dialog id="placeNote"><form method="dialog"><button id="closeActions">关闭场景动作</button></form></dialog>'+
 '<dialog id="inventory"><form method="dialog"><button id="closeFixtureInventory">关闭背包</button></form></dialog><script>'+compact+'\n'+
 `const by=id=>document.getElementById(id);const world=document.querySelector('.world'),frame=document.querySelector('.frame'),clicks={};
 by('pocket').hidden=false;
 for(const id of ['run','jump','quick','trip','vehicle','everyday','mapPresentationExit','pocket']){
  by(id).addEventListener('click',()=>{clicks[id]=(clicks[id]||0)+1;
   if(id==='everyday')by('placeNote').showModal();if(id==='pocket')by('inventory').showModal();
   if(id==='mapPresentationExit')frame.removeAttribute('data-map-presentation');
  });
 }
 const media=matchMedia('(pointer:coarse) and (orientation:portrait) and (max-width:680px)');
 installCompactMapTools(world,by('tools'),by('mapToolsToggle'),by('inventory'),{action:by('everyday'),dialog:by('placeNote'),media});
 window.measureMapActions=()=>{
  const box=e=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
    return {x:r.x,y:r.y,w:r.width,h:r.height,hit:hit?.closest('button')?.id??null};};
  const ids=['game','run','jump','quick','trip','vehicle','everyday','mapToolsToggle','mapPresentationExit','zoom','orbit','stick'];
  return {portraitPhone:media.matches,presentation:frame.hasAttribute('data-map-presentation'),
   drawer:by('mapToolsToggle').getAttribute('aria-expanded'),actionHost:by('everyday').parentElement.id,
   focus:document.activeElement.id,clicks:{...clicks},boxes:Object.fromEntries(ids.map(id=>[id,box(by(id))]))};
 };
 </script></body></html>`);
