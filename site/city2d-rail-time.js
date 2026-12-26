// motionMs advances by one second per unpaused real second. In the
// national 1.5x timetable convert world durations once at the boundary.
// Never scale network deadlines, accepted motion timestamps or frame dt.
export const serviceRate=1.5;
export const worldSecondsToMotion=s=>Math.ceil(s*1000/serviceRate);
export const travelSeconds=(km,kmh,overhead=0)=>{
 if(!Number.isFinite(km)||km<0||!Number.isFinite(kmh)||kmh<=0||!Number.isFinite(overhead)||overhead<0)
  throw new RangeError('invalid transport distance or speed');
 return Math.ceil((3600*km/kmh+overhead)/serviceRate);
};
export function railRunProfile(km,ordinary=false){
 if(!Number.isFinite(km)||km<=0)throw new RangeError('invalid railway distance');
 const distance=km*1000,accel=ordinary ? .45 : .5,brake=.65;
 // Short sections reverse acceleration before reaching line speed.
 const peak=Math.min((ordinary?100:240)/3.6,Math.sqrt(2*distance/(1/accel+1/brake)));
 const up=peak/accel,down=peak/brake;
 const duration=Math.max(up+down,distance/peak+(up+down)/2);
 return {distance,peak,up,down,duration,seconds:Math.ceil(duration/serviceRate)};
}
export function railPosition(line,ratio){
 if(!Number.isFinite(ratio))return 0;
 if(ratio<=0||ratio>=1)return ratio<=0?0:1;
 const {distance,peak,up,down,duration}=railRunProfile(line.km,line.mode==='普通铁路');
 const t=duration*ratio,left=duration-t;
 if(t<up)return peak*t*t/(2*up*distance);
 if(left<down)return 1-peak*left*left/(2*down*distance);
 return peak*(t-up/2)/distance;
}
export function durationText(seconds){
 const s=Math.max(0,Math.ceil(seconds));
 return (s>=3600?Math.floor(s/3600)+' 小时 ':'')+(s>=60?Math.floor(s/60)%60+' 分 ':'')+s%60+' 秒';
}

// Calendar deadlines continue to belong to their issuing service. A paused
// or missing clock cannot promise a wall-clock arrival time.
export function calendarSpan(ms,snapshot){
 const clock=snapshot?.trafficClock,rate=clock?.rate;
 if(!Number.isFinite(ms))return '时间待同步';
 if(snapshot?.paused||clock?.paused||!Number.isFinite(rate)||rate<=0)
  return '游戏内 '+durationText(ms/1000);
 return '现实约 '+durationText(ms/(1000*rate));
}
