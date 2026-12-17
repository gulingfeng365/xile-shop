import {readPublicClock} from './city2d-world-calendar.js';

export const rentalTerms='日租含保险，租期为 24 个游戏小时，期满不自动续租。';

// The lease is stored against server worldMs, not the calendar's display
// offset, traffic motionMs, or the browser clock. Never promise a real ETA.
export function rentalTimeText(end,snapshot,{official=false,offline=false}={}){
 const prefix='日租 · ';
 if(offline)return prefix+'当前离线，联网后查看剩余租期';
 const sample=official?readPublicClock(snapshot?.trafficClock):null;
 const worldMs=official?sample?.worldMs:snapshot?.now;
 if(!Number.isSafeInteger(worldMs)||worldMs<0||!Number.isSafeInteger(end)||end<0)
  return prefix+'世界时间暂未同步，无法核对剩余租期';
 const left=end-worldMs;
 if(left<=0)return '租期结束，结清订单后请还车';
 const minutes=Math.floor(left/60000),hours=Math.floor(minutes/60);
 const duration=hours?hours+' 小时'+(minutes%60?' '+minutes%60+' 分钟':''):
  minutes?minutes+' 分钟':'不足 1 分钟';
 return prefix+(sample?.paused||snapshot?.paused?'世界已暂停，':'截至上次同步，')+'剩余 '+duration+'（游戏时间），不自动续租';
}
