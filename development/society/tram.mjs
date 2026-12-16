import {towns} from '../../site/city2d-jobs.js';
import {avenues} from '../../site/city2d-corridors.js';
import {shiftMs} from '../../site/city2d-jobs.js';

// A shift operates one round trip. Acknowledgements use the current server
// shift and leg so stale tabs cannot open the doors twice or skip stops.
export const tramActions=['takeLine','openDoors','linePay','releaseLine'];
export function tramAction(s,p,a,check,log){
 const q=p.tram;
 if(a.type==='takeLine'){
  const city=a.city;
  check(Number.isInteger(city)&&city>=0&&city<towns.length);
  check(!q&&!p.work&&!p.assignment&&p.energy>=8,'需有 8 点体力，且当前没有班次');
  const firm=s.firms[city*12+8];
  check(firm.open&&!firm.sealed,'本城运输企业暂停运营');
  const trained=s.firms[p.firm]?.sector===8;
  const amount=trained?20:14;
  check(s.treasury>=amount,'本期交通预算不足');
  s.treasury-=amount;p.energy-=8;
  p.lineNumber=(p.lineNumber||0)+1;
  p.tram={city,number:p.lineNumber,amount,last:s.now,depart:s.now,elapsed:0,leg:0,riders:0};
  return [0,'已报到 · 进入驾驶室开始往返值乘']
 }
 check(q&&q.number===a.number,'当前班次已更新，请重新打开车队');
 if(a.type==='releaseLine'){
  s.treasury+=q.amount;delete p.tram;
  return [0,'已交接给后备司机，未领津贴退回交通预算']
 }
 if(a.type==='linePay'){
  check(q.leg===14&&q.elapsed===shiftMs,'完成往返并累计四小时当班后方可领薪');
  p.tramTrips=(p.tramTrips||0)+1;delete p.tram;
  return [q.amount,'值乘津贴到账 +'+q.amount]
 }
 check(q.leg<14&&a.leg===q.leg+1,'需要依次停站');
 // The map has nine 840-unit blocks between stops. Even without
 // acceleration and dwell time it takes over 15 seconds at 480 units/s.
 check(s.now-q.depart>=15*50000&&s.now-q.last<=12*50000,'尚未到站或刚恢复在线，请稍后再开门');
 const city=q.city,d=s.districts[city],operator=s.firms[city*12+8];
 const stops=avenues[city*2].express;
 q.depart=s.now;q.leg++;
 const index=Math.min(q.leg,14-q.leg),stop=stops[index];
 let riders=0;
 for(let i=0;i<4;i++){
  const n=city*60+(s.tick*11+q.leg*4+i)%60;
  const passenger=s.npcs[n];
  if(passenger.lastPass===s.tick||passenger.funds<30||!operator.open||operator.sealed)continue;
  passenger.funds--;operator.cash++;riders++;passenger.lastPass=s.tick;
  passenger.energy=Math.min(100,(passenger.energy??70)+3);
  passenger.memory='乘电车到'+stop.name
 }
 q.riders+=riders;q.boarded=riders;
 d.tramRiders=(d.tramRiders||0)+riders;
 if(q.leg===14){
  if(q.riders>=20)d.fairUntil=Math.max(d.fairUntil||0,s.tick+2);
  log(s,stop.road+' 完成往返，共接送 '+q.riders+' 人次')
 }
 return [0,stop.name+' · '+riders+' 人乘车']
}
