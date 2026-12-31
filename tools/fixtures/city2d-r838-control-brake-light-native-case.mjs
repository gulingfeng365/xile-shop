// Isolated execution of exact active R838 controls and lamp decision.
// No DOM, no role or production state. The fixture checks existing D/R policy.
export function runBrakeFeedbackRegression({cityBefore,cityAfter,steering,lights}){
 const eq=(a,b,msg)=>{if(a!==b)throw Error(msg+': '+a+' !== '+b)};
 const module=src=>src.replace(/^import .*\n/gm,'').replace(/^export /gm,'');
 const {createStreetTransmission,transmissionPreference,saveTransmissionPreference}=new Function(module(steering)+'\nreturn {createStreetTransmission,transmissionPreference,saveTransmissionPreference};')();
 const vehicleLights=new Function(module(lights)+'\nreturn vehicleLights;')();
 const getLamp=src=>{const a=src.indexOf('function currentVehicleLights('),b=src.indexOf('\nfunction cycleLamp(',a);if(a<0||b<0)throw Error('lamp function missing');return src.slice(a,b)};
 const lamp=src=>new Function('vehicleLights','state',`
  const {down,reverse,roadTrip,stick,streetControlBrake,car,brakePointer,brakeUntil}=state;
  const world63OwnerPlay=true,weather={},lamp=0,hour=()=>12;
  ${getLamp(src)}
  return currentVehicleLights(100,false,{place:{}});
 `)(vehicleLights,src===cityBefore?oldState:nextState);
 const oldState={down:new Set(),reverse:false,roadTrip:null,stick:[0,0],streetControlBrake:false,car:true,brakePointer:null,brakeUntil:0};
 const nextState={...oldState};
 const switchState=(k,v)=>{oldState[k]=v;nextState[k]=v};
 const controller=createStreetTransmission();
 function frame({keys=[],a=0,b=0,speed=0,mode='auto',enabled=true,brake=false,dt=.1}={}){
  const down=new Set(keys);switchState('down',down);
  const f=controller.frame({mode,enabled,keys:down,a,b,heading:0,reverse:nextState.reverse,speed,dt,brake});
  if(f.shiftTo!==null){switchState('reverse',f.shiftTo);controller.reset()}
  nextState.streetControlBrake=Boolean(brake||f.input.brake);
  return {frame:f,old:lamp(cityBefore),next:lamp(cityAfter)}
 }
 eq(frame({keys:['KeyS'],speed:10}).next.brake,true,'auto D opposite braking');
 for(let i=0;i<3;i++)frame({keys:['KeyS']});
 eq(nextState.reverse,true,'existing delayed R selection');
 let f=frame({keys:['KeyS'],speed:15});
 eq(f.frame.input.strength,1,'R traction');eq(f.old.brake,true,'old S erroneously brakes');eq(f.next.brake,false,'new R traction no brake');eq(f.next.reversing,true,'reverse lamp remains');
 f=frame({keys:['KeyW'],speed:15});eq(f.frame.input.brake,true,'opposite W brakes');eq(f.old.brake,false,'old misses W braking');eq(f.next.brake,true,'new W braking');
 f=frame({a:1,speed:15});eq(f.frame.input.brake,true,'opposite joystick brakes');eq(f.old.brake,false,'old misses touch braking');eq(f.next.brake,true,'new touch brake');
 f=frame({a:-1,speed:15});eq(f.frame.input.strength,1,'reverse joystick traction');eq(f.next.brake,false,'no false joystick brake');
 f=frame({keys:['Space'],speed:15});eq(f.frame.shiftTo,null,'dedicated brake no shift');eq(f.next.brake,true,'space still brakes');
 f=frame({speed:0});eq(f.next.brake,false,'neutral clears brake');
 f=frame({mode:'manual',keys:['KeyS']});eq(f.next.brake,true,'manual S still brakes');
 f=frame({mode:'manual',keys:['KeyW']});eq(f.next.brake,false,'manual reverse W traction');
 f=frame({enabled:false,keys:['KeyS']});eq(f.next.brake,true,'disabled automatic uses existing manual control');
 // Modal/visibility/blur/vehicle state reset of the actual source is
 // checked by exact composer anchors; model the reset value here.
 nextState.streetControlBrake=false;switchState('down',new Set());
 eq(lamp(cityAfter).brake,false,'invalid frame clears previous feedback');
 switchState('car',false);nextState.streetControlBrake=true;eq(lamp(cityAfter).brake,false,'parked car does not display driver brake');
 switchState('car',true);switchState('roadTrip',{});switchState('down',new Set(['KeyS']));nextState.streetControlBrake=false;
 eq(lamp(cityBefore).brake,lamp(cityAfter).brake,'legacy highway unchanged');
 const prefs={v:null,getItem(){return this.v},setItem(k,v){this.v=v}};
 eq(transmissionPreference(prefs),'auto','default auto');eq(saveTransmissionPreference(prefs,'manual'),true,'saved manual');eq(transmissionPreference(prefs),'manual','refresh manual persists');
 return {actualFunctions:true,autoReverseTraction:true,oppositeKeyboardBrake:true,oppositeTouchBrake:true,manual:true,neutral:true,disabledAuto:true,invalidFrame:true,parked:true,highwayUnchanged:true,refreshPreference:true,productionWrites:0}
}
