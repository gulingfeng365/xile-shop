import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
const check=(ok,what)=>{if(!ok)throw Error(what)};
export const pins=Object.freeze({
  "entry": "cc50850529d3f17c02a330688256e9c10fa82b9387b2a2fdfa5d308f1261172f",
  "city": "d63ce990b4809875a7c3fef9ca608f37293476893b789efd9f51a24a9e978a0a",
  "society": "a478fdc7781b2e2b40e92b65a1efd3a7f6bb3be3a2f85fc3ac5802fe367df6d7",
  "stride": "817c8c83e976067b59f355ec0253dae4be62b546295da5c5e64f990596342dd9",
  "i": 432466,
  "unique": true,
  "from": "stride.stopPending?'停止同步中':",
  "to": "stride.stopPending?'跑步结束确认中':",
  "beforeHash": "60dd902bc1595898587dc5b6a3534b685afe79a751b98ccf800ea7cc72355493",
  "afterHash": "db2cc3ad1257b2f2b3b756d3a49583874c78076b132e9e9ce4aedc398e0392c8",
  "candidate": "bf8014dd4c62f8fc47fbb2229103171dd7e43a6d678291bca785df33d8dbdbc2",
  "inverse": true,
  "expr": "const label=(stride.ownerReadPending?'运动状态核实中':stride.stopPending?'停止同步中':stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';"
});
export function stageStrideAckCaption(source){
 check(typeof source==='string'&&sha(source)===pins.city,'wrong actual R1265 city asset');
 check(source.indexOf(pins.from)===pins.i&&source.lastIndexOf(pins.from)===pins.i&&!source.includes(pins.to),'wrong/duplicate caption anchor');
 check(sha(pins.from)===pins.beforeHash&&sha(pins.to)===pins.afterHash,'caption pin');
 const output=source.slice(0,pins.i)+pins.to+source.slice(pins.i+pins.from.length);
 check(sha(output)===pins.candidate,'candidate SHA');
 check(output.slice(0,pins.i)+pins.from+output.slice(pins.i+pins.to.length)===source,'inverse');
 return output;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('usage: node tools/stage-r1265-stride-ack-caption.mjs city.raw.js city.candidate.js');
 writeFileSync(output,stageStrideAckCaption(readFileSync(input,'utf8')));
}
