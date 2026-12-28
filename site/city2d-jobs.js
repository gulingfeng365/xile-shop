import {placeBlock,anchors,national,blockKey} from './city2d-grid.js';
import {territories} from './city2d-territories.js';
export const cities=territories.filter(t=>t.tier==='city');
export const towns=national?cities.map(c=>c.name):['YD-XL-XLC','YD-XL-02','YD-XL-03'].map(id=>cities.find(t=>t.id===id).name);
export const shiftMs=4*3600000;
export const industries=[
 ['政府行政','市政厅','civic','经营许可',11,'里长 办事员 科长 局长 市长','走访商户 受理登记 审核材料 签发许可 核定预算',2],
 ['公共安全','警察局','civic','巡查记录',0,'警员 巡逻员 调查员 分队长 警察局长','接听报案 街区巡逻 核实线索 安排勤务 复核出勤',3],
 ['司法监察','司法中心','civic','合规意见',1,'律师 检察官 法官 监察员 书记员','提供辩护 审阅案卷 主持听证 复核程序 登记证言',5],
 ['金融保险','商业银行','office','建设信贷',5,'银行柜员 信贷员 会计师 保险员 行长','办理开户 审查贷款 核对凭证 评估风险 审批额度',4],
 ['医疗卫生','中心医院','healthcare','健康证明',6,'医生 护士 药师 急救员 院长','门诊体检 记录体征 核对处方 转运病人 审核病历',4],
 ['教育科研','大学','education','人才档案',4,'教师 大学教授 研究员 教务员 校长','讲授基础课 指导实习 整理实验数据 登记成绩 签发证书',4],
 ['商业零售','面包房','retail','营养餐',7,'店员 收银员 采购员 店长 企业经理','烘烤面包 核对货款 验收面粉 安排上架 核算销量',3,'commodity'],
 ['工业制造','加工厂','office','面粉',8,'操作工 工程师 质检员 维修员 厂长','启动磨机 校准转速 抽检面粉 保养设备 安排生产',4,'commodity'],
 ['交通物流','货运站','civic','到站麦粮',10,'公交司机 货车司机 快递员 调度员 仓管员','接送工人 运输麦粮 送交运单 调配车辆 清点入库',5,'commodity'],
 ['建筑地产','营造社','office','场地租约',3,'建筑工 设计师 测绘员 房产经纪 项目经理','铺设地砖 绘制平面图 测定边界 签订租约 验收工程',4],
 ['农林渔业','农场','retail','小麦',2,'农户 渔民 牧场工 林业员 农场主','收割小麦 清理灌渠 堆制肥料 维护防护林 核算收成',4,'commodity'],
 ['传媒文旅','报社','office','民情简报',9,'记者 编辑 摄影师 导游 酒店经理','采访居民 校对稿件 拍摄街景 收集游客反馈 汇总客流',4]
].map(([name,place,use,product,input,jobs,duties,leader,stockType])=>({name,place,use,product,input,leader,stockType,
 jobs:jobs.split(' ').map((title,i)=>({title,duty:duties.split(' ')[i],pay:12+i*2,requires:i>=leader?(i-leader+1)*3:0}))}));
// Products must be marked as ordinary transferable stock. Administrative outputs are not stock for public shops/stalls.
export const isMarketStock=item=>Number.isSafeInteger(item)&&industries[item]?.stockType==='commodity';
export const standby=['核对申请档案','整理值班记录','整理裁判文书','复核存款回单','消毒候诊室','修订下学期课表','检修烤箱','校准计量设备','规划替代线路','复测工地边界','疏通田间水渠','核对采访底稿'];
export const layouts=[
 [[60,4],[61,4],[60,5],[61,5],[62,4],[62,5]],
 [[422,176],[422,175],[422,174],[423,174],[424,174],[425,174]],
 [[209,80],[210,79],[211,79],[212,80],[211,81],[210,81]]
].map((blocks,city)=>blocks.map(([i,j])=>placeBlock(city,i,j)));
// Reserve a compact administrative quarter for each employment centre.
// Preserve the campus at the centre and apartment addresses on ward lots.
for(let city=3;city<towns.length;city++){
 const [i,j]=anchors[city];
 const left=i-30+city%3*8,top=j-28;
 layouts.push(Array.from({length:6},(_,n)=>[left+n%3,top+Math.floor(n/3)]))
}
export const baseFirms=towns.length*12,fixedWorkers=baseFirms*5;
export function address(city,sector){
 const [i,j]=layouts[city][sector>>1];
 return {i,j,id:'district-'+city+'-'+sector,name:towns[city]+industries[sector].place}
}
export function resident(firm,role){
 const n=firm*5+role;
 return {id:'civic-'+n,name:(n<180?'沈周唐苏许杨夏宋柳徐陈林':'韩罗陶丁叶梁章顾洪乔钟江')[n%12]+['青禾','子涵','安','云舒','海宁','小满','清远','书林','沐','晚晴','文星','澄','远山','雨','思齐'][Math.floor(n/12)%15]}
}

