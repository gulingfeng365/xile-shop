import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rentalTerms,rentalTimeText} from '../site/city2d-world-calendar.js';
const at=1810000000000,hr=3600000;
const snapshot=({rate=1.5,paused=false,worldMs=at,motionMs=918000}={})=>({
 now:7*hr,calendar:{displayInstantMs:at+600*hr},
 paused,trafficClock:{protocol:'world63-dual-phase-v1',rate,paused,worldMs,motionMs,revision:2}
});
const official={official:true};
test('vehicle rental displays 24 game hours and uses only official world time',()=>{
 assert.match(rentalTerms,/24 个游戏小时/);
 assert.doesNotMatch(rentalTerms,/现实|28 分/);
 const a=rentalTimeText(at+24*hr,snapshot(),official);
 assert.match(a,/剩余 24 小时（游戏时间）/);
 assert.equal(a,rentalTimeText(at+24*hr,snapshot({rate:50,motionMs:at+87*hr}),official));
 assert.match(rentalTimeText(at+24*hr,snapshot({worldMs:at+hr+15*60000}),official),/剩余 22 小时 45 分钟/);
 assert.equal(rentalTimeText(at+24*hr,snapshot({worldMs:at+24*hr}),official),'租期结束，结清订单后请还车');
});
test('paused or unavailable time has no wall-clock ETA or movement-phase fallback',()=>{
 assert.match(rentalTimeText(at+hr,snapshot({paused:true,rate:0}),official),/世界已暂停，剩余 1 小时（游戏时间）/);
 assert.match(rentalTimeText(at+hr,snapshot(),{...official,offline:true}),/当前离线/);
 assert.doesNotMatch(rentalTimeText(at+hr,snapshot(),{...official,offline:true}),/小时|分钟|秒/);
 assert.match(rentalTimeText(at+hr,{now:at,trafficClock:{motionMs:at}},official),/时间暂未同步/);
 assert.match(rentalTimeText(at+55000,{now:at}),/不足 1 分钟（游戏时间）/);
});
