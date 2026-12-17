import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as walking from '../site/city2d-journey-guide.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
// Execute the deployed frame's real cancellation gate and the same guide module.
const slice=src.match(/^ *const manual=.*$/m)[0]+'\n'+src.match(/^ *if\(autoTrip&&manual&&!silverRide\)cancelAutoTrip\(\);$/m)[0];
function flow({stick,keys=[],stickPointer=12}){
 let autoCancelled=false,stopped=0,last;
 const route={};
 const guide=walking.journeyGuide({canWalk:()=>true,atPlatform:()=>false,currentPosition:()=>[0,0],
  startWalk:()=>route,walkActive:r=>r===route,stopWalk:()=>stopped++,setMarker(){},clearMarker(){},
  publish:value=>last=value});
 guide.start({name:'总统府'},'步行',{x:150,y:0},{retryObstructions:true});
 const manual=vm.runInNewContext(slice+'\nmanual',{stick,stickPointer,down:new Set(keys),streetMovementInput:walking.streetMovementInput,
  autoTrip:{state:'approach'},silverRide:null,cancelAutoTrip:()=>autoCancelled=true});
 guide.tick({manual});
 return {autoCancelled,stopped,status:last.state}
}
test('touching the central dead zone never interrupts a real active route or bus approach',()=>{
 const expected={autoCancelled:false,stopped:0,status:'walking'};
 assert.deepEqual(flow({stick:[0,0]}),expected);
 assert.deepEqual(flow({stick:[0,0],keys:['ShiftLeft']}),expected);
 assert.deepEqual(flow({stick:[0,0],keys:['KeyA','ArrowRight'],stickPointer:null}),expected);
});
test('actual joystick direction and directional key still take manual control',()=>{
 const expected={autoCancelled:true,stopped:1,status:'directions'};
 assert.deepEqual(flow({stick:[.18,.04]}),expected);
 assert.deepEqual(flow({stick:[0,0],keys:['KeyW'],stickPointer:null}),expected);
});
test('frame uses exactly one manual verdict for auto itinerary and walking guide',()=>{
 assert.match(src,/transitGuide\?\.tick\(\{manual\}\)/);
 assert.match(src,/const \[inputX,inputY\]=streetMovementInput\(stick,down\)/);
});