// Reserve two street fronts per block. Addresses remain occupied after closing.
export function frontage(city,index){
 const block=Math.floor(index/2),row=Math.floor(block/18),col=block%18;
 const [i,j]=city>=3?[anchors[city][0]+46+col,anchors[city][1]+row]:placeBlock(city,...[[60+col,8+row],[426+row,173+col],[215+col,83+row]][city]);
 return {i,j,slot:index%2,id:'front-'+city+'-'+index}
}

// Reusable objects are separate from saleable output and personal bank balances.
export const counters=[
 ['便民柜','折叠伞','办事员'],['服务台','反光背心','值班员'],['阅览柜','法规汇编','书记员'],
 ['大堂柜','计算器','柜员'],['药房','星叶药盒','药师'],['图书角','植物图鉴','图书管理员'],
 ['烘焙台','烤盘','店员'],['工具柜','量尺','工长'],['寄存处','手推车','调度员'],
 ['绘图桌','样板册','设计师'],['农具房','浇水壶','农场主'],['器材室','采访录音笔','编辑']
];
// Separate, returnable public equipment; no commodity or wallet effect.
export const cabinetTools=Object.freeze([
 Object.freeze({id:'lantern',name:'纸灯笼',sector:0}),
 Object.freeze({id:'flute',name:'陶笛',sector:5}),
 Object.freeze({id:'camera',name:'拍立得',sector:11})
]);
export const cabinetTool=(id,sector)=>cabinetTools.find(tool=>tool.id===id&&tool.sector===sector);
export const loanItemName=q=>cabinetTool(q?.tool,q?.firm%12)?.name||counters[q?.firm%12]?.[1]||'未知物品';
export const emotes={
 stretch:['伸懒腰','活动一下肩膀。','stretch'],look:['举手遮阳','远处是什么？','look'],
 point:['指路','往这边走。','point'],phone:['接电话','喂，我在听。','call'],
 wave:['挥手招呼','你好呀！','direct'],thanks:['道谢','谢谢你！','cheer'],
 help:['呼叫帮忙','谁能帮我一下？','direct'],cheer:['鼓掌加油','加油！','cheer'],
 rude:['大声催促','快让一让！','back'],sorry:['道歉','刚才对不起。','direct'],
 dance:['跳舞','一起跳吧！','cheer'],quiet:['请小声点','请小声一点。','direct']
};

// A loan has one partner site in its own city. Keep prompts stable until
// the shift changes, even if another player buys stock during the visit.
const visits=[
 [4,'雨天接送','用折叠伞接出院的街坊，接送单上写的是',['东门','西门','南门']],
 [9,'带队参观','穿好反光背心，带访客沿预约路线参观',['样板间','展廊','屋顶花园']],
 [0,'查阅汇编','翻到办事员需要的章节',['公园开放','养犬登记','市集摊位']],
 [6,'核对账单'],
 [1,'核对失物','用星叶药盒上的图案匹配失物登记',['弯月','银杏叶','三颗星']],
 [10,'辨认植物','翻图鉴，为观察记录配上植物名',['银杏','荷花','竹子'],['金黄色扇形叶','池塘里开粉花','中空有节的茎']],
 [5,'烘焙课摆盘'],
 [8,'量取货箱'],
 [7,'推车运货'],
 [11,'挑选封面','对照样板册，为本期封面配色',['天蓝','松绿','杏黄'],['晴空','针叶林','熟杏']],
 [3,'照看盆栽'],
 [2,'整理采访','回听录音，把访谈归到合适栏目',['街坊调解','法律讲堂','失物归还'],['邻居们总算谈妥了','给同学们上了一节普法课','钱包已经交还给失主']]
];
export function cabinetVisit(q,tick){
 const sector=q.firm%12,city=Math.floor(q.firm/12);
 const [to,title,text,options,clues]=visits[sector];
 const seed=q.ticket*7+city*11+tick*13+sector*17;
 const index=seed%3,amount=seed%6+3;
 const result={firm:city*12+to,title,city,to};
 if(options)return {...result,prompt:text+'「'+(clues||options)[index]+'」。',options,index};
 const [prompt,n,unit]={
  3:['用计算器核对 '+amount+' 份早餐，每份 8 元，共多少元？',amount*8,' 元'],
  6:['每排能放 '+amount+' 块面包，烤盘摆满 3 排能放几块？',amount*3,' 块'],
  7:['量尺上货箱左沿在 '+amount+'，右沿在 32，箱宽是多少？',32-amount,' 格'],
  8:['有 '+(amount*2-1)+' 箱麦粮，手推车每趟运 2 箱，最少几趟？',amount,' 趟'],
  10:['大堂有 '+amount+' 盆花，每盆浇两杯，浇水壶要装几杯？',amount*2,' 杯']
 }[sector];
 return {...result,prompt,options:[0,1,2].map(k=>(n+k-index)+unit),index}
}

