// Validate only the anonymous output of payroll-continuity.mjs. The
// personal columns remain inside the isolated original bank preview.
import {check,sum} from './calibration.mjs';
import {requireInt} from './money.mjs';
const seal=q=>typeof q==='string'&&/^[0-9a-f]{64}$/.test(q);
const fields=['adults','paid','unchanged','opening','closing','shifts','debited','net','charges','employers',
  'purchases','transfers','bills','recipients','zeroAtPay','zero','belowOne','off','offPaid','offEmpty','replays'];
const low=['minOpening','minClosing'];
function reconcile(q,h,prev){
  for(const k of fields.concat(low))requireInt(q[k]);
  check(q.adults===q.paid+q.unchanged&&q.debited===q.net+q.charges&&
    q.bills<=q.adults&&q.recipients<=q.adults&&q.zero<=q.belowOne&&q.belowOne<=q.adults&&
    q.off<=q.adults&&q.offEmpty<=Math.min(q.zero,q.off)&&q.offPaid<=Math.min(q.paid,q.off)&&
    q.zeroAtPay<=q.adults&&q.opening>=q.purchases&&
    (q.minClosing===0)===(q.zero>0)&&(q.minClosing<100)===(q.belowOne>0)&&
    q.employers===4*q.replays,'invalid adult counts');
  check(q.opening===h.opening&&q.closing===h.closing&&q.purchases===h.paid&&q.net+q.transfers===h.income&&
    h.opening+h.income-h.paid===h.closing&&h.paidBills+h.shortAmount===h.bills&&
    q.opening+q.debited-q.charges+q.transfers-q.purchases===q.closing,'household bank identity');
  if(prev)check(q.opening===prev.closing&&q.minOpening===prev.minClosing&&q.adults===prev.adults,'lost deposit carry');
}
export function auditQuarter(doc,attendance,posted){
  check(doc.formal===false&&doc.unit==='cent-v2'&&doc.kind==='temporary-bank-operating'&&
    doc.runs.length===1&&doc.runs[0].policy==='operating'&&doc.runs[0].months.length===3&&doc.posts.length===3&&
    posted.formal===false&&attendance.formal===false&&attendance.periods.length===3&&
    attendance.unit===doc.unit&&posted.unit===doc.unit&&
    posted.calibration===doc.pin&&attendance.calibration===doc.pin,'unsupported payroll sample');
  const {posts}=doc,{months}=doc.runs[0];
  let cities=null;
  for(const [i,p] of posts.entries()){
    const {earnings:e,homes:h,firms:f}=months[i],a=attendance.periods[i],q=p.total;
    const last=posts[i-1];
    check(p.period==='2026-0'+(i+1)&&p.period===f.period&&p.attendance===a.head&&e.head===a.head&&
      e.reference===a.source&&e.prior===(last?.attendance??'')&&p.previous===(last?.digest??null)&&
      seal(p.digest)&&seal(h.closingSeal)&&h.openingSeal===(months[i-1]?.homes.closingSeal??null)&&
      h.month===i+1&&a.month===i+1&&a.days.length===30,'invalid payroll sequence');
    check(q.debited===e.gross&&e.gross===a.gross&&a.gross===f.payroll&&q.shifts===a.shifts&&
      q.paid===a.payees&&e.shifts===q.shifts&&e.payees===q.paid&&q.adults===19176433&&
      q.employers===1184&&q.replays===296&&q.charges>=q.transfers&&q.opening===f.opening&&
      q.closing===f.closing&&q.purchases===f.paid&&q.net+q.transfers===f.income&&
      h.total.homes===13227834&&h.total.people===25000000&&h.income.people===h.total.people,'national receipt');
    check(requireInt(p.batches,1)<=296&&requireInt(p.shortDistricts)<=296-p.batches&&
      (requireInt(p.shared)>0)===(p.shortDistricts>0),'pool size');
    reconcile(q,h.total,last?.total);
    const household=new Map(h.cities.map(r=>[r.id,r]));
    const area=new Map(p.cities.map(r=>[r.id,r]));
    check(p.cities.length===63&&h.cities.length===63&&area.size===63&&household.size===63,'city coverage');
    for(const [id,r] of area){
      check(typeof id==='string'&&household.has(id)&&(!cities||cities.has(id)),'unknown city');
      reconcile(r,household.get(id),cities?.get(id));
    }
    for(const k of fields)check(sum(p.cities,r=>r[k])===q[k],'city sum '+k);
    for(const k of low)check(Math.min(...p.cities.map(r=>r[k]))===q[k],'city minimum');
    for(const key of Object.keys(h.total))check(sum(h.cities,row=>requireInt(row[key]))===h.total[key],'household sum');
    cities=area;
  }
  check(posts[0].attendance===posted.digest&&posts[0].total.minOpening>=100&&
    ['opening','debited','net','charges','paid','shifts','adults','employers'].every(k=>posts[0].total[k]===posted.total[k]),
    'inconsistent first payment');
  const total=k=>sum(posts,p=>p.total[k]);
  check(total('debited')===attendance.gross&&total('shifts')===attendance.shifts,'quarter pay');
  return {periods:posts.length,adults:posts[0].total.adults,children:months[0].homes.total.people-posts[0].total.adults,
    personMonths:total('paid'),shifts:total('shifts'),opening:posts[0].total.opening,closing:posts.at(-1).total.closing,
    gross:total('debited'),charges:total('charges'),net:total('net'),purchases:total('purchases'),
    returned:total('transfers'),batches:sum(posts,p=>p.batches),districtMonths:total('replays')};
}
