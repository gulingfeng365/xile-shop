// Reconstruct a single floor on demand from the same specification that was
// measured by the district builder. Local coordinates are in game units. The
// street door is south; the world placement owns rotation, never the floor.
import {metre} from './city2d-grid.js';
import {measureFloor} from './city2d-rebuild-area.js';

const outer = 6, partition = 4; // 250 and ~167 mm
const pupils = 'pupil-seats', students = 'seminar-seats', visitors = 'visitor-places';
const desks = 'workstations', counters = 'service-counters', machines = 'equipment-bays';

// Each row lists NW, NE, SW and SE rooms in order along a cross-shaped hall.
// Profiles specify clear bay dimensions in metres. Repeated bays have a wall
// allowance so an 8 x 8 classroom stays 64 m² after subdivision.
function profile(label, use, width, depth, unit, floors, hall = 2.5) {
  const rows = floors.map(row => row.map(side => side.split(' ')));
  const divisions = Math.max(...rows.flat().map(side => side.length));
  return {label, use, bay:width*metre + (divisions-1)*partition,
    roomDepth:depth*metre, hall:hall*metre, unit, rows};
}

const teaching = 'classroom classroom classroom';
const school = (label, lab) => profile(label, 'education', 24, 8, pupils, [
  [teaching, teaching, 'classroom classroom infirmary', 'registration office sanitary'],
  [teaching, teaching, 'classroom classroom sanitary', lab+' preparation'],
  [teaching, teaching, 'classroom staff sanitary', 'library reading'],
  [teaching, 'classroom classroom small-classroom', 'sanitary office staff', 'assembly']
]);
const college = (label, classroom) => profile(label, 'education', 18, 8, students, [
  [classroom+' '+classroom, 'seminar seminar', 'registration office', 'staff sanitary'],
  ['lab practice', 'seminar seminar', 'seminar seminar', 'preparation sanitary'],
  ['library', 'reading archive', 'seminar seminar', 'staff sanitary']
]);
const ward = ['ward ward ward ward ward', 'ward ward ward ward ward',
  'ward clean nurse soiled sanitary', 'ward treatment pharmacy office sanitary'];
const workFloor = ['office office', 'office office', 'meeting records', 'office sanitary'];
const publicDesk = (name, sector, main, back) => profile(name, sector, 10, 6, counters, [
  [back, 'office records', main, 'waiting sanitary']
]);
const utility = (label, room) => profile(label, 'civic', 10, 7, machines, [
  [room, room, 'control', 'maintenance storage']
]);
const transport = (label, check) => profile(label, 'civic', 21, 10, 'waiting-seats', [
  ['lounge', 'lounge', check, 'ticketing sanitary'],
  ['lounge', 'lounge', 'transfer', 'baggage staff']
], 4);

