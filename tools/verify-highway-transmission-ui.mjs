import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=city.indexOf('let transmissionMode=transmissionPreference('),end=city.indexOf("addEventListener('blur',()=>{streetTransmission.reset()",start);
assert(start>=0&&end>start);
const control=city.slice(start,end);
const html=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>button{min-width:44px;min-height:44px}</style><button id=transmissionMode>自动挡</button>
<script>
const $=id=>document.getElementById(id),world63OwnerPlay=true,car=true,transmissionStorage={};
let writes=[],streetControlBrake=false;
const transmissionPreference=()=> 'auto',saveTransmissionPreference=(_,v)=>writes.push(v),streetTransmission={reset(){}},tell=()=>{};
${control}
syncTransmissionMode();window.fixture={reason:r=>syncTransmissionMode(r),state:()=>({mode:transmissionMode,text:$('transmissionMode').textContent,disabled:$('transmissionMode').disabled,writes:[...writes],aria:$('transmissionMode').getAttribute('aria-label')})};
</script>`;
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
for(const viewport of [{width:360,height:780},{width:390,height:844}]){
 const p=await b.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2});await p.route('**/*',r=>r.abort());await p.setContent(html);
 const get=()=>p.evaluate(()=>fixture.state());
 assert.deepEqual((await get()).text,'自动挡');await p.locator('#transmissionMode').tap();assert.deepEqual((await get()).writes,['manual']);
 await p.locator('#transmissionMode').tap();assert.deepEqual((await get()).writes,['manual','auto']);
 for(const reason of ['入口','收费口','驶离']){
  await p.evaluate(r=>fixture.reason(r),reason);const v=await get();assert.equal(v.text,reason+'手动');assert(v.disabled);assert.match(v.aria,/恢复自动挡/);
  const box=await p.locator('#transmissionMode').boundingBox();await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  assert.deepEqual((await get()).writes,['manual','auto']);assert.equal((await get()).mode,'auto')
 }
 await p.evaluate(()=>fixture.reason(''));assert.equal((await get()).text,'自动挡');assert.equal((await get()).disabled,false);
 await p.locator('#transmissionMode').tap();assert.deepEqual((await get()).writes,['manual','auto','manual']);
 await p.evaluate(()=>fixture.reason('收费口'));assert.match((await get()).aria,/恢复手动挡/);await p.evaluate(()=>fixture.reason(''));assert.equal((await get()).text,'手动挡');
 await p.close();console.log('PASS actual native gear preference with original restricted/manual roadway presentation',viewport.width)
}
console.log('Chromium',b.version(),'2/2');await b.close();
