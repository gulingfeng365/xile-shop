import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';
import {g102NearbySeatRow,g102Rows,isG102CabinLeg} from '../site/city2d-g102-cabin.js';
import {railMotionProtocol,railwayPassage} from '../site/city2d-rail-resume.js';

const src=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const pos=src.indexOf("rowStatus.setAttribute('role','status')");
const start=src.lastIndexOf('     if(isG102CabinLeg(leg)){',pos);
const end=src.indexOf('     if(line.path.length',pos);
assert.ok(start>=0&&end>start);
const dra=src.slice(start,end);
const build=new Function('state','isG102CabinLeg','railwayPassage','g102NearbySeatRow',`
 const {leg,seat}=state,line=leg.line,details=[],game={get dataset(){return state.game.dataset}};
 const railRecord=()=>state.record,resting=()=>{
  const j=state.record?.railJourney;
  return j?.id===seat.id?j:null
 },clock=()=>state.motion,position=()=>state.point,restore={windowSide:()=>state.window};
 const add=(p,tag,textContent,onclick)=>{
  const e={tag,textContent,onclick,setAttribute(){},dataset:{}};p.push(e);return e
 },btn=(p,text,action)=>add(p,'button',text,action);
 let paintCabinRow;
 `+dra+`return {details,paint:()=>paintCabinRow?.(clock())}`);
test('matched G102 reads an existing row from the aisle, does not take a seat, and rejects stale or outside interaction',()=>{
 const line=connections.find(r=>r.mode==='高铁'&&r.name==='G102');
 for(const [from,to] of [line.path,line.path.slice().reverse()]){
  const leg={line,from,to},seat={id:'qa-ride',motionProtocol:railMotionProtocol,line:line.name,from,to,
   generation:2,departMotion:0,arriveMotion:line.seconds*1000};
  const record={generation:2,railJourney:seat,railHistory:[]};
  const state={leg,seat,record,game:{dataset:{cabin:'高铁'}},window:0,motion:8_000,point:[420,166]};
  const ctl=build(state,isG102CabinLeg,railwayPassage,g102NearbySeatRow),[status,button]=ctl.details;
  assert.equal(status.tag,'output');assert.equal(button.hidden,false);
  const before=JSON.stringify(record);
  button.onclick();
  assert.match(status.textContent,/第 2 排：2F、2D、2C、2B、2A。.*不代表已分配座位/);
  state.point=[420,g102Rows[7].seats[0].box[1]+10];ctl.paint();assert.equal(status.textContent,'');
  button.onclick();assert.match(status.textContent,/第 8 排：8F、8D、8C、8B、8A/);
  for(const patch of [
   {point:[245,487]}, {point:[420,409]}, {game:{dataset:{}}}, {window:1}, {motion:NaN},
   {motion:seat.arriveMotion},{record:{...record,generation:3}},
   {record:{...record,railJourney:{...seat,from:to,to:from}}},
   {record:{...record,railHistory:[{id:seat.id,generation:seat.generation,to}]}}
  ]){
   const initial={...state};Object.assign(state,patch);ctl.paint();button.onclick();
   assert.ok(button.hidden&&button.disabled,JSON.stringify(patch));assert.equal(status.textContent,'');Object.assign(state,initial);
  }
  assert.equal(before,JSON.stringify(record),'no seat or trip mutation');
 }
 const k=connections.find(r=>r.mode==='普通铁路'&&r.name==='K102');
 assert.equal(g102NearbySeatRow({line:k,from:k.path[0],to:k.path[1]},420,166),null);
});
