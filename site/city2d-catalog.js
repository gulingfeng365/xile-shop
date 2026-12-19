// Body family, length/width in map units, cabin height, capacity, road
// speed, fitted equipment and tax-inclusive retail price (whole yuan). Slugs are network IDs. Append to preserve
// the existing numeric garage and fleet registration records.
const series=[
 ['城市小车',`
bean 豆苗双座 micro 54 30 30 1 1 70 glass 32800
nest 小巢三门 hatch 61 32 33 3 1 78 canvas 43800
puff 棉糖电动 mini 58 33 34 3 1 72 charge 39800
lark 云雀长续航 hatch 68 35 35 4 2 86 solar 69800
lemon 柠檬双门 coupe 65 34 30 1 1 88 stripe 79800
kite 风筝敞篷 roadster 63 33 27 1 1 84 open 128800
reef 珊瑚跨界 crossover 70 36 37 4 2 85 rails 89800
little 小鹿厢旅 microvan 66 33 39 4 3 76 rack 59800
panda 团团代步 mini 57 32 37 2 1 61 accessible 46800
alley 巷口小货卡 pickup 71 33 34 1 3 68 flat 53800`],
 ['家用轿车',`
rice 米白家轿 saloon 78 35 32 4 1 90 glass 79800
east 东岭四门 saloon 85 36 34 4 2 95 classic 99800
bamboo 翠竹混动 liftback 83 37 33 4 2 94 charge 109800
bay 海湾长轴 executive 98 39 36 4 2 96 panorama 289800
lantern 灯影礼宾 limousine 119 39 37 7 2 80 formal 868000
sun 晨光出租 saloon 84 36 34 4 1 91 taxi 92800
stream 溪流网约车 liftback 87 37 34 4 2 88 hail 119800
willow 柳叶掀背 hatch 76 35 35 4 2 87 roof 86800
old 旧城老爷车 vintage 89 36 38 4 1 69 classic 386000
maple 红枫婚车 executive 96 40 35 4 2 86 wedding 328800`],
 ['运动轿跑',`
flash 逐光跑车 coupe 81 39 27 1 1 99 wing 398800
summer 夏日敞篷 roadster 79 37 27 1 1 95 open 328000
silver 银线双门 coupe 84 38 28 1 1 98 stripe 268800
sand 沙丘拉力 hatch 72 37 33 3 1 93 rally 228000
wind 风切猎装 shooting 91 39 31 4 2 99 rails 368800
comet 彗星电跑 fastback 91 40 28 3 1 99 glass 235500
swan 白鹭旅行跑车 shooting 94 39 33 4 2 97 panorama 468000
iris 鸢尾复古跑车 vintage 83 36 31 1 1 88 race 568000
spark 火花小钢炮 hatch 73 36 31 3 1 97 wing 158800
wave 浪潮四门轿跑 fastback 93 39 32 4 2 98 roof 259500`],
 ['越野皮卡',`
forest 林地短轴越野 trail 76 37 40 3 2 85 spare 139800
hill 丘陵越野 trail 85 39 43 4 3 88 rally 189800
ridge 山脊穿越 expedition 99 40 46 4 4 82 expedition 498000
rain 雨燕城市越野 crossover 85 38 40 4 2 94 panorama 129800
summit 雪峰长轴越野 utility 101 40 45 6 3 93 spare 369800
quarry 石场双排皮卡 crew 104 39 40 4 4 82 boards 118800
desert 大漠单排皮卡 pickup 102 40 39 1 5 87 flat 89800
cove 浅湾钓鱼车 crew 99 38 42 4 3 78 boat 198800
canyon 峡谷露营皮卡 crew 108 40 44 4 4 80 tent 238000
pine 青松林业巡护 trail 88 39 44 4 3 83 ranger 168800`],
 ['旅行房车',`
milk 牛奶旅行车 estate 88 36 36 4 3 92 rails 139800
lake 湖风单车旅行版 estate 95 38 37 4 3 91 bikes 169800
cedar 雪松滑雪版 estate 94 38 38 4 3 90 skis 226800
sail 风帆冲浪版 estate 91 37 37 4 2 88 surf 189800
cloud 云朵七座 minivan 96 39 42 6 3 85 roof 129800
plum 梅雨商务车 minivan 101 40 43 7 3 89 formal 289800
tea 茶山升顶房车 camper 105 39 48 4 4 77 poptop 238000
moon 月台旅居车 coach 121 40 54 5 5 72 awning 568000
star 星空观景房车 camper 112 40 49 4 4 74 solar 438000
camp 原野野营车 utility 97 39 43 4 4 84 tent 228000`],
 ['客运接驳',`
city 杏林城市公交 bus 134 40 49 36 0 62 ac 868000
school 阳光校车 school 120 39 45 24 0 59 school 268000
shuttle 机场摆渡车 bus 129 40 47 32 1 58 shuttle 758000
port 港区通勤中巴 minibus 110 39 44 16 2 74 ac 236000
coach 远方长途客车 coach 136 40 53 35 3 82 luggage 568000
garden 花园观光车 tour 108 38 40 12 0 42 openbus 198000
access 无障碍接驳车 minibus 106 39 47 10 2 60 accessible 298000
night 星夜卧铺大巴 coach 133 40 55 20 4 78 sleeper 688000
taxibus 合乘小巴 minivan 99 38 44 8 2 72 taxi 158000
loop 环湖敞顶巴士 tour 128 40 46 26 0 52 deck 798000`],
 ['物流货运',`
box 云埠厢式货车 freight 116 40 45 1 8 76 box 138000
cool 农鲜冷藏车 freight 122 40 46 1 8 72 fridge 198000
post 绿邮投递车 panel 96 37 43 1 5 78 post 99800
express 同城快递车 panel 92 37 40 1 4 81 parcel 118800
timber 林场运木车 heavy 134 40 46 1 11 64 logs 328000
steel 钢材平板车 heavy 130 40 45 1 12 68 pipes 298000
crate 果园栏板货车 freight 111 39 43 1 7 71 crates 128000
container 码头集装箱车 heavy 138 40 49 1 14 67 container 398000
tow 平板清障车 heavy 127 40 43 1 6 73 tow 218000
moving 喜迁搬家车 freight 119 39 45 2 9 70 moving 158000`],
 ['工程机械',`
mixer 工地搅拌车 heavy 125 40 47 1 7 58 drum 428000
tipper 矿区自卸车 heavy 120 40 48 1 10 60 dump 398000
crane 伸臂起重车 heavy 132 40 45 1 5 54 crane 898000
bucket 高空作业车 freight 109 39 44 1 3 63 lift 328000
roller 道路压路机 tractor 89 40 42 0 0 35 roller 268000
loader 场站装载机 tractor 97 40 43 0 2 38 scoop 318000
repair 工务检修车 crew 106 39 42 4 3 71 repair 169800
paver 道路养护车 freight 118 39 44 2 6 62 cones 298000
excavate 履带挖掘机 tractor 95 40 45 0 1 28 dig 758000
pump 混凝土泵车 heavy 135 40 48 1 6 53 pump 1680000`],
 ['市政环卫',`
water 城南洒水车 freight 118 40 44 1 7 60 tank 168000
sweep 街巷清扫车 tractor 84 38 42 1 1 39 brushes 238000
waste 压缩垃圾车 heavy 121 40 46 1 8 61 compactor 358000
cycle 分类回收车 freight 112 39 42 1 6 65 recycle 158000
snow 高原除雪车 freight 108 40 44 1 4 55 plough 368000
drain 管网疏通车 heavy 123 40 46 1 5 59 spool 468000
power 电力抢修车 freight 111 40 43 2 4 69 power 298000
tree 园林绿化车 pickup 98 38 40 1 4 72 plants 128000
park 公园巡园车 microvan 75 35 38 3 2 50 ranger 75800
salt 冬季撒布车 heavy 113 40 44 1 6 58 grit 289000`],
 ['公共勤务',`
patrol 城区巡逻警车 saloon 86 37 34 4 2 96 police 138800
police 交通巡查车 crossover 90 38 41 4 3 91 police 169800
command 移动指挥车 panel 109 40 47 4 3 79 command 688000
rescue 山地救援车 expedition 103 40 46 5 4 81 rescue 298000
fire 城市消防车 heavy 127 40 49 5 6 77 engine 898000
ladder 云梯消防车 heavy 139 40 49 3 5 70 ladder 3680000
flood 防汛排涝车 freight 126 40 46 2 7 66 flood 798000
army 驻军后勤运输车 heavy 125 40 48 2 9 72 tarp 368000
relief 驻军救灾越野车 utility 100 40 45 6 3 81 relief 298000
beach 海滩救生车 crew 104 39 42 4 3 82 lifeguard 218000`],
 ['医疗保障',`
med 急救救护车 panel 103 39 46 4 3 90 ambulance 298000
icu 重症监护车 freight 115 40 46 4 4 83 icu 698000
blood 流动献血车 coach 128 40 51 12 3 72 blood 998000
clinic 巡回医疗车 coach 131 40 52 10 4 70 clinic 1280000
baby 新生儿转运车 minivan 97 38 42 4 2 87 ambulance 548000
care 社区护理车 microvan 81 35 40 3 2 76 care 158000
lab 移动检验车 panel 108 39 48 3 4 74 lab 898000
vet 动物救护车 panel 101 38 45 2 4 77 vet 268000
medbike 湖区急救越野车 trail 90 39 43 4 2 85 medic 358000
supply 医疗物资冷链车 freight 114 39 45 1 7 78 vaccine 258000`],
 ['街市与田野',`
bread 面包流动车 panel 95 37 44 1 4 64 bread 119800
coffee 银杏咖啡车 microvan 79 36 42 1 2 60 coffee 99800
ice 夏日冰淇淋车 panel 90 37 45 1 3 62 ice 128000
kitchen 灾区炊事车 heavy 128 40 48 3 7 63 kitchen 468000
book 流动图书馆 coach 122 40 49 8 6 65 library 698000
media 电视转播车 panel 107 39 46 4 3 78 satellite 1980000
news 采访旅行车 estate 89 37 37 4 2 91 news 189800
tractor 松泽农用拖拉机 tractor 82 39 41 0 2 41 farm 96800
hay 牧场运草车 freight 108 39 42 1 6 63 hay 128000
flower 鲜花售卖车 pickup 93 37 39 1 4 71 flower 89800`],
 ['驻军保障',`
fieldclinic 驻军卫生保障车 panel 119 40 48 5 3 78 ambulance 528000
signal 驻军通信保障车 expedition 108 39 44 4 3 85 satellite 458000
shelter 驻军宿营保障车 heavy 140 41 54 3 12 68 tarp 598000
fieldbus 驻军人员接驳车 coach 130 41 55 14 4 82 coach 668000`],
 ['装甲车辆',`
armoredsuv 装甲SUV utility 102 40 46 5 4 78 spare 428000
tacticalapc 战术装甲运兵车 heavy 128 41 52 8 6 68 tarp 868000
armoredtruck 装甲巡逻卡车 crew 114 40 46 4 5 74 boards 598000
pt91twardy PT-91主战坦克 tank 148 42 38 4 2 62 cannon 1280000
leopard2pl 豹2PL主战坦克 tank 152 43 40 4 2 68 cannon 1480000
pl01 PL-01隐身坦克 tank 136 40 32 3 2 74 cannon 1180000`]
];
export const groups=['常用六款',...series.map(([group])=>group)];
const shapes={
 // Front and rear glass feet, then roof returns. Axles follow the overhang.
 micro:[-.82,.67,-.66,.31,2],mini:[-.88,.72,-.78,.5,2],hatch:[-.8,.57,-.66,.23,2],
 microvan:[-.9,.8,-.84,.57,3],crossover:[-.81,.55,-.67,.25,3],
 coupe:[-.67,.56,-.29,.19,1],roadster:[-.54,.47,-.42,.17,1],saloon:[-.69,.55,-.4,.22,2],
 executive:[-.71,.52,-.48,.21,3],liftback:[-.82,.57,-.44,.23,2],
 limousine:[-.79,.68,-.64,.43,4],vintage:[-.74,.35,-.61,.21,2],
 fastback:[-.86,.57,-.36,.22,2],shooting:[-.85,.52,-.64,.14,3],
 trail:[-.85,.45,-.79,.29,2],utility:[-.87,.52,-.8,.27,3],expedition:[-.9,.55,-.81,.24,3],
 estate:[-.89,.58,-.77,.27,3],minivan:[-.92,.72,-.82,.42,4],camper:[-.93,.8,-.87,.65,3],
 pickup:[-.06,.61,.02,.38,1],crew:[-.32,.66,-.26,.41,2],
 bus:[-.94,.95,-.92,.87,7],school:[-.9,.71,-.85,.58,6],minibus:[-.91,.83,-.86,.65,5],
 coach:[-.92,.94,-.87,.79,6],tour:[-.94,.91,-.88,.83,5],panel:[-.92,.79,-.85,.54,3],
 freight:[.24,.88,.28,.74,1],heavy:[.32,.91,.35,.78,1],tractor:[-.42,.27,-.35,.2,1],
 tank:[-.92,.9,-.9,.86,2]
};
// Full-scale dimensions, at 24 map units/metre. Route and owned vehicles
// share one set of bodies; the renderer and parking checks use half-extents.
export const busBodies={'公交':[240,60,72],'大巴':[264,60,84]};
const roadBodies={city:busBodies['公交'],coach:busBodies['大巴'],
 container:[216,60,89],timber:[204,60,78],crane:[210,60,80]};