const profiles = {
  kindergarten:profile('幼儿园','education',9,7,'child-places',[
    ['playroom','playroom','care sanitary','registration staff']
  ]),
  school:school('综合学校','science'),
  'primary-school':school('小学','art'),
  'lower-secondary-school':school('初中','science'),
  'upper-secondary-school':school('高中','lab'),
  university:college('大学教学楼','seminar'),
  'masters-institute':college('研究生院','graduate'),
  'doctoral-research-institute':college('博士研究院','research'),
  'vocational-school':profile('职业学校','education',16,8,'training-stations',[
    ['training','training','registration','staff sanitary'],
    ['training','training','lab','preparation sanitary'],
    ['training','training','library','reading sanitary']
  ]),
  'learning-centre':profile('社区学堂','education',8,8,pupils,[
    ['classroom','classroom','registration','reading sanitary']
  ]),
  'research-centre':profile('科研中心','education',12,8,desks,[
    ['lab','lab','office','preparation sanitary'], workFloor, ['lab','lab','office','reading']
  ]),
  pharmacy:publicDesk('药房','healthcare','counter','pharmacy'),
  'clinical-lab':publicDesk('检验所','healthcare','counter','lab'),
  clinic:profile('社区诊所','healthcare',8,4,'visits-per-day',[
    ['consult clean','consult soiled','waiting','reception treatment']
  ]),
  'hospital-outpatient-and-ward':profile('综合医院','healthcare',25,8,'beds',[
    ['consult consult consult consult consult','diagnostic treatment emergency',
     'waiting reception triage','pediatrics dental pharmacy sanitary'],
    ['diagnostic lab lab','treatment treatment rehab','clean nurse soiled sanitary','staff office storage'],
    ward
  ],3),
  'manufacturing-workshop':profile('制造厂','office',20,12,'production-stations',[
    ['production','production','warehouse','loading quality'],
    ['production','production','production','maintenance office sanitary']
  ],4),
  'freight-logistics-terminal':profile('货运站','civic',16,10,'handling-stations',[
    ['handling','warehouse','loading','dispatch storage'],
    ['handling','handling','storage','office sanitary']
  ],4),
  bookshop:profile('书店','retail',7,5,visitors,[
    ['stock','reading','sales','till']
  ]),
  cafe:profile('咖啡馆','retail',7,5,visitors,[
    ['bakery','stock sanitary','seating','till']
  ]),
  shop:profile('沿街店铺','retail',5,5,visitors,[
    ['stock','till','sales','sales']
  ]),
  'food-retail-production':profile('烘焙店','retail',7,6,visitors,[
    ['bakery','stock sanitary','sales','till seating']
  ]),
  'produce-market-agricultural-service':profile('农产品市场','retail',12,9,'stalls',[
    ['stock','weighing wash','produce','produce']
  ],3),
  supermarket:profile('超市','retail',14,8,visitors,[
    ['stock cold','checkout','sales','sales']
  ],3),
  'multi-tenant-shopping-centre':profile('商场','retail',24,10,visitors,[
    ['stock loading','reception sanitary','tenant tenant','tenant tenant'],
    ['tenant tenant','tenant tenant','tenant tenant','seating sanitary']
  ],4),
  office:profile('办公楼','office',16,7,desks,[
    ['office office','office office','reception meeting','office sanitary'], workFloor
  ]),
  civic:publicDesk('社区服务站','civic','counter','records'),
  'municipal-service':publicDesk('市政服务中心','civic','counter','registration'),
  'community-police-service':publicDesk('警务服务站','civic','counter','interview'),
  'judicial-public-service':publicDesk('司法中心','civic','counter','hearing'),
  'finance-service':publicDesk('银行','office','counter','advice'),
  'postal-service':publicDesk('邮局','civic','counter','parcels'),
  'public-reception':publicDesk('公共接待处','civic','counter','staff'),
  'institutional-assembly':publicDesk('议会接待处','civic','counter','hearing'),
  'institutional-president':publicDesk('总统府接待处','civic','counter','correspondence'),
  'institutional-government':publicDesk('政府服务厅','civic','counter','meeting'),
  'fire-rescue-public-service':profile('消防救援站','civic',12,10,'vehicle-bays',[
    ['storage','dispatch','garage','garage'], ['office','staff','training','sanitary']
  ],4),
  'industrial-support':profile('机修工坊','office',12,7,desks,[
    ['maintenance','storage','office','dispatch']
  ],4),
  'freight-dispatch':profile('货运调度处','civic',10,6,desks,[
    ['storage','dispatch','office','waiting']
  ],3),
  'construction-service':profile('营造社','office',9,7,desks,[
    ['office','design','reception','materials'], ['design','office','meeting','staff sanitary']
  ]),
  'media-cultural-service':profile('媒体中心','office',10,7,desks,[
    ['studio','office','reception','archive'], ['office','office','studio','staff sanitary']
  ]),
  'public-library':profile('公共图书馆','civic',12,8,'reading-seats',[
    ['library','library','reading','reception sanitary'],['reading','reading','library','archive']
  ]),
  culture:profile('文化馆','civic',15,9,'audience-seats',[
    ['theatre','exhibition','reception','staff sanitary'],['theatre','theatre','exhibition','archive']
  ]),
  sports:profile('体育馆','civic',24,12,'training-places',[
    ['gym','gym','reception changing','storage sanitary']
  ],3),
  lodging:profile('旅宿','retail',9,5,'guest-beds',[
    ['suite suite','suite suite','reception','laundry sanitary'],
    ['suite suite','suite suite','suite suite','suite suite']
  ]),
  'bus-terminal':profile('客运站','civic',12,7,'waiting-seats',[
    ['lounge','lounge','platform','ticketing sanitary']
  ], 3),
  terminal:transport('铁路客站','platform'),
  airport:transport('机场航站楼','checkin'),
  'water-works':utility('供水站','pump'),
  substation:utility('变电站','transformer'),
  sewer:utility('污水处理站','treatment-plant'),
  telecom:profile('通信站','civic',4,4,machines,[
    ['equipment','equipment','control','maintenance']
  ],2)
};

