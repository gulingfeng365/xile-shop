// Optional public-service construction candidates. IDs are existing empty
// parcels. The isolated map installs these only after exact lot and door checks.
const weekday = {days: [1, 2, 3, 4, 5], startMinute: 480, endMinute: 1020};
const daytime = {days: [0, 1, 2, 3, 4, 5, 6], startMinute: 480, endMinute: 1080};
const continuous = {days: [0, 1, 2, 3, 4, 5, 6], startMinute: 0, endMinute: 1440};
const fixture = (kind, x, y, width, length) => ({kind, box: [x, y, width, length]});
const seat = (x, y) => fixture('seat', x, y, 30, 25);
const bed = (x, y) => fixture('bed', x, y, 48, 74);
const equipment = (x, y) => fixture('equipment', x, y, 60, 32);
const bench = (x, y) => fixture('training-bench', x, y, 52, 34);
const catchments = {
  1: {id: 'YD-XL-02-D01', name: '望江区'},
  3: {id: 'YD-XL-04-D01', name: '晴川区'},
  4: {id: 'YD-XL-05-D01', name: '双湾区'}
};

export const publicInfillCandidates = [
  {
    id: 'road-890980559', city: 1, i: 10642, j: 10693, slot: 3,
    name: '云埠市社区幼儿园', kind: 'kindergarten', use: 'education', hours: weekday,
    service: '入园与班级教务',
    fixtures: [seat(284, 288), seat(334, 288), seat(474, 288), seat(524, 288),
      seat(284, 364), seat(334, 364), seat(474, 364), seat(524, 364)]
  },
  {
    id: 'road-891063874', city: 1, i: 10642, j: 10694, slot: 2,
    name: '云埠市社会福利服务站', kind: 'social-welfare', use: 'civic', hours: weekday,
    service: '福利申请咨询',
    fixtures: [seat(286, 298), seat(336, 298), seat(476, 298), seat(526, 298)]
  },
  {
    id: 'road-1057518358', city: 3, i: 7921, j: 12692, slot: 2,
    name: '澄岭市职业学校', kind: 'vocational-school', use: 'education', hours: weekday,
    service: '职校招生与实训',
    fixtures: [bench(274, 284), bench(515, 284), bench(274, 363), bench(515, 363)]
  },
  {
    id: 'road-1057435038', city: 3, i: 7920, j: 12691, slot: 2,
    name: '澄岭市社区医院', kind: 'community-hospital', use: 'healthcare', hours: daytime,
    service: '社区门诊导诊',
    fixtures: [bed(278, 320), bed(512, 320), equipment(654, 243), seat(280, 260), seat(520, 260)]
  },
  {
    id: 'road-1057601662', city: 3, i: 7918, j: 12693, slot: 2,
    name: '澄岭市养老院', kind: 'eldercare-home', use: 'civic', hours: continuous,
    service: '养老护理接待',
    fixtures: [bed(278, 284), bed(514, 284), bed(116, 222), bed(666, 222)]
  },
  {
    id: 'road-1057518350', city: 3, i: 7919, j: 12692, slot: 2,
    name: '澄岭市社区诊所', kind: 'clinic', use: 'healthcare', hours: daytime,
    service: '诊所门诊接待',
    fixtures: [seat(286, 298), seat(526, 298), equipment(654, 244)]
  },
  {
    id: 'road-1094185650', city: 4, i: 9984, j: 13132, slot: 2,
    name: '明渠市急救站', kind: 'emergency-station', use: 'healthcare', hours: continuous,
    service: '急救交接台',
    fixtures: [equipment(116, 244), equipment(654, 244), bed(278, 318)]
  },
  {
    id: 'road-1094102339', city: 4, i: 9985, j: 13131, slot: 3,
    name: '明渠市社区养老中心', kind: 'eldercare-center', use: 'civic', hours: daytime,
    service: '社区日间照护',
    fixtures: [seat(287, 289), seat(337, 289), seat(477, 289), seat(527, 289),
      seat(287, 372), seat(527, 372)]
  },
  {
    id: 'road-1094268971', city: 4, i: 9985, j: 13133, slot: 3,
    name: '明渠市公共安全服务中心', kind: 'public-safety-center', use: 'civic', hours: weekday,
    service: '公共安全服务咨询',
    fixtures: [seat(286, 290), seat(526, 290)]
  }
].map(candidate => ({...candidate, planningCatchment: catchments[candidate.city]}));
