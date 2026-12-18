// Build a network-free short phone fixture from the actual modal and handlers.
// node tools/render-world63-old-silver-stop-short.mjs > /tmp/old-silver-stop-short.html
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const asset=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=asset('open-world.html'),css=asset('city2d.css'),map=asset('city2d.js');
const bus=asset('city2d-physical-bus.js');
const cut=(s,a,b)=>{
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);
 return s.slice(i,j)
};
const markup=html.match(/<body>([\s\S]*)<\/body>/)?.[1];
assert.ok(markup?.includes('id="placeNote"')&&markup.includes('id="shiftAlert"'));
const source=cut(map,'function silverApproachContext(control){','function getApricotRoute');
const close=cut(map,"modal.addEventListener('close',()=>{\n silverCurbWait.cancel();",'// The camera follows');
const wait=cut(bus,'export function silverRightApproachWait(','// Silver has two opposite-direction berths').replace(/^export /,'');
assert.match(map,/button\('步行到银杏 1 路新站位',\(\)=>requestSilverApproach\(entry\)\)/);
assert.doesNotMatch(css,/@import\s|url\(\s*['"]?(?:https?:|\/\/)/i);

function boot(){
 const $=id=>document.getElementById(id);
 const modal=$('placeNote'),view=document.querySelector('.world'),alert=$('shiftAlert');
 const world={},control=document.createElement('button');
 const world63OwnerPlay=true,inDetention=()=>false;
 const society={visualReturnScope:()=>'fixture-ordinary',live:()=>true,roadClockPaused:()=>false};
 const x=100,y=200,path=[],locNames={bus:'银杏路旧站牌'},here=()=> 'bus',near=here;
 const car=false,cab=false,cycleRide=false,passage=false,bridgeRide=false,silverRide=false,coastRide=false,
  busWait=false,autoTrip=false,indoor=()=>false;
 const paused=(allow,m)=>m!==modal;
 const silverCurbWait=silverRightApproachWait();
 const counts={chooser:0,return:0,backgroundAlert:0,walk:0};
 let surveyState='validating';
 const silverRightSurvey={state:()=>surveyState},getSilverRightRoute=()=>null;
 const silverRightPlatform=()=>({x:120,y:200,id:'silver-right:银杏路'});
 const startAutoWalk=()=>counts.walk++;
 const tell=msg=>{$('status').textContent=msg},refresh=()=>{};
 const rect=e=>{const {x,y,width,height}=e.getBoundingClientRect();return {x,y,width,height}};
 const audit=e=>{
  const b=rect(e),samples=[];
  for(const u of [.2,.5,.8])for(const v of [.2,.5,.8]){
   const px=b.x+b.width*u,py=b.y+b.height*v;
   samples.push(px>=0&&px<innerWidth&&py>=0&&py<innerHeight&&document.elementFromPoint(px,py)?.closest('button')===e);
  }
  return {...b,full:samples.every(Boolean),insideViewport:b.x>=0&&b.y>=0&&b.x+b.width<=innerWidth&&b.y+b.height<=innerHeight};
 };
 const exit=modal.querySelector('form button'),overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
 control.id='silverOldApproachFixture';
 control.textContent='步行到银杏 1 路新站位';
 control.onclick=()=>{counts.chooser++;requestSilverApproach(control)};
 $('title').textContent='银杏路旧站牌';
 $('body').textContent='这里是旧站牌。银杏 1 路东向改在北街南侧的右门站位上车。';
 $('visit').hidden=true;$('rides').replaceChildren(control);
 alert.hidden=false;alert.textContent='离岗 18 / 30 秒 · 交接';alert.onclick=()=>counts.backgroundAlert++;
 modal.addEventListener('close',()=>counts.return++);
 window.inspectOldSilver=()=>({
  viewport:[innerWidth,innerHeight],coarse:matchMedia('(pointer:coarse)').matches,modal:modal.matches(':modal'),
  active:!!silverCurbWait.current(),text:$('body').textContent,controlLabel:control.textContent,
  wait:audit(control),return:audit(exit),alert:rect(alert),canvas:rect($('game')),
  overlapsBackground:{wait:overlap(rect(control),rect(alert)),return:overlap(rect(exit),rect(alert))},
  scroll:[scrollX,scrollY,modal.scrollTop],coords:[x,y],counts:{...counts}
 });
 window.openOldSilver=()=>{surveyState='validating';if(!modal.open)modal.showModal()};
 window.finishOldSilverSurvey=()=>{surveyState='operating';updateSilverApproachWait()};
 modal.showModal();
}
const sourceMarker=' const silverCurbWait=silverRightApproachWait();';
const controller=boot.toString().replace(sourceMarker,wait+'\n'+source+'\n'+close+'\n'+sourceMarker);
assert.ok(controller.includes('function silverApproachContext')&&controller.includes('function silverRightApproachWait'));
console.log('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>隔离 · 银杏旧站候车核验</title><style>'+css+'</style><body data-world63-owner-play>'+markup+'<script>('+controller+')();</script></body></html>');
