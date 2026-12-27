// #29: classify a single, already selected trace window without a network capture.
// "foreground" means independently observed continuous active-page coverage in
// the same elapsedMs time base; endpoint visibility flags alone don't prove it.
// No classification here assigns a network cause or says a bus physically stopped.
export function classifyOfflineFrameTrace(frames,{foreground,minStallMs=450}={}){
 const unknown=reason=>({kind:'unknown',reason});
 if(!Array.isArray(frames)||frames.length<2||!Number.isFinite(minStallMs)||minStallMs<=0)
  return unknown('insufficient-samples');
 if(frames.some((f,i)=>!Number.isFinite(f?.elapsedMs)||(i>0&&f.elapsedMs<=frames[i-1].elapsedMs)))
  return unknown('invalid-timestamps');
 const first=frames[0].elapsedMs,last=frames.at(-1).elapsedMs;
 if(foreground?.continuous!==true||!Number.isFinite(foreground.from)||!Number.isFinite(foreground.to)
   ||foreground.from>first||foreground.to<last)return unknown('foreground-not-proven');
 for(let i=1;i<frames.length;i++){
  const elapsedMs=frames[i].elapsedMs-frames[i-1].elapsedMs;
  if(elapsedMs>=minStallMs)return {kind:'raf-gap',elapsedMs,from:frames[i-1].elapsedMs,to:frames[i].elapsedMs};
 }
 const maxBusFrameMs=Math.min(100,minStallMs/3);
 let start=null,firstPaint=null,changedPaint=false,previous=null;
 for(const row of frames){
  if(previous!==null&&row.elapsedMs-previous>maxBusFrameMs){
   start=null;firstPaint=null;changedPaint=false
  }
  previous=row.elapsedMs;
  if(!row.busRoute||!row.busVehicle||!Number.isFinite(row.busPhase)){
   start=null;firstPaint=null;changedPaint=false;continue
  }
  if(!start||row.busRoute!==start.busRoute||row.busVehicle!==start.busVehicle||row.busPhase!==start.busPhase){
   start=row;firstPaint=null;changedPaint=false
  }
  if(Number.isFinite(row.paintMarker)){
   firstPaint??=row.paintMarker;
   changedPaint ||=firstPaint!==row.paintMarker
  }
  const elapsedMs=row.elapsedMs-start.elapsedMs;
  if(changedPaint&&elapsedMs>=minStallMs)
   return {kind:'page-bus-phase-stall',elapsedMs,from:start.elapsedMs,to:row.elapsedMs,
    busRoute:row.busRoute,busVehicle:row.busVehicle};
 }
 return unknown('no-observed-raf-gap-or-phase-stall');
}

export function selfTest(){
 const foreground={continuous:true,from:0,to:700};
 const four='city-physical-bus:0:9403:11617:9399:11617',six='apricot-north-bus:06';
 const sample=(elapsedMs,paintMarker,busPhase,busVehicle=four,busRoute=four)=>
  ({elapsedMs,paintMarker,busPhase,busVehicle,busRoute});
 const raf=[sample(0,16000,1),sample(16,16,2),sample(516,18,503)];
 const held=[0,100,200,300,400,500].map(t=>sample(t,t,0));
 const noPaint=held.map(f=>({...f,paintMarker:10}));
 const gap=held.map((f,i)=>i===3?{...f,busPhase:null}:f);
 const join=held.map((f,i)=>i>=3?{...f,busVehicle:'different'}:f);
 const moving=held.map((f,i)=>({...f,busPhase:i}));
 // A retained page phase has no authority to declare physical motion. Even
 // opposed local position evidence does not change what the phase field means.
 const heldWithMovingPosition=held.map((f,i)=>({...f,playerX:8000+i*2,playerY:4200}));
 const sixWithoutPhase=held.map(f=>({...f,busRoute:six,busVehicle:six,busPhase:null}));
 const cases=[
  ['whole-screen RAF gap; not caused by a phase delta',raf,foreground,'raf-gap',500],
  ['4 route page phase stationary while frames and paint continue',held,foreground,'page-bus-phase-stall',500],
  ['4 route held phase despite changing coordinates only labels page phase',heldWithMovingPosition,foreground,'page-bus-phase-stall',500],
  ['6 route has physical route/vehicle labels but no phase output',sixWithoutPhase,foreground,'unknown'],
  ['no observed paint progression',noPaint,foreground,'unknown'],
  ['phase absent in the middle',gap,foreground,'unknown'],
  ['different vehicle is not one continuous plateau',join,foreground,'unknown'],
  ['phase keeps changing',moving,foreground,'unknown'],
  ['sparse subthreshold RAF gaps do not prove just the bus paused',
   [0,200,400,600].map(t=>sample(t,t,0)),foreground,'unknown'],
  ['no proven foreground',raf,undefined,'unknown'],
  ['a background interval must not be reported as stutter',raf,{...foreground,continuous:false},'unknown'],
  ['foreground only covers first sample',raf,{...foreground,to:20},'unknown'],
  ['invalid timestamps',[...raf].reverse(),foreground,'unknown']
 ];
 for(const [label,frames,coverage,kind,ms] of cases){
  const result=classifyOfflineFrameTrace(frames,{foreground:coverage});
  if(result.kind!==kind||(ms!==undefined&&result.elapsedMs!==ms))
   throw new Error(label+': '+JSON.stringify(result));
 }
 return cases.length
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('/city2d-offline-stutter.test.mjs'))
 console.log('offline synthetic checks passed: '+selfTest());
