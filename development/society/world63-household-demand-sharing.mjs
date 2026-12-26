// Private synthetic family only. A second, real shop item can be carried
// home after a co-resident returns empty-handed. The buyer never decides
// the recipient's reply. All goods and invitations stay with the existing
// shop, social, leisure, inventory, event and banking owners.
import {address} from '../../site/city2d-jobs.js';
import {localDay,hobbies} from '../../site/city2d-leisure.js';
import {isWeekendAt} from '../../site/city2d-settlement-population.js';
import {readState,writeState} from './storage.mjs';
import {readClock} from './worker.mjs';
import {act,quote} from './model.mjs';
import {walkingPresenceSince} from './presence.mjs';
import {recordSocietyReceipt} from '../freedom/shark/world-events.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {journeyBinding,verifyHouseholdProof,requireHousehold as check} from './world63-household-demand-family.mjs';
import {householdDemandScope,key,natural,planHouseholdBaskets} from './world63-household-demand-plan.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const success=q=>({scope:householdDemandScope,formal:false,ok:true,...q});
const failure=code=>({scope:householdDemandScope,formal:false,ok:false,code});
const parse=q=>{try{return JSON.parse(q)}catch{return null}};
const commands=['buyMeal','giftOffer','giftAccept','giftDecline','giftWithdraw','eatMeal','invite','accept','decline','withdraw'];
const donorOps=['buyMeal','giftOffer','giftWithdraw','invite','withdraw'];
function intent(q){
 const fields=['operation','requestId','expectedVersion','expectedWorldMs','expectedHouseholdRevision',
  'expectedLifecycleRevision','expectedVisit'];
 check(q&&Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k))&&commands.includes(q.operation)&&
  key(q.requestId)&&/^[A-Za-z0-9-]{16,64}$/.test(q.requestId)&&natural(q.expectedVersion,1)&&natural(q.expectedWorldMs)&&
  natural(q.expectedHouseholdRevision,1)&&natural(q.expectedLifecycleRevision)&&key(q.expectedVisit),'invalid-sharing-intent');
 return Object.fromEntries(fields.map(k=>[k,q[k]]));
}
function pairOf(proof,actor,authority,s,v){
 const {h,members}=verifyHouseholdProof(proof,actor,v.version,s.now,authority);
 const g=proof.homeVisit,day=localDay(s.now);
 check(g?.source==='approved-synthetic-family-visit'&&g.approved===true&&g.epoch===proof.epoch&&
  key(g.id)&&/^[A-Za-z0-9-]{16,64}$/.test(g.id)&&g.city===h.city&&g.districtId===h.districtId&&g.home===h.home&&
  g.buyer===h.holder&&g.buyer!==g.guest&&[g.buyer,g.guest].includes(actor)&&g.currency===v.currency&&natural(g.price,1)&&
  g.day===day&&natural(g.from)&&natural(g.until,g.from+1)&&g.from<=s.now&&s.now<g.until,'visit-not-approved');
 const pair=[g.buyer,g.guest].map(id=>{
  const row=members.find(q=>q.m.actor===id),m=row?.m,c=m?.consent.visit,p=s.people[id],t=s.householdTrips?.[id];
  check(row?.c.age>=18&&c?.id===g.id&&g.roster===m.consent.roster&&c.meal===true&&p?.cid===m.cid&&
   p.generation===m.generation&&!p.work&&!p.assignment&&!p.tram&&!p.incident&&!p.suspended&&
   (!t||t.binding===journeyBinding(proof.epoch,h,m)&&t.localId===m.localId),'visit-consent-required');
  return {id,m,c,p,t,role:v.roles[h.members.indexOf(m)]};
 });
 const [buyer,guest]=pair;
 check(buyer.c.peerCid===guest.m.cid&&guest.c.peerCid===buyer.m.cid,'visit-consent-required');
 return {h,g,pair,buyer,guest,day};
}
const atHome=(t,day)=>t?.day===day&&['consumed','home'].includes(t.phase)&&!t.pendingMeal&&
 t.motion?.crossedDoors>=4&&t.motion.room===t.motion.visitedRooms[0]&&t.motion.room===t.motion.visitedRooms.at(-1)&&
 same(t.motion.position,t.origin);