// Original zoning is preserved for address compatibility. Only a public
// sales programme can be a shopping destination. Guest beds are not shops.
export function isRetailStore(spec){
  return spec?.kind==='service' && spec.use==='retail' && spec.type!=='lodging' &&
    Object.hasOwn(profiles,spec.type) && profiles[spec.type].use==='retail';
}

export const serviceTypes = Object.freeze(Object.keys(profiles));

// Explicit signed-spec opt-in for recalibrated major facilities. Legacy profiles and
// town satellite halls are unchanged, and location/capacity authority is external.
// Room/corridor dimensions are game design targets, not real building standards.
export const institutionalEnvelopeVersion='v1-expanded';
const expandedTypes=Object.freeze({
  'hospital-outpatient-and-ward':{bayNumerator:3,bayDenominator:2,depth:2},
  'multi-tenant-shopping-centre':{bayNumerator:2,bayDenominator:1,depth:2}
});
function geometryProfile(type,version,cityHall=false) {
  const p=profiles[type];
  if(version===undefined)return p;
  if(version!==institutionalEnvelopeVersion || cityHall || !Object.hasOwn(expandedTypes,type))
    throw Error('unsupported institutional envelope');
  const rule=expandedTypes[type],bay=p.bay*rule.bayNumerator/rule.bayDenominator;
  if(!Number.isSafeInteger(bay))throw Error('invalid expanded bay');
  return {...p,bay,roomDepth:p.roomDepth*rule.depth};
}

export function serviceShell(type, {use, levels = 1, programLevels = 1, cityHall = false, institutionalEnvelope} = {}) {
  if (!Object.hasOwn(profiles,type) || ![levels,programLevels].every(n => Number.isSafeInteger(n) && n > 0 && n <= 99))
    throw Error('invalid service programme');
  const p = geometryProfile(type,institutionalEnvelope,cityHall);
  const plan = type==='manufacturing-workshop' ? programLevels : Math.max(p.rows.length,programLevels);
  if(cityHall&&!['airport','terminal'].includes(type))throw Error('invalid terminal lounge');
  const label=cityHall?(type==='airport'?'城市候机厅':'城市候车厅'):p.label;
  return {kind:'service', type, label, ...(cityHall?{cityHall:true}:{}),
    ...(institutionalEnvelope===undefined?{}:{institutionalEnvelope}), use:use ?? p.use,
    frontage:2*(outer+p.bay+partition)+4*metre,
    depth:2*(outer+p.roomDepth+partition)+p.hall,
    levels:Math.max(plan,levels), programLevels:plan, capacity:{unit:p.unit, amount:0}};
}

// Require the canonical opt-in shape before a signed spec can be accepted.
// Absence intentionally retains all previous geometry and serialization.
function verifyInstitutionalEnvelopeShape(spec){
  if(spec?.institutionalEnvelope===undefined)return spec;
  if(spec.kind!=='service')throw Error('institutional envelope requires service');
  const p=geometryProfile(spec.type,spec.institutionalEnvelope,spec.cityHall);
  if(!p||spec.use!==p.use)throw Error('institutional use mismatch');
  const expected=serviceShell(spec.type,{use:spec.use,levels:spec.levels,programLevels:spec.programLevels,
    cityHall:spec.cityHall,institutionalEnvelope:spec.institutionalEnvelope});
  if(['frontage','depth','levels','programLevels'].some(k=>expected[k]!==spec[k]))
    throw Error('institutional envelope dimensions mismatch');
  return spec;
}

