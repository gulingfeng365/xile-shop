// Actual R1262 public workforce observation: explicitly distinguish recorded timestamp window from elapsed clock.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const tradeTimePins=Object.freeze({"workforce":{"original":"b34eeb8410c666cf057b19bbb26d00a358e6048d556a8aed47cb25b8160aeb16","candidate":"fc021247064a102b1d702dbc4cc2bd14b6b0ec0080a0ac9fe6ca4c53e8fefe16"},"society":{"original":"e11644c0db295577afe8a6b98d5041eef47f66c02a7b6f4a137a90a3eb8cb27e","candidate":"b3857c2a7f26cf0d2e83a6a80f91364bfe02b7c282eebae3a114b4c1c1b4137a"}});
export const tradeTimePairs=Object.freeze({"workforce":[{"old":"coverage:report.coverage,readOnly:true,snapshotTimeBasis:'committed-world-head',displayClockRequired:false,writes:0,positionsCreated:0,appointmentsCreated:0,wagesIssued:0","replacement":"coverage:report.coverage,tradeObservationTimeBasis:'recorded-world-ms-1-day-window',tradeObservationElapsedClockVerified:false,readOnly:true,snapshotTimeBasis:'committed-world-head',displayClockRequired:false,writes:0,positionsCreated:0,appointmentsCreated:0,wagesIssued:0"}],"society":[{"old":"近一游戏日有已记贸易观察单位 ","replacement":"按原记录时标近1日分组有已记贸易观察单位（未核真实累计经过） "}]});
export function stageR1262WorkforceTradeTime(kind,source){
 const pin=tradeTimePins[kind],pairs=tradeTimePairs[kind];
 if(!Object.hasOwn(tradeTimePins,kind)||typeof source!=='string'||sha(source)!==pin.original)throw Error('unexpected actual source');
 let out=source;for(const p of pairs){if(out.split(p.old).length!==2||out.includes(p.replacement))throw Error('nonunique original anchor');out=out.replace(p.old,()=>p.replacement)}
 let inverse=out;for(const p of [...pairs].reverse()){if(inverse.split(p.replacement).length!==2)throw Error('nonunique inverse');inverse=inverse.replace(p.replacement,()=>p.old)}
 if(inverse!==source||sha(out)!==pin.candidate)throw Error('inverse mismatch');
 return out;
}
