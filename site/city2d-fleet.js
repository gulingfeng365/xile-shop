import {wards} from './city2d-atlas.js';
import {catalog,extended} from './city2d-catalog.js';
import {territories} from './city2d-territories.js';
// The free street garage remains available. Business vehicles carry a separate
// registration, accounting record and service history shared across devices.
export const fleet=[
 ['海蓝轿车',660,410,6,'sedan',4,1,109800],
 ['云雀小车',540,560,8,'compact',2,1,59800],
 ['山野越野车',610,380,5,'suv',4,3,198800],
 ['远行旅行车',590,340,4.6,'wagon',5,3,169800],
 ['松果面包车',535,295,4.4,'van',7,5,79800],
 ['云埠小货车',480,255,3.8,'truck',1,8,128000]
];
fleet.push(...extended);
export const modelGroup=index=>catalog[fleet[index]?.[4]]?.group??0;
// Order is the same jurisdiction list as city2d-jobs. The three historical
// prefixes follow immutable city IDs; all others use the full official ID.
const legacyBadges=new Map([['YD-XL-XLC','杏'],['YD-XL-02','埠'],['YD-XL-03','泽']]);
export const badges=Object.freeze(territories.filter(t=>t.tier==='city').map(t=>legacyBadges.get(t.id)??t.id));
const badgeCity=new Map(badges.map((badge,city)=>[badge,city]));
export function fleetPlate(city,number){
 const badge=Number.isSafeInteger(city)?badges[city]:null;
 return badge&&Number.isSafeInteger(number)&&number>0?badge+'·'+String(number).padStart(5,'0'):null;
}
export function parseFleetPlate(plate){
 const m=typeof plate==='string'&&/^([A-Z0-9-]+|[杏埠泽])·([0-9]{5,16})$/.exec(plate);
 if(!m)return null;
 const city=badgeCity.get(m[1]),number=Number(m[2]);
 return fleetPlate(city,number)===plate?{city,number,format:legacyBadgesHas(m[1])?'legacy-format':'city-id'}:null;
}
const legacyBadgesHas=badge=>['杏','埠','泽'].includes(badge);
export const jobs=[
 ['接送夜班职工',8,4,2,0,35,12],
 ['大学社团出游',5,11,5,0,65,21],
 ['配送值班餐',6,4,0,1,45,15],
 ['运输小麦',10,8,0,3,75,25],
 ['餐厅整批进货',7,6,0,5,100,36],
 ['农场团建包车',10,5,7,0,95,32]
];
// First six positions retain the original save and peer-paint IDs.
export const colors=['#287bba','#df7540','#4f9170','#e4b23f','#c64639','#e8ddbe',
 '#f6f4e8','#30363b','#8799a4','#78b9bc','#c4879d','#743c4b',
 '#245548','#7868ac','#975e3b','#9ab960','#364b73','#ea9435',
 '#bc9480','#5f7342','#bf685c','#78aacd','#5c4e4c','#efd78a'];
export const paintNames='蓝 橙 绿 黄 红 米白 珍珠白 石墨黑 银灰 青瓷 粉樱 酒红 松柏绿 紫藤 栗棕 青柠 靛蓝 工程橙 砂岩 橄榄绿 砖红 天蓝 咖啡 奶油黄'.split(' ');
export const liveries=['纯色','奶油白顶','炭黑顶','双白条纹','双黑条纹'];
export const liveryFor=(car,i)=>car.liveries?.[fleet[i][4]]??0;
const finishes=[
 [0,1,2,3,4,5],
 [9,10,15,21,3,20,1,23,6,2],[5,8,9,7,16,3,21,12,14,6],
 [4,23,8,1,12,16,21,5,15,11],[2,3,18,8,7,17,14,21,5,12],
 [5,9,0,20,6,7,15,23,16,12],[2,3,21,0,6,15,9,16,23,20],
 [0,6,12,17,14,8,2,1,3,5],[6,17,3,1,3,17,0,17,3,6],
 [21,2,12,9,1,0,3,15,2,17],[6,6,16,1,4,4,0,19,19,3],
 [6,6,4,6,21,9,6,23,6,6],[18,14,10,19,12,6,0,2,17,9],[6,19,12,19]
].flat();
export function stockPaint(i){return finishes[i]??0}
export function paintFor(car,i){return car.paints?.[fleet[i][4]]??stockPaint(i)}
const streetFleet=[0,1,2,3,4,5,6,7,8,9,12,15,16,17,18,19,21,22,23,24,26,28,29,32,34,36,40,41,45,46,47,49,50,51,53,60,64,66,67,68,69,71,72,76,78,82,86,87,89,96,97,106,116,122];
// Separate paint and body selection. A stable vehicle seed follows the
// car across block boundaries. Adjacent arterial lanes use contrasting hues.
const swatches=[[4,1,11,20],[0,9,16,21],[3,17,23,18],[2,12,15,19],[6,5,8,7],[10,13,14,22]];
function mix(n){
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return (n^(n>>>16))>>>0
}
// Generated road traffic only. Never replace registered garage records.
// Address and household number match residentsAt, including during a commute.
// The route seed survives block boundaries, lane changes and clock catch-up.
const exempt=new Set([60,64,78,82,86,87,89,96,97,106]);
export function streetOwner(seed,index){
 if(exempt.has(index))return null;
 const key=mix(seed^0x156ade31),ward=wards[key%wards.length];
 const roll=mix(key^0x5aad1ed1);
 let sector;
 if(index===116)sector=6;
 else if(index===122)sector=11;
 else if(index===76)sector=9;
 else if(index===45)sector=10;
 else if(index>=66||index===21||index===5)sector=8;
 else if(roll%10===0)sector=4+(roll>>>16)%2;
 else if(roll%10<3)sector=6+(roll>>>16)%4;
 else {
  const slot=roll>>>8;
  return {kind:'household',city:ward.city,i:ward.i-6+slot%12,
   j:ward.j-6+Math.floor(slot/12)%12,family:Math.floor(slot/144)%3}
 }
 return {kind:sector===4||sector===5?'institution':'enterprise',city:ward.city,firm:ward.city*12+sector}
}
export function streetCar(seed,lane){
 const n=mix(seed),choice=mix(seed^0x257a3d);
 const i=streetFleet[n%streetFleet.length],shape=fleet[i][4];
 const family=lane==null?choice%6:lane;
 // Taxis, rescue and utility vehicles keep their identifying livery.
 const paint=i<56&&i!==21?swatches[family][choice>>>30]:stockPaint(i);
 const livery=i<56&&i!==21&&(n>>>24)<76?1+((n>>>16)%4):0;
 return {shape,color:colors[paint],livery,owner:streetOwner(seed,i)}
}