// Full signed-header check, separate from the raw per-floor constructor.
// Only a known immutable profile tuple controls the cached geometric result;
// untrusted metadata is validated on every call. Old specs perform no work.
const envelopeMeasureCache=new Map(),measureCacheLimit=128;
const metrics=['grossM2','usableM2','freeM2','walkableM2'];
export function verifyInstitutionalEnvelope(spec){
  if(spec?.institutionalEnvelope===undefined)return spec;
  verifyInstitutionalEnvelopeShape(spec);
  const key=[spec.type,spec.use,spec.levels,spec.programLevels,spec.institutionalEnvelope].join('/');
  let expected=envelopeMeasureCache.get(key);
  if(!expected){
    const shell=serviceShell(spec.type,{use:spec.use,levels:spec.levels,programLevels:spec.programLevels,
      institutionalEnvelope:spec.institutionalEnvelope});
    expected={...Object.fromEntries(metrics.map(k=>[k,0])),
      capacityUnit:shell.capacity.unit,capacityAmount:0,workstations:0};
    for(let level=1;level<=shell.levels;level++){
      const plan=serviceFloor(shell,level),areas=measureFloor(shell,plan);
      for(const k of metrics)expected[k]+=areas[k];
      for(const r of plan.rooms){
        expected.capacityAmount+=r.capacity??0;
        if(['production','handling','counter'].includes(r.kind))expected.workstations+=r.capacity??0;
      }
      expected.workstations+=plan.fixtures.filter(f=>f.kind==='workstation').length;
    }
    expected.capacityLabel=expected.capacityUnit==='beds'?'病床':'顾客位';
    expected.beds=expected.capacityUnit==='beds'?expected.capacityAmount:null;
    expected.workstations=expected.workstations||null;
    Object.freeze(expected);
    envelopeMeasureCache.set(key,expected);
    if(envelopeMeasureCache.size>measureCacheLimit)envelopeMeasureCache.delete(envelopeMeasureCache.keys().next().value);
  }
  const sameArea=k=>Number.isFinite(spec[k])&&Math.abs(spec[k]-expected[k])<1e-6;
  if(!metrics.every(sameArea)||spec.capacity?.unit!==expected.capacityUnit||
    spec.capacity.amount!==expected.capacityAmount||spec.capacity.label!==expected.capacityLabel||
    spec.beds!==expected.beds||spec.workstations!==expected.workstations||spec.operatingCapacity!==null)
    throw Error('institutional envelope measured data mismatch');
  return spec;
}

const roomLabels = {
  playroom:'活动室', care:'保育室', classroom:'教室', 'small-classroom':'小班教室', infirmary:'医务室', registration:'登记处',
  office:'办公室', sanitary:'卫生间', preparation:'准备室', art:'美术室', science:'科学实验室',
  lab:'实验室', library:'图书馆', reading:'阅览室', assembly:'礼堂', staff:'员工休息室',
  seminar:'研讨教室', graduate:'硕士研讨室', research:'博士研讨室', practice:'实训室',
  archive:'档案室', training:'技能实训室', ward:'病房', consult:'诊室', clean:'洁净间',
  soiled:'污物间', waiting:'等候区', reception:'接待室', treatment:'治疗室', triage:'导诊室',
  diagnostic:'检查室', emergency:'急诊室', pediatrics:'儿科', dental:'口腔科', pharmacy:'药房',
  rehab:'康复室', nurse:'护士站', storage:'库房', production:'生产车间', warehouse:'仓储区',
  loading:'装卸区', quality:'质检室', maintenance:'维修间', handling:'分拣区', dispatch:'调度室',
  stock:'备货间', till:'收银台', sales:'卖场', bakery:'烘焙间', seating:'用餐区', produce:'农贸摊区',
  weighing:'计量区', wash:'清洗间', cold:'冷藏室', checkout:'结算区', tenant:'商铺',
  meeting:'会议室', records:'资料室', counter:'服务大厅', interview:'接谈室', hearing:'听证厅',
  advice:'咨询室', parcels:'包裹分拣', correspondence:'来信室', garage:'车库', design:'设计室',
  materials:'样品间', studio:'录音室', theatre:'演出厅', exhibition:'展厅', gym:'训练馆',
  changing:'更衣室', suite:'客房', laundry:'洗衣房', lounge:'候车厅', platform:'站台通道',
  checkin:'值机大厅', ticketing:'售票处', baggage:'行李厅', transfer:'换乘厅', control:'控制室',
  information:'换乘咨询处', timetable:'班次查询处',
  pump:'水泵间', transformer:'变压器间', 'treatment-plant':'处理间', equipment:'机房'
};

