import {blockKey} from './city2d-grid.js';
import {territories} from './city2d-territories.js';

// Economic seats 0..2 are unchanged. A geographic city is never a branch
// index. Each additional capital uses its own official county names.
export const mapCities=territories.filter(t=>t.tier==='city').slice(0,10);
export const cityNames=mapCities.map(c=>c.name);
export const expansion=[
 [1280,-830,'山城与温泉','暖泉大道','岭北公路','晴川 白溪 桂洲 丰泽 望岭 石泉','老城 山居 学苑 溪谷 楼台','登山向导 温泉前台 地质员','山货行 山地学院 科考馆 温泉旅社 道路驿站 医院',2,'#347860'],
 [2490,1193,'水网与运河','双湾大道','堤岸公路','双湾 东畴 锦田 石渡 运河 桥头','水街 作坊 渡口 新岸 圩田','摆渡员 桥梁技师 绣工','绣坊 水利学院 桥梁馆 船务所 船坞 医院',1,'#377998'],
 [3970,1653,'麦田与粮仓','麦浪大道','谷仓公路','鹭溪 青平 鹤湾 稻香 白麦 南垄','粮市 原野 田居 农庄 新镇','磨坊工 农技员 烘焙师','麦饼坊 农学院 粮仓展馆 育种站 面粉厂 医院',2,'#ad7532'],
 [5090,3296,'花市与剧场','海棠大道','晓港公路','鹭浦 海棠湾 渔浦 云帆 望潮 滨晓','花市 戏院 滨园 艺街 新都','园艺师 舞者 布景师','花店 艺术大学 歌剧院 设计院 彩排厅 医院',0,'#b45263'],
 [6240,467,'金融湾与会展','锦湾大道','沿湾公路','海棠台 晴港 石堤 清浪 贝洲 观澜','湾区 金街 会展 商埠 云城','会展策划 交易员 翻译','精品店 商学院 会展厅 证券楼 融资中心 医院',0,'#375e99'],
 [7720,-925,'岛礁与船坞','蓝汀大道','港区公路','青屿湾 双潮 南礁 蓝汀 鸥湾 灯塔','海港 码头 工场 航区 东湾','轮机员 信号员 港口调度','渔具行 航海学院 灯塔馆 货代行 修船厂 医院',1,'#346d76'],
 [9560,1220,'盐田与渔村','盐浦大道','潮汐公路','望帆 东堤 盐浦 榕咀 潮汐 远滩','盐场 榕荫 渔家 风港 秋田','制盐工 养殖员 观鸟员','盐铺 海洋大学 海鸟馆 养殖场 盐务所 医院',1,'#92725c']
].map(([left,top,theme,road,bypass,prefix,suffix,jobs,shops,style,color],k)=>{
 const city=k+3,record=mapCities[city],name=record.name;
 const parts=prefix.split(' ');
 const official=territories.filter(t=>t.parentId===record.id&&t.tier==='district');
 official.forEach((t,i)=>parts[i]=t.name.slice(0,-1));
 return {left,top,theme,road,bypass,prefix:parts.join(' '),suffix,jobs:jobs.split(' '),shops:shops.split(' '),
  style,color,city,name,hub:name,official,campus:"road-"+(blockKey(left+32,top+28)*4+1),i:left+32,j:top+28}
});
export const capitals=[
 ['喜乐市政厅',60,4,'市政花园与大学街'],['云埠码头',424,174,'港口与铁路'],['松泽湖畔',210,81,'湖岸与茶山']
].map(([name,i,j,theme],city)=>({name,i,j,theme,city})).concat(expansion);
export const regionStyle=city=>expansion[city-3]?.style??city;
export const localJob=(city,slot)=>(expansion[city-3]?.jobs??[
 ['排版员','教师','图书管理员'],['理货员','检验员','调度员'],['茶农','护林员','民宿管家']
][city])[slot%3];

// Roadside waypoints have no local government or residential allocation.
export const wilds=[
 ['杉雪岭',1120,-2440,760,805,'forest','针叶林与积雪'],
 ['春麦原',3360,0,510,360,'field','旱田与麦浪'],
 ['白鹭泽',4810,0,615,520,'coast','浅滩与芦苇'],
 ['雨松林海',6720,0,720,325,'forest','松林与山道'],
 ['盐草滩',8670,0,670,540,'coast','潮间湿地'],
 ['望海岬',10078,0,385,492,'coast','东端海岸'],
 ['长风牧野',6050,2910,590,690,'field','南方农田'],
 ['青藤谷',7600,5030,1100,950,'forest','南部林谷'],
 ['北地林线',0,-3929,450,680,'forest','北端雪林'],
 ['南泽水乡',0,7828,695,915,'coast','南端湿地']
].map(([name,i,j,rx,ry,zone,theme])=>({name,i,j,rx,ry,zone,theme}));
export function reserveAt(i,j){
 return wilds.find(p=>Math.abs(i-p.i)<=p.rx&&Math.abs(j-p.j)<=p.ry)
}

// Street plans are local to the surveyed west/north corner. Reserve tram and
// bypass rows away from residential lease entrances and central forecourts.
const plans=[
 ['双谷山道',[16,51],21,51,54,13,4,11,7],
 ['沿河双岸',[9,23,42,63],37,15,19,8,3,8,5],
 ['田间长街',[11,47],15,44,5,19,7,14,9],
 ['剧院步行区',[8,27,39,58],32,5,31,7,2,5,4],
 ['会展中轴',[6,16,28,37,48,62],27,52,7,10,3,8,6],
 ['港区疏运线',[8,22,31,59,66],46,16,13,9,4,13,8],
 ['潮沟渔街',[13,36,62],9,41,39,6,2,10,5]
];
for(const q of expansion){
 const [layout,columns,tram,bypassRow,curve,wavelength,alley,period,water]=plans[q.city-3];
 Object.assign(q,{layout,columns,tram,bypassRow,curve,wavelength,alley,period,water})
}
