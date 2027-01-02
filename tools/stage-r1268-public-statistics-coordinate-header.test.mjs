import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {stagePublicStatisticsCoordinateHeader,replacements} from "./stage-r1268-public-statistics-coordinate-header.mjs";
const raw=await readFile(process.argv[2],"utf8"),candidate=stagePublicStatisticsCoordinateHeader(raw);
assert.throws(()=>stagePublicStatisticsCoordinateHeader(raw+"\n"));
for(const s of [raw,candidate]){const q=spawnSync(process.execPath,["--input-type=module","--check"],{input:s,encoding:"utf8"});assert.equal(q.status,0,q.stderr)}
function header(source,input,sample){
 const start=source.indexOf("function w0(s)"),end=source.indexOf("async function H1",start);assert(start>=0&&end>start);
 const out={class:[],children:[]},r={classList:{toggle(...a){out.class.push(a)}},replaceChildren(...a){out.children.push(a)}};
 new Function("r","e","_","A","p",source.slice(start,end)+"return w0;")(r,sample,(...a)=>a,x=>String(x),x=>String(x))(input);return out
}
const cases=[{local:"2000-01-01 00:00:00",elapsedMs:1000,lagMs:0,paused:false},{local:null,elapsedMs:5000,lagMs:0,paused:false},
 {local:"2009-01-01",elapsedMs:10,lagMs:999,paused:false},{local:"1999-01-01",elapsedMs:10,lagMs:1000,paused:false},
 {local:null,elapsedMs:17,lagMs:null,paused:true},{local:null,elapsedMs:0,lagMs:1001,paused:false},
 {local:"1999-01-01 00:00",elapsedMs:10,lagMs:-1,paused:false},{local:null,elapsedMs:17,lagMs:5000,paused:true}];
for(const input of cases)for(const sample of [false,true]){
 const original=JSON.stringify(input),old=header(raw,input,sample),now=header(candidate,input,sample);
 assert.equal(JSON.stringify(input),original);assert.deepEqual(old.class,now.class);
 let expected=JSON.stringify(old.children).replaceAll("游戏时间 ","记录显示日期 ").replaceAll("建档后 ","建档原时标差（非累计） ").replaceAll("结算滞后 ","结算原时标差（非累计） ");
 assert.equal(JSON.stringify(now.children),expected);assert(!JSON.stringify(now.children).includes("建档后 "));
}
assert(raw.includes('return{version:e.worldVersion,worldMs:e.worldMs,elapsedMs:e.worldMs-e.epochAt,local:r,lagMs:i,paused:t?.paused??null}'));
assert(candidate.includes('return{version:e.worldVersion,worldMs:e.worldMs,elapsedMs:e.worldMs-e.epochAt,local:r,lagMs:i,paused:t?.paused??null}'));
assert(raw.includes('w0(v.asOf),s.section==="population"?y2(v):w4(v)')&&candidate.includes('w0(v.asOf),s.section==="population"?y2(v):w4(v)'));
assert(raw.includes('"Cache-Control":"private, no-store"')&&candidate.includes('"Cache-Control":"private, no-store"'));
console.log(JSON.stringify({wholeSyntax:2,headerCases:cases.length*2,originalValuesAndCssUnchanged:true,originalClockFormulaAndMainConsumerUnchanged:true,gameRun:false}));
