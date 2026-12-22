import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findFootPath} from '../site/city2d-journey-guide.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const part=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const prove=Function('findFootPath',part('function* surveyBoardingWalk','function* surveyBusWalks')+';return surveyBoardingWalk')(findFootPath);
function route(passable){
 const job=prove({x:200,y:200},{x:6000,y:200},{width:8400,passable,roadway:()=>0,sliceMs:1});
 for(let n=0;n<10000;n++){
  const r=job.next();
  if(r.done)return r.value
 }
 assert.fail('walk search did not terminate')
}
test('a restored long approach walks around a wall and finishes at the curb',()=>{
 const path=route((x,y)=>x<2800||x>3000||y>300);
 assert.ok(path.distance>5800);
 assert.deepEqual(path.points.at(-1),[6000,200])
});
test('blocked or unreachable curbs provide no walking proof',()=>{
 assert.equal(route(x=>x<6000),null);
 assert.equal(route(x=>x<2800||x>3000),null)
});
test('pending approach and wait use the saved route after an active seat',()=>{
 const priority=Function('autoTrip','silverRide','apricotLocal','world','tripApproval',
  part('  const connector=autoTrip?.state','  if(world63OwnerPlay&&previousApricot.pendingRoute')+';return priority');
 const line=route=>({line:{route}});
 const get=(state,seat)=>priority({state,index:0,legs:[line('a'),line('b')],leg:line('a')},seat,{pendingRoute:(_,r)=>!!r},{},{open:false});
 for(const state of ['verify-approach','verify-wait','resume-connector'])assert.equal(get(state),'a');
 assert.equal(get('ride'),'b');
 assert.equal(get('ride',{key:'seat'}),'seat');
 assert.equal(get('last'),null)
});
test('one survey chain per queue, with no stale work after identity, scene or ride changes',()=>{
 const survey=part('function scheduleQueueSurvey','function updateAutoTrip');
 for(const end of ['identity','scene','ride','hidden','cancel','finish']){
  const tasks=[],scope='a',trip={scope,state:'verify-wait',leg:{line:{route:'bus'}}};
  let calls=0,refresh=0;
  const scene={},document={hidden:false},society={sessionRejected:()=>false,visualReturnScope:()=>scope};
  const network={pendingRoute:()=>true,pump:(w,opt)=>{
   assert.equal(w,scene);assert.equal(opt.priority,'bus');assert.equal(opt.budgetMs,5);
   return ++calls===2
  }};
  const run=Function('autoTrip','world','document','society','apricotLocal','openTransit','setTimeout',
   'let silverRide=null,x=0,y=0,refreshFinderBusLookup;'+survey+
   ';return {start:scheduleQueueSurvey,stop:()=>{autoTrip=null},replace:()=>{world={}},ride:()=>{silverRide={}}}')(
    trip,scene,document,society,network,{refreshPhysicalServices:()=>refresh++},fn=>tasks.push(fn));
  run.start(trip);run.start(trip);
  assert.equal(tasks.length,1);
  tasks.shift()();
  if(end==='identity')society.visualReturnScope=()=>null;
  if(end==='scene')run.replace();
  if(end==='ride')run.ride();
  if(end==='hidden')document.hidden=true;
  if(end==='cancel')run.stop();
  tasks.shift()();
  assert.equal(calls,end==='finish'?2:1);
  assert.equal(refresh,end==='finish'?1:0);
  assert.equal(tasks.length,0);assert.equal(trip.surveyScheduled,false)
 }
});