const count=p=>p.bag?.[6]??0;
function choices(ctx){
 const {s,v,day,pair,buyer:b,guest:a,g,records:r,account,firm,shop,actor,atCounter}=ctx;
 const token=b.m.consent,price=quote(shop),extra=r.buyMeal;
 const wants=a.p.energy<85&&!count(a.p)&&atHome(a.t,day)&&a.t.mealDay!==day;
 const home=pair.every(q=>atHome(q.t,day)&&['at-home','retired-at-home','leave'].includes(q.role.activity))&&
  b.t.motion.room===a.t.motion.room&&Math.hypot(b.t.origin[0]-a.t.origin[0],b.t.origin[1]-a.t.origin[1])<=155;
 const hobby=natural(g.hobby,0,hobbies.length-1)&&pair.every(q=>q.c.hobby===g.hobby);
 const ready=home&&pair.every(q=>q.t.mealDay===day&&!count(q.p)&&(q.p.health??100)>=100)&&isWeekendAt(s.now)&&hobby;
 const done=!!r.accept;
 const offers=[{key:'shared-activity',category:'leisure',stock:Number(ready&&!done),price:0,open:true,currency:v.currency}];
 const leisure=planHouseholdBaskets({claims:[{key:'pair',count:1,wallet:{currency:v.currency,available:0,paidIncome:0,
  protected:0,limit:0},needs:{leisure:Number(hobby&&!done&&isWeekendAt(s.now))}}],offers}).totals.leisure;
 let state,actions=[];
 if(!extra){
  if(!wants)state='no-unserved-return';
  else if(!atCounter||actor!==b.id)state='waiting-for-checkout';
  else if(!shop.open||shop.sealed||!shop.stock)state='sold-out-or-closed';
  else if(g.price!==price)state='meal-price-changed';
  else if(account.frozen||!token.allowOwnFood||!natural(b.c.maxExtraMeal,price)||
   v.paidForFoodToday+price>token.maxDailyFood||account.deposit-price<token.protect+v.housing.renewalReserve||
   v.medical.needed)state='preserve-household-budget';
  else {state='one-extra-available';actions=['buyMeal']}
 }else if(!r.giftOffer){
  if(!home||b.t.mealDay!==day)state='finish-return-and-own-meal';
  else if(!wants||count(b.p)!==1)state='meal-unavailable';
  else {state='can-offer';actions=['giftOffer']}
 }else if(r.giftDecline||r.giftWithdraw)state='meal-cancelled';
 else if(!r.giftAccept){
  const out=b.p.outgoingGift,inc=a.p.incomingGift;
  if(!home||out?.offer!==r.giftOffer.request_id||out.peer!==a.id||out.item!==6||out.until<=s.now||
   inc?.offer!==out.offer||inc.item!==6||inc.peer!==b.id||inc.until!==out.until)state='meal-offer-ended';
  else {state='meal-offered';actions=['giftWithdraw','giftDecline',...(wants&&count(b.p)===1?['giftAccept']:[])]}
 }else if(!r.eatMeal){
  if(!home||count(a.p)!==1||a.p.energy>=100||a.t.mealDay===day)state='meal-unavailable';
  else {state='meal-in-bag';actions=['eatMeal']}
 }else if(done)state='practiced-together';
 else if(r.decline||r.withdraw)state='activity-cancelled';
 else if(!ready)state='both-fed';
 else if(!r.invite){
  if(pair.some(q=>q.p.leisure?.active?.until>s.now||q.p.leisure?.skills?.[g.hobby]?.shared===day))state='already-busy';
  else {state='can-invite';actions=['invite']}
 }else{
  const left=b.p.social?.[a.spot?.alias],right=a.p.social?.[b.spot?.alias];
  if(left?.index!==g.hobby||right?.index!==g.hobby||left.incoming||!right.incoming||left.until!==right.until||
   left.until<=s.now||left.at!==r.invite.world_ms)state='invitation-ended';
  else {state='invited';actions=['accept','decline','withdraw']}
 }
 actions=actions.filter(op=>donorOps.includes(op)===(actor===b.id));
 return {state,actions,leisure,price,firm};
}
function fresh(q,after){
 const spot=q.spot,t=q.t;
 return !!spot&&spot.room===t?.motion?.room&&spot.vehicle===0&&spot.seen>after&&key(spot.alias)&&
  same([spot.x,spot.y],t.motion.position);
}
function execute(ctx,r){
 const {actor,buyer:b,guest:a,s,day,g,firm,h,proof,shop,records,me,peer}=ctx;
 const op=r.operation,shared=op!=='buyMeal'&&op!=='eatMeal',after=shared?Date.now()-3500:walkingPresenceSince();
 const needed=shared?[me,peer]:[me];
 check(needed.every(q=>fresh(q,after)),'fresh-personal-presence-required');
 const quantity=count(b.p)+count(a.p),energy=a.p.energy,cash=shop.cash,stock=shop.stock;
 const command=op==='buyMeal'?{type:'shop',firm,price:g.price}:op==='eatMeal'?{type:'eat'}:
  {type:'social',op,alias:peer.spot.alias};
 if(op==='giftOffer')command.item=6;
 if(['giftAccept','giftDecline','giftWithdraw'].includes(op))command.offer=records.giftOffer.request_id;
 if(op==='invite')command.index=g.hobby;
 if(['accept','decline','withdraw'].includes(op))command.until=me.p.social[peer.spot.alias].until;
 command.request=r.requestId;command.householdSharing={scope:householdDemandScope,epoch:proof.epoch,
  householdId:h.id,cid:me.m.cid,generation:me.m.generation,intent:r};
 const acceptedGift=op==='giftAccept'?a.p.incomingGift.item:undefined;
 const delta=act(s,actor,command,null,me.spot,shared?[peer.spot]:[]);
 const e=recordSocietyReceipt(s,{actor,command,delta,worldMs:s.now,acceptedGift});
 const buying=op==='buyMeal',eating=op==='eatMeal';
 check(delta===(buying?-g.price:0)&&shop.cash===cash-delta&&natural(shop.cash)&&
  shop.stock===stock-Number(buying)&&count(b.p)+count(a.p)===quantity+Number(buying)-Number(eating),
  'unbalanced-household-meal');
 if(buying)check(e?.kind==='item.purchased'&&e.data.amountMinor===-delta&&count(b.p)===2,'extra-meal-not-confirmed');
 if(op==='giftAccept')check(e?.kind==='gift.received'&&e.data.item===6&&!count(b.p)&&count(a.p)===1,'gift-not-confirmed');
 if(eating){
  check(a.p.energy===Math.min(100,energy+35)&&!count(a.p),'meal-not-consumed');
  a.t.phase='consumed';a.t.mealDay=day;
 }
 if(op==='accept')check([a,b].every(q=>q.p.leisure?.skills?.[g.hobby]?.shared===day&&
  q.p.leisure.active?.open===false&&q.p.leisure.active.room===q.spot.room),'activity-not-confirmed');
 return {command,delta,shared,needed};
}
export function openHouseholdSharing(context,authority){
 const owner=openHouseholdDemand(context,authority),{actor,env}=context,db=env.XILE_DB;
 const first=(sql,...params)=>db.prepare(sql).bind(...params).first();
 async function read(){
  const {state:s,version,previous}=await readState(db),clock=await readClock(env);
  const proof=structuredClone(await context.readProof({version,worldMs:clock.worldMs})),v=await owner.view();
  check(v.ok,v.code);check(v.version===version&&v.worldMs===s.now&&clock.worldMs===s.now&&!clock.paused,'stale-visit');
  const pair=pairOf(proof,actor,authority,s,v),{h,g,buyer:b,guest:a}=pair,firm=h.city*12+6;
  const shop=s.firms[firm],site=address(h.city,6);
  check(shop?.city===h.city&&shop.sector===6&&natural(shop.stock)&&natural(shop.cash)&&
   proof.outlets.some(o=>o.door===site.id),'unverified-food-source');
  const account=await first('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?',b.id);
  check(natural(account?.deposit)&&[0,1].includes(account.frozen),'unverified-buyer');
  for(const q of pair.pair)q.spot=await first('SELECT actor,alias,room,x,y,vehicle,seen FROM society_presence WHERE actor=?',q.id);
  const {results}=await db.prepare(`SELECT actor,request_id,command,world_ms,version,delta FROM society_receipts
   WHERE actor IN (?,?) AND version<=? AND world_ms BETWEEN ? AND ? AND CASE WHEN json_valid(command)
   THEN json_extract(command,'$.householdSharing.intent.expectedVisit')=? ELSE 0 END ORDER BY version LIMIT 16`)
   .bind(b.id,a.id,version,g.from,s.now,g.id).all();
  const records=Object.create(null);
  for(const row of results){
   const cmd=parse(row.command),stamp=cmd.householdSharing,r=stamp.intent,op=r.operation;
   const who=donorOps.includes(op)?b:a;
   check(commands.includes(op)&&!records[op]&&stamp.scope===householdDemandScope&&stamp.epoch===proof.epoch&&
    stamp.householdId===h.id&&stamp.cid===who.m.cid&&stamp.generation===who.m.generation&&who.id===row.actor&&
    r.expectedVersion===row.version-1&&r.expectedWorldMs===row.world_ms&&r.expectedHouseholdRevision===h.revision&&
    localDay(row.world_ms)===g.day&&cmd.request===row.request_id&&r.requestId===row.request_id&&
    (op==='buyMeal'?cmd.type==='shop'&&cmd.firm===firm&&cmd.price===g.price&&row.delta===-g.price:
     row.delta===0&&(op==='eatMeal'?cmd.type==='eat':cmd.type==='social'&&cmd.op===op)),'unverified-visit-receipt');
   records[op]=row;
  }
  const t=b.t;
  const atCounter=t?.phase==='purchased'&&t.day===g.day&&t.pendingMeal&&t.reason==='shopping'&&
   t.destination===site.id&&t.motion.room===site.id+':1'&&t.motion.crossedDoors===2&&
   same(t.motion.position,[420,290])&&count(b.p)===1&&v.paidForFoodToday>0&&
   s.worldEventRelay?.events?.some(e=>e.source===JSON.stringify([b.id,t.purchase])&&e.kind==='item.purchased'&&
    e.actor===b.id&&e.data.firm===firm&&e.data.amountMinor===v.paidForFoodToday&&localDay(e.worldMs)===g.day);
  const ctx={actor,s,version,previous,proof,clock,v,...pair,account,shop,firm,records,atCounter,
   me:actor===b.id?b:a,peer:actor===b.id?a:b};
  const {state,actions,leisure,price}=choices(ctx);
  ctx.result=success({state,actions,version,worldMs:s.now,visit:g.id,householdRevision:h.revision,
   lifecycleRevision:proof.lifecycleRevision,currency:v.currency,price,stock:shop.stock,leisure,
   sharedMealPurchased:!!records.buyMeal,sharedMealAccepted:!!records.giftAccept,sharedMealEaten:!!records.eatMeal});
  return ctx;
 }
 async function confirm(ctx){
  const proof=await context.readProof({version:ctx.version,worldMs:ctx.clock.worldMs}),clock=await readClock(env);
  openHouseholdDemand(context,authority);
  check(env.XILE_DB===db&&same(ctx.proof,proof)&&same(ctx.clock,clock),'visit-authority-changed');
 }
 async function view(){
  try{
   const ctx=await read();await confirm(ctx);
   check((await db.prepare('SELECT version FROM society_world').first())?.version===ctx.version,'stale-visit');
   return ctx.result;
  }catch(e){return failure(e.householdCode??'visit-unavailable')}
 }
 async function replay(ctx,r){
  const row=await first('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?',actor,r.requestId);
  if(!row)return null;
  const stamp=parse(row.command)?.householdSharing;
  check(stamp?.epoch===ctx.proof.epoch&&stamp.householdId===ctx.h.id&&stamp.cid===ctx.me.m.cid&&
   stamp.generation===ctx.me.m.generation&&ctx.g.id===r.expectedVisit&&same(stamp.intent,r),'visit-request-conflict');
  return success({version:row.version,replayed:true});
 }
 async function apply(q){
  try{
   const r=intent(q),ctx=await read(),prior=await replay(ctx,r);
   if(prior){await confirm(ctx);return prior}
   const {version,s,result,g,h,proof,previous,firm,account,buyer,pair}=ctx;
   check(version===r.expectedVersion&&s.now===r.expectedWorldMs&&g.id===r.expectedVisit&&
    h.revision===r.expectedHouseholdRevision&&proof.lifecycleRevision===r.expectedLifecycleRevision,'stale-visit');
   check(result.actions.includes(r.operation),'visit-action-not-available');
   const {command,delta,shared,needed}=execute(ctx,r);
   const people=JSON.stringify(pair.map(q=>[q.id,previous.get('people/'+q.id)]));
   const locations=JSON.stringify(needed.map(({spot:p})=>[p.actor,p.alias,p.room,p.x,p.y]));
   await confirm(ctx);
   const insert=db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN
    (SELECT count(*) FROM anchor)=1 AND EXISTS(SELECT 1 FROM society_receipts WHERE actor='' AND version=1 AND request_id=?
     AND command='synthetic-household-fixture' AND delta=0)
    AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE name='household_trial_meta')
    AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN ('society_guard','society_post'))=2
    AND NOT EXISTS(SELECT 1 FROM users WHERE id!=username OR password_hash!='' OR password_salt!='' OR created_at!='')
    AND EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=? AND frozen=? AND deposit=?)
    AND NOT EXISTS(SELECT 1 FROM json_each(?) m LEFT JOIN society_entities p ON p.kind='people'
     AND p.entity_id=json_extract(m.value,'$[0]') WHERE p.body IS NULL OR p.body!=json_extract(m.value,'$[1]'))
    AND NOT EXISTS(SELECT 1 FROM json_each(?) q LEFT JOIN society_presence p ON p.actor=json_extract(q.value,'$[0]')
     WHERE p.alias IS NULL OR p.alias!=json_extract(q.value,'$[1]') OR p.room!=json_extract(q.value,'$[2]')
      OR p.x!=json_extract(q.value,'$[3]') OR p.y!=json_extract(q.value,'$[4]') OR p.vehicle!=0 OR p.seen<=?)
    AND EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND body=?)
    THEN ? ELSE NULL END,?)`).bind(actor,r.requestId,JSON.stringify(command),delta,proof.epoch,buyer.id,
     account.frozen,account.deposit,people,locations,shared?Date.now()-3500:walkingPresenceSince(),
     String(firm),previous.get('firms/'+firm),version+1,s.now);
   try{await db.batch([insert,...writeState(db,s,version+1,previous)])}
   catch{return await replay(ctx,r)??failure('atomic-visit-conflict')}
   return success({version:version+1,replayed:false});
  }catch(e){return failure(e.householdCode??'visit-unavailable')}
 }
 return Object.freeze({view,apply});
}
