// Fictional sample. Integer points, game-local minutes. No live dependencies.
export const RULESET='ginkgo-work-preview/1';
export const PEOPLE=Object.freeze({neighbor:{name:'街坊领班',pay:76,toHome:0,walks:true},commuter:{name:'跨区店员',pay:58,toHome:6,walks:false}});
export const SHIFTS=Object.freeze({early:{label:'提前打烊',close:1370},taxi:{label:'保留夜班，报销返程',close:1410},neighbor:{label:'调本地领班顶班',close:1410}});
export const DELIVERY=Object.freeze({standard:{label:'常规仓配',fee:12,driver:9,loader:5},express:{label:'加急仓配',fee:25,driver:15,loader:8}});
export const SCENARIOS=Object.freeze([
 {label:'平日夜班',lastBus:1375,standardArrival:1345,demandEarly:11,demandLate:12},
 {label:'末班车提前',lastBus:1350,standardArrival:1355,demandEarly:16,demandLate:7},
 {label:'南湾港卸货延误',lastBus:1375,standardArrival:1405,demandEarly:15,demandLate:18},
 {label:'周末市集',lastBus:1400,standardArrival:1350,demandEarly:26,demandLate:20},
 {label:'夜雨与低客流',lastBus:1375,standardArrival:1390,demandEarly:8,demandLate:5}
]);
const PRICE=13,WHOLESALE=5,TAXI=22,RESTOCK_COST=130;
const ok=(v,why)=>{if(!v)throw Error(why);};
const keys=['store','warehouse','customers','worker','driver','loader','transport'];
export const formatClock=(m)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const int=(v,l,h)=>Number.isSafeInteger(v)&&v>=l&&v<=h;
const clone=x=>JSON.parse(JSON.stringify(x));
const snapshot=x=>Object.freeze(x);
const fresh=()=>({version:RULESET,revision:0,day:0,storeStock:13,warehouseStock:180,rack:false,ledger:{store:550,warehouse:840,customers:2200,worker:0,driver:0,loader:0,transport:0},receipts:[]});
export const createRun=fresh;
export function validateRun(x){
 if(!x||x.version!==RULESET||!int(x.revision,0,500)||x.day!==x.revision||!int(x.storeStock,0,500)||!int(x.warehouseStock,0,1000)||
    typeof x.rack!=='boolean'||!x.ledger||!keys.every(k=>int(x.ledger[k],0,100000))||
    keys.reduce((n,k)=>n+x.ledger[k],0)!==3590||!Array.isArray(x.receipts)||x.receipts.length!==x.revision)return false;
 return true;
}
export function projectDay(run,input){
 ok(validateRun(run),'invalid-save');
 ok(input&&Object.hasOwn(SHIFTS,input.shift)&&Object.hasOwn(DELIVERY,input.delivery)&&int(input.order,0,40)&&typeof input.expand==='boolean','invalid-choice');
 const sc=SCENARIOS[run.day%SCENARIOS.length],mode=SHIFTS[input.shift],courier=DELIVERY[input.delivery];
 ok(!input.expand||(!run.rack&&run.day>=2),'expansion-not-available');
 const ledger={...run.ledger},moves=[];
 function move(from,to,cents,note){
  ok(int(cents,0,100000)&&ledger[from]>=cents,'insufficient:'+from+':'+note);
  if(cents===0)return;ledger[from]-=cents;ledger[to]+=cents;moves.push({from,to,amount:cents,note});
 }
 if(input.expand)move('store','warehouse',RESTOCK_COST,'添置货架');
 const rack=run.rack||input.expand,capacity=rack?66:44;
 let close=mode.close,wage=0,returnTransport='',arrival=null;
 const staff=input.shift==='neighbor'?PEOPLE.neighbor:PEOPLE.commuter;
 let taxi=0;
 if(staff.walks)returnTransport='步行回家';
 else if(close+staff.toHome<=sc.lastBus)returnTransport='赶上末班公交';
 else if(input.shift==='taxi'){taxi=TAXI;returnTransport='门店承担返程车费';}
 else {close=sc.lastBus-staff.toHome;returnTransport='提前打烊以赶上末班公交';}
 wage=Math.ceil(staff.pay*Math.max(0,close-1260)/150);
 move('store','worker',wage,'店员夜班工资');move('store','transport',taxi,'返程报销');
 const ordered=input.order,filled=Math.min(ordered,run.warehouseStock);
 if(filled>0){
  arrival=input.delivery==='express'?Math.max(1295,sc.standardArrival-55):sc.standardArrival;
  move('store','warehouse',filled*WHOLESALE+courier.fee,'采购和配送');
  move('warehouse','driver',courier.driver,'司机运费分账');move('warehouse','loader',courier.loader,'仓库拣货工资');
 }
 let stock=run.storeStock,loaded=0,backroom=0,sales=0,missed=0;
 for(const [time,n] of [[1335,sc.demandEarly],[1378,sc.demandLate]]){
  if(arrival!==null&&arrival<close&&arrival<=time&&backroom===0&&loaded===0){loaded=Math.min(filled,Math.max(0,capacity-stock));stock+=loaded;backroom=filled-loaded;}
  if(time>=close){missed+=n;continue;}
  const buy=Math.min(n,stock,Math.floor(ledger.customers/PRICE));stock-=buy;sales+=buy;missed+=n-buy;move('customers','store',buy*PRICE,'顾客结账');
 }
 if(filled&&loaded+backroom===0){if(arrival>=close)backroom=filled;else{loaded=Math.min(filled,Math.max(0,capacity-stock));stock+=loaded;backroom=filled-loaded;}}
 if(backroom&&arrival<close){const moved=Math.min(backroom,Math.max(0,capacity-stock));stock+=moved;backroom-=moved;}
 const demand=sc.demandEarly+sc.demandLate;
 const returned=backroom;
 if(returned)move('warehouse','store',returned*WHOLESALE,'退回货架放不下的库存');
 const summary={scenario:sc.label,lastBus:sc.lastBus,close,returnTransport,staff:staff.name,wage,taxi,
  arrival,ordered,filled,delivered:filled-returned,returned,missed,sales,demand,net:ledger.store-run.ledger.store,endStock:stock,rack,capacity,moves};
 const next={...run,day:run.day+1,revision:run.revision+1,ledger,storeStock:stock,warehouseStock:run.warehouseStock-filled+returned,rack};
 ok(next.storeStock===run.storeStock+summary.delivered-summary.sales,'inventory-invariant');
 ok(keys.reduce((n,k)=>n+ledger[k],0)===3590,'ledger-invariant');
 return {summary,next};
}
export function commitDay(run,input,operationId,expectedRevision){
 ok(typeof operationId==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(operationId),'operation-id');
 ok(validateRun(run)&&input,'invalid-save');
 const key=JSON.stringify([input.shift,input.delivery,input.order,input.expand]),last=run.receipts.find(r=>r.operationId===operationId);
 if(last){ok(last.intent===key,'operation-reused');return {run,summary:clone(last.summary),replayed:true};}
 ok(expectedRevision===run.revision,'stale-preview');ok(run.day<500,'simulation-limit');
 const {summary,next}=projectDay(run,input);
 next.receipts=[...run.receipts,{operationId,intent:key,summary:clone(summary)}];
 ok(validateRun(next),'invalid-next-state');
 return {run:clone(next),summary,replayed:false};
}