// The unit chooses the work and incident. The sector still owns the
// upstream contracts, pay schedule and experience needed for promotion.
const specialties={
 政务站:['窗口办事员 综合办事员 审核员 主管 站长','受理经营申请 查询办件进度 核验申报材料 复核缺件清单 统筹窗口人手','预约系统漏了一批取号记录','核对纸质凭条并恢复队列'],
 民政窗口:['社区干事 受理员 档案员 主管 窗口主任','走访服务家庭 受理救助申请 整理家庭档案 核实申请情况 安排上门服务','有行动不便的居民无法到场','安排上门核验'],
 税务分局:['办税员 纳税辅导员 审核员 科长 分局长','登记新办企业 讲解申报流程 核对缴款记录 复核退税材料 统筹办税服务','商户反映同一笔缴款入账两次','核对回单并登记更正'],
 信用社:['柜员 小微信贷员 会计师 客户经理 主任','受理存款 核实农户授信 对账 登记商户需求 审批授信','农户春耕资金没能及时到账','协调补齐授信材料'],
 保险社:['客服专员 核保员 会计师 理赔员 经理','登记报案 核对投保资料 对账 核查赔付记录 审核理赔','两份报案引用了同一张发票','合并重复材料并通知客户'],
 培训中心:['培训师 助教 课程设计师 教务员 校区主管','组织试听课 辅导学员 修订讲义 处理调课申请 安排师资','新班人数超过教室座位','协调分班并通知学员'],
 职业学院:['实训教师 专业教师 研究员 教务员 院长','示范岗位流程 指导企业实习 更新实训课题 确认学分 安排校企合作','实习单位临时取消了一批岗位','联系合作社补充实习名额'],
 学校:['班主任 任课教师 教研员 教务员 校长','检查到校记录 批改作业 组织集体备课 编排课表 核准学籍','两班同一时间预订了图书馆','协调错峰阅读'],
 餐馆:['店员 收银员 采购员 厨师长 经理','准备午市套餐 核对餐费 验收食材 调配后厨 核算餐损','团体订餐临时增加了人数','核对余量并协调分批上菜'],
 便利店:['店员 收银员 采购员 店长 区域经理','补齐早餐货架 核对小票 验收配送箱 盘点临期商品 核算门店销量','冷柜温度异常','转移冷藏食品并报修'],
 生鲜行:['店员 收银员 采购员 店长 经理','分拣当日鲜蔬 校验称重单 核对进货批次 调整果蔬陈列 核算损耗','到货的果筐有压损','分拣损耗并核对送货单'],
 超市:['店员 收银员 采购员 店长 商超经理','理货补架 核对扫码价格 验收整车到货 安排收银轮班 核算品类毛利','货架价与收银价不一致','复核价签并退还差额'],
 门诊部:['全科医生 护士 药师 导诊员 主任','接诊预约病人 安排候诊 核对药房记录 引导挂号 复核门诊排班','同一时段预约了两组复诊','协调复诊时间'],
 卫生站:['社区医生 护士 药师 公卫专员 站长','登记健康随访 记录体征 核对库存 整理健康档案 安排下乡服务','偏远村庄有老人需要复诊','协调巡诊服务'],
 书店:['书店店员 图书采购员 编辑 活动策划 店长','整理新书 核对书目 校订推荐卡 策划读书会 清点库存','有读者发现样书缺页','查验同批图书并联系出版社'],
 文化馆:['讲解员 策展员 编辑 活动策划 馆长','接待参观团 核对展柜资料 校订展签 安排公益讲座 统筹开放日','两场社区活动同时申请礼堂','重新协调场次'],
 配送点:['分拣员 配送员 快递员 调度员 站长','按街区分拣 分配配送箱 扫描交接单 核对线路 安排收件窗口','两箱同名收件人的包裹混在一起','按运单号重新核对'],
 物业公司:['物业专员 设施管理员 巡检员 工程主管 项目经理','登记报修 安排电梯年检 检查公共照明 复核维修进度 核对物业预算','楼道照明损坏','安排维修并告知住户'],
 果园:['果农 分级员 育苗员 林业员 园主','采摘成熟果实 按果径分级 记录苗木长势 疏理树冠 安排采收季','收果前天气转坏','调整采摘顺序'],
 合作社:['社员 农技员 仓管员 农机调度员 理事长','汇总社员订单 检查田间长势 核对入库单 调配收割机 核算分红','两户农家预约同一台农机','按作物成熟期协调作业时间']
};
export function jobAt(f,role){
 const job=industries[f?.sector]?.jobs[role];
 const form=specialties[f?.form];
 if(!job||!form)return job;
 return {...job,title:form[0].split(' ')[role],duty:form[1].split(' ')[role]}
}
export function shiftIssue(f){
 const row=specialties[f?.form];
 return row&&[row[2],row[3]]
}

