lab.monitor=()=>{
 let reads=0,mode='late';
 lab.mode=m=>{mode=m};
 society.refreshResidents=async()=>{
  reads++;
  const sample=state340();
  sample.me={...testMe};
  if(mode==='late')sample.trafficClock.motionMs+=900000;
  if(mode==='paused'){sample.paused=sample.trafficClock.paused=true;sample.trafficClock.rate=0}
  if(mode==='different')sample.me.railJourney={...testMe.railJourney,id:'other'};
  return sample
 };
 lab.snapshot=()=>[canvas.dataset.passenger,passage?.leg.to??null,
  streetTramRide?.lastMs??document.querySelector('.aboard progress,#trainHud progress')?.value??0,reads,passage?.leg.line.seconds];
};
lab.fixtureLeg=mode=>openTransit.fixtureLeg(mode);
