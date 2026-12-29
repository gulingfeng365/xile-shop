/** Real dialog/route regression; no server or role login.
 * node tools/verify-society-navigation-dialog.mjs /path/to/chromium */
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const read=name=>readFile(new URL('../site/'+name,import.meta.url),'utf8');
const map=await read('city2d.js'),society=await read('city2d-society.js');
const html=(await read('open-world.html')).replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,'');
const guide=(await read('city2d-journey-guide.js')).replace(/^import.*$/gm,'').replace(/\bexport\s+/g,'');
// Bind the exact current production call sites, not a reimplemented callback.
const clear=map.match(/\},(\(\)=>\{[^{}]*\}),\(firms,projects,districts,sky,records\)=>\{/g);
assert.equal(clear?.length,1,'connect clear callback uniquely located');
const callback=clear[0].match(/\},(\(\)=>\{[^{}]*\}),/)[1];
const openStart=society.indexOf(' function open(c,k,index,section=1,stand,outdoor=false){');
const openEnd=society.indexOf(' towns.forEach',openStart);
assert(openStart>=0&&openEnd>openStart);
const openSource=society.slice(openStart,openEnd);
assert.match(map,/const paused=.*?\$\("society"\)\.open/,'movement integrator already pauses for actual society modal');
assert.match(map,/suspended:\(\)=>pedestrianRoadFramePending\|\|walkingSheetOpen\(\)/);
const path=process.argv[2]||process.env.CHROMIUM_EXECUTABLE;
const b=await chromium.launch({...(path?{executablePath:path}:{}),headless:true,args:['--disable-gpu']});
let passed=0;const failures=[];
try{
 console.log('Chromium '+b.version()+'; exact source callback + route controller, real HTML dialog, synthetic path and no network');
 for(const [name,owner,mode,openAtArrival] of [
  ['official named pedestrian path',true,null,false],
  ['official ordinary walking route',true,'步行',false],
  ['official approaching bus route',true,'公交',false],
  ['official approaching metro route',true,'地铁',false],
  ['official already at bus curb while sheet opens',true,'公交',true],
  ['official already at walking door while sheet opens',true,'步行',true],
  ['legacy society opening still stops',false,null,false]
 ]){
  const page=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  try{
   await page.route('**/*',r=>r.abort());await page.setContent(html);
   const result=await page.evaluate(({guide,callback,openSource,owner,mode,openAtArrival})=>{
    const $=id=>document.getElementById(id);
    const functions=new Function(guide+';return {journeyGuide,walkingOverlaySuspends};')();
    let path=[[10,0],[20,0]],nav='棠湖街',original=path,initialTx=null,pos=[0,0],marker=null,view=null,arrivals=0,stops=0,clears=0,manualInput=true;
    const stop=()=>{stops++;path=[];nav=''};
    const clearInput=()=>{clears++;manualInput=false};
    const clear=new Function('world63OwnerPlay','stop','clearInput','return '+callback)(owner,stop,clearInput);
    const dialog=$('society');
    const paused=()=>dialog.open;
    const g=functions.journeyGuide({
     atPlatform:()=>pos[0]===20,canWalk:()=>!paused(),canDepart:()=>true,currentPosition:()=>pos,
     startWalk:()=>path,continueWalk:()=>path,walkActive:next=>next===path&&path.length>0,
     segmentEnded:next=>next===path&&path.length===0,stopWalk:next=>{if(next===path)stop()},
     setMarker:m=>marker=m,clearMarker:m=>{if(marker===m)marker=null},publish:v=>view=v,
     suspended:()=>functions.walkingOverlaySuspends($,false,true,false),
    });
    if(mode){
     const target={x:20,y:0};
     g.start({name:'棠湖街东入口',point:target},mode,target,{onArrival:()=>arrivals++,retryObstructions:mode==='步行'});
     initialTx=marker;
    }
    // Run the actual society.open implementation with its real modal;
    // other city panel framework dependencies are sterile test doubles.
    const invoke=new Function('clear','dialog','notice','const resetPersonalView=()=>{},associationPage={},towns=[],localCity=null,overviewGrace={request(){}},show=()=>{},data=null;let fieldMode,selectedStand,city,firm,sector;'+openSource+';return open;')(clear,dialog,{textContent:''});
    $('civic').onclick=()=>invoke();
    window.runSocietyOpen=()=>{$('civic').click();};
    window.runSocietyOpen();
    const opened=dialog.open,transientCleared=!manualInput&&clears===1;
    if(openAtArrival)pos=[20,0];
    g.tick();
    g.tick();
    const during={opened,transientCleared,suspended:functions.walkingOverlaySuspends($,false,true,false),samePath:path===original,markerSame:marker===initialTx,view:view?.state,arrivals,stops,nav};
    dialog.close();
    g.tick();
    const afterClose={samePath:path===original,markerSame:marker===initialTx,view:view?.state,arrivals,stops,nav,open:dialog.open};
    if(mode&&!openAtArrival){pos=[20,0];g.tick();g.tick()}
    return {during,afterClose,afterArrival:{arrivals,view:view?.state,markerCleared:marker===null}};
   },{guide,callback,openSource,owner,mode,openAtArrival});
   const {during,afterClose,afterArrival}=result;
   assert(during.opened&&during.transientCleared);
   if(owner){
    assert(during.samePath&&during.stops===0&&during.nav==='棠湖街','original path was destroyed: '+JSON.stringify(during));
    assert(during.suspended,'same real society dialog must suspend journey guide');
    if(mode){
     assert(during.markerSame&&during.view==='walking'&&during.arrivals===0,'during modal arrival/guide was lost');
     if(!openAtArrival)assert(afterClose.samePath&&afterClose.markerSame&&afterClose.view==='walking'&&afterClose.arrivals===0,'same route after close');
     assert.equal(afterArrival.arrivals,1,'only arrive once after actual position+dialog close');
     assert(afterArrival.markerCleared&&afterArrival.view==='arrived');
    }else{
     assert(afterClose.samePath&&afterClose.nav==='棠湖街');
    }
   }else assert(!during.samePath&&during.stops===1&&during.nav==='','legacy behavior unchanged');
   assert(!afterClose.open);passed++;console.log('PASS '+name);
  }catch(e){failures.push(name+': '+e.message);console.log('FAIL '+name+': '+e.message);}
  finally{await page.close()}
 }
 console.log(passed+'/'+(passed+failures.length)+' passed');assert.equal(failures.length,0,failures.join('\n'));
}finally{await b.close()}
