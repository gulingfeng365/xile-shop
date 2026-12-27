// Extensible occupation definitions, deliberately separate from actual employers,
// certified qualifications, vacancies, named people, payroll and assignments.
// Each stable key can enter the shared occupationRole/approvedRoles interface
// only after the particular employer has admitted it.
const rows=[
 [0,[
 ['community-worker','社区工作者','走访住户'],['social-worker','社会工作者','受理社区服务'],['civil-servant','公务员','办理行政事务'],['tax-clerk','税务员','核对申报材料'],['administrative-assistant','行政助理','整理办件档案'],['registry-clerk','登记员','办理登记事务'],['budget-analyst','预算分析员','复核预算'],['statistician','统计员','汇总公共统计'],['archives-clerk','档案员','维护档案目录'],['public-receptionist','政务接待员','引导来办业务居民'],['municipal-inspector','市政巡查员','登记公共设施问题'],['emergency-coordinator','应急协调员','登记求助与协调资源']]],
 [1,[
 ['traffic-officer','交通警察','巡查交通秩序'],['dispatch-operator','接警员','登记派警申请'],['community-officer','社区民警','走访街坊'],['firefighter','消防员','执行救援值班'],['rescue-worker','救援员','参与安全救援'],['security-guard','保安员','值守出入口'],['lost-property-clerk','失物登记员','核对失物记录'],['case-assistant','案件助理','整理办案材料'],['safety-inspector','安全巡查员','检查公共安全隐患'],['guard-supervisor','安保主管','安排安保值班'],['police-clerk','警务文员','整理接警记录'],['fire-inspector','消防巡检员','登记消防设施状态']]],
 [2,[
 ['public-defender','法律援助律师','受理援助申请'],['legal-assistant','法律助理','整理文书'],['notary','公证员','核对申请材料'],['mediator','调解员','安排纠纷调解'],['court-clerk','庭务员','维护听证记录'],['court-interpreter','法庭翻译员','翻译程序材料'],['compliance-officer','合规专员','核对制度要求'],['legal-researcher','法务研究员','检索规则档案'],['audit-clerk','审计员','核查凭证'],['protection-officer','权益保护专员','登记权益求助'],['case-registrar','立案登记员','接收案件登记'],['legal-adviser','法律顾问','整理书面意见']]],
 [3,[
 ['credit-assistant','信贷助理','核对申请材料'],['cashier-bank','银行出纳员','核对现金流水'],['financial-analyst','财务分析师','整理账目趋势'],['bookkeeper','记账员','核对企业凭证'],['insurance-claim-clerk','保险理赔员','登记理赔申请'],['underwriter','核保员','审核风险材料'],['bank-receptionist','银行大堂经理','引导柜台业务'],['loan-officer','贷款专员','核对贷款资料'],['risk-officer','风险管理专员','登记风险指标'],['payroll-clerk','薪酬核算员','核对工资单'],['bank-operations','银行运营员','复核柜台记录'],['financial-manager','财务经理','编制企业预算']]],
 [4,[
 ['family-doctor','全科医生','接诊普通病人'],['dentist','牙医','处理口腔诊疗'],['surgeon','外科医生','安排模拟诊疗'],['pediatrician','儿科医生','接诊儿童'],['physiotherapist','康复治疗师','开展康复训练'],['lab-technician','医学检验师','登记检验结果'],['radiographer','放射技师','登记影像检查'],['public-health-worker','公共卫生员','维护健康随访'],['medical-receptionist','导诊员','安排候诊队列'],['medical-records-clerk','病案管理员','整理病案'],['medical-care-worker','护理员','协助日常护理'],['clinic-manager','门诊主任','统筹诊室排班']]],
 [5,[
 ['kindergarten-teacher','幼儿教师','组织学前活动'],['primary-teacher','小学教师','开展小学课程'],['secondary-teacher','中学教师','讲授中学课程'],['vocational-teacher','实训教师','指导模拟实训'],['assistant-teacher','助教','辅助课堂管理'],['school-librarian','图书管理员','维护馆藏借阅'],['school-counsellor','学生辅导员','记录学生服务'],['lab-assistant','实验助理','登记实验数据'],['research-assistant','科研助理','整理研究材料'],['campus-administrator','行政教务员','安排教学资源'],['language-instructor','语言教师','教授语言课程'],['sports-instructor','体育教师','组织体育教学']]],
 [6,[
 ['chef','厨师','制作餐食'],['baker','面包师','加工烘焙食品'],['waiter','服务员','接待餐饮顾客'],['barista','咖啡师','调制饮品'],['stock-clerk','理货员','盘点和补货'],['sales-associate','销售员','介绍商品'],['fishmonger','水产店员','整理水产库存'],['greengrocer','果蔬店员','整理蔬果库存'],['butcher-shop-clerk','肉类柜台店员','整理食品柜台'],['shop-manager','门店经理','核对门店经营'],['food-quality-clerk','食品验收员','检查食品货批'],['merchandiser','陈列员','维护货架陈列']]],
 [7,[
 ['factory-worker','生产工人','完成生产工序'],['assembly-worker','装配工','装配非武器产品'],['machinist','机加工工','加工普通零部件'],['electrician','电工','检查电气设施'],['welder','焊工','连接普通工件'],['mechanic','机械维修工','维护生产设备'],['production-planner','生产计划员','安排生产批次'],['packaging-worker','包装工','包装合格产品'],['food-processing-worker','食品加工工','加工食品原料'],['industrial-designer','工业设计师','设计普通产品'],['warehouse-worker','仓库工人','登记生产库存'],['production-supervisor','生产主管','安排车间排班']]],
 [8,[
 ['taxi-driver','出租车司机','接送预约乘客'],['ridehail-driver','网约车司机','完成接送订单'],['tram-driver','电车司机','运营定班电车'],['metro-driver','地铁司机','运营地铁车辆'],['train-driver','列车司机','运营定班列车'],['conductor','列车乘务员','服务车内乘客'],['station-agent','站务员','引导乘客进站'],['ticket-clerk','售票员','核对乘车票据'],['delivery-sorter','分拣员','按目的地分拣'],['delivery-driver','配送员','配送订单'],['parking-attendant','停车管理员','登记车位使用'],['fleet-maintainer','车辆维修员','检查运输车辆']]],
 [9,[
 ['cleaner','保洁员','公共区域清洁'],['sanitation-worker','环卫工人','清洁道路和收集垃圾'],['plumber','水管工','维护供水设施'],['carpenter','木工','加工建筑木件'],['mason','泥瓦工','修整墙地面'],['painter','油漆工','完成室内饰面'],['site-supervisor','施工监理','检查工程进度'],['architect','建筑师','设计建筑方案'],['property-manager','物业经理','安排物业服务'],['facility-technician','设施维修员','维护楼宇设施'],['gardener','园丁','维护小区绿化'],['surveyor','测量员','登记现场测量']]],
 [10,[
 ['crop-grower','种植工','播种和收获作物'],['vegetable-grower','菜农','管理蔬菜种植'],['orchard-worker','果农','护理果树'],['livestock-worker','畜牧饲养员','照料牲畜'],['aquaculture-worker','水产养殖员','照料养殖设施'],['fisheries-worker','水产捕捞工','整理合法渔获'],['forestry-worker','护林员','巡查林地'],['agricultural-technician','农技员','核对种植记录'],['farm-mechanic','农机维修员','维护农机'],['irrigation-worker','灌溉工','维护灌溉设施'],['produce-grader','农产品分级员','核对收获品级'],['nursery-worker','育苗员','管理苗木']]],
 [11,[
 ['news-reporter','新闻采编员','采访并核对新闻材料'],['proofreader','校对员','校对稿件文字'],['publisher','出版编辑','审核出版材料'],['museum-guide','博物馆讲解员','介绍展品'],['curator','策展员','布置展陈'],['tour-receptionist','旅游接待员','安排访客服务'],['hotel-receptionist','酒店前台','办理入住登记'],['hotel-housekeeper','客房服务员','整理客房'],['event-planner','活动策划员','安排文化活动'],['graphic-designer','平面设计师','设计宣传材料'],['video-editor','视频剪辑师','整理视频素材'],['audio-technician','音响师','维护活动音响']]]
];
export const additionalOccupationCatalog=Object.freeze(rows.flatMap(([sector,list])=>list.map(([slug,title,duty])=>Object.freeze({sector,key:'extra:'+slug,title,duty,proposed:true}))));
export function roleCatalogForSector(sector){return additionalOccupationCatalog.filter(r=>r.sector===sector);}