// Source-only static storefronts on previously unbuilt non-residential road parcels.
// Existing plot IDs and freight handover anchors are unchanged; no property or dealer account is granted.
const rows=/*BEGIN DEALERSHIP SITES*/[[0,9394,11592,0,"road-965876648"],[1,10642,10683,1,"road-890147397"],[2,8322,10857,0,"road-904635100"],[3,7918,12693,0,"road-1057601660"],[4,9986,13133,0,"road-1094268972"],[5,11354,12497,1,"road-1041285469"],[6,8027,1488,1,"road-124046317"],[7,6565,1879,0,"road-156617024"],[8,9489,2637,0,"road-219782248"],[9,5738,3298,1,"road-274839121"],[10,7948,3419,0,"road-284929196"],[11,9214,3983,0,"road-331924484"],[12,4879,7677,1,"road-639676449"],[13,3439,6552,1,"road-545940189"],[14,6239,6821,1,"road-568363393"],[15,5843,8901,0,"road-741659088"],[16,3197,8615,1,"road-717820129"],[17,10288,6772,0,"road-564297104"],[18,8570,5769,0,"road-480724284"],[19,11828,5843,1,"road-486902701"],[20,11250,8265,0,"road-688691740"],[21,8712,7893,0,"road-657688036"],[22,14240,11910,1,"road-992390521"],[23,12951,11029,0,"road-918983968"],[24,15639,10931,1,"road-910829753"],[25,15394,13476,0,"road-1122867992"],[26,13265,13427,0,"road-1118776992"],[27,17273,16999,1,"road-1416397777"],[28,16213,15507,1,"road-1292086065"],[29,18571,15262,0,"road-1271683076"],[30,19309,16828,1,"road-1402158885"],[31,17387,18932,0,"road-1577448060"],[32,15864,18565,1,"road-1546864997"],[33,16752,7457,1,"road-621394421"],[34,15017,6772,0,"road-564316020"],[35,18342,6283,0,"road-523587796"],[36,17529,9096,1,"road-757952453"],[37,4340,12546,1,"road-1045339897"],[38,3029,11347,0,"road-945438768"],[39,5928,11616,0,"road-967862368"],[40,5388,14014,1,"road-1167651977"],[41,3344,13745,1,"road-1145231797"],[42,12052,17757,0,"road-1479530420"],[43,10948,15971,0,"road-1330723628"],[44,13243,16118,0,"road-1342980260"],[45,13667,19127,1,"road-1593679801"],[46,10319,18345,1,"road-1528513297"],[47,2464,4301,1,"road-358391973"],[48,3954,3690,0,"road-307491856"],[49,1531,5696,0,"road-474614060"],[50,1202,4252,0,"road-354304440"],[51,4162,2527,0,"road-210596180"],[52,14306,3127,0,"road-260626356"],[53,12739,2833,1,"road-236125185"],[54,15889,2711,0,"road-225973232"],[55,17344,3298,0,"road-274885544"],[56,15297,4595,0,"road-382938208"],[57,12890,4546,0,"road-378846096"],[58,7129,15996,1,"road-1332791253"],[59,5756,15604,1,"road-1300125889"],[60,8087,14773,1,"road-1230899617"],[61,8724,17218,0,"road-1434609784"],[62,6718,16753,1,"road-1395859821"]]/*END DEALERSHIP SITES*/;
export const dealershipSites=Object.freeze(rows.map(([city,i,j,slot,id])=>Object.freeze({city,i,j,slot,id,siteId:'vehicle-dealership-'+city,key:blockKey(i,j),name:towns[city]+'汽车销售服务中心'})));
const byBlock=new Map();
for(const q of dealershipSites){if(!byBlock.has(q.key))byBlock.set(q.key,[]);byBlock.get(q.key).push(q)}
export function mapDealershipPlots(key,plots,excluded){
 if(!national||excluded)return;
 for(const q of byBlock.get(key)??[]){
  const p=plots[q.slot];if(!p||p.b||p.plot.plotId!==q.id||p.plot.terrain!=='urban')continue;
  p.b={name:q.name,use:'retail',floors:1};
 }
}
