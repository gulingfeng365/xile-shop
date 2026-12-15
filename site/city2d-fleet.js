import {catalog,extended} from './city2d-catalog.js';
// The free street garage remains available. Business vehicles carry a separate
// registration, accounting record and service history shared across devices.
export const fleet=[
 ['海蓝轿车',660,410,6,'sedan',4,1,140],
 ['云雀小车',540,560,8,'compact',2,1,90],
 ['山野越野车',610,380,5,'suv',4,3,220],
 ['远行旅行车',590,340,4.6,'wagon',5,3,190],
 ['松果面包车',535,295,4.4,'van',7,5,265],
 ['云埠小货车',480,255,3.8,'truck',1,8,320]
];
fleet.push(...extended);
export const modelGroup=index=>catalog[fleet[index]?.[4]]?.group??0;
export const badges=['杏','埠','泽'];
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
 [6,6,4,6,21,9,6,23,6,6],[18,14,10,19,12,6,0,2,17,9]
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
export function streetCar(seed,lane){
 const n=mix(seed),choice=mix(seed^0x257a3d);
 const i=streetFleet[n%streetFleet.length],shape=fleet[i][4];
 const family=lane==null?choice%6:lane;
 // Taxis, rescue and utility vehicles keep their identifying livery.
 const paint=i<56&&i!==21?swatches[family][choice>>>30]:stockPaint(i);
 const livery=i<56&&i!==21&&(n>>>24)<76?1+((n>>>16)%4):0;
 return {shape,color:colors[paint],livery}
}