// The capacity of a room is tied to the quantity of equipment that actually
// fits or, for standing visitors, to net area plus an explicit room cap.
// A design visit is a scheduling assumption, not a treated patient.
function furnish(room, fixtures, north, unit, type, {maxShelfLength=Infinity,officeAreaLimit=Infinity}={}) {
  const [left,top,w,h] = room.rect;
  const kind = room.kind;
  const add = (object, x, y, a, b) => {
    if (x<0 || y<0 || x+a>w || y+b>h) throw Error('fixture outside '+kind);
    fixtures.push({kind:object, room:room.id, rect:[left+x,top+(north ? h-y-b : y),a,b]});
  };
  const count = (measure,amount) => {
    if (measure===unit) room.capacity=amount;
  };
  // Banks of objects on the two sides of a clear centre aisle. y is the
  // distance from the inside of the door, irrespective of corridor side.
  const grid = (object,number,a,b,columns=1,lane=32) => {
    const rows = Math.ceil(number/(columns*2));
    const pitchX = (w-lane)/(2*columns), pitchY = (h-16)/rows;
    if (pitchX<a || pitchY<b) throw Error('insufficient space for '+object+' in '+kind);
    for(let i=0;i<number;i++) {
      const x = Math.floor((Math.floor(i/2)%columns+.5)*pitchX-a/2);
      const y = 16+Math.floor((Math.floor(i/(columns*2))+.5)*pitchY-b/2);
      add(object,i%2 ? w-x-a : x,y,a,b);
    }
  };
  if (['classroom','small-classroom','seminar','graduate','research','practice','training'].includes(kind)) {
    const n = kind==='small-classroom' ? 10 : kind==='classroom' ? 30 : 20;
    const cols = n/10;
    for(let i=0;i<n;i++) {
      // Each desk/chair pair fronts the middle or one of two side aisles.
      const x = [6,46,62][Math.floor(i/2)%cols];
      add('desk-chair',i%2 ? w-x-16 : x,22+26*Math.floor(i/(2*cols)),16,18);
    }
    add('lectern',8,h-32,34,19);
    count(kind==='training' ? 'training-stations' : kind.includes('classroom') ? pupils : students,n);
  } else if (kind==='playroom') {
    grid('child-table',9,24,22,2);
    count('child-places',18);
  } else if (kind==='production' || kind==='handling') {
    const n=kind==='production' ? 12 : 8;
    grid('equipment',n,56,38,2,4*metre);
    count(kind==='production' ? 'production-stations' : 'handling-stations',n);
  } else if (kind==='ward') {
    for(let i=0;i<3;i++) add('patient-bed',2,26+55*i,48,23);
    add('washbasin',w-25,h-28,22,22);
    count('beds',3);
  } else if (kind==='consult') {
    add('exam-couch',4,24,22,52);
    add('medical-desk',w-27,24,23,29);
    count('visits-per-day',30);
  } else if (kind==='suite') {
    add('bed',4,26,30,52);
    add('wardrobe',w-24,18,20,59);
    count('guest-beds',1);
  } else if (kind==='office' || kind==='design') {
    // Up to seven workstations per office, at least 8 m² each.
    const n = Math.min(kind==='design' ? 6 : 7,Math.floor(Math.min(w*h,officeAreaLimit)/(metre**2*8)));
    grid('workstation',n,Math.min(35,Math.floor((w-32)/2)),19);
    count(desks,n);
  } else if (kind==='tenant'||kind==='sales') {
    grid('shelf',w>=200 ? 6 : 2,18,Math.min(h-60,maxShelfLength-60),w>=200 ? 3 : 1);
    const limit=kind==='tenant' ? 30 : type==='food-retail-production' ? 8 : 55;
    count(visitors,Math.min(limit,Math.floor(w*h/(metre**2*4))));
  } else if (kind==='reading'||kind==='theatre'||kind==='lounge') {
    const n = Math.min(72,Math.floor(w*h/(metre**2*2.5)));
    grid('seat',n,13,13,Math.max(1,Math.floor((w-32)/60)));
    count(({reading:'reading-seats',theatre:'audience-seats',lounge:'waiting-seats'})[kind],n);
  } else if (kind==='counter') {
    const n=type==='finance-service' ? 4 : 5;
    grid('counter',n,36,20);
    count(counters,n);
  } else if (kind==='produce') {
    grid('stall',12,32,27,2);
    count('stalls',12);
  } else if (kind==='garage') {
    grid('vehicle-bay',3,54,150,2,64);
    count('vehicle-bays',3);
  } else if (kind==='gym') {
    grid('training-mat',20,38,58,3,64);
    count('training-places',20);
  } else if (['equipment','pump','transformer','treatment-plant'].includes(kind)) {
    const n=kind==='equipment'?2:6;
    grid('equipment',n,26,34);
    count(machines,n);
  } else if (['library','archive','warehouse','materials','storage','stock','records','cold','pharmacy','baggage','parcels'].includes(kind)) {
    const columns=Math.max(1,Math.floor((w-40)/116));
    grid('shelf',2*columns,20,Math.min(h-56,maxShelfLength-56),columns);
  } else if (['sanitary','clean','soiled','wash','laundry','changing'].includes(kind)) {
    grid('washbasin',2,22,15);
  } else if (type==='cafe' && kind==='seating') {
    grid('seat',8,16,17,2);
    count(visitors,8);
  } else if (['waiting','seating','assembly','hearing','meeting','staff'].includes(kind)) {
    grid('bench',4,26,15);
  } else if (kind==='loading') {
    grid('pallet',6,42,38,1,4*metre);
  } else {
    grid('counter',2,23,17);
  }
}

