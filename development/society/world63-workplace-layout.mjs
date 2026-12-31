// Semantics for the furniture already drawn by lobby() / upperRoom().
// A place fits one person. Several eligible roles can share it across shifts.
// No vacancy, employee, licence, paid time or item is created by this map.
const workAreas = [
  ['社区走访','政务受理','材料审核','许可复核','预算办公室'],
  ['接警','巡逻交接','调查','勤务编排','警务指挥'],
  ['法律服务','案卷审阅','听证','监察','书记登记'],
  ['银行柜台','信贷','会计','保险','行务'],
  ['门诊','护理','药房核验','急救交接','院务'],
  ['教学','指导实习','实验记录','教务','校务'],
  ['门店服务','收银','采购验收','门店管理','经营管理'],
  ['车间操作','工艺设计','质量检查','设备维修','生产管理'],
  ['班次交接','货运交接','快件交接','调度','仓储'],
  ['施工交接','设计','测绘','房产服务','工程验收'],
  ['农产品交接','渔获交接','牧场交接','林场交接','农场管理'],
  ['采访','编辑','摄影器材','旅游咨询','接待管理']
];
const offices = ['市政会议室','勤务调度室','监察听证厅','信贷审批室','院务办公室','教务处',
  '经理室','生产计划室','调度室','工程项目部','经营室','新闻编辑室'];
const furnitureFeet = [[420,153],[107,244],[704,244],[107,297],[704,297]];
// For each fixed job, related catalogue entries may use the same physical
// work area. Names come from the occupation owner. Missing roles stay closed.
const byArea = [
  ['community-worker social-worker municipal-inspector','civil-servant administrative-assistant registry-clerk public-receptionist','tax-clerk archives-clerk','emergency-coordinator','budget-analyst statistician'],
  ['dispatch-operator lost-property-clerk police-clerk','traffic-officer community-officer security-guard','case-assistant','guard-supervisor safety-inspector',''],
  ['public-defender legal-assistant legal-adviser','notary legal-researcher','court-interpreter mediator','compliance-officer protection-officer audit-clerk','court-clerk case-registrar'],
  ['cashier-bank bank-receptionist','credit-assistant loan-officer','financial-analyst bookkeeper payroll-clerk','insurance-claim-clerk underwriter risk-officer','bank-operations financial-manager'],
  ['family-doctor surgeon','medical-care-worker','','public-health-worker','clinic-manager medical-records-clerk'],
  ['assistant-teacher language-instructor sports-instructor','vocational-teacher','lab-assistant research-assistant','school-counsellor','campus-administrator'],
  ['chef baker barista','waiter sales-associate','stock-clerk food-quality-clerk','merchandiser','shop-manager'],
  ['factory-worker assembly-worker packaging-worker food-processing-worker','industrial-designer machinist','warehouse-worker','electrician welder mechanic','production-supervisor production-planner'],
  ['taxi-driver ridehail-driver tram-driver metro-driver train-driver conductor','delivery-driver','delivery-sorter','station-agent ticket-clerk parking-attendant','fleet-maintainer'],
  ['plumber carpenter mason painter','architect','surveyor','cleaner sanitation-worker property-manager facility-technician gardener','site-supervisor'],
  ['crop-grower vegetable-grower orchard-worker','aquaculture-worker fisheries-worker irrigation-worker','livestock-worker','forestry-worker nursery-worker','farm-mechanic agricultural-technician produce-grader'],
  ['news-reporter','proofreader publisher','graphic-designer video-editor audio-technician','museum-guide curator tour-receptionist','hotel-receptionist hotel-housekeeper event-planner']
];
const medical = [
  ['intake','导诊',[396,250],['medical-receptionist']],
  ['pediatrics','儿科诊室',[210,244],['pediatrician']],
  ['dental','口腔诊室',[644,244],['dentist']],
  ['lab','检验交接',[640,297],['lab-technician','radiographer']],
  ['rehab','康复接待',[170,297],['physiotherapist']]
];
const teams = [
  ['dispatch','值班调度',['dispatch-operator']],
  ['fire','消防出勤',['firefighter']],
  ['rescue','救援交接',['rescue-worker']],
  ['inspection','消防巡查',['fire-inspector']],
  ['supplies','装备清点',['safety-inspector']]
];
const extra = list => list.map(s => 'extra:' + s);