// Indicative mainland market prices for fictional models, in whole yuan.
// Simplified drive-away quote. Insurance is a first-year estimate only.
const electric=new Set(['v-bean','v-nest','v-puff','v-lark','v-panda','v-comet','v-wave','v-stream','v-city','v-shuttle']);
const machinery=new Set(['v-roller','v-loader','v-excavate','v-tractor']);
export function quoteCar(index){
 const [,,,,style,,,retail]=fleet[index];
 const plant=machinery.has(style),ev=electric.has(style);
 const baseTax=plant?0:Math.round(retail/11.3);
 const tax=baseTax-(ev?Math.min(15000,Math.floor(baseTax/2)):0);
 const heavy=modelGroup(index)>=6||style==='truck';
 const insurance=Math.round(((heavy?2400:950)+retail*(heavy?.026:.021))/10)*10;
 const registration=plant?0:120;
 const service=Math.round(((heavy?520:ev?100:190)+retail*(ev?.001:.0019))/10)*10;
 const daily=Math.round((retail*(heavy?.0021:.0011)+(heavy?90:40))/10)*10;
 return {retail,tax,insurance,registration,total:retail+tax+insurance+registration,daily,service,
  category:plant?'作业机械':ev?'新能源':'常规动力'}
}
export function usedValue(car,now){
 // Never revalue an old low-price registration at a new sticker price.
 if(!car.invoice){
  const [,,,,id,seats,boxes]=fleet[car.model],spec=catalog[id];
  const old=spec?Math.round((spec.originalLength*1.5+seats*2+boxes*7+(spec.group>5?110:0)+(spec.group===3?130:0))/5)*5:
   [140,90,220,190,265,320][car.model];
  return Math.floor(old*car.condition/200)
 }
 const years=Math.floor(Math.max(0,now-car.purchased)/86400000)/365;
 const retained=Math.max(.08,.88*Math.pow(.85,years)-(car.deliveries+(car.priorTrips||0))*.00015);
 return Math.floor(Math.min(car.basis??Infinity,car.invoice.retail*retained*(.55+.45*car.condition/100)))
}
export const yuan=n=>n.toLocaleString('zh-CN')+' 元';

export function secondHand(car,now){
 const value=usedValue(car,now);
 const asking=Math.ceil(value*1.05);
 const transfer=300;
 const insurance=car.insuredUntil<=now?car.invoice.insurance:0;
 return {asking,transfer,insurance,total:asking+transfer+insurance,
  age:Math.floor((now-car.purchased)/86400000)}
}

// Access belongs to the current person, never to the registration or paint.
const police={label:'警务人员',branch:0,sector:1};
const army={label:'驻军人员',branch:1};
const fire={label:'消防救援队员',branch:2};
const medicine={label:'医护或消防救援人员',sector:4,branch:2};
const works={label:'营造社职工或工程兵',sector:9,branch:1,role:0};
const sanitation={label:'市政或营造社职工',sector:0,alternate:9};
const transit={label:'交通物流职工',sector:8};
export function specialPermit(model){
 const spec=catalog[fleet[model]?.[4]];
 if(!spec)return null;
 const {group,kit}=spec;
 if(group===13)return army;
 if(group===10)return ['police','command'].includes(kit)?police:['tarp','relief'].includes(kit)?army:fire;
 if(group===11)return medicine;
 if(group===8)return works;
 if(group===9)return sanitation;
 if(['school','tow'].includes(kit))return transit;
 if(kit==='kitchen')return fire;
 if(kit==='satellite')return {label:'传媒文旅职工',sector:11};
 return null
}
export function permitted(model,person,firm){
 const q=specialPermit(model);
 if(!q)return true;
 if(!person||person.suspended||person.incident)return false;
 const u=person.unit;
 if(u&&q.branch===u.branch&&(q.role==null||u.role===q.role))return true;
 return !!(firm?.open&&!firm.sealed&&Number.isInteger(firm.sector)&&
  (firm.sector===q.sector||firm.sector===q.alternate))
}
