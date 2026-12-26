// Standalone function inserted only in the authorized mobile pilot asset.
// While in transit the existing panel shows the live walk instead of stale counts.
export function appendSafetyCoverage(body,add,coverage) {
  const region = add(body,'div');
  region.dataset.safetyCoverage = coverage.name;
  const ready = coverage.units.find(u=>u.dispatchEligible);
  const title = coverage.name + ' · ' + (ready ? ready.kind === 'fire' ?
    '消防救援已具备出勤条件' : '警员已具备出勤条件' :
    coverage.jurisdictionVerified ? '已核实报案地点' : '等待辖区来电');
  add(region,'strong',title);
  const counts = coverage.units.map(u=>(u.kind === 'police' ? '警局' : '消防站') +
    '　任职 ' + u.registered + '　签到 ' + u.signed + '　在站 ' + u.onSite);
  for (const text of counts) {
    const line = add(region,'small',text);
    line.style.display='block';
    line.style.lineHeight='1.7';
  }
}
