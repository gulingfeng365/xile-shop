// Deterministic street-NPC activity traces. Positions stay owned by the
// existing routine, footfall and crowd samplers; this module only names the
// intent, anchors and speed bounds those samplers already follow.
import {metre} from './city2d-grid.js';
import {layout,pedestrianRoadPlace} from './city2d-streets.js';

export const INTENTS=['commute_work','commute_school','return_home','shop','lunch_errand','civic_visit','visit','travel','dwell','wait_transit'];
export const WALK_UNITS_PER_GAME_SECOND={min:18,max:38};
export const WALK_KMH={min:2.6,max:6.2};
export const COMMUTE_PACE=32;
export const DAY_SECONDS=1728;

const activityIntent=[
 [/午餐|面包房|买午餐/, 'lunch_errand'],
 [/买饭|选购|购物|采购|买食材|买鲜奶|超市|商店/, 'shop'],
 [/上学|放学|在校|上课|校园/, 'commute_school'],
 [/通勤|交班|上班|在岗|工作|求职|代班|轮班/, 'commute_work'],
 [/回家|在家|晚饭|门口/, 'return_home'],
 [/探访|探亲|亲友/, 'visit'],
 [/跨聚居点|出行|赶路/, 'travel'],
 [/市政|办事|大厅|医院|复诊|学校|图书|站务|参观|写生|长椅|画/, 'civic_visit'],
 [/候车|站牌|等车|等人/, 'wait_transit']
];

export function intentFromActivity(activity,fallback='dwell'){
 if(typeof activity!=='string'||!activity)return fallback;
 for(const [pattern,intent] of activityIntent)if(pattern.test(activity))return intent;
 return fallback;
}

export function walkKmh(unitsPerGameSecond){
 if(!Number.isFinite(unitsPerGameSecond)||unitsPerGameSecond<0)return NaN;
 return unitsPerGameSecond/metre*3.6;
}

export function clampWalkSpeed(speed){
 const n=Number(speed);
 if(!Number.isFinite(n))return WALK_UNITS_PER_GAME_SECOND.min;
 return Math.min(WALK_UNITS_PER_GAME_SECOND.max,Math.max(WALK_UNITS_PER_GAME_SECOND.min,n));
}

export function sidewalkOffset(tile){
 const {cy}=layout(tile||{});
 return {north:cy-80,south:cy+80,cy};
}

export function onRoadway(tile,x,y){
 return pedestrianRoadPlace(tile,x,y)==='road';
}

export function inspectActivity(person,now=0){
 if(!person||typeof person!=='object')return null;
 const intent=person.intent||intentFromActivity(person.activity,person.commuting?'commute_work':'dwell');
 const progress=Number.isFinite(person.progress)?person.progress:
  Number.isFinite(person.remaining)&&person.remaining>=0?null:0;
 return {
  id:person.id??null,
  role:person.job??person.role??null,
  home:person.home??null,
  workplace:person.workplace??null,
  intent,
  phase:person.phase??person.activity??null,
  origin:person.origin??null,
  destination:person.destination??null,
  progress:Number.isFinite(person.progress)?person.progress:progress,
  x:person.x,y:person.y,room:person.room??'street',
  now:Number.isFinite(now)?now:0
 };
}

export function annotateAmbient(person,tile,trip){
 if(!person)return person;
 const home=trip.home,workplace=trip.workplace,shop=trip.shop;
 return Object.assign(person,{
  intent:trip.intent,
  phase:trip.phase,
  origin:trip.origin,
  destination:trip.destination,
  progress:trip.progress,
  home,workplace,shop,
  role:person.job,
  purpose:trip.purpose
 });
}

