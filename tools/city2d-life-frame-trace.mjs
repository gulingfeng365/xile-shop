// #29 frame/vehicle diagnostic. No page navigation, account, or deployment.
// Playwright: await page.evaluate(collectLifeFrameTrace, {durationMs: 4000})
// on an already open, intended test view. Offline: node tools/city2d-life-frame-trace.mjs
// R127: use one continuous, already boarded Apricot short-route leg (e.g. #4).
// #6 uses a separate producer and has no busPhase output. Identity in these DOM
// fields is not a trip/seat receipt; a previously painted phase may be held.
export function collectLifeFrameTrace({durationMs=4000}={},runtime=globalThis){
 const map=runtime.document?.getElementById('game');
 if(!map)throw new Error('city2d canvas not found');
 if(!Number.isFinite(durationMs)||durationMs<0||durationMs>15000)throw new RangeError('durationMs must be 0–15000');
 const numeric=raw=>typeof raw==='string'&&raw.trim()!==''&&Number.isFinite(Number(raw))?Number(raw):null;
 return new Promise(resolve=>{
  const frames=[];
  let start=null,previous=null;
  function sample(timestamp){
   const d=map.dataset;
   start??=timestamp;
   const isBus=d.passenger==='公交';
   const busRoute=isBus?d.busRoute||null:null;
   const busVehicle=isBus?d.busVehicle||null:null;
   frames.push({
    elapsedMs:timestamp-start,
    rafIntervalMs:previous===null?null:timestamp-previous,
    // Legacy paint proxy. Its wrap or movement never represents a bus phase.
    paintMarker:numeric(d.railPhase),
    playerX:numeric(d.x),playerY:numeric(d.y),
    busRoute,busVehicle,busPhase:busRoute&&busVehicle?numeric(d.busPhase):null
   });
   previous=timestamp;
   if(timestamp-start<durationMs){runtime.requestAnimationFrame(sample);return}
   resolve(frames);
  }
  runtime.requestAnimationFrame(sample);
 });
}

export async function selfTest(){
 const dataset={railPhase:'700',x:'0',y:'125'};
 const fake={document:{getElementById:id=>id==='game'?{dataset}:null},requestAnimationFrame:fn=>{fake.next=fn}};
 const pending=collectLifeFrameTrace({durationMs:550},fake);
 const run=(time,values={})=>{Object.assign(dataset,values);fake.next(time)};
 run(100);
 run(116,{railPhase:'710',busPhase:'999'}); // stale phase while not a passenger
 const apricotFour='city-physical-bus:0:9403:11617:9399:11617';
 run(132,{passenger:'公交',busRoute:apricotFour,busVehicle:apricotFour,busPhase:'0'});
 run(148);
 run(648,{railPhase:'15',busPhase:'500',x:'3'});
 run(664,{passenger:'',busPhase:'500'});
 const got=await pending;
 const assert=(pass,label)=>{if(!pass)throw new Error('failed: '+label)};
 assert(got.length===6&&got[0].elapsedMs===0&&got[0].rafIntervalMs===null,'one row per RAF');
 assert(got[0].playerX===0&&got[1].busPhase===null&&got[5].busPhase===null,'keep zero coordinate; reject stale off-bus phases');
 assert(got[2].busPhase===0&&got[3].busPhase===0&&got[3].rafIntervalMs===16,'retain a repeated phase and accept zero');
 assert(got[4].rafIntervalMs===500&&got[4].paintMarker===15&&got[4].busPhase===500,'paint wrap and RAF gap are not vehicle phase');
 dataset.passenger='公交';dataset.busRoute=dataset.busVehicle='apricot-north-bus:06';
 delete dataset.busPhase;const next=collectLifeFrameTrace({durationMs:0},fake);
 run(800,{railPhase:'801'});
 const [six]=await next;
 assert(six.busRoute==='apricot-north-bus:06'&&six.busVehicle===six.busRoute&&six.busPhase===null&&six.paintMarker===801,
  'route 6 reports vehicle/route but lacks a phase; never substitute the paint marker');
 return 5;
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('/city2d-life-frame-trace.mjs')){
 console.log('offline synthetic checks passed: '+await selfTest());
}
