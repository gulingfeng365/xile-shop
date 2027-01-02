import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stageStrideAckCaption,pins} from '../tools/stage-r1265-stride-ack-caption.mjs';
const raw=readFileSync(process.argv[2],'utf8'),next=stageStrideAckCaption(raw);
assert.equal(raw.split(pins.expr).length,2);
const changed=pins.expr.replace(pins.from,pins.to);
assert.equal(next.split(changed).length,2);
assert.throws(()=>stageStrideAckCaption(raw+' '));
assert.throws(()=>stageStrideAckCaption(next));
const f=source=>new Function('stride','sprintCaption','level',source.replace('const label=','return '));
const old=f(pins.expr), fresh=f(changed);
for(const [q,caption,original,expected] of [
 [{ownerReadPending:true,stopPending:true},false,'运动状态核实中','运动状态核实中'],
 [{stopPending:true},false,'停止同步中','跑步结束确认中'],
 [{winded:true},false,'放慢脚步','放慢脚步'],
 [{canRun:false},false,'需要休养','需要休养'],
 [{},false,'恢复','恢复'],
 [{},true,'跑步','跑步'],
]){
 const state={canRun:true,...q};
 assert.equal(old(state,caption,58),original+' · 耐力 58.0%');
 assert.equal(fresh(state,caption,58),expected+' · 耐力 58.0%');
}
console.log('six exact caption projections and wrong-input rejections passed');