const familyWidths={bus:60,coach:60,school:56,tour:52,minibus:48,heavy:58,freight:48,tank:54};
export const catalog=Object.create(null),extended=[];
for(const [g,[group,list]] of series.entries())for(const row of list.trim().split('\n')){
 const [id,name,body,L,W,Z,S,C,K,kit,retail]=row.split(' ');
 const [length,height]=({bus:[204,59],coach:[226,67],school:[182,61],tour:[196,56],
  minibus:[144,51],heavy:[164,58],freight:[140,51],panel:[109,46]})[body]||[0,0];
 const [fullLength,fullWidth,z]=roadBodies[id]??[
  length?length+(+L-120)*.7:+L,familyWidths[body]??+W,height?height+(+Z-48)*.5:+Z];
 const [l,w,seats,boxes,top]=[fullLength/2,fullWidth/2,+S,+C,+K];
 const [a,b,lo,hi,panels]=shapes[body],platform=['heavy','freight','pickup','crew'].includes(body);
 const r=body==='tractor'?10:body==='heavy'||g===3?9:l>49?8:6+Math.floor(l/21);
 const h=platform?21:Math.round(z*.53);
 const style='v-'+id;
 const model=[l,w,h,z,-l+r+6,l-r-5,l*a,l*b,l*lo,l*hi,r];
 const axles=+L>=120&&body==='heavy'||+L>128&&body==='coach'?3:2;
 const rough=g===3||['rescue','relief','flood','medic','ranger','snow','plough'].includes(kit);
 const turn=+(Math.min(8.6,245/l+(g===2?1.4:0))).toFixed(2);
 const accel=Math.round(15900/l*(top/90)**.5+(g===2?120:0));
 const price=Number(retail);
 catalog[style]={id:style,name,model,kit,body,panels,group:g+1,category:group,originalLength:+L,axles,rough,platform};
 extended.push([name,Math.floor(top/.15),accel,turn,style,seats,boxes,price])
}
export const workingKits=['ladder','dig','dump','drum','crane','lift','power','pump','scoop','plough','grit','tow','coffee','ice','bread','awning','library'];
