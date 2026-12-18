import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const transit=source('site/city2d-transit.js'),corridors=source('site/city2d-corridors.js');
const row=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const helper=transit.includes('export function metro2ArrivalNotice(')
 ?row(transit,'export function metro2ArrivalNotice(','export function railJourneyHud').replace('export ',''):'';
const start=transit.includes("  let metroWait='',metroArrivalStatus;")?"  let metroWait='',metroArrivalStatus;":"  async function next(){";
const nextBody=row(transit,start,'  let interfere;');
const drawPrefix=row(transit,'draw(line.mode,line.color,null,t=>{','if(interfere)interfere.disabled=t<start;');
const rawStops=corridors.split('\n').find(line=>line.startsWith('export const metro2Stops=Object.freeze('));
const stops=JSON.parse(rawStops.slice(rawStops.indexOf('['),rawStops.lastIndexOf(']')+1).replaceAll("'",'"'));

test('resumed Metro2 receipt becomes known on read-back before the next arrival write completes',async()=>{
 const [from,to]=stops;
 const auth={id:'existing-metro2-service',from,to,generation:2};
 const state={calls:[],placed:[],says:[],delays:[],current:{cid:'same-cid',generation:2,metro2Journey:auth},response:null};
 const stub={state,auth,to,from};
 const glue=`
  ${helper}
  let from=fromName;
  const metroRide=auth,leg={from,to},line={mode:'地铁',name:'喜乐 2 号线'};
  let trip=[leg],finishing=false,boardingPending=false,alight=false;
  const panel={},progress={title:''},hud={hidden:true},dialog={close:()=>{}},journey=null,releaseKeys=null;
  const stops=new Map([[to,{name:to}]]);
  const railRecord=()=>state.current;
  const metroViewerCid=railRecord().cid;
  const metro2=async action=>{state.calls.push(action);return state.response};
  const leave=()=>state.left=(state.left||0)+1;
  const arrive=(actual,mode)=>state.placed.push({actual,mode});
  const setTimeout=(fn,ms)=>state.delays.push({fn,ms});
  const add=(_panel,tag,text)=>{const node={tag,textContent:text,setAttribute(k,v){this[k]=v}};state.says.push(node);return node};
  let update;const draw=(_mode,_color,_style,fn)=>{update=fn};
  ${nextBody}
  ${drawPrefix}}); 
  return {next,update,progress};
 `;
 const u=new Function('state','auth','to','fromName',glue)(stub.state,stub.auth,stub.to,stub.from);
 await u.next();
 assert.equal(u.progress.title,'等待到站确认');
 assert.equal(state.calls.length,1);assert.deepEqual(state.placed,[]);
 const receipt={id:auth.id,to,at:90000};
 for(const me of [
  {cid:'same-cid',generation:1,metro2History:receipt},
  {cid:'other-cid',generation:2,metro2History:receipt},
  {cid:'same-cid',generation:2,metro2History:{...receipt,id:'unrelated'}},
  {cid:'same-cid',generation:2,metro2History:{...receipt,to:from}},
  {cid:'same-cid',generation:2,metro2Journey:auth,metro2History:receipt}
 ]){
  state.current=me;u.update(150);assert.equal(u.progress.title,'等待到站确认');
 }
 state.current={cid:'same-cid',generation:2,metro2History:receipt};
 u.update(151);
 assert.equal(u.progress.title,'已收到到站回执，正在同步下车。');
 assert.equal(state.says.at(-1).role,'status');
 assert.equal(state.says.at(-1).textContent,u.progress.title);
 assert.equal(state.calls.length,1);assert.deepEqual(state.placed,[]);
 assert.equal(state.delays[0].ms,1000);
 state.delays[0].fn();state.response={me:state.current};
 await u.next();
 assert.deepEqual(state.calls,[{op:'arrive',service:auth.id},{op:'arrive',service:auth.id}]);
 assert.equal(state.left,1);assert.deepEqual(state.placed,[{actual:{name:to},mode:'地铁'}])
});