// Callers supply the installed map and its own room points, never client
// coordinates. Keep ordinary service interactions and staff feet separate.
export function workplaceLayout(lot, floor, {services, counters, seat, schools,
  libraryTable, stacks, sunnyShowcase, marketStands, jobAt, isDevelopment=false}) {
  const plotId = lot.plotId, room = plotId + ':' + floor;
  const district = lot.sector != null && plotId === 'district-' + lot.city + '-' + lot.sector;
  const branch = lot.branch === 2 && plotId === 'post-' + lot.city + '-2';
  const shopFront = lot.firm != null && plotId.startsWith('front-');
  const school = plotId === 'school' || lot.schoolIndex != null;
  const classroom = district && lot.sector === 5 && floor === 2;
  const library = school && floor === 3;
  const clinic = district && lot.sector === 4;
  const developed = isDevelopment && !lot.site && !lot.closed && /^road-\d+$/.test(plotId) && lot.sector == null &&
    lot.schoolIndex == null && lot.firm == null;
  const shop = developed && lot.use === 'retail' && lot.name === '生鲜小店';
  const community = developed && lot.use === 'healthcare' && lot.name === '社区诊所';
  const classes = developed && lot.use === 'education' && lot.name === '社区学堂';
  const sector = branch ? 1 : school || classes ? 5 : community ? 4 : shop ? 6 : lot.sector ?? null;
  const stations = [];
  const station = (key, title, position, kind, roles = [], action = null) => {
    stations.push({id:room + '/' + key, key, title, room, kind, position:[...position],
      role:roles[0] ?? null, roles, action, capacity:1});
  };
  const deskTitle = library ? '图书馆' : classroom ? '讲台' :
    floor === 3 && (district || shopFront) ? offices[sector] :
    floor === 2 ? (lot.schoolIndex != null ? '实训台' : '值班台') : services[lot.use][0];
  const deskRoles = classroom ? ['base:0'] : school && floor === 2 ? ['base:2','extra:research-assistant'] :
    floor !== 1 ? [] : branch ? extra(['firefighter','rescue-worker']) :
    district ? ['base:0'] : [];
  station('service', deskTitle, [420,250], 'service', deskRoles, 'service');
  if (floor === 1 && district) {
    station('counter', counters[sector][0], [166,236], 'service',
      clinic ? ['base:2'] : sector === 5 ? ['base:3'] : [], 'counter');
    // Coordinates are shared with the existing fixed civic crew. Never
    // turn their scheduled projection into a record of actual attendance.
    workAreas[sector].forEach((title, index) => {
      const feet = index === 0 && sector === 5 ? [359,153] : furnitureFeet[index];
      const related = extra(byArea[sector][index].split(' ').filter(Boolean));
      station('base-' + index, title, feet, 'staff', ['base:' + index,...related]);
    });
    if (sector === 10) marketStands.forEach(({x,y,label},i) =>
      station('produce-' + i, label + '摊', [x,y], 'service', [], 'produce' + i));
  }
  if (floor === 1 && shopFront) {
    for (const [index, feet] of furnitureFeet.entries()) {
      const job = jobAt(lot, index);
      if (job) station('base-' + index, job.title, feet, 'staff', ['base:' + index]);
    }
  }
  if (floor === 1 && branch) {
    teams.forEach(([key, title, roles], index) =>
      station(key, title, furnitureFeet[index], 'staff', extra(roles)));
  }
  if (floor === 1 && clinic) {
    station('waiting', '候诊', [420,290], 'visitor');
    station('child','儿科候诊',[210,294],'visitor');
    station('companion','陪同席',[246,294],'visitor');
    station('dental-wait','口腔候诊',[644,276],'visitor');
    for (const [key, title, p, roles] of medical) station(key, title, p, 'staff', extra(roles));
  }
  if (floor === 1 && sunnyShowcase) {
    station('showcase', '橱窗展柜', [sunnyShowcase.x,sunnyShowcase.y], 'service', [], 'mall-showcase');
  }
  if (floor === 1 && shop) {
    station('fresh','生鲜交接',[107,244],'staff',extra(['fishmonger','greengrocer','butcher-shop-clerk']));
    station('till','收银',[704,244],'staff',['base:1']);
  }
  if (floor === 1 && community) {
    station('reception','门诊接待',[107,244],'staff',extra(['family-doctor','medical-receptionist']));
    station('waiting','候诊',[420,290],'visitor');
  }
  if (floor === 1 && classes) {
    // A teaching area can host a preschool group only after the academic
    // owner has approved that course. This does not create a kindergarten.
    station('class','教学区',[359,153],'staff',extra(['kindergarten-teacher','assistant-teacher']));
    station('student','学习座位',seat,'visitor');
  }
  if (classroom) {
    station('student', '旁听座位', seat, 'visitor', [], 'seat');
    station('assistant', '助教', [298,225], 'staff', extra(['assistant-teacher']));
    station('research', '实验记录', [616,258], 'staff', ['base:2',...extra(['lab-assistant','research-assistant'])]);
  }
  if (plotId === 'road-964043736' && floor === 1) {
    // Named-school reception and guardian waiting points are distinct physical slots.
    // Geometry does NOT confer appointment or enrollment authority.
    station('registration-staff','教务登记',[420,274],'staff',extra(['campus-administrator']));
    station('registration-guardian','监护人登记等候',[396,250],'visitor');
    station('lesson-guardian','陪同等候',[193,274],'visitor');
  }
  if (school && !library) {
    const stage = plotId === 'school' ? 1 : schools[lot.schoolIndex].stage;
    const subject = stage === 0 ? 'primary-teacher' : stage <= 2 ? 'secondary-teacher' : 'research-assistant';
    station('teacher', floor === 1 ? '教师备课' : '实训指导', [359,153], 'staff',
      floor === 1 ? extra([subject,'assistant-teacher']) : extra(['vocational-teacher','lab-assistant']));
    station('student', '学习座位', seat, 'visitor');
  }
  if (library) {
    station('library', '阅览桌', [libraryTable.x,libraryTable.y], 'visitor', [], 'library-table');
    stacks.forEach(({x,y,label},i) => station('shelf-' + i, label + '书架', [x,y], 'service', [], 'shelf' + i));
    station('librarian', '借阅登记', [107,244], 'staff', extra(['school-librarian']));
  }
  return {room, sector, stations, landing:classroom ? [161,490] : [420,490],
    stairs:classroom ? [665,490] : [630,450]};
}