export function purposeTrip(seconds,length,speed,seed,anchors,scale=1){
 const pace=clampWalkSpeed(speed);
 const day=DAY_SECONDS,local=((seconds+576)%day+day)%day;
 const hash=Math.imul((seed|0)+17,2654435761)>>>0;
 // The appointment stays in the local day. Only the duration of
 // physical travel changes with the calendar to motion ratio.
 const travel=scale===1?Math.max(8,Math.ceil(Math.max(1,length)/pace)):Math.max(1,length)/pace*scale;
 const out=72*6+hash%280;
 const lunch=72*11+hash%90;
 const back=72*16+(hash>>>9)%220;
 const shopOpen=anchors?.shopOpen!==false;
 const lunchTravel=scale===1?Math.max(6,Math.ceil(travel*0.6)):travel*.35;
 let f=0,dir=1,moving=false,intent='return_home',phase='在家休息',purpose='回家休息';
 let origin=anchors.home,destination=anchors.home;
 const lunchEnd=lunch+lunchTravel*2+36;
 if(local<out||local>=Math.min(day,back+travel)){
  f=0;intent='return_home';phase='在家休息';purpose='回家休息';
  origin=anchors.home;destination=anchors.home;
 }else if(local<out+travel){
  f=(local-out)/travel;moving=true;intent=anchors.morningIntent;phase=anchors.morningPhase;
  purpose=anchors.morningPurpose;origin=anchors.home;destination=anchors.work;
 }else if(shopOpen&&lunch>out+travel&&lunchEnd<back&&local>=lunch&&local<lunch+lunchTravel){
  f=1-(local-lunch)/lunchTravel*0.35;dir=-1;moving=true;intent='shop';phase='出门购物';
  purpose='去商店办事';origin=anchors.work;destination=anchors.shop;
 }else if(shopOpen&&lunch>out+travel&&lunchEnd<back&&local<lunch+lunchTravel+36&&local>=lunch+lunchTravel){
  f=0.65;intent='shop';phase='在店停留';purpose='在商店停留';
  origin=anchors.shop;destination=anchors.shop;
 }else if(shopOpen&&lunch>out+travel&&lunchEnd<back&&local<lunchEnd&&local>=lunch+lunchTravel+36){
  f=0.65+(local-(lunch+lunchTravel+36))/lunchTravel*0.35;moving=true;intent='commute_work';
  phase='购物后回岗';purpose='返回工作地点';origin=anchors.shop;destination=anchors.work;
 }else if(local>=back&&local<back+travel){
  f=1-(local-back)/travel;dir=-1;moving=true;intent='return_home';phase='回家';
  purpose='下班回家';origin=anchors.work;destination=anchors.home;
 }else{
  f=1;intent=anchors.workIntent;phase=anchors.workPhase;purpose=anchors.workPurpose;
  origin=anchors.work;destination=anchors.work;
 }
 const step=moving?Math.sin(local*10/scale)*2.4:0;
 return {f:Math.min(1,Math.max(0,f)),dir,step,moving,intent,phase,purpose,origin,destination,
  progress:Math.min(1,Math.max(0,f)),home:anchors.home,workplace:anchors.work,shop:anchors.shop,
  travel,pace};
}

export function tileAnchors(tile){
 const lots=tile?.lots||[];
 const named=use=>lots.find(lot=>lot.use===use&&lot.name&&!lot.closed);
 const home=named('residential')?.name||tile?.place?.area?.name||(!tile?.key?'银杏路小院':'住所');
 const work=named('office')?.name||named('civic')?.name||named('education')?.name||named('healthcare')?.name||
  tile?.lots?.[0]?.name||(!tile?.key?'银行街口':'工作地点');
 const shopLot=named('retail');
 const shop=shopLot?.name||(!tile?.key?'喜乐超市':'商店');
 const civic=named('civic')?.name||named('healthcare')?.name||work;
 return {home,work,shop,civic,shopOpen:!!shopLot||!tile?.key,
  morningIntent:'commute_work',morningPhase:'出门通勤',morningPurpose:'前往工作地点',
  workIntent:'commute_work',workPhase:'在岗',workPurpose:'在工作地点办事'};
}

export function roleAnchors(tile,role){
 const base=tileAnchors(tile);
 if((role==='errand'||role==='retail')&&base.shopOpen)return {...base,work:base.shop,shopOpen:false,morningIntent:'shop',morningPhase:'出门购物',
  morningPurpose:'去商店办事',workIntent:'shop',workPhase:'店内办事',workPurpose:'在商店停留'};
 if(role==='civic'||role==='healthcare'||role==='visit')return {...base,morningIntent:'civic_visit',
  morningPhase:'前往办事',morningPurpose:'去公共场所办事',workIntent:'civic_visit',
  workPhase:'办事停留',workPurpose:'在办事地点停留',work:base.civic};
 if(role==='wait')return {...base,morningIntent:'wait_transit',morningPhase:'前往车站',
  morningPurpose:'去车站候车',workIntent:'wait_transit',workPhase:'候车',workPurpose:'在车站候车'};
 if(role==='education'||role==='classmate'||role==='teacher'||role==='student')return {...base,work:tile?.lots?.find(l=>l.use==='education')?.name||'学校',
  morningIntent:'commute_school',morningPhase:'上学通勤',morningPurpose:'前往学校',
  workIntent:'commute_school',workPhase:'在校上课',workPurpose:'在学校上课'};
 return base;
}
