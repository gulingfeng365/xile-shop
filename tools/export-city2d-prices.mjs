// Standalone CSV for review. Catalog and server share the same whole-yuan quotes.
import {groups} from '../site/city2d-catalog.js';
import {fleet,modelGroup,quoteCar,usedValue,paintNames,stockPaint,specialPermit} from '../site/city2d-fleet.js';
const rows=[['分类','车型','使用资格','原厂色','动力','客座','货箱','裸车价（元）','购置税估算','首年保险估算','上牌','落地合计','日租含保险','保养一次','满车况一年后估值（未接单）']];
for(const [i,[name,,,,,seats,boxes]] of fleet.entries()){
 const q=quoteCar(i);
 rows.push([groups[modelGroup(i)],name,specialPermit(i)?.label||'普通居民',paintNames[stockPaint(i)],q.category,seats,boxes,
  q.retail,q.tax,q.insurance,q.registration,q.total,q.daily,q.service,
  usedValue({purchased:0,condition:100,deliveries:0,invoice:q},365*86400000)])
}
process.stdout.write('\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')+'\r\n')
