import {placeBlock} from './city2d-grid.js';
import {territories} from './city2d-territories.js';
import {blockKey,national} from './city2d-grid.js';

// Candidate institutional directory. Local accountability and sector
// coordination are distinct; neither grants office or changes a mandate.
const ministries=[
 ['interior','内政','政区管理 户籍登记 居民证件 地方事务'],
 ['foreign','外交','领事事务 国际组织 条约 礼宾 驻外使领馆',true],
 ['defence','国防','国防行政 人员事务 后勤保障 军人医疗 驻军营区',true],
 ['treasury','财政','国库 预算 政府采购 公共资产'],
 ['revenue','税务','个人税 企业税 税务稽核 纳税服务'],
 ['economy','经济发展','发展规划 区域协调 重大项目 物资储备'],
 ['trade','商务','国内贸易 外贸 投资促进 中小企业'],
 ['industry','工业','制造业 技术改造 产业园区 生产服务'],
 ['market','市场监管','企业登记 公平竞争 消费者保护 食品安全 计量标准'],
 ['labor','劳动保障','就业 职业培训 劳动监察 社会保险 劳动仲裁'],
 ['welfare','社会福利','社会救助 养老服务 儿童福利 残障服务 社区事务'],
 ['families','家庭与平等','婚姻登记 托育 家庭支持 平等权益'],
 ['education','教育','基础教育 高等教育 职业教育 考试招生 教育督导'],
 ['research','科技','基础研究 技术转移 科学基金 知识产权'],
 ['health','卫生健康','医疗服务 疾病预防 公共卫生 药品监管 医疗保险'],
 ['justice','司法行政','法律援助 律师管理 公证 矫正服务 行政复议'],
 ['police','公共安全','社区警务 交通管理 刑事调查 治安管理 警务督察'],
 ['rescue','应急管理','消防救援 防汛抗旱 地震救援 安全生产 救灾安置'],
 ['land','自然资源','土地管理 地籍测绘 矿产 地质调查 国土规划'],
 ['housing','住房建设','住房保障 建设许可 工程质量 城市更新 物业管理'],
 ['city','市政','供排水 环卫 道路养护 园林 公共照明'],
 ['environment','生态环境','环境监测 污染治理 自然保护 气候事务'],
 ['farm','农业农村','种植 畜牧 渔业 农业技术 乡村发展 粮食保障'],
 ['forestry','林草','森林管理 草原管理 国家公园 野生动物保护'],
 ['water','水利','流域管理 水资源 河湖管理 农田水利 水文监测'],
 ['energy','能源','电力 燃气 可再生能源 节能'],
 ['transport','交通运输','公路 铁路 民航 水运 港务 城市公交 道路运输'],
 ['digital','数字与通信','公共数据 电信 邮政 数字政务'],
 ['culture','文化传媒','文化艺术 图书馆 博物馆 文化遗产 广播出版'],
 ['tourism','旅游体育','旅游服务 景区管理 体育场馆 群众体育'],
 ['veterans','退役军人事务','安置 优抚 康复服务'],
 ['borders','海关与移民','口岸服务 海关 进出口检验 移民事务',true]
];
const bodies=[
 ['assembly','议会','议会秘书处 法制委员会 预算委员会 公共事务委员会 请愿办公室'],
 ['court','法院','立案庭 民事庭 刑事庭 行政庭 执行局'],
 ['prosecution','检察院','案件管理 公诉 公益诉讼 司法监督'],
 ['elections','选举委员会','选民服务 候选人登记 投票事务 计票复核'],
 ['audit','审计署','财政审计 公共项目审计 经济责任审计'],
 ['integrity','监察委员会','投诉受理 廉政审查 公职伦理'],
 ['statistics','统计局','人口统计 经济统计 地理信息'],
 ['archives','档案馆','档案保管 政府信息公开 地方志']
];
const federal=[
 ['president','总统府','总统办公厅 国事礼宾处 公民来信处'],
 ['constitutional','宪法法院','合宪审查 宪法争议'],
 ['central-bank','中央银行','货币政策 支付清算 金融稳定'],
 ['finance','金融监管署','银行监管 保险监管 证券监管'],
 ['ombudsman','公民权益专员公署','公共投诉 权益调查'],
 ['civil','公务员委员会','录用 任职管理 申诉'],
 ['weather','气象局','天气预报 气候研究 灾害预警'],
 ['privacy','个人信息保护委员会','隐私投诉 数据合规'],
 ['safety','运输安全调查委员会','航空调查 铁路调查 水运调查'],
 ['science','科学院','自然科学研究院 社会科学研究院 工程研究院']
];
const titles={federal:'联邦',state:'州',city:'市',district:'区'};
export const institutions=new Map();
export function directory(id){
 if(institutions.has(id))return institutions.get(id);
 const t=territories.find(q=>q.id===id);
 if(!t)return [];
 const top=t.tier==='federal',prefix=titles[t.tier],list=[];
 function add([code,name,units],parent=null,coordination=null){
  const key=id+'/'+code;
  list.push({id:key,name,parent,coordination,territory:id});
  for(const [n,unit] of units.split(' ').entries())
   list.push({id:key+'/'+n,name:unit,parent:key,territory:id})
 }
 for(const [code,name,units] of bodies)add([code,top&&code==='court'?'联邦最高法院':prefix+name,units]);
 if(top)for(const row of federal)add(row);
 add(['government',top?'总理府':prefix+'政府','办公厅 政策研究室 政务服务中心 督办室']);
 for(const [code,name,units,onlyFederal] of ministries){
  if(!top&&onlyFederal)continue;
  add([code,name+(top?'部':'局'),units],id+'/government',top?null:t.parentId+'/'+code)
 }
 institutions.set(id,list);
 return list
}
export const landmarks=national?[
 ['assembly','联邦议会大楼','议会公众席','议会委员会','/assembly'],
 ['president','总统府','公民来信处','国事礼宾厅','/political-npc'],
 ['government','总理府','政务服务中心','内阁会议厅','/city-hall']
].map(([code,name,desk,hall,link],n)=>{
 const [i,j]=placeBlock(0,55+n,-5);
 return {i,j,code,name,desk,hall,link,id:'road-'+blockKey(i,j)*4}
}):[];
export function directoryPanel(parent,code){
 function add(tag,container,text){
  const element=document.createElement(tag);element.textContent=text;container.append(element);return element
 }
 const area=add('select',parent,'');area.setAttribute('aria-label','机构辖区');
 for(const t of territories)add('option',area,t.name+' · '+t.id).value=t.id;
 const search=add('input',parent,'');search.type='search';search.placeholder='查部门、下属机构或业务';
 const tree=add('section',parent,'');tree.className='officeTree';
 function render(){
  tree.replaceChildren();
  const rows=directory(area.value),term=search.value.trim();
  function show(row,where,match){
   const kids=rows.filter(q=>q.parent===row.id);
   if(!kids.length){
    if(match||row.name.includes(term))add('span',where,row.name);
    return
   }
   const group=document.createElement('details');
   add('summary',group,row.name);
   for(const q of kids)show(q,group,match||row.name.includes(term));
   if(group.childElementCount===1)return;
   group.open=!!term||row.id==='YD/'+code;
   if(row.coordination){
    const up=directory(row.coordination.split('/')[0]).find(q=>q.id===row.coordination);
    add('small',group,'业务协调 · '+territories.find(t=>t.id===up.territory).name+up.name)
   }
   where.append(group)
  }
  for(const row of rows.filter(q=>!q.parent).sort((a,b)=>Number(b.id==='YD/'+code)-Number(a.id==='YD/'+code)))show(row,tree,false);
  if(!tree.childElementCount)add('span',tree,'该辖区未找到相关机构')
 }
 area.onchange=search.oninput=render;render()
}
