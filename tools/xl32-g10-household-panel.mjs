// Private Playwright fixture. Render existing game tiles, lobbies and one
// approved nearby actor using server feet, never browser-submitted ones.
import {householdExperienceClient} from '../development/society/world63-household-demand-client.mjs';
import {drawHouseholdScene} from './xl32-g10-household-scene.mjs';
const get=id=>document.getElementById(id);
const paint=v=>drawHouseholdScene(get('scene'),v);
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
