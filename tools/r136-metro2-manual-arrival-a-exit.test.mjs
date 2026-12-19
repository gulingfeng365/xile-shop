import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const main=read('city2d.js'), trans=read('city2d-transit.js');
function cut(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)}
const floorEntry=cut(main,'function subway(tile','function walkBridge(');
const arrive=cut(main,'  arrive({i,j,name,x:homeX','\n});\nconst metro2Board=');
const next=cut(trans,'  async function next(){','  let interfere;');
const hall=new Function('fixture',`
 const {tile,autoTrip,snapshot,doorAction}=fixture,world={at:()=>tile},width=840,originY=y=>y;
 const street={bus:[0,0],['stop'+tile.key]:[0,0]},store={exit:[0,0,0,0,[341,495,158,60]]};
 const locNames={},guideLines={},book={visited:[]},world63OwnerPlay=true;
 const metro2Stops=['银杏路','喜乐市政厅'],metro2Gate={x:420,y:220},terminalGuideSign={x:181,y:409,box:[105,414,150,62]};
 const noop=()=>{},stop=noop,clearInput=noop,destinations=noop,refresh=noop,setWaypoint=noop,saveBook=noop,car=false;
 const canvas={dataset:{},focus:noop},society={tradeSnapshot:()=>snapshot},hasTerminalGuide=()=>false;
 let metro,locationId,floor,x,y,room,bridgeRide,trail,throttle;
 const texts=[],walks=[],tell=m=>texts.push(m),metroIndoorWalk=p=>{walks.push(p);return true};
 ${floorEntry}
 const route={${arrive}};
 return {arrive:(...args)=>route.arrive(...args),entry:()=>subway(tile),get:()=>({floor,x,y,room,texts,walks})}
`);
const replay=new Function('d',`
 const {leg,receipt,reply,arrive}=d;
 const line={mode:'地铁',name:'喜乐 2 号线'},metroRide=receipt,journey=null;
 let trip=[leg],finishing=false,from,alight=false;
 const progress={},hud={hidden:true},metro2=async args=>{assertOp(args);return reply};
 function assertOp(args){if(args.op!=='arrive'||args.service!==receipt.id)throw Error('unexpected command')}
 const releaseKeys=null,leave=()=>{},dialog={close(){}},setTimeout=()=>{},stops=new Map([[leg.to,{name:leg.to,i:1,j:2}]]);
 ${next}
 return next().then(()=>progress.title)
`);
function scenario(from,to,{history,auto=false}={}){
 const key=to==='银杏路'?0:241573310,tile={key,subway:{name:to},stops:{['metro-'+key]:true}};
 const receipt={id:'isolated-confirmed-metro2'},row={id:receipt.id,to};
 const snapshot={me:{metro2History:history==='missing'?null:history==='wrong-id'?{...row,id:'another'}:history==='wrong-station'?{...row,to:from}:row}};
 const autoTrip=auto?{metro:true,state:'metro-riding',to,service:receipt.id}:null;
 const h=hall({tile,autoTrip,snapshot});
 return {h,autoTrip,run:()=>replay({leg:{from,to},receipt,reply:snapshot,arrive:h.arrive})};
}
for(const from of ['银杏路','喜乐市政厅'])test('Manual Metro2 exact arrival from '+from+' points to actual A exit',async()=>{
 const to=from==='银杏路'?'喜乐市政厅':'银杏路';
 const s=scenario(from,to);await s.run();
 const v=s.h.get();assert.deepEqual([v.floor,v.x,v.y],[1,420,470]);
 assert.deepEqual(v.room.exit.slice(0,4),[420,499,'A 口','回到街道']);
 assert.deepEqual(v.texts,['已到 '+to+'，可从本层 A 口出站。']);assert.deepEqual(v.walks,[]);
});
test('Regular entry, absent / wrong receipt, and automatic exit stay separate',async()=>{
 const a=scenario('银杏路','喜乐市政厅');a.h.entry();assert.match(a.h.get().texts[0],/已进站/);
 for(const history of ['missing','wrong-id']){
  const s=scenario('银杏路','喜乐市政厅',{history});
  assert.equal(await s.run(),'等待到站确认');assert.deepEqual(s.h.get().texts,[]);
 }
 const wrong=scenario('银杏路','喜乐市政厅',{history:'wrong-station'});await wrong.run();assert.match(wrong.h.get().texts[0],/已进站/);
 const b=scenario('银杏路','喜乐市政厅',{auto:true});await b.run();
 assert.equal(b.autoTrip.state,'metro-exit');assert.deepEqual(b.h.get().walks,[{x:420,y:499,id:'exit'}]);
 assert.match(b.h.get().texts[0],/已进站/);
});