export function serviceFloor(spec,level) {
  if (spec?.kind!=='service' || !Object.hasOwn(profiles,spec.type) ||
      ![spec.levels,spec.programLevels,level].every(n=>Number.isSafeInteger(n) && n>=1 && n<=99) ||
      spec.programLevels>spec.levels || level>spec.levels) throw Error('invalid service floor');
  verifyInstitutionalEnvelopeShape(spec);
  const p=geometryProfile(spec.type,spec.institutionalEnvelope,spec.cityHall), {frontage:w,depth:h}=spec;
  const front=w/2, corridor=h/2, aisle=4*metre, d=p.roomDepth;
  if (2*(outer+p.bay+partition)+aisle!==w || 2*(outer+d+partition)+p.hall!==h)
    throw Error('inconsistent service dimensions');
  const rooms=[], walls=[], fixtures=[];
  const entry=[front,h-24], core=spec.levels>1 ? [front,outer+d-24] : null;
  const faces = level<=spec.programLevels ? p.rows[Math.min(level,p.rows.length)-1]
    : ['records','office','staff','sanitary'].map(k=>[k]);
  walls.push([0,0,w,outer],[0,outer,outer,h-2*outer],[w-outer,outer,outer,h-2*outer]);
  if (level===1) walls.push([0,h-outer,front-metre,outer],[front+metre,h-outer,front-metre,outer]);
  else walls.push([0,h-outer,w,outer]);
  if (core) {
    // One fixed landing per level. Both solids leave an unobstructed approach.
    fixtures.push({kind:'stairs',rect:[front-46,outer,48,spec.institutionalEnvelope===undefined?d-48:Math.min(d-48,profiles[spec.type].roomDepth-48)]});
    fixtures.push({kind:'lift',rect:[front+6,outer,40,46]});
  }
  for (let i=0;i<4;i++) {
    const north=i<2;
    const y=north?outer:h-outer-d, wallY=north?y+d:y-partition;
    const start=i%2 ? front+aisle/2+partition : outer;
    const end=start+p.bay, kinds=faces[i];
    walls.push([i%2 ? start-partition : end,north ? y : wallY,partition,d+partition]);
    let next=start, above=start, originalUsed=0;
    for (const [j,programme] of kinds.entries()) {
      // The satellite lounge offers travel information and waiting seats.
      // Admission, ticket gates and vehicle access remain at the native site.
      const kind=spec.cityHall ? ({checkin:'information',platform:'information',ticketing:'timetable'})[programme]??programme : programme;
      const label=kind==='lounge'&&spec.type==='airport'?'候机厅':roomLabels[kind];
      const width=Math.floor((end-next+partition)/(kinds.length-j))-partition;
      // Reconstruct the original bay division in order to preserve established
      // design workstation counts until the employer owner changes its plan.
      const originalWidth=Math.floor((profiles[spec.type].bay-originalUsed+partition)/(kinds.length-j))-partition;
      originalUsed+=originalWidth+partition;
      const cx=next+width/2;
      const doorWidth=Math.min(width-24,p.hall>=4*metre ? 3*metre : 1.5*metre);
      walls.push([above,wallY,cx-doorWidth/2-above,partition]);
      above=cx+doorWidth/2;
      const room={id:level+'-'+i+'-'+j,kind,label,rect:[next,y,width,d],
        door:[cx,wallY+partition/2],point:[cx,y+d/2]};
      furnish(room,fixtures,north,p.unit,spec.type,spec.institutionalEnvelope===undefined?{}:{maxShelfLength:profiles[spec.type].roomDepth,officeAreaLimit:originalWidth*profiles[spec.type].roomDepth});
      rooms.push(room);
      next+=width+partition;
      if (j<kinds.length-1) walls.push([next-partition,y,partition,d]);
    }
    walls.push([above,wallY,end-above,partition]);
  }
  return {entry,core,walls,fixtures,rooms,corridor:[front,corridor]};
}
