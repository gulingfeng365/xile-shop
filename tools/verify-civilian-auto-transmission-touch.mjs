import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
// Real Chromium input events and exact shipped source frame policies. This is a
// public-source isolated control harness, not production account acceptance.
const read=n=>fs.readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const city=read('city2d.js'),steering=read('city2d-steering.js').replace(/^import[^\n]+\n/m,'').replaceAll('export ','');
const roadMotion=part(read('city2d-highway.js'),'export function roadMotion','export function roadGates').replace('export ','');
const input=part(read('city2d-journey-guide.js'),'export const streetMovementInput=','// Manual input and route').replace('export ','');
const rotate=part(read('city2d-orbit.js'),'export function rotate','export function camera').replace('export ','');
const stick=part(read('city2d-map-hud.js'),'export const STICK_DEADZONE_AT_DEFAULT','export function fullscreenStickPad').replaceAll('export ','');
const common=part(city,'  const [inputX,inputY]=streetMovementInput(stick,down);','  if(roadTrip&&car){');
const control=part(city,'    let control=world63OwnerPlay||joystickAuto?streetInput(down,a,b):null;','    const moving=control?');
const toggle=part(city,'function toggleReverse(){','function currentVehicleLights');
const html=`<!doctype html><meta name=viewport content="width=device-width, initial-scale=1"><style>body{margin:0}#stick{position:absolute;left:24px;bottom:24px;width:112px;height:112px;border:1px solid;touch-action:none;border-radius:50%}button{min-width:44px;min-height:44px}</style><div id=stick></div><button id=reverse>倒挡</button><script>
${roadMotion}
${steering}
${input}
${rotate}
${stick}
const world63OwnerPlay=true,car=true,roadTrip=null,parking=false,planned=false,ramp=null,operating=false,recoveryMotion=null,waterCommandPending=false,recovered=null,drivingRegistered='ordinary-title',isSpecialStreetShape=()=>false,drivenStreetStyle=()=> 'sedan',drivenStreetModel=()=>[43,18],currentWetVehicle=()=>null;
const $=id=>document.getElementById(id),tell=()=>{},resetRamp=()=>{},setHighwayTransmissionReason=()=>{},streetTransmission=createStreetTransmission();
let x=0,y=0,heading=0,bodyYaw=0,laneYaw=0,view=0,reverse=false,throttle=0,yawRate=0,wheelTurn=0,streetControlBrake=false,transmissionMode='auto',held=false,down=new Set(),stickVector=[0,0],id=null,center=null,shifts=[],trace=[];
const stickEl=$('stick');
function release(e){if(id===e.pointerId){id=null;center=null;stickVector=[0,0]}}
stickEl.onpointerdown=e=>{if(id!==null)return;id=e.pointerId;let r=stickEl.getBoundingClientRect();center={x:r.x+r.width/2,y:r.y+r.height/2,geometry:stickGeometry(r.width,r.height)};stickEl.setPointerCapture(e.pointerId);joystick(e)};
function joystick(e){if(id!==e.pointerId||!center)return;let q=stickFromDelta(e.clientX-center.x,e.clientY-center.y,center.geometry);stickVector=[q.x,q.y]}
stickEl.onpointermove=joystick;stickEl.onpointerup=release;stickEl.onpointercancel=release;stickEl.onlostpointercapture=release;
addEventListener('keydown',e=>down.add(e.code));addEventListener('keyup',e=>down.delete(e.code));
${toggle}
function tick(n=1){for(let i=0;i<n;i++){let dt=.05;const stick=stickVector,stickPointer=id;
${common}
const [a,b]=rotate(inputX,inputY,-view);
const before=reverse,previousSpeed=throttle,previousX=x,previousY=y,heldBrake=held||down.has('Space');
${control}
if(reverse!==before)shifts.push({reverse,previousSpeed,xBefore:previousX,yBefore:previousY,xAtShift:x,yAtShift:y,heading});
const p=steerStreet(control,dt,heading,throttle,2.6,reverse,yawRate,wheelTurn);heading=p.heading;yawRate=p.yawRate;wheelTurn=p.wheelTurn;
const m=streetMotion(throttle,dt,control,heldBrake||control.brake,reverse?156:500,220,heading);throttle=m.speed;x+=(reverse?-1:1)*m.distance*Math.cos(heading);y+=(reverse?-1:1)*m.distance*Math.sin(heading);
trace.push({x,y,heading,reverse,throttle,control,inputX,inputY});}
return state()}
const state=()=>({x,y,heading,reverse,throttle,shifts:[...shifts],trace:[...trace],pad:[...stickVector]});
function reset(v=0,r=false,h=0,mode='auto'){x=y=heading=bodyYaw=laneYaw=throttle=yawRate=wheelTurn=0;heading=bodyYaw=h;view=v;reverse=r;held=false;down.clear();shifts=[];trace=[];transmissionMode=mode;streetTransmission.reset()}
window.fixture={tick,state,reset,view:v=>view=v,brake:v=>held=v,mode:v=>transmissionMode=v,shift:toggleReverse};
</script>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const [width,height]=(process.env.XILE_TOUCH_VIEWPORT??'360x780').split('x').map(Number);
const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
page.on('pageerror',e=>console.error('browser page error:',e.message));await page.route('**/*',r=>r.abort());await page.setContent(html);const cdp=await page.context().newCDPSession(page);
const box=await page.locator('#stick').boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
const touch=async(x,y)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx+x,y:cy+y}]});};
const release=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
const tick=n=>page.evaluate(n=>fixture.tick(n),n),reset=(v=0,r=false,h=0,mode='auto')=>page.evaluate(([v,r,h,mode])=>fixture.reset(v,r,h,mode),[v,r,h,mode]);
const results=[];
async function check(name,fn){try{await fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,detail:e.message});}finally{try{await release()}catch{};}}
await check('actual touch down with sideways chassis selects R; D/R change never moves or jumps',async()=>{await reset(0);await touch(0,42);const r=await tick(32);assert.ok(r.pad[1]>.5);assert.ok(r.reverse,'touch down stayed in D with sideways chassis');assert.ok(r.x< -5&&Math.abs(r.y)<.001,'reverse must follow the existing chassis');assert.equal(r.shifts.length,1);assert.equal(r.shifts[0].previousSpeed,0);assert.equal(r.shifts[0].xAtShift,r.shifts[0].xBefore);assert.equal(r.shifts[0].heading,0);});
await check('held down remains R while camera rotates, then up selects D only after actual stop',async()=>{await reset(0,true);await touch(0,42);await tick(16);await page.evaluate(()=>fixture.view(Math.PI));let r=await tick(40);assert.ok(r.reverse,'camera-only change selected D');assert.equal(r.shifts.length,0);await release();await touch(0,-42);r=await tick(55);assert.equal(r.reverse,false);assert.ok(r.shifts.length===1);assert.equal(r.shifts[0].previousSpeed,0);assert.equal(r.shifts[0].xBefore,r.shifts[0].xAtShift);});
await check('release before stop dwell cancels; brake pointer alone does not select a gear',async()=>{await reset(Math.PI/2);await touch(0,42);await tick(3);await release();let r=await tick(20);assert.equal(r.reverse,false);assert.equal(r.shifts.length,0);await touch(0,42);await page.evaluate(()=>fixture.brake(true));r=await tick(30);assert.equal(r.reverse,false);assert.equal(r.throttle,0);});
await check('arrow down and up use same real controls, opposing directions and WASD retain stop semantics',async()=>{await reset(0);await page.keyboard.down('ArrowDown');let r=await tick(25);await page.keyboard.up('ArrowDown');assert.equal(r.reverse,true,'ArrowDown stayed in D');await page.keyboard.down('ArrowUp');await page.keyboard.down('ArrowDown');r=await tick(30);await page.keyboard.up('ArrowDown');await page.keyboard.up('ArrowUp');assert.equal(r.reverse,true);assert.equal(r.throttle,0);await page.keyboard.down('KeyW');r=await tick(20);await page.keyboard.up('KeyW');assert.equal(r.reverse,false);assert.equal(r.shifts.at(-1).previousSpeed,0);});
await check('manual mode keeps original explicit direction; lateral-only automatic input cannot add traction',async()=>{await reset(0,false,0,'manual');await page.keyboard.down('KeyS');let r=await tick(30);await page.keyboard.up('KeyS');assert.equal(r.reverse,false);assert.equal(r.throttle,0);await page.evaluate(()=>fixture.shift());await page.keyboard.down('KeyW');r=await tick(20);await page.keyboard.up('KeyW');assert.ok(r.reverse&&r.x<0);await reset(0);await touch(42,0);r=await tick(26);assert.equal(r.throttle,0,'steer-only touch applied traction');assert.equal(r.reverse,false);});
console.log(JSON.stringify({chromium:browser.version(),viewport:width+'x'+height,results}));await browser.close();assert.ok(results.every(q=>q.pass),'actual browser control regression');
