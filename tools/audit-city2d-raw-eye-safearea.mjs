import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

const [baseline,candidate]=process.argv.slice(2);
assert.ok(baseline&&candidate,'node xile-android-safearea-audit-r107.mjs R107.mjs UI-candidate.mjs');
function assets(path){
 const build=readFileSync(path,'utf8');
 const get=url=>{
  const re=JSON.stringify(url)+':\\s*"(H4sIA[A-Za-z0-9+/=]+)"';
  const found=new RegExp(re).exec(build);
  assert.ok(found,'embedded '+url);
  const raw=found[1];
  return gunzipSync(Buffer.from(raw,'base64')).toString()
 };
 return {html:get('/open-world.html'),css:get('/city2d.css')};
}
function rule(css,selector){
 const at=css.indexOf(selector+'{');
 assert.ok(at>=0,selector);
 return css.slice(at+selector.length+1,css.indexOf('}',at))
}
const block=(css,selector)=>css.includes(selector+'{')?rule(css,selector):null;
const px=(value,p)=>Number(new RegExp('(?:^|[;\\s])'+p+':(\\d+)px').exec(value)?.[1]);
const delta=(style,p,variable)=>Number(new RegExp(p+':calc\\(var\\(--'+variable+'\\) \\+ (\\d+)px\\)').exec(style)?.[1]);
const eye='body[data-world63-owner-play] .world.eye-level';
const result=[];
const config=[
 {type:'raw',name:'Android 360×800, modest top inset',w:360,h:800,T:24,L:0,R:0},
 {type:'raw',name:'Android 393×852, taller cutout',w:393,h:852,T:44,L:0,R:0},
 {type:'raw',name:'Android 780×360, left cutout',w:780,h:360,T:0,L:43,R:0,B:20},
 {type:'frame',name:'Android 360×800, full game frame',w:360,h:800,T:24,L:0,R:0},
 {type:'frame',name:'Android 780×360, full game frame',w:780,h:360,T:0,L:43,R:0}
];
for(const [label,file] of [['combined UI before',baseline],['raw CSS correction',candidate]]){
 const {html,css}=assets(file);
 assert.match(html,/viewport-fit=cover/);
 for(const id of ['world63Condition','breath','eyeToggle','bearing','trip'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1);
 const body=css.indexOf('body[data-world63-owner-play] .frame[data-map-presentation]{');
 assert.match(css.slice(body,body+600),/padding:env\(safe-area-inset-top\) env\(safe-area-inset-right\) env\(safe-area-inset-bottom\) env\(safe-area-inset-left\)/);
 const condition=rule(css,'#world63Condition'),baseBreath=rule(css,'#breath');
 const breathMeter=rule(css,'#breath meter');
 const breathOverrides=block(css,eye+' #breath');
 const eyeOverride=block(css,eye+' #eyeToggle');
 const guide=block(css,eye+' #bearing[data-walking]:not([hidden])');
 const rawInset=block(css,eye+':fullscreen');
 const rawCondition=block(css,eye+':fullscreen #world63Condition');
 const rawJoystick=block(css,eye+':fullscreen #stick');
 const framePortrait=block(css,'body[data-world63-owner-play] .frame[data-map-presentation] .world.eye-level');
 const ordinary=rule(css,'.world #stick');
 assert.match(ordinary,/left:var\(--inset\)/);
 const navigationSourceHasLayout=!!guide;
 if(navigationSourceHasLayout)assert.ok(rawInset&&breathOverrides&&eyeOverride&&framePortrait);
 for(const d of config){
  const frame=d.type==='frame';
  const baseX=frame?d.L:0,baseY=frame?d.T:0;
  const safeX=rawInset&&!frame?d.L:0,safeY=rawInset&&!frame?d.T:0;
  const healthX=baseX+(!frame&&rawCondition?safeX+delta(rawCondition,'left','eye-safe-left'):px(condition,'left'));
  const healthY=baseY+(!frame&&rawCondition?safeY+delta(rawCondition,'top','eye-safe-top'):px(condition,'top'));
  const stickX=baseX+(!frame&&rawJoystick?safeX:0)+10;
  const stickBottom=63+(!frame&&rawJoystick?d.B??0:0);
  if(rawJoystick){
   assert.match(rawJoystick,/left:calc\(var\(--eye-safe-left\) \+ var\(--inset\)\);bottom:calc\(var\(--eye-safe-bottom\) \+ var\(--base\)\)/);
   assert.match(rawInset,/--eye-safe-bottom:env\(safe-area-inset-bottom, 0px\)/)
  }
  const staminaX=baseX+safeX+(breathOverrides?delta(breathOverrides,'left','eye-safe-left'):px(baseBreath,'left'));
  const staminaY=baseY+safeY+(breathOverrides?delta(breathOverrides,'top','eye-safe-top'):px(baseBreath,'top'));
  const staminaPadding=Number(/padding:(\d+)px 12px/.exec(baseBreath)[1]);
  // 16 CSS-px text line is a deliberately explicit sizing model, not a
  // browser measurement. Actual font scaling and safe insets may differ.
  const estimatedStaminaHeight=staminaPadding*2+px(breathMeter,'height')+16;
  const minHealthHeight=14+2*5;
  const edge=frame?px(framePortrait??'','--eye-exit-reserve')||0:0;
  const report={label,scenario:d.name,healthX,healthY,staminaX,staminaY,estimatedStaminaHeight,
   projectedOverlapPx:Math.max(0,Math.min(healthY+minHealthHeight,staminaY+estimatedStaminaHeight)-Math.max(healthY,staminaY)),
   healthStartsInLeftInset:healthX<d.L,stickStartsInLeftInset:stickX<d.L,stickX,stickBottom};
  if(guide){
   const guideLeft=baseX+safeX+delta(guide,'left','eye-safe-left');
   const guideTop=baseY+safeY+delta(guide,'top','eye-safe-top');
   const rightPad=8,exitSpace=frame&&d.w<d.h?edge:0;
   const guideRight=d.w-d.R-rightPad-exitSpace;
   const backRight=baseX+safeX+delta(eyeOverride,'left','eye-safe-left')+px(eyeOverride,'width');
   assert.ok(backRight<=guideLeft&&guideRight-guideLeft>=44);
   assert.ok(guideTop+px(guide,'height')<=staminaY);
   report.guide=[guideLeft,guideTop,guideRight]
  }
  result.push(report)
 }
}
const [before,after]=[result.slice(0,5),result.slice(5)];
assert.deepEqual(before.slice(0,2).map(r=>r.projectedOverlapPx),[15,24]);
assert.deepEqual(after.map(r=>r.projectedOverlapPx),[0,0,0,0,0]);
assert.equal(before[2].healthStartsInLeftInset,true);assert.equal(after[2].healthStartsInLeftInset,false);
assert.equal(before[2].stickStartsInLeftInset,true);assert.equal(after[2].stickStartsInLeftInset,false);
assert.equal(after[2].stickBottom-before[2].stickBottom,20);
for (const k of [3,4]) {
 const {label:_old,...one}=before[k],{label:_new,...two}=after[k];
 assert.deepEqual(two,one,'outer frame already handles insets; no change');
}
for (let i=0;i<before.length;i++)assert.deepEqual(before[i].guide,after[i].guide,'navigation geometry not touched');
console.log(JSON.stringify(result,null,2));
