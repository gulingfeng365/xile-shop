// Exact static source/layout arithmetic, not game/browser/Worker runtime.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {stageR1260TallPortraitHud,stageR1260TallPortraitConsumer,originalSHA,candidateSHA} from './stage-r1260-tall-portrait-hud.mjs';
const s=readFileSync(process.argv[2],'utf8'),sha=s=>createHash('sha256').update(s).digest('hex'),take=(s,name)=>{const prefix=JSON.stringify('/'+name)+':"';const i=s.indexOf(prefix);assert.ok(i>=0&&s.lastIndexOf(prefix)===i);const start=i+prefix.length;return gunzipSync(Buffer.from(s.slice(start,s.indexOf('"',start)),'base64')).toString()};
assert.equal(sha(s),'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724');
const old=take(s,'city2d-map-hud.js'),next=stageR1260TallPortraitHud(old),city=take(s,'city2d.js'),consumer=stageR1260TallPortraitConsumer(city,sha(city));
assert.equal(sha(old),originalSHA);assert.equal(sha(next),candidateSHA);assert.equal(sha(consumer),'497f69d968d77dad7c795038f2a6ebae0438ef3da5603fb8a6ae5e530da80e9d');
for(const x of [next,consumer])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:x}).status,0);
assert.throws(()=>stageR1260TallPortraitHud(old+'x'));assert.throws(()=>stageR1260TallPortraitConsumer(city,'0'.repeat(64)));
const css=take(s,'city2d.css');
assert.ok(css.includes('.world{--pad:90px;--inset:10px;--base:63px}')&&css.includes('grid-template-columns:repeat(2,44px);gap:4px')&&css.includes('padding:max(6px,env(safe-area-inset-top,0px)) max(8px,env(safe-area-inset-right,0px)) max(6px,env(safe-area-inset-bottom,0px)) max(8px,env(safe-area-inset-left,0px))'));
assert.ok(css.includes('body[data-world63-owner-play] #tools button{flex:0 0 auto;min-width:44px;min-height:44px')&&css.includes('bottom:5px;gap:2px;padding:3px;max-width:calc(100% - 16px)'));
const uri=x=>'data:text/javascript;base64,'+Buffer.from(x).toString('base64'),a=await import(uri(old)),b=await import(uri(next));
for(const w of [44,72,250,304,336,343,344,358,374,414,432,568,844])for(const h of [32,48,120,439,440,500,700,844])for(const compact of [false,true]){
 const input={viewportWidth:w,viewportHeight:h,compact};
 assert.equal(a.normalStickPad(input),b.normalStickPad(input));
 assert.equal(a.fullscreenStickPad(input),b.fullscreenStickPad({...input,tallPortrait:true}));
 const j=b.normalStickPad({...input,tallPortrait:true});
 if(!compact||w<344||h<440)assert.equal(j,a.normalStickPad(input));
 assert.ok(j<=Math.max(72,(w-112)/2)+.5&&j<=Math.max(72,h-(compact?116:92))+.5&&j<=Math.max(44,h-8)+.5);
 for(const [dx,dy] of [[0,0],[3,4],[7,8],[24,-18],[100,100]]){
  assert.deepEqual(a.stickGeometry(j),b.stickGeometry(j));assert.deepEqual(a.stickFromDelta(dx,dy,a.stickGeometry(j)),b.stickFromDelta(dx,dy,b.stickGeometry(j)));
 }
}
function measure(impl,{vw,vh,mw,mh,coarse=true,full=false,immersive=false,unrelated=false}){
 const properties=new Map(),style=()=>({getPropertyValue:k=>properties.get(k),setProperty:(k,v)=>properties.set(k,v),removeProperty:k=>properties.delete(k)});
 const world={dataset:{},toggleAttribute(){},style:style(),getBoundingClientRect:()=>({width:mw,height:mh})};
 const stick={dataset:{},style:style(),getBoundingClientRect:()=>{const p=parseInt(properties.get('--stick-pad')||properties.get('--pad')||'72');return {width:p,height:p}}};
 const frame={hasAttribute:k=>k==='data-map-presentation'&&immersive};
 const doc={fullscreenElement:full?world:unrelated?{}:null};
 const win={innerWidth:vw,innerHeight:vh,matchMedia:q=>({matches:coarse&&vh>vw&&vw>=360&&vw<=430&&vh>=701})};
 return impl.syncStickViewport({world,stick,frame,doc,win,compact:true});
}
const cases=[
 {vw:360,vh:800,mw:344,mh:620,old:96,next:106},
 {vw:390,vh:844,mw:374,mh:650,old:99,next:110},
 {vw:360,vh:800,mw:336,mh:620,old:96,next:96},
 {vw:390,vh:844,mw:358,mh:620,old:96,next:106},
 {vw:320,vh:800,mw:304,mh:620,old:96,next:96},
 {vw:360,vh:640,mw:344,mh:455,old:96,next:96},
 {vw:360,vh:800,mw:344,mh:439,old:96,next:96},
 {vw:800,vh:390,mw:784,mh:280,old:120,next:120},
 {vw:390,vh:844,mw:374,mh:650,coarse:false,old:99,next:99},
 {vw:390,vh:844,mw:0,mh:0,old:103,next:103},
 {vw:390,vh:844,mw:374,mh:650,unrelated:true,old:99,next:99},
 {vw:430,vh:900,mw:414,mh:720,old:110,next:116}
];
for(const x of cases){const old=measure(a,x),next=measure(b,x);assert.equal(old.pad,x.old);assert.equal(next.pad,x.next);if(x.next>x.old)assert.ok(x.mw-20-x.next-92>=112&&x.mh-63-x.next>=0);assert.equal(next.geometry.size,x.next)}
for(const x of [{vw:390,vh:844,mw:374,mh:650,full:true},{vw:390,vh:844,mw:374,mh:650,immersive:true}])assert.deepEqual(measure(a,x),measure(b,x));
// Same geometry function is preserved, but changing the painted radius
// changes the normalized command per absolute CSS-pixel displacement.
const sensitivity=[];
for(const sizes of [[96,106],[99,110],[110,116]]){
 const [before,after]=sizes.map(size=>b.stickGeometry(size)),absolute=20;
 const oldPixels=a.stickFromDelta(absolute,0,before).x,newPixels=b.stickFromDelta(absolute,0,after).x;
 assert.ok(newPixels<oldPixels&&oldPixels-newPixels>0);
 const relative=[.2,.3,.4,.5,.6].map(r=>{const old=a.stickFromDelta(before.radius*r,0,before).x,next=b.stickFromDelta(after.radius*r,0,after).x;assert.ok(Math.abs(next-old)<.025);return {ratio:r,old,next}});
 sensitivity.push({sizes,absolute,oldPixels,newPixels,relative});
}
assert.ok(Math.abs(sensitivity[0].oldPixels-.6140350877192983)<1e-12);
assert.ok(Math.abs(sensitivity[0].newPixels-.5426356589147286)<1e-12);
console.log(JSON.stringify({sensitivity,source:originalSHA,candidate:candidateSHA,cases:cases.map(({vw,vh,mw,mh,old,next})=>({vw,vh,mw,mh,old,next})),physics:'unchanged algorithm and same-size numeric outputs; larger size reduces output for the same absolute pixels, similar relative-radius travel',game:false}));
