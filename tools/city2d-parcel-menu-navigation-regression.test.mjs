import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Execute the real navigation/dialog excerpts, not replacement handlers.
// This is an isolated regression, not a browser or live-world acceptance.
const source = readFileSync(new URL('../site/city2d.js', import.meta.url), 'utf8');
const take = (code, begin, end) => {
  const start = code.indexOf(begin);
  const finish = code.indexOf(end, start + begin.length);
  assert.ok(start >= 0 && finish > start, 'map source changed; update only the extraction boundaries');
  return code.slice(start, finish);
};
const originalMenu = take(source,"canvas.addEventListener('pointerup',e=>{\n const press=parcelPress;","canvas.onclick=e=>{");
const candidateMenu = originalMenu.replace(
  'stop();clearInput();\n $(\'title\').textContent=\'要去哪一栋？\';',
  'clearInput();\n $(\'title\').textContent=\'要去哪一栋？\';'
).replace('modal.close();plan(id)','modal.close();if(autoTrip&&!cancelAutoTrip())return;plan(id)');
const checkActual = process.env.XILE_VERIFY_PARCEL_MENU_SOURCE === '1';

function harness(menu, options={}) {
  const plan = take(source,'function plan(k,tx,ty){','const buttons=new Map();');
  const stop = take(source,'function stop(){','function dialogAt(id)');
  const clear = take(source,'function clearInput(){','function joystick(e)');
  const close = take(source,"modal.addEventListener('close',()=>{\n silverCurbWait.cancel();","// The camera follows");
  const trip = take(source,'function cancelAutoTrip(){','function startAutoWalk(');
  return new Function('options', `
    let x=9,y=11,nav='old',path=[[21,32],[42,65]],waypoint={name:'original trip'};
    const initial=path, original=waypoint, logs=[];
    let ruralPendingRoute=7,parcelPress={id:5,start:0},blockTap=0,brakePointer=8,streetControlBrake=true;
    let stick=[.7,0],stickPointer=1,down=new Set(['KeyW']),watching=false,autoWalk=true;
    let autoTrip=options.trip?{state:options.trip}:null,busWait=options.trip?{}:null,busHud={hidden:false};
    let autoNavTimer=null,lastAutoNavAdvance=123;
    const ruralTerrain={cancelRoute(){logs.push('rural-cancel')}};
    const transitGuide={cancel(){logs.push('transit-cancel')}};
    const silverRide=false,coastRide=false,bridgeRide=false,cycleRide=false,car=false,cab=null,gear=null;
    const armory={aiming:()=>false},indoor=()=>false;
    const performance={now:()=>500};
    const modal={open:false,closeHandlers:[],addEventListener(type,fn){if(type==='close')this.closeHandlers.push(fn)},
      showModal(){this.open=true},close(){this.open=false;this.closeHandlers.forEach(fn=>fn())}};
    const paused=()=>modal.open;
    const street={a:[60,60,'A馆'],b:[90,90,'B馆']},locNames={...options.locNames,home:'旧路'};
    const faces=[],cam={sx:0,sy:0,scale:1},hitFace=()=>['a','b'];
    const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,{replaceChildren(...kids){this.kids=kids},removeAttribute(){}});return nodes.get(id)};
    const refresh=()=>logs.push('refresh'),tell=s=>logs.push(s),release=()=>{stick=[0,0];stickPointer=null},
      here=()=> 'home',silverCurbWait={cancel(){logs.push('curb-cancel')}};
    const button=(label,action)=>({label,action});
    const canvas={dataset:{},handlers:{},addEventListener(type,fn){this.handlers[type]=fn}, getBoundingClientRect(){return {left:0,top:0}}};
    const pois=()=>street;
    const rebuilt={world:{door:k=>street[k],gate:()=>null,walk:(from,to)=>({points:[to],distanceM:5})},
      crossing:{follow:points=>points}};
    ${stop}
    ${clear}
    ${plan}
    ${trip}
    ${close}
    ${menu}
    const snapshot=()=>({path,nav,retained:path===initial,markerRetained:waypoint===original,ruralPendingRoute,
        held:down.size+Number(stickPointer!==null)+Number(brakePointer!==null)+Number(streetControlBrake),
        trip:autoTrip?.state,logs:logs.slice(),modal:modal.open});
    return {open(){canvas.handlers.pointerup({pointerId:5,timeStamp:500,clientX:30,clientY:30})},
      dismiss(){modal.close()},choose(n){$('rides').kids[n].action()}, snapshot};
  `)(options);
}

test('baseline reproduces lost route on menu opening; opening patch removes both losses', () => {
  // A later correction may already be in the actual working tree.
  if (/\bstop\(\);clearInput\(\);/.test(originalMenu)) {
    const old=harness(originalMenu);
    old.open(); assert.equal(old.snapshot().retained,false); assert.equal(old.snapshot().nav,'');
    assert.equal(old.snapshot().ruralPendingRoute,8);
  }
  const game=harness(checkActual?originalMenu:candidateMenu);
  game.open();const state=game.snapshot();
  assert.equal(state.modal,true);assert.equal(state.held,0);
  assert.equal(state.retained,true);assert.equal(state.nav,'old');assert.equal(state.ruralPendingRoute,7);
  assert.equal(state.markerRetained,true);assert.ok(!state.logs.includes('rural-cancel'));
});

for(const trip of [undefined,'approach','metro-riding']) test('dismiss leaves route, waypoint and '+(trip??'ordinary walk')+' owner intact',()=>{
  const game=harness(checkActual?originalMenu:candidateMenu,{trip});
  game.open();game.dismiss();
  const state=game.snapshot();
  assert.equal(state.modal,false);assert.equal(state.retained,true);
  assert.equal(state.markerRetained,true);assert.equal(state.nav,'old');
  assert.equal(state.ruralPendingRoute,7);assert.equal(state.trip,trip);
  assert.ok(!state.logs.includes('transit-cancel'));
});
test('explicit choice closes dialog then plans a real replacement route',()=>{
  const game=harness(checkActual?originalMenu:candidateMenu);
  game.open();game.choose(1);
  const state=game.snapshot();
  assert.equal(state.modal,false);assert.equal(state.retained,false);
  assert.deepEqual(state.path,[[90,90]]);assert.equal(state.nav,'b');
  assert.equal(state.ruralPendingRoute,7);
});
test('explicit choice cancels cancelable automatic trip before selecting its replacement',()=>{
  const game=harness(checkActual?originalMenu:candidateMenu,{trip:'approach'});
  game.open();assert.equal(game.snapshot().trip,'approach');game.choose(0);
  const state=game.snapshot();assert.equal(state.trip,undefined);
  assert.equal(state.nav,'a');assert.deepEqual(state.path,[[60,60]]);
  assert.ok(state.logs.includes('transit-cancel'));
});
test('protected on-board trip cannot be overridden by choosing a building',()=>{
  const game=harness(checkActual?originalMenu:candidateMenu,{trip:'metro-riding'});
  game.open();game.choose(0);
  const state=game.snapshot();assert.equal(state.trip,'metro-riding');
  assert.equal(state.retained,true);assert.equal(state.nav,'old');
});
