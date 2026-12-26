// Private Playwright fixture. Render existing game tiles, lobbies and one
// approved nearby actor using server feet, never browser-submitted ones.
import {householdExperienceClient} from '../development/society/world63-household-demand-client.mjs';
import {expand} from '../site/city2d-roam.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {blockArt,lobby,figure,fieldPhase} from '../site/city2d-art.js';
import {identity} from '../site/city2d-routine.js';
import {apartment} from '../site/city2d-atlas.js';
import {address} from '../site/city2d-jobs.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';

const world=expand(region(simulate(0)),0,()=>{}),home=apartment(660),work=address(home.city,6);
for(const loc of [home,work])world.at(loc.i*width,originY(loc.j));
const get=id=>document.getElementById(id),canvas=get('scene'),c=canvas.getContext('2d');
function paint(v){
 const {journey:j,scene:p}=v,room=j?.room??home.id+':1';
 c.save();
 if(room==='street'){
  const tile=world.at(j.x,j.y);
  if(!p||pedestrianRoadPlace(tile,j.x,j.y)==='road')throw Error('非步行位置');
  c.translate(300-j.x,200-j.y);
  const drawn=new Set();
  for(const dx of [-300,0,300])for(const dy of [-200,0,200]){
   const t=world.at(j.x+dx,j.y+dy);
   if(drawn.has(t.key))continue;
   drawn.add(t.key);
   c.drawImage(blockArt(t,false,1,fieldPhase(t,v.worldMs)),t.x,t.y,width,560+t.dy);
  }
 }else{
  const lot=world.venues.get(room.split(':')[0]);
  if(!lot)throw Error('门牌未核准');
  c.scale(600/840,400/560);
  c.drawImage(lobby(lot,lot.use==='retail'?'服务台':'住宅'),0,0,840,560);
 }
 if(p){
  if(!p.replaceRoutine||p.addedPopulation||identity(p.id)?.id!==p.id||
   p.room!==room||j.x!==p.x||j.y!==p.y||blocker(room,p.x,p.y,world,true))throw Error('角色身份或位置不匹配');
  c.lineWidth=3;c.strokeStyle='#087966';c.beginPath();c.ellipse(p.x,p.y,22,8,0,0,2*Math.PI);c.stroke();
  figure(c,p.x,p.y,'#17766f');
 }
 c.restore();canvas.dataset.room=room;canvas.dataset.actors=p?'1':'0';
}
const controls={
 idle:['depart','出门上班'],commuting:['walk','继续通勤'],'at-work':['work','到岗并完成班次'],
 paid:['counter','步行去柜台'],'to-counter':['walk','走到柜台'],'at-counter':['checkout','确认购买营养餐'],
 purchased:['return','带餐回家'],returning:['walk','继续回家'],home:['consume','用餐'],consumed:[null,'今日已完成']
};
const locations={idle:'住宅',commuting:'上班途中','at-work':'面包房 · 岗位',paid:'面包房 · 工资已到',
 'to-counter':'前往柜台','at-counter':'面包房 · 柜台',purchased:'面包房 · 已取餐',returning:'回家途中',home:'住宅',consumed:'住宅 · 已用餐'};
let last;
const button=get('next'),client=householdExperienceClient();
async function refresh(operation){
 button.disabled=true;
 try{
  if(operation==='work'){
   // This test harness owns its separate synthetic shift driver. The trial
   // never exposes employment commands, presence or clock controls.
   const paid=await fetch('/employment-fixture',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({version:last.version})});
   if(!paid.ok)throw Error('班次未确认');
  }
  const v=operation&&operation!=='work'?await client.act(operation):await client.view();
  if(!v.ok||v.formal!==false)throw Error(v.code||'未核实');
  paint(v);last=v;
  const phase=v.journey?.phase??'idle',state=phase==='at-work'&&v.paidIncomeToday?'paid':phase;
  get('where').textContent=locations[state];
  get('distance').textContent=(v.journey?.walkedMetres??0).toFixed(1)+' 米';
  get('income').textContent=v.paidIncomeToday+' 联邦币';
  get('food').textContent=v.meals+' 份';
  get('energy').textContent=v.energy+' / 100';
  get('needs').textContent=v.needs.food.needed+' 人';
  get('market').textContent='营养餐 '+v.offers[0].price+' 联邦币 · 余 '+v.offers[0].stock+' 份';
  const [op,label]=controls[state];
  button.textContent=label;button.disabled=!op;button.onclick=()=>refresh(op);
  document.body.dataset.phase=state;document.body.dataset.version=String(v.version);
 }catch(error){get('error').textContent=error.message;document.body.dataset.phase='failed'}
}
refresh();
