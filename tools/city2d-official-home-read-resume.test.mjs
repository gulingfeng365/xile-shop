import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
process.env.CITY_NATIONAL='1';
const {homeLeaseTiming}=await import('../site/city2d-world-calendar.js');
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {activeHousing,matchesHomeAddress}=await import('../site/city2d-housing-return.js');
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+1));
const code=slice('function officialHomeBinding(){','function officialRentalExit(){')+
 slice('function sameOfficialHome(binding){','function clearOfficialHomeBuild(){')+
 slice('async function loadOfficialHomeBuild(','function editOfficialHome(){').replace(/\bimport\((['"][^'"]*city2d-home-interior\.js[^'"]*['"])\)/,'loadAsset($1)')+
 '\n({loadOfficialHomeBuild,resumeOfficialHomeRead});';
const {id,city}=apartment(0),lot={name:'杏花苑',use:'residential'};
function fixture(){
 let scope='a'.repeat(64),door=id,pause=false;
 const requests=[],applied=[],ordinary={exit:[420,490],service:[420,250],stairs:[630,450]},art={};
 const state={tick:19,paused:false,trafficClock:{worldMs:19*14400000,paused:false},me:{lease:{unit:0,city,until:300}}};
 const env={officialHomeRead:null,world63OwnerPlay:true,indoor:()=>true,floor:1,inStore:()=>false,inMetro:()=>false,inDetention:()=>false,
  society:{live:()=>true,sessionRejected:()=>false,tradeSnapshot:()=>state,visualReturnScope:()=>scope},
  apartment,wards,homeLeaseTiming,activeHousing,matchesHomeAddress,
  here:()=>door,roomKey:()=>door+':'+env.floor,room:ordinary,document:{hidden:false},path:[],paused:()=>pause,
  loadAsset:async()=>({fetchHomeInterior:binding=>new Promise((resolve,reject)=>{
   requests.push({binding,reply:revision=>resolve({revision}),fail:status=>reject(Object.assign(Error('not loaded'),{status}))})
  })}),
  applyOfficialHome:data=>{applied.push(data.revision);return true}
 };
 const {loadOfficialHomeBuild,resumeOfficialHomeRead}=runInNewContext(code,env);
 return {env,requests,applied,state,ordinary,scope:s=>{scope=s},door:d=>{door=d},pause:b=>{pause=b},
  start:()=>loadOfficialHomeBuild(lot,1,ordinary,art),frame:resumeOfficialHomeRead}
}
const next=()=>new Promise(resolve=>setImmediate(resolve));
test('after real unit0 movement, ignore the earlier reply and load precisely one fresh revision',async()=>{
 const v=fixture(),first=v.start();await next();
 assert.equal(v.requests[0].binding.unit,'road-964293701:1');
 v.env.path.push([470,490]);v.requests[0].reply(1);assert.equal(await first,false);
 await v.frame();assert.equal(v.requests.length,1);assert.deepEqual(v.applied,[]);
 v.env.path.length=0;const retry=v.frame();await next();
 await v.frame();assert.equal(v.requests.length,2);
 v.requests[1].reply(2);assert.equal(await retry,true);assert.deepEqual(v.applied,[2]);
 await v.frame();assert.equal(v.requests.length,2);assert.equal(v.env.officialHomeRead,null);
});
test('leave, switch official character/epoch, change rental term, or change the room object: no resend or old projection',async()=>{
 for(const invalidate of [
  v=>v.door(apartment(1).id),v=>v.scope('b'.repeat(64)),v=>{v.state.me.lease.until++},
  v=>{v.env.room={...v.ordinary}},v=>{v.env.floor=2}
 ]){
  const v=fixture(),initial=v.start();await next();
  v.env.document.hidden=true;v.requests[0].reply(1);await initial;invalidate(v);
  v.env.document.hidden=false;await v.frame();await next();
  assert.equal(v.requests.length,1);assert.deepEqual(v.applied,[]);assert.equal(v.env.officialHomeRead,null)
 }
});
test('a second interruption or rejected retry does not loop reads',async()=>{
 for(const result of ['busy','server']){
  const v=fixture(),initial=v.start();await next();v.pause(true);v.requests[0].reply(1);await initial;
  v.pause(false);const retry=v.frame();await next();
  if(result==='busy'){v.env.path.push([420,250]);v.requests[1].reply(2)}else v.requests[1].fail(409);
  assert.equal(await retry,false);
  v.env.path.length=0;await v.frame();await next();
  assert.equal(v.requests.length,2);assert.deepEqual(v.applied,[])
 }
});

test('无租约、已到期或装修接口缺失时保留原大厅，不自动重发',async()=>{
 for(const lease of [undefined,{unit:0,city,until:19}]){
  const v=fixture();v.state.me.lease=lease;
  assert.equal(await v.start(),false);assert.equal(v.requests.length,0);
  assert.equal(v.env.room,v.ordinary);assert.deepEqual(v.applied,[])
 }
 const v=fixture(),loading=v.start();await next();
 assert.equal(v.requests.length,1);v.requests[0].fail(404);
 assert.equal(await loading,false);await v.frame();
 assert.equal(v.env.room,v.ordinary);assert.equal(v.requests.length,1);assert.deepEqual(v.applied,[])
});
