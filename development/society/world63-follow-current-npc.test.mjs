// Isolated original "跟着走" dialog + actual scheduled NPC room transition.
// No real users, external network, account data, or game state writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create} from './model.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,locate,nearbyRoutineReply,routinePhase} from '../../site/city2d-routine.js';

const raw=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const read=(a,b)=>{
 const start=raw.indexOf(a),end=raw.indexOf(b,start+1);
 assert.ok(start>=0&&end>start,a);
 return raw.slice(start,end);
};
const followRuntime=read('let watching=null,nextWalk=0,autoWalk=false,watchedRoom;', 'function routineOptions(');
const opening=read('function routineOptions(', '// A long press disambiguates overlapping roofs');
function node(){
 return {children:[],hidden:false,textContent:'',dataset:{},
  append(...nodes){this.children.push(...nodes)},prepend(...nodes){this.children.unshift(...nodes)},
  replaceChildren(...nodes){this.children=nodes},contains(n){return this===n||this.children.some(c=>c.contains(n))},
  removeAttribute(){},getContext(){return {translate(){},scale(){}}}
 }
}
const day=86400000,base=Date.UTC(2000,0,1);
const state=create(base),world=expand(region(simulate(0)),0,()=>{});
world.syncFronts(state.firms);
function naturalEntry(){
 const ids=[...Array.from({length:9},(_,i)=>'ginkgo-'+i),'civic-0','civic-5','civic-28','civic-31','civic-51'];
 for(const id of ids){
  const person=identity(id);
  for(let t=base;t<base+day;){
   const boundary=t+routinePhase(person,t).remainingMs;
   t=boundary+1;
   for(const offset of [1000,5000,10000]){
    const before=boundary-offset,after=boundary+12000;
    const original=locate(world,person,before,state.firms),inside=locate(world,person,after,state.firms);
    if(original?.room!=='street'||!inside?.room||inside.room==='street'||inside.entrance!==inside.room||
       original.destination!==inside.destination||!Array.isArray(inside.door)||!inside.door.every(Number.isFinite))continue;
    const observer={room:'street',x:original.x,y:original.y};
    if(nearbyRoutineReply(world,original,before,state.firms,{},observer)&&
       !nearbyRoutineReply(world,original,after,state.firms,{},observer))
     return {original,inside,before,after}
   }
  }
 }
 throw Error('No verified existing NPC street→indoor transition on original world geometry')
}
const scenario=naturalEntry();
function fixture(){
 const {original,before}=scenario;
 const nodes=Object.fromEntries(['walkingAction','stopWatching','resumeWalk','walkingWith','walkLabel','body','title','visit','rides'].map(k=>[k,node()]));
 const $=k=>nodes[k];
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 let writes=0,followStarts=0,readRefreshes=0,enter=0;
 const data={me:{streetBonds:{}},now:before,firms:[]};
 const equipment=()=>{throw Error('Unexpected external or game action')};
 const ctx={
  world,locate,identity,nearbyRoutineReply,$,modal,world63OwnerPlay:true,document:{hidden:false,createElement:node},
  x:original.x,y:original.y,time:before,scope:'fixture-same-role',rejected:false,live:true,
  car:null,cab:null,passage:null,bridgeRide:null,silverRide:null,coastRide:null,cycleRide:null,path:[],nav:'',
  nearbyEntrance:'',society:{tradeSnapshot:()=>data,live:()=>ctx.live,visualReturnScope:()=>ctx.scope,
   residentAgeTime:()=>ctx.time,sceneTime:()=>ctx.time,npcWorldTime:()=>ctx.time,sessionRejected:()=>ctx.rejected,
   refreshResidents:()=>readRefreshes++,compete:()=>{writes++;return equipment()}},
  online:{routines:()=>({}),refresh:equipment},companyList:state.firms,inDetention:()=>false,paused:()=>false,
  indoor:()=>false,roomKey:()=>'street',button:(label,onclick)=>({...node(),textContent:label,onclick}),
  stop:()=>followStarts++,clearInput(){},residentProfile:()=>({}),figure(){},profileLine:()=>'成人',
  book:{contacts:{},flowers:0},daily:{},social(){},streetInvite:()=>null,errandChoice:()=>null,
  availableTopics:()=>[],favorite:()=>0,hobbies:[{name:'游戏活动',action:'活动'}],
  near:()=>ctx.nearbyEntrance,route:equipment,interact:()=>enter++,tell(){},gear:null
 };
 const app=new Function('ctx','with(ctx){'+followRuntime+opening+';return {greet,updateWalk,watched:()=>watching?.id}}')(ctx);
 app.greet(original);
 const follow=$('rides').children.find(b=>b.textContent==='跟着走');
 assert.ok(modal.open&&follow);
 return {app,follow,modal,$,ctx,writes:()=>writes,followStarts:()=>followStarts,readRefreshes:()=>readRefreshes,enter:()=>enter}
}

test('original button does not start a new follow when the real NPC has already entered a building',()=>{
 const f=fixture(),starts=f.followStarts();
 assert.equal(locate(world,scenario.original,scenario.after,state.firms).room,scenario.inside.room);
 assert.notEqual(scenario.inside.room,'street');
 f.ctx.time=scenario.after;f.follow.onclick();
 assert.equal(f.app.watched(),undefined);assert.equal(f.followStarts(),starts);
 assert.equal(f.modal.open,true);assert.match(f.$('body').textContent,/重新交谈后再跟随/);
 assert.equal(f.readRefreshes(),0);assert.equal(f.writes(),0)
});

test('a still-present game NPC starts the original follow; later indoor destination and original door guard remain',()=>{
 const f=fixture();
 f.follow.onclick();assert.equal(f.app.watched(),scenario.original.id);assert.equal(f.modal.open,false);
 f.ctx.time=scenario.after;[f.ctx.x,f.ctx.y]=scenario.inside.door;
 f.ctx.nearbyEntrance='not-the-original-door';f.app.updateWalk(400);
 assert.equal(f.$('walkingWith').hidden,false);
 assert.equal(f.$('walkLabel').textContent,scenario.inside.name+' · '+scenario.inside.activity+' → '+scenario.inside.destination);
 assert.equal(f.enter(),0);
 f.ctx.nearbyEntrance=scenario.inside.room.split(':')[0];f.app.updateWalk(720);
 assert.equal(f.enter(),1);assert.equal(f.writes(),0)
});

test('a new role or a detached button does not inherit the old invitation to follow',()=>{
 const switched=fixture();switched.ctx.scope='fixture-another-role';switched.follow.onclick();
 assert.equal(switched.app.watched(),undefined);assert.equal(switched.modal.open,true);
 assert.match(switched.$('body').textContent,/无法确认/);assert.equal(switched.writes(),0);
 const detached=fixture();detached.$('rides').replaceChildren();detached.follow.onclick();
 assert.equal(detached.app.watched(),undefined);assert.equal(detached.modal.open,true);assert.equal(detached.writes(),0)
});
