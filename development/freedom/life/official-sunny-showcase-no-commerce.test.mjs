import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {sunnyMallId,sunnyMallFloor,sunnyShowcase,showcaseLight} from '../../../site/city2d-enterprise.js';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {national} from '../../../site/city2d-grid.js';

const source=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
function sourceBlock(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 assert.ok(a>=0&&b>a);
 return source.slice(a,b)
}
const mounted=sourceBlock('  if(world63OwnerPlay&&sunnyMallFloor(lot,n)){','  if(library&&n===3){');
const mount=new Function('ctx','with(ctx){'+mounted+'}');
const interact=new Function('ctx','with(ctx){'+sourceBlock('function openSunnyShowcase(){','function desk(){')+'openSunnyShowcase()}');

(national?test:test.skip)('original Sunny Mall exhibit announces no commerce before opening the lighting-only interaction',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 assert.ok(world.at(7842040,8347160).stops[sunnyMallId]?.slice(0,2).every(Number.isFinite));
 const lot=world.venues.get(sunnyMallId),other={...lot,plotId:'road-965876419'};
 assert.equal(lot?.name,'晴日商场');
 // Another same-named building must not reuse this registered exhibit.
 const fixtureContext=(place,n=1,world63OwnerPlay=true)=>({
  lot:place,n,world63OwnerPlay,sunnyMallFloor,sunnyShowcase,room:{},guideLines:{},locNames:{},furniture:[{}]
 });
 const ctx=fixtureContext(lot);
 mount(ctx);
 assert.equal(ctx.room['mall-showcase'][3],'参观展柜（不交易）');
 assert.equal(ctx.guideLines['mall-showcase'],'走到展柜旁，可点灯参观；这里不买卖展品。');
 for(const unavailable of [fixtureContext(other),fixtureContext(lot,2),fixtureContext(lot,1,false),fixtureContext({...lot,firm:6})]){
  mount(unavailable);assert.equal(unavailable.room['mall-showcase'],undefined);
 }
 assert.match(source,/action\.textContent=path\.length\?'步行中…':k\?pois\(\)\[k\]\[3\]/);
 assert.match(source,/if\(k==='mall-showcase'\)\{openSunnyShowcase\(\);return\}/);
 let control,lit=null,shown=0;const notes=[],dom={title:{},body:{},visit:{},rides:{replaceChildren(item){control=item}}};
 const dialog={sunnyContext:()=>({room:sunnyMallId+':1',scope:'fixture-only'}),near:()=>'mall-showcase',
  sunnyShowcase,sunnyLight:showcaseLight(),$:(key)=>dom[key],performance:{now:()=>1},
  button:(label,press)=>({label,press}),setSunnyShowcaseLit:value=>{lit=value},tell:t=>notes.push(t),
  clearInput(){},modal:{close(){},showModal(){shown++}},
  fetch:()=>assert.fail('exhibit unexpectedly sent a transaction')
 };
 interact(dialog);
 assert.equal(shown,1);assert.match(dom.body.textContent,/不买卖展品/);
 assert.equal(control.label,'点亮展柜灯');control.press();assert.equal(lit,true);
 interact(dialog);assert.equal(control.label,'关闭展柜灯');control.press();assert.equal(lit,false);
 assert.equal(notes.length,2);
});
