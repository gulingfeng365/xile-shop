lab.monitor=()=>{
 let reads=0,mode='late';
 lab.mode=m=>{mode=m};
 society.refreshResidents=async()=>{
  reads++;
  const sample=state340();
  sample.me={...testMe};
  if(mode==='late')sample.trafficClock.motionMs+=900000;
  if(mode==='paused'){sample.paused=sample.trafficClock.paused=true;sample.trafficClock.rate=0}
  if(mode==='different'&&testMe.metro2Journey)sample.me.metro2Journey={...testMe.metro2Journey,until:testMe.metro2Journey.until+1};
  if(mode==='different')sample.me.railJourney={...testMe.railJourney,id:'other'};
  return sample
 };
 lab.snapshot=()=>[canvas.dataset.passenger,passage?.leg.to??null,
  streetTramRide?.lastMs??document.querySelector('.aboard progress,#trainHud progress')?.value??0,reads,passage?.leg.line.seconds];
};
lab.fixtureLeg=mode=>openTransit.fixtureLeg(mode);
lab.guard344=()=>{
 const j=testMe.railJourney;
 const history={...j,arrivedAt:phase340()};
 const receipt=row=>({generation:2,railHistory:[row]});
 const read=society.refreshResidents,select=lab.mode;
 let mode='shift',calls=0;
 lab.mode=value=>{mode=value;select('valid')};
 lab.mode(mode);
 society.refreshResidents=async()=>{
  const s=await read();
  if(mode==='shift')s.me.railJourney={...j,departMotion:j.departMotion-1,arriveMotion:j.arriveMotion-1};
  if(mode==='origin')s.me=receipt({...history,from:'wrong'});
  if(mode==='generation')s.me={...receipt(history),generation:3};
  if(mode==='missing')s.me=receipt({...history,arrivedAt:null});
  return s
 };
 society.compete=cmd=>{
  if(cmd.op!=='arrive'||cmd.journey!==j.id)throw Error('unexpected command');
  calls++;
  return {me:receipt({...history,from:'wrong'})}
 };
 lab.calls344=()=>calls;
 lab.finish344=ok=>{
  if(ok)testMe=receipt({...history,arrivedAt:phase340()});
  else{
   const shift=j.arriveMotion-phase340()+100,now=Date.now;
   Date.now=()=>now()+shift;clock340+=shift;
   testMe=receipt({...history,from:'wrong'});
   // Keep the authoritative in-flight sample until the receipt is corrected.
   society.refreshResidents=async()=>({...state340(),me:{generation:2,railJourney:j}})
  }
 };
 invalidateTravel()
};
lab.arrival344=()=>[metro?.name,locationId,x,y];
